const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const test = require('node:test');
const budget = require('../render/web/render_budget.js');
const source = fs.readFileSync(require('node:path').join(__dirname, '../render/web/renderer.js'), 'utf8');
const start = source.indexOf('class SpriteRenderer {');
const end = source.indexOf('class SpriteForgeRuntime {', start);
class Display {
  constructor() { this.anchor = {set(){}}; this.texture = {}; }
  addChild() {}
}
function setup(fps = 30, textureSampling = true) {
  const ticker = {maxFPS:0,deltaMS:1000/fps,add(fn){this.tick=fn}};
  const loads=[];
  const backend={
    now:()=>0, upload:async()=>{}, dispose(){},
    destroy(texture){texture.destroyed=true;texture.baseTexture.destroyed=true;},
    load:async(url)=>{loads.push(url);return {texture:{url,height:100,width:100,baseTexture:{valid:true}},cpuBytes:40000,gpuBytes:40000};},
  };
  const context = { app:{ticker}, graphicsProfile:'standard', frameRateController:{effectiveMaxFps:fps},
    renderBudget:budget.resolveRenderBudget({maxFps:fps,textureSampling}), poseFadeMs:0, PIXI:{Container:Display,Sprite:Display,Graphics:Display},
    window:{RenderBudget:budget,FrameStore:require('../render/web/frame_store.js'),
      FrameTextureBackend:{createFrameTextureBackend:()=>backend},addEventListener(){}},
    console:{log(){},warn(){},error(){}},setTimeout,clearTimeout };
  vm.createContext(context);
  vm.runInContext(source.slice(start,end)+'\nglobalThis.SpriteRenderer=SpriteRenderer;',context);
  const sprite = new context.SpriteRenderer(new Display());
  sprite._applyCurrentTransform=()=>{};sprite._updateMouthLayer=()=>{};sprite._hideMouthLayer=()=>{};
  return {sprite,ticker,loads,backend};
}
async function settled(sprite) {
  for(let i=0;i<20;i++) {
    await new Promise(resolve=>setImmediate(resolve));
    const stats=sprite._frameStore.stats();
    if(!stats.inFlight&&!stats.queued)return;
  }
  throw Error('fake backend did not settle');
}
async function clip(fps=30,count=120,interval=17,closed=undefined,enabled=true,preload=true) {
  const state=setup(fps,enabled), s=state.sprite;
  s.loadFrames('normal',Array.from({length:count},(_,i)=>'frame-'+i));
  s.setIdleFrameIntervalMs('normal',interval);
  if(closed!==undefined) {
    const openness=Array(count).fill(1);openness[closed]=0;
    s.loadMouthConfig('normal',{frameUrls:[],opennessByFrame:openness,closedFrameIdx:closed});
  }
  if(preload) s._frameStore.replaceDemand('contract-preload',s._frameUrls.normal
    .map((url,i)=>({url,i})).filter(({i})=>s._sampleFrameIndex('normal',i)===i)
    .map(({url})=>({url,priority:99})));
  await settled(s);
  return state;
}
test('30 FPS decodes only its selected frames; endpoints and original duration remain intact',async()=>{
  const {sprite:s,loads}=await clip();
  const plan=s._frameSamplingPlans.get('normal');
  assert.equal(loads.length,plan.indices.length);
  assert.ok(loads.length<70);
  assert.ok(loads.includes('frame-0')&&loads.includes('frame-119'));
  assert.equal(s._frames.normal.length*s._frameIntervals.normal,120*17);
  assert.equal(new Set(loads).size,loads.length);
});
test('60 FPS leaves a 58.8 FPS clip intact; low-source-FPS clips are not expanded',async()=>{
  assert.equal((await clip(60)).loads.length,120);
  assert.equal((await clip(30,30,100)).loads.length,30);
});
test('selection retains source indices for mouth anchors and exact closed-mouth hold',async()=>{
  const {sprite:s}=await clip(30,120,17,72);
  const plan=s._frameSamplingPlans.get('normal');
  s._mouthConfigs.normal.anchorTrack=Array.from({length:120},(_,i)=>({cx:i,cy:0,width:10,height:10}));
  for(let i=0;i<120;i++) {
    s._showFrame(i);
    assert.equal(s._frameIdx,i);
    assert.equal(s._activeFrameIdx,plan.sourceIndex[i]);
    assert.equal(s._getMouthAnchor(s._mouthConfigs.normal).cx,plan.sourceIndex[i]);
  }
  s.holdClosedFrame();
  assert.equal(s._activeFrameIdx,72);
  assert.equal(s.sprite.texture.url,'frame-72');
});
test('an explicit hold may request an otherwise omitted frame and displays it when ready',async()=>{
  const {sprite:s}=await clip();
  const i=Array.from({length:120},(_,i)=>i).find(i=>s._sampleFrameIndex('normal',i)!==i);
  s.holdFrame(i);
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(s.sprite.texture.url,'frame-'+i);
  assert.equal(s._activeFrameIdx,i);
});
test('once-then-hold completes at the original source duration within one render tick',async()=>{
  const {sprite:s,ticker}=await clip(30,120,17);
  s.setClipConfig('normal',{loopMode:'once_then_hold'});
  let completed=0;s.setCycleCompleteHandler(()=>completed++);
  let ticks=0;
  while(!completed&&ticks<100) { ticker.tick(1);ticks++; }
  assert.equal(completed,1);
  assert.equal(s._frameIdx,119);
  assert.equal(s.sprite.texture.url,'frame-119');
  assert.ok(Math.abs(ticks*ticker.deltaMS-120*17)<=ticker.deltaMS);
});
test('source mapping never strays by more than one output frame period',()=>{
  for(const interval of [5,8,17,21]) for(const fps of [30,60]) {
    const p=budget.createFrameSamplingPlan(738,interval,fps,[51]);
    for(let i=0;i<738;i++) assert.ok(Math.abs(p.sourceIndex[i]-i)*interval <= 1000/fps+interval);
    assert.equal(p.sourceIndex[51],51);
  }
});
test('time sampling does not introduce systematic repeated images at the selected render rate',async()=>{
  for(const interval of [5,8,17,21]) for(const fps of [30,60]) {
    const {sprite:s,ticker}=await clip(fps,738,interval);
    s._frameResourcePolicy.mode = "video";
    let last=s.sprite.texture,changes=0;
    for(let i=0;i<300;i++) {ticker.tick(1);if(s.sprite.texture!==last)changes++;last=s.sprite.texture;}
    const expected=300*Math.min(1,1000/interval/fps);
    assert.ok(changes>=Math.floor(expected)-5,`${fps} FPS / ${interval}ms: ${changes} changes, expected about ${expected}`);
  }
});
test('fast transitions retain authored duration and multi-frame steps cannot skip a cycle event',async()=>{
  for(const interval of [5,8,17,21]) {
    const {sprite:s,ticker}=await clip(30,120,interval);
    s.setClipConfig('normal',{loopMode:'once_then_hold'});
    let cycles=0;s.setCycleCompleteHandler(()=>cycles++);
    let ticks=0;while(!cycles&&ticks<200){ticker.tick(1);ticks++;}
    assert.equal(cycles,1);
    assert.ok(Math.abs(ticks*ticker.deltaMS-120*interval)<=ticker.deltaMS,`${interval}ms duration`);
  }
  const {sprite:s,ticker}=await clip(30,5,10);
  let cycles=0;s.setCycleCompleteHandler(()=>cycles++);
  for(let i=0;i<30;i++)ticker.tick(1);
  assert.equal(cycles,20,'each crossed 50ms loop is reported even when landing past index zero');
});
test('sampling does not reintroduce the excluded zero pose in legacy speaking loops',async()=>{
  const {sprite:s,ticker}=await clip(30,120,17);
  s.setSpeaking(true);
  for(let i=0;i<300;i++) {ticker.tick(1);assert.notEqual(s._activeFrameIdx,0);}
});
test('a cold selected hold keeps the displayed source index until the requested frame arrives',async()=>{
  const {sprite:s,backend}=await clip(30,120,17,undefined,true,false);
  s._showFrame(0);
  assert.ok(!s._frames.normal[119]);
  let finish;
  backend.load=()=>new Promise(resolve=>{finish=resolve});
  s.holdFrame(119);
  assert.equal(s._activeFrameIdx,0);
  assert.equal(s.sprite.texture.url,'frame-0');
  await new Promise(resolve=>setImmediate(resolve));
  finish({texture:{url:'frame-119',height:100,width:100,baseTexture:{valid:true}},cpuBytes:40000,gpuBytes:40000});
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(s._activeFrameIdx,119);
  assert.equal(s.sprite.texture.url,'frame-119');
});
test('initial fallback reports the source index of the image actually displayed',()=>{
  const {sprite:s}=setup();
  s._frameUrls.normal=Array.from({length:120},(_,i)=>'frame-'+i);
  s._frames.normal=new Array(120);
  s._frames.normal[0]={url:'frame-0',height:100,width:100,baseTexture:{valid:true}};
  s.setIdleFrameIntervalMs('normal',17);
  s._showFrame(50);
  assert.equal(s._frameIdx,50);
  assert.equal(s._activeFrameIdx,0);
  assert.equal(s.sprite.texture.url,'frame-0');
});
test('disabled sampling retains all requested frames and preserves original source selection',async()=>{
  const {sprite:s,loads}=await clip(30,120,17,undefined,false);
  assert.equal(loads.length,120);
  assert.equal(s._frameSamplingPlans.size,0);
  assert.equal(s._textureSampleFps,null);
  for(let i=0;i<120;i++){s._showFrame(i);assert.equal(s._activeFrameIdx,i);}
});
test('disabled sampling preserves the old four-source-frame limit and cycle trigger',async()=>{
  const {sprite:s,ticker}=await clip(30,120,5,undefined,false);
  s.setClipConfig('normal',{loopMode:'once_then_hold'});
  let cycles=0;s.setCycleCompleteHandler(()=>cycles++);
  let ticks=0;while(!cycles&&ticks<60){ticker.tick(1);ticks++;}
  assert.equal(ticks,30,'off mode retains the pre-experiment one-second playback');
  assert.equal(s._sampleTimeMs,null);
  const loop=await clip(30,5,10,undefined,false);
  let notifications=0;loop.sprite.setCycleCompleteHandler(()=>notifications++);
  for(let i=0;i<30;i++)loop.ticker.tick(1);
  assert.equal(notifications,10,'off mode retains the old index-zero notification rule');
});


test('a 200fps transition sampled at 60fps preserves visible poses across ordinary presentation jitter', async () => {
  const original = await clip(60, 120, 5, undefined, false);
  const sampled = await clip(60, 120, 5);
  sampled.sprite._frameResourcePolicy.mode = "video";
  for (const f of [original, sampled]) f.sprite.setClipConfig('normal', { loopMode: 'once_then_hold' });
  const baseline = [], actual = [];
  for (let i = 0; i < 45; i++) {
    const dt = [16, 17, 18, 15, 17, 17][i % 6];
    for (const f of [original, sampled]) { f.ticker.deltaMS = dt; f.ticker.tick(1); }
    baseline.push(original.sprite._activeFrameIdx); actual.push(sampled.sprite._activeFrameIdx);
    assert.equal(sampled.sprite._frameIdx, original.sprite._frameIdx, 'sampling cannot change source-clock progression');
  }
  assert.deepEqual(actual, baseline, 'small jitter must not turn a 60fps presentation into repeated stale poses');
  assert.equal(sampled.sprite._frameSamplingPlans.get('normal').indices.length, 37);
  assert.equal(sampled.sprite._activeFrameIdx, 119);
  sampled.sprite.holdFrame(42); await settled(sampled.sprite);
  assert.equal(sampled.sprite._activeFrameIdx, 42);
  assert.equal(sampled.sprite.sprite.texture.url, 'frame-42');
});

test('clips already below the display rate keep their original visible source under presentation jitter', async () => {
  for (const interval of [17, 21, 50, 100]) {
    const original = await clip(60, 120, interval, undefined, false);
    const sampled = await clip(60, 120, interval);
    for (let i = 0; i < 60; i++) {
      const dt = [16, 17, 18, 15, 17, 17][i % 6];
      for (const f of [original, sampled]) { f.ticker.deltaMS = dt; f.ticker.tick(1); }
      assert.equal(sampled.sprite._activeFrameIdx, original.sprite._activeFrameIdx, `${interval}ms clip, tick ${i}`);
    }
  }
});


test('reduced timeline selection stays within half an output period plus source quantization', async () => {
  for (const interval of [5, 8, 10]) {
    const { sprite } = await clip(60, 120, interval);
    sprite._frameResourcePolicy.mode = "video";
    for (let time = 0; time < 120 * interval; time += 0.5) {
      const source = Math.floor(time / interval);
      const selected = sprite._sampleFrameIndex('normal', source, time);
      assert.ok(Math.abs(selected - source) * interval <= 1000 / 60 / 2 + interval,
        `${interval}ms clip at ${time}ms selected ${selected} for logical ${source}`);
    }
  }
});


for (const fps of [30, 60]) {
  test(`static ${fps} FPS retains floor sampling; video nearest sampling preserves holds and mouth anchors`, async () => {
    const { sprite: s } = await clip(fps, 120, 5, 42);
    s._mouthConfigs.normal.anchorTrack = Array.from({length:120}, (_,i) => ({cx:i,cy:0,width:10,height:10}));
    const plan = s._frameSamplingPlans.get('normal');
    const time = plan.sampleIntervalMs * 1.75, logical = Math.floor(time / 5);
    for (const [mode, expected] of [['static', plan.timelineIndices[1]], ['video', plan.timelineIndices[2]],
      ['static', plan.timelineIndices[1]]]) {
      s._frameResourcePolicy.mode = mode;
      s._held = false; s._sampleTimeMs = time; s._showFrame(logical);
      assert.equal(s._frameIdx, logical);
      assert.equal(s._activeFrameIdx, expected);
      assert.equal(s._getMouthAnchor(s._mouthConfigs.normal).cx, expected);
      s.holdFrame(42); await settled(s);
      assert.equal(s._activeFrameIdx, 42);
      assert.equal(s._getMouthAnchor(s._mouthConfigs.normal).cx, 42);
    }
  });
}
async function remappedClip(fps,enabled) {
  const state=setup(fps,enabled), s=state.sprite;
  const remap=Array.from({length:120},(_,i)=>i%2?i-1:i);  // odd frames are soft in-betweens
  s.loadFrames('normal',Array.from({length:120},(_,i)=>'frame-'+i));
  s.setClipConfig('normal',{frameRemap:remap});
  s.setIdleFrameIntervalMs('normal',17);
  s._frameStore.replaceDemand('contract-preload',s._frameUrls.normal
    .map((url,i)=>({url,i})).filter(({i})=>s._sampleFrameIndex('normal',i)===i)
    .map(({url})=>({url,priority:99})));
  await settled(s);
  return state;
}
test('a pack frame remap shows soft in-betweens as their sharp neighbour and never decodes them',async()=>{
  const {sprite:s,loads}=await remappedClip(30,true);
  assert.ok(loads.length>0);
  assert.ok(loads.every(url=>Number(url.slice(6))%2===0));
  for(let i=0;i<120;i++){s._showFrame(i);assert.equal(s._activeFrameIdx%2,0);}
});
test('a pack frame remap also applies when texture sampling is disabled',async()=>{
  const {sprite:s}=await remappedClip(30,false);
  for(let i=0;i<120;i++){s._showFrame(i);assert.equal(s._activeFrameIdx,i%2?i-1:i);}
});
for (const enabled of [true,false]) {
  test(`a closed-mouth hold shows its own frame through a pack remap (texture sampling ${enabled?'on':'off'})`,async()=>{
    // Frame 73 is the only closed-mouth frame; the pack maps it to its open-mouth neighbour 72.
    const {sprite:s}=await clip(30,120,17,73,enabled);
    s.setClipConfig('normal',{frameRemap:Array.from({length:120},(_,i)=>i%2?i-1:i)});
    await settled(s);
    const play=async()=>{s._showFrame(73);await settled(s);s._showFrame(73);return s._activeFrameIdx;};
    const played=await play();
    assert.equal(played%2,0,'playback still shows a sharp frame');
    s.holdClosedFrame();
    await settled(s);
    s._showFrame(s._heldFrameIdx);
    assert.equal(s._activeFrameIdx,73);
    assert.equal(s.sprite.texture.url,'frame-73');
    s.clearHold();
    assert.equal(await play(),played,'playback resumes with the remap');
  });
}
