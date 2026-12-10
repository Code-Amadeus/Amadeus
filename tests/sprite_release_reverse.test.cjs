// Release by reversing the entry clip: runtime routing and the reversed clip.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const test = require('node:test');
const budget = require('../render/web/render_budget.js');

const source = fs.readFileSync(path.join(__dirname, '../render/web/renderer.js'), 'utf8');

function runtimeClass() {
  const start = source.indexOf('class SpriteForgeRuntime {');
  const end = source.indexOf('\n  // Character rendering adapters', start);
  const context = { console: { log() {}, warn() {} }, setTimeout, clearTimeout, Date, Math, JSON };
  vm.createContext(context);
  vm.runInContext(source.slice(start, end) + '\nglobalThis.SpriteForgeRuntime = SpriteForgeRuntime;', context);
  return context.SpriteForgeRuntime;
}

// idle -> thinking_trans -> thinking_loop -> thinking_to_serious -> serious_loop; idle -> speaking_short
function runtime({ enabled = true, transitions = [] } = {}) {
  const calls = [];
  const sprite = {
    clearHold() {}, holdClosedFrame() {}, holdFrame() {}, setSpeaking() {},
    setEmotion(label, options) { calls.push([label, !!(options && options.release)]); },
    prefetchLabels(labels, _priority, options) { if (options.reason === 'release-reverse') calls.push(['prefetch', ...labels]); },
    reversedClipLabel: label => label + '@reverse',
    hasTransitionFrames: (from, to) => transitions.includes(from + '->' + to),
  };
  const Runtime = runtimeClass();
  const r = new Runtime(sprite);
  const nodes = ['idle', 'thinking_trans', 'thinking_loop', 'thinking_to_serious', 'serious_loop', 'speaking_short']
    .map(label => ({ id: label, label }));
  r.graph = { nodes, edges: [
    { from: 'thinking_trans', to: 'thinking_loop', prob: 1 },
    { from: 'thinking_to_serious', to: 'serious_loop', prob: 1 },
  ] };
  r.nodesById = Object.fromEntries(nodes.map(node => [node.id, node]));
  r.labelToIds = Object.fromEntries(nodes.map(node => [node.label, [node.id]]));
  r.rootNodeId = 'idle';
  r.currentNodeId = 'idle';
  r.cfg = {
    reverseEntryOnRelease: enabled,
    transitionHoldLabels: ['thinking_trans', 'thinking_to_serious'],
    speakingReleaseLabels: ['thinking_trans', 'thinking_loop', 'thinking_to_serious', 'serious_loop', 'speaking_short'],
    nonEmotionSpeakingLabels: ['thinking_trans', 'thinking_loop', 'thinking_to_serious', 'serious_loop', 'speaking_short'],
    defaultSpeakingTriggerLabel: 'speaking_short',
    postSpeechHoldSec: 0.01,
  };
  return { r, calls };
}

function enterThinking(r) {
  r._playNode('thinking_trans');
  r._playNode('thinking_loop');
}

test('release from a pose plays its entry clip backwards, then fades to standing', () => {
  const { r, calls } = runtime();
  enterThinking(r);
  assert.deepEqual(calls.find(call => call[0] === 'prefetch'), ['prefetch', 'thinking_trans@reverse']);
  calls.length = 0;
  r.release();
  assert.deepEqual(calls.filter(call => call[0] !== 'prefetch'), [['thinking_trans@reverse', true]]);
  assert.equal(r.currentNodeId, 'idle');
  r.onCycleComplete('thinking_trans@reverse');
  assert.deepEqual(calls.filter(call => call[0] !== 'prefetch').at(-1), ['idle', true]);
  assert.equal(r.reversing, null);
});

test('the post-speech release reverses too', async () => {
  const { r, calls } = runtime();
  enterThinking(r);
  r.speechActive = true;
  calls.length = 0;
  r.setSpeaking(false);
  await new Promise(resolve => setTimeout(resolve, 30));
  assert.deepEqual(calls.filter(call => call[0] !== 'prefetch'), [['thinking_trans@reverse', true]]);
});

test('off by default: release keeps the plain cross-fade hop', () => {
  const { r, calls } = runtime({ enabled: false });
  enterThinking(r);
  calls.length = 0;
  r.release();
  assert.deepEqual(calls.filter(call => call[0] !== 'prefetch'), [['idle', true]]);
});

test('registered transition frames for the pair take precedence', () => {
  const { r, calls } = runtime({ transitions: ['thinking_loop->idle'] });
  enterThinking(r);
  calls.length = 0;
  r.release();
  assert.deepEqual(calls.filter(call => call[0] !== 'prefetch'), [['idle', true]]);
});

test('a pose reached through another transition is not reversed through the first entry', () => {
  const { r, calls } = runtime();
  enterThinking(r);
  r._playNode('thinking_to_serious');
  r._playNode('serious_loop');
  calls.length = 0;
  r.release();
  assert.deepEqual(calls.filter(call => call[0] !== 'prefetch'), [['idle', true]]);
});

test('poses entered without a transition clip release as before', () => {
  const { r, calls } = runtime();
  r._playNode('speaking_short');
  calls.length = 0;
  r.release();
  assert.deepEqual(calls.filter(call => call[0] !== 'prefetch'), [['idle', true]]);
});

test('speech during the reversal starts from standing and ends the reversal', () => {
  const { r, calls } = runtime();
  enterThinking(r);
  r.release();
  calls.length = 0;
  r.setSpeaking(true);
  assert.equal(r.reversing, null);
  assert.deepEqual(calls.filter(call => call[0] !== 'prefetch'), [['speaking_short', false]]);
  r.onCycleComplete('thinking_trans@reverse');  // a late completion changes nothing
  assert.equal(r.currentNodeId, 'speaking_short');
});

// ---- SpriteRenderer: the reversed copy of a clip ----

class Display { constructor() { this.anchor = { set() {} }; this.texture = {}; } addChild() {} }

function sprite() {
  const ticker = { maxFPS: 0, deltaMS: 1000 / 60, add(fn) { this.tick = fn; } };
  const backend = {
    now: () => 0, upload: async () => {}, dispose() {},
    destroy(texture) { texture.destroyed = true; },
    load: async url => ({ texture: { url, height: 100, width: 100, baseTexture: { valid: true } }, cpuBytes: 1, gpuBytes: 1 }),
  };
  const start = source.indexOf('class SpriteRenderer {');
  const end = source.indexOf('class SpriteForgeRuntime {', start);
  const context = { app: { ticker }, graphicsProfile: 'standard', frameRateController: { effectiveMaxFps: 60 },
    renderBudget: budget.resolveRenderBudget({ maxFps: 60, textureSampling: false }), poseFadeMs: 0,
    PIXI: { Container: Display, Sprite: Display, Graphics: Display },
    window: { RenderBudget: budget, FrameStore: require('../render/web/frame_store.js'),
      FrameTextureBackend: { createFrameTextureBackend: () => backend }, addEventListener() {} },
    console: { log() {}, warn() {}, error() {} }, setTimeout, clearTimeout };
  vm.createContext(context);
  vm.runInContext(source.slice(start, end) + '\nglobalThis.SpriteRenderer = SpriteRenderer;', context);
  const s = new context.SpriteRenderer(new Display());
  s._applyCurrentTransform = () => {}; s._updateMouthLayer = () => {}; s._hideMouthLayer = () => {};
  return s;
}

test('the reversed clip shares the frames in reverse order and holds its last frame', () => {
  const s = sprite();
  const urls = Array.from({ length: 6 }, (_, i) => 'entry-' + i);
  s.loadFrames('entry', urls);
  s.setIdleFrameIntervalMs('entry', 8);
  s.setClipConfig('entry', { loopMode: 'once_then_hold', frameIntervalMs: 8, canvasWidth: 764, canvasHeight: 1028 });
  const label = s.reversedClipLabel('entry');
  assert.equal(label, 'entry@reverse');
  assert.deepEqual(Array.from(s._frameUrls[label]), urls.slice().reverse());
  assert.equal(s._frameIntervals[label], 8);
  assert.deepEqual({ ...s._clipConfigs[label] },
    { loopMode: 'once_then_hold', frameIntervalMs: 8, canvasWidth: 764, canvasHeight: 1028 });
  assert.equal(s._experimentalFrameVideos.has(label), false);
  const revision = s._textureDemandRevision;
  assert.equal(s.reversedClipLabel('entry'), label);
  assert.equal(s._textureDemandRevision, revision, 'asking again does not reload anything');
  assert.equal(s.reversedClipLabel('missing'), null);
});

test('hasTransitionFrames reports registered pairs only', () => {
  const s = sprite();
  assert.equal(s.hasTransitionFrames('pose', 'idle'), false);
  s.loadTransitionFrames('pose', 'idle', ['t-0', 't-1']);
  assert.equal(s.hasTransitionFrames('pose', 'idle'), true);
});
