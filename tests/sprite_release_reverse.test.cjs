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
  const prepared = [];
  const sprite = {
    clearHold() {}, holdClosedFrame() {}, holdFrame() {}, setSpeaking() {},
    setEmotion(label, options) { calls.push([label, !!(options && options.release)]); },
    prefetchLabels(labels) {
      for (const label of labels) {
        if (label.endsWith('@reverse')) calls.push(['prefetch', label]);
      }
    },
    reversedClipLabel(label) { prepared.push(label); return label + '@reverse'; },
    hasTransitionFrames: (from, to) => transitions.includes(from + '->' + to),
  };
  const Runtime = runtimeClass();
  const r = new Runtime(sprite);
  const nodes = ['idle', 'thinking_trans', 'thinking_loop', 'thinking_to_serious', 'serious_loop', 'speaking_short',
    'speaking_trans', 'serious_to_thinking', 'serious_loop_2']
    .map(label => ({ id: label, label }));
  r.graph = { nodes, edges: [
    { from: 'idle', to: 'thinking_trans', prob: 0 },
    { from: 'idle', to: 'speaking_trans', prob: 0 },
    { from: 'idle', to: 'speaking_short', prob: 0 },
    { from: 'speaking_trans', to: 'serious_loop', prob: 1 },
    { from: 'serious_loop', to: 'serious_to_thinking', prob: 1 },
    { from: 'serious_to_thinking', to: 'thinking_loop', prob: 1 },
    { from: 'thinking_loop', to: 'thinking_to_serious', prob: 0 },
    { from: 'thinking_trans', to: 'thinking_loop', prob: 1 },
    { from: 'thinking_to_serious', to: 'serious_loop', prob: 1 },
  ] };
  r.nodesById = Object.fromEntries(nodes.map(node => [node.id, node]));
  r.labelToIds = Object.fromEntries(nodes.map(node => [node.label, [node.id]]));
  r.rootNodeId = 'idle';
  r.currentNodeId = 'idle';
  const performances = nodes.map(node => node.label).filter(label => label !== 'idle');
  r.cfg = {
    reverseEntryOnRelease: enabled,
    transitionHoldLabels: ['thinking_trans', 'thinking_to_serious', 'speaking_trans'],
    speakingReleaseLabels: performances,
    nonEmotionSpeakingLabels: performances,
    defaultSpeakingTriggerLabel: 'speaking_short',
    postSpeechHoldSec: 0.01,
  };
  return { r, calls, prepared };
}

function enterThinking(r) {
  r.trigger('thinking_trans');
  r.setSpeaking(true);
  r.onCycleComplete('thinking_trans');
  assert.equal(r.currentNodeId, 'thinking_loop');
}

test('release from a pose plays its entry clip backwards, then fades to standing', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { r, calls } = runtime();
  enterThinking(r);
  assert.deepEqual(calls.find(call => call[0] === 'prefetch'), ['prefetch', 'thinking_trans@reverse']);
  calls.length = 0;
  r.release({ presentation_handoff: 'after_speech' });
  assert.equal(r.postSpeechHoldActive, true);
  assert.equal(r.currentNodeId, 'thinking_loop');
  assert.deepEqual(calls, []);
  t.mock.timers.tick(100);
  assert.deepEqual(calls.filter(call => call[0] !== 'prefetch'), [['thinking_trans@reverse', true]]);
  assert.equal(r.currentNodeId, 'idle');
  r.onCycleComplete('thinking_trans@reverse');
  assert.deepEqual(calls.filter(call => call[0] !== 'prefetch').at(-1), ['idle', true]);
  assert.equal(r.reversing, null);
});

test('the post-speech release reverses too', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { r, calls } = runtime();
  enterThinking(r);
  calls.length = 0;
  r.setSpeaking(false);
  t.mock.timers.tick(100);
  assert.deepEqual(calls.filter(call => call[0] !== 'prefetch'), [['thinking_trans@reverse', true]]);
});

test('off by default: release keeps the plain cross-fade hop', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { r, calls, prepared } = runtime({ enabled: false });
  enterThinking(r);
  r.release({ presentation_handoff: 'after_speech' });
  t.mock.timers.tick(100);
  assert.deepEqual(prepared, []);
  assert.deepEqual(calls, [['thinking_trans', false], ['thinking_loop', false], ['idle', true]]);
});

test('registered transition frames for the pair take precedence', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { r, calls, prepared } = runtime({ transitions: ['thinking_loop->idle'] });
  enterThinking(r);
  r.release({ presentation_handoff: 'after_speech' });
  t.mock.timers.tick(100);
  assert.deepEqual(prepared, []);
  assert.deepEqual(calls, [['thinking_trans', false], ['thinking_loop', false], ['idle', true]]);
});

for (const phase of ['speaking', 'post-speech hold']) {
  test(`interrupt during ${phase} releases without playing a prepared reverse`, t => {
    t.mock.timers.enable({ apis: ['setTimeout'] });
    const { r, calls } = runtime();
    enterThinking(r);
    assert.ok(calls.some(([kind]) => kind === 'prefetch'));
    if (phase === 'post-speech hold') r.setSpeaking(false);
    calls.length = 0;
    // The Host omits presentation_handoff for an immediate release.
    r.release({ source: 'character_presentation', released_presentation_tier: 'utterance' });
    assert.deepEqual(calls, [['idle', true]]);
    assert.equal(r.postSpeechHoldActive, false);
    t.mock.timers.tick(100);
    assert.deepEqual(calls, [['idle', true]]);
  });
}

test('immediate release of a silent pose also honors the default Host handoff', () => {
  for (const options of [{ presentation_handoff: 'immediate' }, { source: 'character_presentation' }]) {
    const { r, calls } = runtime();
    r.trigger('thinking_trans');
    r.onCycleComplete('thinking_trans');
    r.release(options);
    assert.deepEqual(calls.at(-1), ['idle', true]);
  }
});

test('a deferred next pose takes the body after the speech hold without an extra exit', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { r, calls } = runtime();
  enterThinking(r);
  calls.length = 0;
  r.trigger('speaking_short', { presentation_handoff: 'after_speech' });
  assert.equal(r.postSpeechHoldActive, true);
  assert.deepEqual(calls, []);
  t.mock.timers.tick(100);
  assert.deepEqual(calls, [['speaking_short', false]]);
});

test('cancel during entry uses the normal release and a late completion cannot restart the pose', () => {
  const { r, calls, prepared } = runtime();
  r.trigger('thinking_trans');
  r.release();
  assert.deepEqual(calls, [['thinking_trans', false], ['idle', true]]);
  assert.deepEqual(prepared, []);
  r.setSpeaking(true);
  r.onCycleComplete('thinking_trans');
  assert.equal(r.currentNodeId, 'speaking_short');
});

test('speech ending before the entry finishes never reverses the unfinished clip', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { r, calls, prepared } = runtime();
  r.trigger('thinking_trans');
  r.setSpeaking(true);
  r.setSpeaking(false);
  t.mock.timers.tick(100);
  assert.deepEqual(prepared, []);
  assert.deepEqual(calls, [['thinking_trans', false], ['idle', true]]);
});

test('a completed entry held without speech can still reverse', () => {
  const { r, calls } = runtime();
  r.trigger('thinking_trans');
  r.onCycleComplete('thinking_trans');
  r.release();
  assert.deepEqual(calls.at(-1), ['thinking_trans@reverse', true]);
});

test('a routed post-speech exit needs no reverse clip', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { r, calls, prepared } = runtime();
  r.cfg.nonEmotionSpeakingLabels = [];
  r.cfg.emotionIntentByLabel = { thinking_loop: 'thinking' };
  r.cfg.postSpeechEmotionLabelByIntent = { thinking: 'serious_loop' };
  enterThinking(r);
  r.setSpeaking(false);
  t.mock.timers.tick(100);
  assert.deepEqual(prepared, []);
  assert.deepEqual(calls.at(-1), ['serious_loop', true]);
});

test('a transition registered after prefetch still wins at release', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const transitions = [];
  const { r, calls } = runtime({ transitions });
  enterThinking(r);
  assert.ok(calls.some(call => call[0] === 'prefetch'));
  transitions.push('thinking_loop->idle');
  r.release({ presentation_handoff: 'after_speech' });
  t.mock.timers.tick(100);
  assert.deepEqual(calls.at(-1), ['idle', true]);
});

test('a pose reached through another transition is not reversed through the first entry', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { r, calls } = runtime();
  enterThinking(r);
  r._playNode('thinking_to_serious');
  r.onCycleComplete('thinking_to_serious');
  assert.equal(r.currentNodeId, 'serious_loop');
  calls.length = 0;
  r.release({ presentation_handoff: 'after_speech' });
  t.mock.timers.tick(100);
  assert.deepEqual(calls.filter(call => call[0] !== 'prefetch'), [['idle', true]]);
});

test('the automatic serious-to-thinking hop drops both the previous reverse and its prefetch', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { r, calls, prepared } = runtime();
  r.trigger('speaking_trans');
  r.setSpeaking(true);
  r.onCycleComplete('speaking_trans');
  assert.equal(r.currentNodeId, 'serious_loop');
  assert.ok(prepared.includes('speaking_trans'));
  prepared.length = 0;
  r.onCycleComplete('serious_loop');
  assert.equal(r.currentNodeId, 'serious_to_thinking');
  r.onCycleComplete('serious_to_thinking');
  assert.equal(r.currentNodeId, 'thinking_loop');
  r.setSpeaking(false);
  t.mock.timers.tick(100);
  assert.deepEqual(calls.at(-1), ['idle', true]);
  assert.deepEqual(prepared, []);
});

test('a manual jump to ordinary speech cannot inherit the previous entry', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { r, calls, prepared } = runtime();
  r.graph.edges.push({ from: 'thinking_trans', to: 'speaking_short', prob: 0 });
  enterThinking(r);
  prepared.length = 0;
  r.trigger('speaking_short');
  assert.equal(r.currentNodeId, 'speaking_short');
  r.release({ presentation_handoff: 'after_speech' });
  t.mock.timers.tick(100);
  assert.deepEqual(calls.at(-1), ['idle', true]);
  assert.deepEqual(prepared, []);
});

test('sibling loops belonging to the same completed entry keep their reverse', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { r, calls } = runtime();
  r.trigger('speaking_trans');
  r.setSpeaking(true);
  r.onCycleComplete('speaking_trans');
  r.graph.edges.push({ from: 'speaking_trans', to: 'serious_loop_2', prob: 0.4 });
  r._playNode('serious_loop_2');
  r.release({ presentation_handoff: 'after_speech' });
  t.mock.timers.tick(100);
  assert.deepEqual(calls.at(-1), ['speaking_trans@reverse', true]);
});

test('a pose-to-pose clip triggered directly is not a standing entry', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { r, calls, prepared } = runtime();
  r._playNode('thinking_to_serious');
  r.setSpeaking(true);
  r.onCycleComplete('thinking_to_serious');
  r.release({ presentation_handoff: 'after_speech' });
  t.mock.timers.tick(100);
  assert.deepEqual(calls.at(-1), ['idle', true]);
  assert.deepEqual(prepared, []);
});

test('poses entered without a transition clip release as before', () => {
  const { r, calls } = runtime();
  r._playNode('speaking_short');
  calls.length = 0;
  r.release();
  assert.deepEqual(calls.filter(call => call[0] !== 'prefetch'), [['idle', true]]);
});

test('speech during the reversal starts from standing and ends the reversal', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { r, calls } = runtime();
  enterThinking(r);
  r.release({ presentation_handoff: 'after_speech' });
  t.mock.timers.tick(100);
  assert.equal(r.reversing?.label, 'thinking_trans@reverse');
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
