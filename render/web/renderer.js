/**
 * renderer.js — PixiJS render engine core
 *
 * Exposes window.renderApp for Python-side runJavaScript() calls:
 *   renderApp.setEmotion(emotion)
 *   renderApp.setSpeaking(bool)
 *   renderApp.setMouth(value 0-1)
 *   renderApp.setSubtitle(text)
 *   renderApp.loadSpriteFrames(emotion, [url, ...])
 *   renderApp.configureCharacter(hostConfig)
 *   renderApp.loadTransitionFrames(fromEmotion, toEmotion, [url, ...])
 *   renderApp.triggerCharacterIntent(label, ownershipOptions)
 *
 * Deprecated compatibility boundary:
 * - SpriteRenderer retains the established SpriteForge frame contract.
 * - New wallpaper/work behavior should prefer SpriteForgeRuntime or
 *   wallpaper_scene.js scenario activities instead of adding new VTS/single
 *   sprite state here.
 */

(function () {
  "use strict";

  // ---------------------------------------------------------------------------
  // PixiJS Application
  // ---------------------------------------------------------------------------
  const renderParams = new URLSearchParams(window.location.search || "");
  const graphicsProfile = renderParams.get("graphicsProfile") || "standard";
  const renderBudget = window.RenderBudget.resolveRenderBudget({
    maxFps: renderParams.get("renderMaxFps"),
    maxResolution: renderParams.get("renderMaxResolution"),
    textureSampling: renderParams.get("renderTextureSampling"),
    devicePixelRatio: window.devicePixelRatio,
  });
  // Cross-fade applied on the post-speech release path when a clip change has
  // no authored transition clip — the pose release back to idle/standing. 0
  // keeps the previous hard cut; absent/invalid values fall back to 200 ms.
  const poseFadeMs = (() => {
    const raw = renderParams.get("renderPoseFadeMs");
    if (raw === null || raw === "") return 200;
    const value = Number(raw);
    return Number.isFinite(value) ? Math.min(2000, Math.max(0, value)) : 200;
  })();
  const app = new PIXI.Application({
    resizeTo: document.getElementById("canvas-container"),
    backgroundAlpha: 0,          // Transparent background
    autoDensity: true,
    resolution: renderBudget.resolution,
    antialias: true,
  });
  const frameRateController = window.RenderBudget.createFrameRateController(
    app.ticker,
    renderBudget.maxFps,
  );
  frameRateController.apply();
  window.RenderBudget.installWallpaperEngineListener(window, frameRateController);
  document.getElementById("canvas-container").appendChild(app.view);

  // ---------------------------------------------------------------------------
  // SpriteRenderer — deprecated foreground sprite path kept for existing assets.
  // ---------------------------------------------------------------------------
  class SpriteRenderer {
    constructor(stage) {
      this.stage = stage;
      this.container = new PIXI.Container();
      stage.addChild(this.container);

      this.sprite = new PIXI.Sprite();
      this.sprite.anchor.set(0.5, 1.0);  // Bottom-center alignment
      this.container.addChild(this.sprite);

      // Outgoing-pose overlay: dissolves the previously displayed frame above
      // the incoming clip on a release hop with no authored transition frames.
      this._poseFadeMs = poseFadeMs;
      this._poseFade = null;
      this._poseFadeSprite = new PIXI.Sprite();
      this._poseFadeSprite.anchor.set(0.5, 1.0);
      this._poseFadeSprite.visible = false;
      this.container.addChild(this._poseFadeSprite);

      /** emotion → PIXI.Texture[] */
      this._frames = {};
      this._frameUrls = {};
      this._textureSamplingEnabled = renderBudget.textureSampling;
      this._frameSamplingPlans = new Map();
      this._requiredFrameIndices = new Map();
      this._requiredFrameUrls = new Map();
      this._textureSampleFps = null;
      this._sampleTimeMs = null;
      this._lastSpeechStateChangedAt = 0;
      this._speechQuietBeforeWarmMs = 900;
      this._prefetchHints = new Map();
      this._textureDemandRevision = 0;
      this._cycleDemandKey = "";
      this._textureUrls = new WeakMap();
      this._displayMisses = 0;
      // Default-off, multi-clip probe seam with one active decoder pair.
      // FrameStore owns static URLs; the source owns decoded video and
      // independently retained output.
      this._experimentalFrameVideos = new Map();
      this._frameResourcePolicy = { mode: "static", budgetMiB: 2048 };
      this._frameVideoConfig = null;
      this._frameVideoSource = null;
      this._videoDisplay = null;
      this._videoFrozenHold = false;
      this._frameVideoStats = { videoDisplays: 0, failures: 0, lastFailure: null,
        staticBodyHoldDemands: 0, staticBodyFallbackDemands: 0 };
      this._frameVideoStaticDemands = new Set();
      /** emotion → PIXI.Texture[][] (transition from→to) */
      this._transitions = {};
      this._transitionUrls = {};

      this._currentEmotion = "normal";
      this._speaking = false;
      this._mouthValue = 0;
      this._frameIdx = 0;
      this._ticker = null;
      this._transitionQueue = [];  // Transition frame sequence currently playing
      this._frameIntervals = {};   // emotion → ms
      this._clipConfigs = {};      // emotion → {loopMode, frameIntervalMs}
      this._idleAnimationEnabled = true;
      this._held = false;          // frame hold active
      this._heldFrameIdx = 0;      // idx saved during hold
      this._cycleCompleteHandler = null;
      this._cycleCompletedForEmotion = "";
      this._mouthTextures = {};
      this._mouthConfigSignatures = {};
      this._activeFrameIdx = 0;
      this._activeFramePhase = "frames";
      this._mouthSourceAnchor = null;
      this._viewportBounds = null;

      this._mouthMask = new PIXI.Graphics();
      this.sprite.addChild(this._mouthMask);

      this._mouthOverlay = new PIXI.Sprite();
      this._mouthOverlay.anchor.set(0.5, 1.0);
      this._mouthOverlay.x = 0;
      this._mouthOverlay.y = 0;
      this._mouthOverlay.visible = false;
      this._mouthOverlay.mask = this._mouthMask;
      this.sprite.addChild(this._mouthOverlay);
      this._mouthConfigs = {};     // label → js_cfg

      this._characterActive = true;
      this._openFrameResources();
      window.addEventListener("unload", () => {
        if (this._videoDisplay) this.sprite.texture = PIXI.Texture.EMPTY;
        this._releaseVideoDisplay();
        this._releaseFrameVideoSource();
        this._frameStore.destroy();
        this._frameBackend.dispose();
      }, { once: true });

      this._startIdleTicker();
    }

    _openFrameResources() {
      this._frameBackend = window.FrameTextureBackend.createFrameTextureBackend({ renderer: app.renderer });
      this._frameStore = window.FrameStore.createFrameStore({
        backend: this._frameBackend,
        // With sampling off, a lower presentation rate still visits the same
        // source frames. Halving residency makes those frames churn on loops.
        budgetBytes: this._frameResourcePolicy.budgetMiB * 1024 * 1024,
        maxInFlight: 3,
        onViewChange: (view, index, texture) => this._onTextureViewChange(view, index, texture),
      });
    }

    setActive(active) {
      const enabled = active === true;
      if (this._characterActive === enabled) return;
      this._characterActive = enabled;
      if (!enabled) {
        this.sprite.texture = PIXI.Texture.EMPTY;
        this._videoFrozenHold = false;
        this._releaseVideoDisplay();
        this._releaseFrameVideoSource();
        this._endPoseFade();
        this._mouthOverlay.texture = PIXI.Texture.EMPTY;
        this._hideMouthLayer();
        this._transitionQueue = [];
        this._frameStore.destroy();
        this._frameBackend.dispose();
        return;
      }
      this._openFrameResources();
      this._cycleDemandKey = "";
      this._textureDemandRevision++;
      for (const hint of this._prefetchHints.values()) hint.load = undefined;
      for (const [label, urls] of Object.entries(this._frameUrls)) {
        this._frames[label] = new Array(urls.length);
        this._frameStore.replaceViews("frames:" + label, urls);
        this._updateRequiredPins(label);
      }
      for (const [label, urls] of Object.entries(this._transitionUrls)) {
        this._transitions[label] = new Array(urls.length);
        this._frameStore.replaceViews("transition:" + label, urls);
        this._frameStore.replacePins("transition:" + label, urls);
      }
      this._mouthConfigSignatures = {};
      for (const [label, config] of Object.entries(this._mouthConfigs)) this.loadMouthConfig(label, config);
      this._refreshTextureDemand();
    }

    // ---- Asset loading ----

    // Validated video descriptor: { headFrameCount, createSource({ onFrame, onError }) }.
    // Source hasAny/has are readiness queries; texture uploads synchronously.
    // requestWindow receives sampled source indices. releaseClip/destroy stop
    // sessions, while retainDisplay/releaseDisplay own surviving output pixels.
    setExperimentalFrameVideoSource(label, descriptor) {
      if (descriptor && (typeof label !== "string" || !label)) {
        throw new Error("Experimental frame video requires a named clip");
      }
      if (descriptor && (!Number.isInteger(descriptor.headFrameCount) || descriptor.headFrameCount < 1
          || typeof descriptor.createSource !== "function")) {
        throw new Error("Experimental frame video requires a static head and createSource");
      }
      const selected = label === this._currentEmotion;
      if (this._frameVideoConfig?.label === label) this._releaseFrameVideoSource();
      const frozenHold = selected && this._videoFrozenHold;
      if (selected) this._videoFrozenHold = false;
      if (descriptor) this._experimentalFrameVideos.set(label, { label, descriptor, failed: false });
      else this._experimentalFrameVideos.delete(label);
      if (frozenHold) {
        const url = this._frameUrls[this._currentEmotion]?.[this._heldFrameIdx];
        this._frameStore.replacePins("hold", url ? [url] : []);
      }
      this._frameVideoStaticDemands.clear();
      this._textureDemandRevision++;
      this._updateRequiredPins(label);
      this._refreshTextureDemand();
    }

    getExperimentalFrameVideoStats(label = this._currentEmotion) {
      // Static counters count unique body demand identities by reason for each
      // installation, not backend fetches (which the probe records separately).
      return { ...this._frameVideoStats, installed: this._experimentalFrameVideos.size > 0,
        installedClips: this._experimentalFrameVideos.size, activeLabel: this._frameVideoConfig?.label || null,
        active: !!this._frameVideoSource, failed: !!this._experimentalFrameVideos.get(label)?.failed };
    }

    _isVideoBodyIndex(label, index) {
      const config = this._experimentalFrameVideos.get(label);
      return !!config && index >= config.descriptor.headFrameCount
        && index < (this._frameUrls[label] || []).length - 1;
    }

    _releaseFrameVideoSource() {
      const source = this._frameVideoSource;
      this._frameVideoSource = null; // Invalidate callbacks before closing resources.
      this._frameVideoConfig = null;
      if (!source) return;
      source.releaseClip();
      source.destroy(); // A retained display must survive until releaseDisplay.
    }

    _releaseVideoDisplay() {
      const display = this._videoDisplay;
      this._videoDisplay = null;
      if (display) display.source.releaseDisplay(display.texture);
    }

    _failFrameVideoSource(error, config = this._frameVideoConfig) {
      if (!config || config.failed) return;
      config.failed = true;
      this._frameVideoStats.failures++;
      this._frameVideoStats.lastFailure = String(error?.message || error);
      if (this._videoFrozenHold && config.label === this._currentEmotion) {
        this._videoFrozenHold = false;
        const url = this._frameUrls[config.label]?.[this._heldFrameIdx];
        this._frameStore.replacePins("hold", url ? [url] : []);
      }
      if (this._frameVideoConfig === config) this._releaseFrameVideoSource();
      this._textureDemandRevision++;
      console.warn("[SpriteRenderer] frame video fallback:", error);
      this._refreshTextureDemand();
      this._frameVideoFailureHandler?.(error);
    }

    _syncFrameVideoSource(label) {
      const config = this._experimentalFrameVideos.get(label);
      if (this._frameVideoConfig !== config) this._releaseFrameVideoSource();
      const eligible = this._characterActive && config && !config.failed
        && !this._held && (this._frameUrls[label] || []).length > config.descriptor.headFrameCount + 1;
      if (!eligible) {
        this._releaseFrameVideoSource();
        return null;
      }
      if (!this._frameVideoSource) {
        let source, creationError;
        try {
          source = config.descriptor.createSource({
            onFrame: index => {
              if (this._frameVideoSource !== source || this._held || label !== this._currentEmotion) return;
              const target = this._sampleFrameIndex(label, this._frameIdx, this._sampleTimeMs);
              if (index === target) this._showFrame(this._frameIdx);
            },
            onError: error => {
              if (!source) creationError = error;
              else if (this._experimentalFrameVideos.get(label) === config
                  && (this._frameVideoSource === source || this._videoDisplay?.source === source)) {
                this._failFrameVideoSource(error, config);
              }
            },
          });
          if (creationError) {
            source?.releaseClip();
            source?.destroy();
            throw creationError;
          }
          if (!source) throw new Error("Experimental frame video source was not created");
          this._frameVideoSource = source;
          this._frameVideoConfig = config;
        } catch (error) { this._failFrameVideoSource(error, config); }
      }
      return this._frameVideoSource;
    }

    _hasReadyFrameVideo() {
      try { return !!this._frameVideoSource?.hasAny(); }
      catch (error) { this._failFrameVideoSource(error); return false; }
    }

    _staticFrameDemand(label, index, exactHold = false) {
      if (!this._isVideoBodyIndex(label, index)) return true;
      const config = this._experimentalFrameVideos.get(label);
      // A frozen display belongs to the current healthy clip. It must not
      // suppress static recovery for a different, already failed video label.
      const reason = config.failed ? "Fallback"
        : exactHold && this._held && !this._videoFrozenHold && label === this._currentEmotion ? "Hold" : null;
      if (reason) {
        const key = label + ":" + reason + ":" + index;
        if (!this._frameVideoStaticDemands.has(key)) {
          this._frameVideoStaticDemands.add(key);
          this._frameVideoStats["staticBody" + reason + "Demands"]++;
        }
      }
      return !!reason;
    }

    loadFrames(emotion, urls) {
      if (this._sameUrlList(this._frameUrls[emotion], urls) && this._frames[emotion]) return;
      const list = Array.isArray(urls) ? urls.slice() : [];
      const video = this._frameUrls[emotion] && this._experimentalFrameVideos.get(emotion);
      this._frameUrls[emotion] = list;
      this._frames[emotion] = new Array(list.length);
      this._frameSamplingPlans.delete(emotion);
      this._requiredFrameIndices.delete(emotion);
      this._textureDemandRevision++;
      // A descriptor qualifies this ordered static clip. Releasing its decoder
      // alone would allow it to restart against different assets on the next tick.
      if (video) this._failFrameVideoSource(new Error("Static frame assets changed; video requires revalidation"), video);
      this._frameStore.replaceViews("frames:" + emotion, list);
      this._updateRequiredPins(emotion);
      this._refreshTextureDemand();
    }

    loadTransitionFrames(fromEmotion, toEmotion, urls) {
      const key = `${fromEmotion}->${toEmotion}`;
      const list = Array.isArray(urls) ? urls.slice() : [];
      this._transitions[key] = new Array(list.length);
      this._transitionUrls[key] = list;
      this._frameStore.replaceViews("transition:" + key, list);
      // The legacy API retains a complete transition until it is replaced.
      this._frameStore.replacePins("transition:" + key, list);
    }

    // A once-then-hold copy of a clip that plays its frames backwards. It shares
    // the clip's frame URLs, so textures load once. It has no video descriptor,
    // so it always plays from static frames (the video decoder only runs forward).
    reversedClipLabel(label) {
      const urls = this._frameUrls[label];
      if (!urls || !urls.length) return null;
      const reversed = label + "@reverse";
      const interval = this._frameIntervals[label] || this._clipConfigs[label]?.frameIntervalMs || 150;
      this.loadFrames(reversed, urls.slice().reverse());
      if (this._frameIntervals[reversed] !== interval) this.setIdleFrameIntervalMs(reversed, interval);
      const source = this._clipConfigs[label] || {};
      const config = { loopMode: "once_then_hold", frameIntervalMs: interval };
      if (source.canvasWidth && source.canvasHeight) {
        config.canvasWidth = source.canvasWidth;
        config.canvasHeight = source.canvasHeight;
      }
      const current = this._clipConfigs[reversed];
      if (!current || JSON.stringify(current) !== JSON.stringify(config)) this.setClipConfig(reversed, config);
      return reversed;
    }

    hasTransitionFrames(fromEmotion, toEmotion) {
      const frames = this._transitions[`${fromEmotion}->${toEmotion}`];
      return !!(frames && frames.length);
    }

    // ---- State control ----

    setEmotion(emotion, options) {
      if (emotion === this._currentEmotion) return;
      const key = `${this._currentEmotion}->${emotion}`;
      const transFrames = this._transitions[key];
      const prev = this._currentEmotion;
      console.log("[SpriteRenderer] setEmotion: %s → %s (transition=%s, hasFrames=%s)",
        prev, emotion, key in this._transitions, !!this._frames[emotion]);
      this._currentEmotion = emotion;
      this._updateRequiredPins(prev);
      this._updateRequiredPins(emotion);
      this._videoFrozenHold = false;
      this._frameIdx = 0;
      this._sampleTimeMs = null;
      this._cycleCompletedForEmotion = "";
      this._hideMouthLayer();
      this._refreshTextureDemand();

      if (transFrames && transFrames.length > 0) {
        this._endPoseFade();
        this._playTransition(transFrames, () => this._showFrame(0));
      } else {
        // Only the release path dissolves; authored sequences and interactive
        // poses keep their authored pacing and never get an overlay. An
        // ordinary change supersedes any active release fade outright — the
        // new pose must never stay hidden under the stale outgoing overlay.
        if (options && options.release === true) this._beginPoseFade();
        else this._endPoseFade();
        this._showFrame(0);
      }
    }

    setSpeaking(speaking) {
      if (this._speaking === speaking) return;
      this._speaking = speaking;
      this._textureDemandRevision++;
      this._lastSpeechStateChangedAt = Date.now();
      if (speaking) {
        this._frameIdx = 0;
        this._sampleTimeMs = null;
        this._cycleCompletedForEmotion = "";
        this._held = false;
        this._videoFrozenHold = false;
        this._frameStore.replacePins("hold", []);
      }
      this._refreshTextureDemand();
      this._updateMouthLayer();
    }

    setMouth(value) {
      this._mouthValue = Math.max(0, Math.min(1, value));
      this._updateMouthLayer();
    }

    setIdleAnimation(enabled) {
      this._idleAnimationEnabled = enabled;
    }

    setIdleFrameIntervalMs(emotion, intervalMs) {
      const previous = this._frameIntervals[emotion];
      this._frameIntervals[emotion] = intervalMs;
      this._frameSamplingPlans.delete(emotion);
      this._textureDemandRevision++;
      if (previous !== undefined && previous !== intervalMs) {
        this._failFrameVideoSource(new Error("Static frame timing changed; video requires revalidation"),
          this._experimentalFrameVideos.get(emotion) || null);
      }
      this._refreshTextureDemand();
    }

    setClipConfig(emotion, config) {
      this._clipConfigs[emotion] = config;
      this._frameSamplingPlans.delete(emotion);
      this._textureDemandRevision++;
      this._refreshTextureDemand();
    }

    setCycleCompleteHandler(handler) {
      this._cycleCompleteHandler = handler;
    }

    loadMouthConfig(label, config) {
      const signature = JSON.stringify(config || {});
      if (this._mouthConfigSignatures[label] === signature && this._mouthTextures[label]) {
        return;
      }
      this._mouthConfigSignatures[label] = signature;
      this._mouthConfigs[label] = config;
      this._frameSamplingPlans.delete(label);
      this._textureDemandRevision++;
      const urls = Array.isArray(config.frameUrls) ? config.frameUrls : [];
      const textures = new Array(urls.length);
      this._mouthTextures[label] = textures;
      if (label === this._currentEmotion) this._hideMouthLayer();
      this._frameStore.replaceViews("mouth:" + label, urls);
      this._frameStore.replacePins("mouth:" + label, urls);
      this._updateRequiredPins(label);
      this._refreshTextureDemand();
      console.log("[SpriteRenderer] mouth config for", label, JSON.stringify(config).slice(0, 120));
    }

    _sameUrlList(a, b) {
      if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false;
      for (let i = 0; i < a.length; i += 1) {
        if (a[i] !== b[i]) return false;
      }
      return true;
    }

    _sampleFrameIndex(emotion, idx, timeMs = null) {
      const selected = this._samplePlanIndex(emotion, idx, timeMs);
      // Packs may map a soft interpolated in-between to its sharp neighbour
      // during playback. An explicit hold shows exactly the frame it names.
      const shown = this._frames[this._currentEmotion] ? this._currentEmotion : "normal";
      if (this._held && emotion === shown) return selected;
      const remap = this._clipConfigs[emotion]?.frameRemap;
      const target = remap ? remap[selected] : undefined;
      const count = (this._frameUrls[emotion] || []).length;
      return Number.isInteger(target) && target >= 0 && target < count ? target : selected;
    }

    _samplePlanIndex(emotion, idx, timeMs = null) {
      if (!this._textureSamplingEnabled) return idx;
      const count = (this._frameUrls[emotion] || []).length;
      const interval = this._frameIntervals[emotion];
      if (!count || !(interval > 0)) return idx;
      const fps = frameRateController.effectiveMaxFps;
      if (this._textureSampleFps !== fps) {
        // The host cap changes sampling density, never the authored clock or
        // the user's sampling choice. Required/held sources survive replanning.
        this._textureSampleFps = fps;
        this._frameSamplingPlans.clear();
        this._textureDemandRevision++;
      }
      let plan = this._frameSamplingPlans.get(emotion);
      if (!plan) {
        const cfg = this._mouthConfigs[emotion] || {};
        const required = Array.from(this._requiredFrameIndices.get(emotion) || []);
        // Replanning after an asset/timing change must preserve an exact hold.
        if (this._held && emotion === this._currentEmotion) required.push(this._heldFrameIdx);
        if (Number.isInteger(cfg.closedFrameIdx)) required.push(cfg.closedFrameIdx);
        const openness = cfg.opennessByFrame || [];
        let minimum = Infinity, closed = -1;
        for (let i = 0; i < Math.min(count, openness.length); i++) {
          const value = Number(openness[i]);
          if (Number.isFinite(value) && value < minimum) { minimum = value; closed = i; }
        }
        if (closed >= 0) required.push(closed);
        plan = window.RenderBudget.createFrameSamplingPlan(count, interval, this._textureSampleFps, required);
        this._frameSamplingPlans.set(emotion, plan);
      }
      if (timeMs !== null && !this._held && idx !== count - 1) {
        // Nearest presentation avoids jitter-induced repeated poses in the
        // video policy. Static mode keeps its established floor semantics;
        // full-density clips always keep the authored source clock.
        const sample = timeMs / plan.sampleIntervalMs;
        const nearest = this._frameResourcePolicy.mode === "video" && plan.timelineIndices.length < count;
        const slot = Math.min(plan.timelineIndices.length - 1,
          nearest ? Math.round(sample) : Math.floor(sample));
        const selected = plan.timelineIndices[slot] ?? idx;
        // The legacy speaking loop deliberately excludes its zero/neutral pose.
        if (selected === 0 && idx > 0 && this._speaking && !this._mouthConfigs[emotion]
            && this._clipConfigs[emotion]?.loopMode !== "once_then_hold") {
          return plan.indices.find(index => index > 0) ?? idx;
        }
        return selected;
      }
      return plan.sourceIndex[idx] ?? idx;
    }

    prefetchLabels(labels, priority = "interactive", options = {}) {
      const score = this._priorityScore(priority);
      if (!score) return;
      const owner = "prefetch:" + (options.reason || priority);
      this._prefetchHints.set(owner, {
        labels: Array.from(new Set((labels || []).filter(Boolean))),
        priority: score,
        headMs: Number.isFinite(options.headMs) && options.headMs >= 0 ? options.headMs : null,
      });
      this._refreshTextureDemand();
    }

    _priorityScore(priority) {
      if (typeof priority === "number") return priority;
      return ({ pinned: 100, current: 100, interactive: 90, speaking: 85, warm: 65, ambient: 25, poster: 10 })[priority] || 0;
    }

    _updateRequiredPins(label) {
      const urls = this._frameUrls[label] || [];
      const cfg = this._mouthConfigs[label] || {};
      const indices = new Set([0]);
      if (label === this._currentEmotion && this._experimentalFrameVideos.has(label) && urls.length) indices.add(urls.length - 1);
      if (Number.isInteger(cfg.closedFrameIdx)) indices.add(cfg.closedFrameIdx);
      let minimum = Infinity, closed = -1;
      for (let i = 0; i < Math.min(urls.length, (cfg.opennessByFrame || []).length); i++) {
        const value = Number(cfg.opennessByFrame[i]);
        if (Number.isFinite(value) && value < minimum) { minimum = value; closed = i; }
      }
      if (closed >= 0) indices.add(closed);
      const required = [...indices].map(index => urls[index]).filter(Boolean);
      this._requiredFrameUrls.set(label, required);
      this._frameStore.replacePins("required:" + label, required);
    }

    _onTextureViewChange(view, index, texture) {
      const colon = view.indexOf(":");
      const kind = view.slice(0, colon), label = view.slice(colon + 1);
      const arrays = kind === "mouth" ? this._mouthTextures : kind === "transition" ? this._transitions : this._frames;
      const frames = arrays[label];
      if (!frames || index >= frames.length) return;
      frames[index] = texture;
      if (!texture) return;
      if (kind === "frames") {
        this._textureUrls.set(texture, this._frameUrls[label][index]);
        if (label === this._currentEmotion) {
          const target = this._held ? this._heldFrameIdx : this._frameIdx;
          if (index === this._sampleFrameIndex(label, target, this._held ? null : this._sampleTimeMs)) this._showFrame(target);
        }
      } else if (kind === "mouth") {
        const url = this._mouthConfigs[label]?.frameUrls?.[index];
        if (url) this._textureUrls.set(texture, url);
        if (label === this._currentEmotion) this._updateMouthLayer();
      } else if (kind === "transition") {
        this._textureUrls.set(texture, this._transitionUrls[label][index]);
      }
    }

    _refreshTextureDemand(sourceIndex = this._frameIdx) {
      const label = this._frames[this._currentEmotion] ? this._currentEmotion : "normal";
      const urls = this._frameUrls[label] || [];
      const interval = this._frameIntervals[label] || this._clipConfigs[label]?.frameIntervalMs || 150;
      const once = this._clipConfigs[label]?.loopMode === "once_then_hold";
      const video = this._syncFrameVideoSource(label);
      const videoRequests = [];
      const requests = [], now = this._frameBackend.now();
      let index = this._held ? this._heldFrameIdx : sourceIndex;
      const count = this._held ? 1 : Math.min(urls.length, Math.ceil(500 / interval) + 1);
      for (let step = 0; step < count && urls.length; step++) {
        const selected = this._sampleFrameIndex(label, index, this._held ? null : index * interval);
        if (urls[selected]) {
          const demand = { priority: 100, deadline: now + step * interval };
          if (this._staticFrameDemand(label, selected, this._held)) requests.push({ url: urls[selected], ...demand });
          else if (video) videoRequests.push({ index: selected, ...demand });
        }
        if (once && index >= urls.length - 1) break;
        index = this._speaking && !this._mouthConfigs[label] && !once && urls.length > 1
          ? (index % (urls.length - 1)) + 1 : (index + 1) % urls.length;
      }
      // Active closure poses and mouth overlays must share playback urgency,
      // even while posters for other labels are loading in the background.
      for (const url of [...(this._held ? [] : this._requiredFrameUrls.get(label) || []),
        ...(this._mouthConfigs[label]?.frameUrls || [])]) requests.push({ url, priority: 100, deadline: now });
      this._frameStore.replaceDemand("current", requests);
      if (video) {
        try { video.requestWindow(videoRequests); }
        catch (error) { this._failFrameVideoSource(error); }
      }
      const cycleKey = `${label}:${this._textureDemandRevision}:${this._speaking}:${this._held}:${once}`;
      if (cycleKey !== this._cycleDemandKey) {
        this._cycleDemandKey = cycleKey;
        const cycle = [];
        if (!once && !this._held) for (let i = 0; i < urls.length; i++) {
          const selected = this._sampleFrameIndex(label, i, i * interval);
          if (urls[selected] && this._staticFrameDemand(label, selected)) cycle.push({ url: urls[selected], priority: 80 });
        }
        // Keep visited frames ahead of speculative long heads. The current
        // window, short interrupt prefixes and known next heads still win.
        // Only the near window starts loads; the cycle is neither a pin nor an
        // instruction to decode the whole clip up front. Stronger needs win.
        this._frameStore.replaceDemand("current-cycle", cycle, { load: false });
      }
      const deferred = this._speaking || Date.now() - this._lastSpeechStateChangedAt < this._speechQuietBeforeWarmMs;
      for (const [owner, hint] of this._prefetchHints) {
        const load = !deferred || hint.priority >= 90;
        if (hint.revision !== this._textureDemandRevision) {
          hint.requests = [];
          for (const target of hint.labels) {
            const frames = this._frameUrls[target] || [];
            const timing = this._frameIntervals[target] || this._clipConfigs[target]?.frameIntervalMs || 150;
            const headMs = hint.headMs ?? (this._clipConfigs[target]?.loopMode === "once_then_hold" ? 750 : 250);
            // Entry hints keep their own horizon. The selected current window
            // fills the remaining static head while its one decoder starts.
            for (let i = 0; i < Math.min(frames.length, Math.ceil(headMs / timing) + 1); i++) {
              const selected = this._sampleFrameIndex(target, i, i * timing);
              if (frames[selected] && this._staticFrameDemand(target, selected)) {
                hint.requests.push({ url: frames[selected], priority: hint.priority, deadline: Infinity });
              }
            }
          }
          hint.revision = this._textureDemandRevision;
          hint.load = undefined;
        }
        if (hint.load !== load) {
          hint.load = load;
          this._frameStore.replaceDemand(owner, hint.requests, { load });
        }
      }
    }

    holdFrame(which) {
      if (which === undefined || which === null) {
        this._heldFrameIdx = this._textureSamplingEnabled ? this._activeFrameIdx : this._frameIdx;
      } else if (which === -1) {
        const frames = this._getEmotionFrames();
        this._heldFrameIdx = frames ? frames.length - 1 : this._frameIdx; // hold last
      } else {
        this._heldFrameIdx = which;
      }
      const emotion = this._currentEmotion;
      const validHold = this._textureSamplingEnabled && Number.isInteger(this._heldFrameIdx) && this._heldFrameIdx >= 0
        && this._heldFrameIdx < (this._frameUrls[emotion] || []).length;
      if (validHold && this._sampleFrameIndex(emotion, this._heldFrameIdx) !== this._heldFrameIdx) {
        if (!this._requiredFrameIndices.has(emotion)) this._requiredFrameIndices.set(emotion, new Set());
        this._requiredFrameIndices.get(emotion).add(this._heldFrameIdx);
        this._frameSamplingPlans.delete(emotion);
        this._textureDemandRevision++;
      }
      const heldUrl = this._frameUrls[emotion]?.[this._heldFrameIdx];
      this._videoFrozenHold = (which === undefined || which === null) && !!this._videoDisplay
        && this._videoDisplay.label === emotion && this._activeFramePhase === "frames"
        && this._heldFrameIdx === this._activeFrameIdx;
      this._frameStore.replacePins("hold", heldUrl && !this._videoFrozenHold ? [heldUrl] : []);
      this._held = true;
      if (!this._textureSamplingEnabled) {
        this._activeFramePhase = "frames";
        this._activeFrameIdx = this._heldFrameIdx;
      }
      this._showFrame(this._heldFrameIdx);
    }

    holdClosedFrame() {
      const frames = this._getEmotionFrames();
      if (!frames || frames.length === 0) {
        this.holdFrame(null);
        return;
      }
      const cfg = this._mouthConfigs[this._currentEmotion] || {};
      let idx = Number.isFinite(cfg.closedFrameIdx) ? Math.round(cfg.closedFrameIdx) : NaN;
      const openness = Array.isArray(cfg.opennessByFrame) ? cfg.opennessByFrame : [];
      if (openness.length) {
        let bestIdx = -1;
        let bestValue = Infinity;
        const n = Math.min(openness.length, frames.length);
        for (let i = 0; i < n; i += 1) {
          const value = Number(openness[i]);
          if (!Number.isFinite(value)) continue;
          if (value < bestValue && frames[i]) {
            bestValue = value;
            bestIdx = i;
          }
        }
        if (bestIdx >= 0) idx = bestIdx;
      }
      if (!Number.isFinite(idx)) idx = this._frameIdx;
      this.holdFrame(Math.max(0, Math.min(frames.length - 1, idx)));
    }

    clearHold() {
      this._held = false;
      this._videoFrozenHold = false;
      this._frameStore.replacePins("hold", []);
      this._refreshTextureDemand();
    }

    resize(w, h) {
      this._applyCurrentTransform();
    }

    // ---- Internals ----

    setViewportBounds(bounds) {
      if (!bounds || !Number.isFinite(bounds.x) || !Number.isFinite(bounds.y) ||
          !Number.isFinite(bounds.width) || !Number.isFinite(bounds.height)) {
        this._viewportBounds = null;
      } else {
        this._viewportBounds = {
          x: Number(bounds.x),
          y: Number(bounds.y),
          width: Math.max(1, Number(bounds.width)),
          height: Math.max(1, Number(bounds.height)),
        };
        this._viewportBounds.right = this._viewportBounds.x + this._viewportBounds.width;
        this._viewportBounds.bottom = this._viewportBounds.y + this._viewportBounds.height;
      }
      this._applyCurrentTransform();
    }

    _getEmotionFrames() {
      return this._frames[this._currentEmotion] || this._frames["normal"] || null;
    }

    _showFrame(idx) {
      this._refreshTextureDemand(idx);
      if (this._videoFrozenHold) {
        // A ready hold adopts the displayed sampled source, just as the static
        // _showFrame path does. clearHold must resume from that same identity.
        this._frameIdx = this._heldFrameIdx;
        return;
      }
      const frames = this._getEmotionFrames();
      if (!frames || frames.length === 0) return;
      const logicalIdx = idx % frames.length;
      const emotion = this._frames[this._currentEmotion] ? this._currentEmotion : "normal";
      let targetIdx = this._sampleFrameIndex(emotion, logicalIdx, this._sampleTimeMs);
      const video = this._frameVideoSource;
      const videoTarget = !!video && this._isVideoBodyIndex(emotion, targetIdx);
      let texture, textureVideo = null;
      try {
        texture = videoTarget ? (video.has(targetIdx) ? video.texture(targetIdx) : null) : frames[targetIdx];
        if (texture && videoTarget) textureVideo = video;
      }
      catch (error) { this._failFrameVideoSource(error); return; }
      if (!texture) {
        this._displayMisses++;
        // file:// assets are decoded asynchronously. Falling back to the first
        // loaded frame creates visible mid-animation snaps; keep the previous
        // frame until the requested texture is ready.
        const hasCurrentTexture = this.sprite.texture && this.sprite.texture.height > 1;
        if (hasCurrentTexture) return;
        if (this._textureSamplingEnabled) {
          try {
            targetIdx = frames.findIndex((frame, index) => frame || (video && this._isVideoBodyIndex(emotion, index) && video.has(index)));
            texture = frames[targetIdx];
            if (!texture && video && targetIdx >= 0) {
              texture = video.texture(targetIdx);
              textureVideo = video;
            }
          } catch (error) { this._failFrameVideoSource(error); return; }
        } else {
          texture = frames.find(Boolean);
          if (!texture && video) {
            try {
              targetIdx = Array.from({ length: frames.length }, (_, i) => i)
                .find(index => this._isVideoBodyIndex(emotion, index) && video.has(index));
              if (targetIdx !== undefined) { texture = video.texture(targetIdx); textureVideo = video; }
            } catch (error) { this._failFrameVideoSource(error); return; }
          }
        }
      }
      if (!texture) return;
      this._frameIdx = logicalIdx;
      this._activeFramePhase = "frames";
      this._activeFrameIdx = targetIdx;
      this._applyFrame(texture, textureVideo);
    }

    _applyFrame(texture, video = null) {
      if (!texture) return;
      if (this._videoDisplay?.texture !== texture || this._videoDisplay?.source !== video) {
        if (video) video.retainDisplay(texture);
        this.sprite.texture = texture;
        this._releaseVideoDisplay();
        if (video) {
          this._videoDisplay = { source: video, texture, label: this._currentEmotion };
          this._frameVideoStats.videoDisplays++;
        }
      }
      this.sprite.texture = texture;
      const url = this._textureUrls.get(texture);
      if (url) this._frameStore.get(url);
      this._frameStore.replacePins("display", url ? [url] : []);
      this._applyCurrentTransform();
      this._updateMouthLayer();
    }

    _applyCurrentTransform() {
      const texture = this.sprite.texture;
      if (!texture || texture.height <= 1) {
        this.sprite.scale.set(1);
        return;
      }
      // Fit the character by the canvas it was authored on, not by this frame: a frame
      // wider than the canvas (hair blowing past its edge) must extend beyond it, centred
      // at the bottom like every other frame, instead of shrinking the character.
      const cfg = this._clipConfigs[this._currentEmotion] || {};
      const fitWidth = cfg.canvasWidth > 0 ? cfg.canvasWidth : texture.width;
      const fitHeight = cfg.canvasHeight > 0 ? cfg.canvasHeight : texture.height;
      if (this._viewportBounds) {
        const b = this._viewportBounds;
        const maxW = b.width * 0.64;
        const maxH = b.height * 0.90;
        const scale = Math.min(maxW / fitWidth, maxH / fitHeight);
        this.sprite.scale.set(scale);
        this.sprite.x = b.x + b.width * 0.52;
        // Keep the lower artwork just inside the CRT viewport.
        this.sprite.y = b.y + b.height - Math.max(3, b.height * 0.012);
        return;
      }
      const h = app.screen.height;
      const scale = h / fitHeight;
      this.sprite.scale.set(scale);
      this.sprite.x = app.screen.width / 2;
      this.sprite.y = h;
    }

    _hideMouthLayer() {
      this._frameStore.replacePins("mouth-display", []);
      if (this._mouthOverlay) {
        this._mouthOverlay.visible = false;
        this._mouthOverlay.x = 0;
        this._mouthOverlay.y = 0;
      }
      this._mouthSourceAnchor = null;
      if (this._mouthMask) this._mouthMask.clear();
    }

    _updateMouthLayer() {
      const cfg = this._mouthConfigs[this._currentEmotion];
      const textures = this._mouthTextures[this._currentEmotion] || [];
      if (!cfg || !textures.length) {
        this._hideMouthLayer();
        return;
      }

      const openness = Array.isArray(cfg.openness) ? cfg.openness : [];
      const n = Math.min(openness.length || textures.length, textures.length);
      if (n <= 0) {
        this._hideMouthLayer();
        return;
      }

      let bestIdx = 0;
      let bestDist = Infinity;
      const mode = cfg.mode || "full_map";
      const silenceClose = mode === "silence_close";
      const targetValue = silenceClose ? 0.0 : this._mouthValue;
      for (let i = 0; i < n; i++) {
        const level = typeof openness[i] === "number" ? openness[i] : (i / Math.max(1, n - 1));
        const dist = Math.abs(level - targetValue);
        if (dist < bestDist) {
          bestDist = dist;
          bestIdx = i;
        }
      }

      const texture = textures[bestIdx];
      if (!this._isTextureReady(texture)) {
        this._hideMouthLayer();
        return;
      }

      this._mouthOverlay.texture = texture;
      const mouthUrl = this._textureUrls.get(texture);
      this._frameStore.replacePins("mouth-display", mouthUrl ? [mouthUrl] : []);
      const sourceAnchors = Array.isArray(cfg.sourceAnchors) ? cfg.sourceAnchors : null;
      this._mouthSourceAnchor = sourceAnchors && sourceAnchors[bestIdx] ? sourceAnchors[bestIdx] : null;

      if (silenceClose) {
        const threshold = Number.isFinite(cfg.silenceThreshold) ? cfg.silenceThreshold : 0.08;
        const shouldClose = !this._speaking || this._mouthValue <= threshold;
        this._mouthOverlay.visible = shouldClose;
        if (shouldClose) {
          const maskAmp = Number.isFinite(cfg.silenceMaskAmplitude) ? cfg.silenceMaskAmplitude : 0.75;
          this._drawMouthMask(maskAmp, cfg);
        } else {
          this._hideMouthLayer();
        }
        return;
      }

      if (this._speaking) {
        this._mouthOverlay.visible = true;
        this._drawMouthMask(Math.max(this._mouthValue, 0.05), cfg);
      } else {
        this._mouthOverlay.visible = this._mouthValue > 0.01;
        if (this._mouthValue > 0.01) {
          this._drawMouthMask(Math.max(this._mouthValue, 0.05), cfg);
        } else {
          this._hideMouthLayer();
        }
      }
    }

    _isTextureReady(texture) {
      return !!(
        texture &&
        !texture.destroyed &&
        texture.baseTexture &&
        !texture.baseTexture.destroyed &&
        texture.baseTexture.valid &&
        Number.isFinite(texture.width) &&
        Number.isFinite(texture.height) &&
        texture.width > 1 &&
        texture.height > 1
      );
    }

    _textureHeight(texture, fallback = 1) {
      if (!this._isTextureReady(texture)) return fallback;
      return Number.isFinite(texture.height) && texture.height > 1 ? texture.height : fallback;
    }

    _drawMouthMask(amplitude, cfg) {
      const g = this._mouthMask;
      g.clear();
      if (amplitude <= 0) return;
      const tex = this.sprite.texture;
      const th = this._textureHeight(tex, 1);
      if (th <= 1) return;

      const anchor = this._getMouthAnchor(cfg);
      const cx = Number.isFinite(anchor.cx) ? anchor.cx : cfg.cx;
      const cy = Number.isFinite(anchor.cy) ? anchor.cy : cfg.cy;
      const width = Number.isFinite(anchor.width) ? anchor.width : cfg.width;
      const height = Number.isFinite(anchor.height) ? anchor.height : cfg.height;
      const maskWidthMul = Number.isFinite(cfg.maskWidthMul) ? cfg.maskWidthMul : 1.0;
      const maskHeightMul = Number.isFinite(cfg.maskHeightMul) ? cfg.maskHeightMul : 1.0;
      const maskCyOffset = Number.isFinite(cfg.maskCyOffset) ? cfg.maskCyOffset : 0.0;
      const overlayH = this._textureHeight(this._mouthOverlay.texture, th);

      const localX = cx;
      const localY = cy - th / 2;
      const maskLocalY = localY + maskCyOffset;
      const source = this._mouthSourceAnchor || {};
      const sourceCx = Number.isFinite(source.cx)
        ? source.cx
        : (Number.isFinite(cfg.sourceCx) ? cfg.sourceCx : (Number.isFinite(cfg.cx) ? cfg.cx : 0));
      const sourceCy = Number.isFinite(source.cy)
        ? source.cy
        : (Number.isFinite(cfg.sourceCy) ? cfg.sourceCy : (Number.isFinite(cfg.cy) ? cfg.cy : 0));
      if (cfg.overlayAlign === "canvas") {
        this._mouthOverlay.x = 0;
        this._mouthOverlay.y = 0;
      } else {
        this._mouthOverlay.x = localX - sourceCx;
        this._mouthOverlay.y = localY - (sourceCy - overlayH / 2);
      }

      const wHalf = (Math.max(1, width) / 2) * 1.8 * maskWidthMul;
      const hHalf = (Math.max(1, height) / 2) * (1.0 + 1.5 * amplitude) * maskHeightMul;
      if (hHalf < 0.5) return;

      g.beginFill(0xFFFFFF, 1);
      g.drawEllipse(localX, maskLocalY, wHalf, hHalf);
      g.endFill();
    }

    _getMouthAnchor(cfg) {
      const track = Array.isArray(cfg.anchorTrack) ? cfg.anchorTrack : [];
      if (track.length > 0) {
        const rawIdx = Number.isFinite(this._activeFrameIdx) ? this._activeFrameIdx : this._frameIdx;
        const idx = Math.max(0, Math.min(track.length - 1, Math.round(rawIdx)));
        const anchor = track[idx];
        if (anchor && typeof anchor === "object") {
          return {
            cx: Number.isFinite(anchor.cx) ? anchor.cx : cfg.cx,
            cy: Number.isFinite(anchor.cy) ? anchor.cy : cfg.cy,
            width: Number.isFinite(anchor.width) ? anchor.width : cfg.width,
            height: Number.isFinite(anchor.height) ? anchor.height : cfg.height,
          };
        }
      }
      return cfg || {};
    }

    _startIdleTicker() {
      // Uses per-emotion frame intervals when available (SpriteForge), falls back to 150ms.
      let elapsed = 0;
      let lastEmotion = null;
      let silentGuardHit = 0;
      let tickCount = 0;
      app.ticker.add((delta) => {
        tickCount++;
        // A fading release overlay owns real time even while the frame loop is
        // held or idle animation is paused; it must never freeze on screen.
        this._advancePoseFade();
        if (tickCount % 180 === 1) {  // ~every 3s at 60fps
          console.log("[SpriteRenderer] ticker alive: tick=%d, iAE=%s, held=%s, tq=%d, emo=%s, fidx=%d, intv=%d, deltaMS=%d",
            tickCount, this._idleAnimationEnabled, this._held, this._transitionQueue.length,
            this._currentEmotion, this._frameIdx,
            this._frameIntervals[this._currentEmotion] || (this._clipConfigs[this._currentEmotion] && this._clipConfigs[this._currentEmotion].frameIntervalMs) || 150,
            Math.round(app.ticker.deltaMS));
        }

        if (!this._characterActive || !this._idleAnimationEnabled) { silentGuardHit++; return; }
        if (this._held) return;
        if (this._transitionQueue.length > 0) return;

        const frames = this._getEmotionFrames();
        if (!frames || frames.length === 0 || !(frames.some(Boolean) || this._hasReadyFrameVideo())) {
          silentGuardHit++;
          if (silentGuardHit === 60) {
            console.log("[SpriteRenderer] no frames for emotion: %s, keys: %s",
              this._currentEmotion, Object.keys(this._frames).join(','));
          }
          return;
        }
        silentGuardHit = 0;

        const emotion = this._currentEmotion;
        if (emotion !== lastEmotion) {
          elapsed = 0;
          lastEmotion = emotion;
        }
        const cfg = this._clipConfigs[emotion];
        const onceThenHold = cfg && cfg.loopMode === "once_then_hold";
        const mouthCfg = this._mouthConfigs[emotion];
        const interval = this._frameIntervals[emotion] || (cfg && cfg.frameIntervalMs) || 150;

        elapsed += Math.min(app.ticker.deltaMS, 100);
        if (elapsed < interval) return;
        const steps = this._textureSamplingEnabled
          ? Math.floor(elapsed / interval) : Math.min(4, Math.floor(elapsed / interval));
        elapsed -= steps * interval;

        let advanced = false;
        let crossedCycle = false;
        for (let i = 0; i < steps; i++) {
          if (onceThenHold && this._frameIdx >= frames.length - 1) {
            break;
          }

          const previousIdx = this._frameIdx;
          if (onceThenHold) {
            this._frameIdx = Math.min(this._frameIdx + 1, frames.length - 1);
          } else if (this._speaking && mouthCfg && frames.length > 1) {
            this._frameIdx = (this._frameIdx + 1) % frames.length;
          } else if (this._speaking && frames.length > 1) {
            this._frameIdx = (this._frameIdx % (frames.length - 1)) + 1;
          } else {
            this._frameIdx = (this._frameIdx + 1) % frames.length;
          }
          if (!onceThenHold && this._frameIdx <= previousIdx) crossedCycle = true;
          advanced = true;
        }

        if (!advanced) {
          return;
        }

        if (this._textureSamplingEnabled) this._sampleTimeMs = this._frameIdx * interval + elapsed;
        this._showFrame(this._frameIdx);
        if (onceThenHold && this._frameIdx >= frames.length - 1) {
          this._notifyCycleComplete(emotion);
        } else if (!onceThenHold && (this._textureSamplingEnabled ? crossedCycle : this._frameIdx === 0)) {
          if (this._textureSamplingEnabled) this._cycleCompletedForEmotion = "";
          this._notifyCycleComplete(emotion);
        } else {
          this._cycleCompletedForEmotion = "";
        }
        if (this._frameIdx === 0) {
          console.log("[SpriteRenderer] looping: emotion=%s frames=%d interval=%d",
            emotion, frames.length, interval);
        }
      });

      console.log("[SpriteRenderer] idle ticker started");
    }

    _notifyCycleComplete(emotion) {
      if (!this._cycleCompleteHandler) return;
      if (this._cycleCompletedForEmotion === emotion) return;
      this._cycleCompletedForEmotion = emotion;
      try {
        this._cycleCompleteHandler(emotion);
      } catch (e) {
        console.warn("[SpriteRenderer] cycle handler failed:", e);
      }
    }

    // ---- Pose release cross-fade ----

    // Dissolve the outgoing displayed frame over the first frames of the new
    // clip on a release hop only. The pose graph has no release clips
    // (pose -> idle jumps), so the renderer blends what is already on screen
    // instead of cutting; authored transitions take precedence when present.
    _beginPoseFade() {
      const texture = this.sprite.texture;
      this._endPoseFade();
      if (!this._poseFadeMs || !this._isTextureReady(texture)) return;
      // The outgoing frame leaves the displayed window as soon as the new
      // clip's first texture applies; pin or retain it for the fade window.
      const video = this._videoDisplay && this._videoDisplay.texture === texture
        ? this._videoDisplay.source : null;
      if (video) {
        try { video.retainDisplay(texture); }
        catch { return; }
      } else {
        const url = this._textureUrls.get(texture);
        if (!url) return;
        this._frameStore.replacePins("pose-fade", [url]);
      }
      const overlay = this._poseFadeSprite;
      overlay.texture = texture;
      overlay.x = this.sprite.x;
      overlay.y = this.sprite.y;
      overlay.scale.set(this.sprite.scale.x, this.sprite.scale.y);
      overlay.alpha = 1;
      overlay.visible = true;
      this._poseFade = { texture, video, elapsed: 0 };
    }

    _advancePoseFade() {
      const fade = this._poseFade;
      if (!fade) return;
      // The dissolve only means anything once the incoming frame is on
      // screen beneath it. While the sprite still shows the outgoing frame
      // the overlay is pixel-identical to what is under it, so the clock
      // waits — otherwise a frame that finishes decoding after the configured
      // duration surfaces as the hard cut the fade exists to hide.
      if (this.sprite.texture === fade.texture) return;
      fade.elapsed += Math.min(app.ticker.deltaMS, 100);
      const t = Math.min(1, fade.elapsed / this._poseFadeMs);
      this._poseFadeSprite.alpha = 1 - t * t * (3 - 2 * t);  // smoothstep fade-out
      if (t >= 1) this._endPoseFade();
    }

    _endPoseFade() {
      const fade = this._poseFade;
      if (!fade) return;
      this._poseFade = null;
      const overlay = this._poseFadeSprite;
      overlay.visible = false;
      overlay.alpha = 1;
      overlay.texture = PIXI.Texture.EMPTY;
      this._frameStore.replacePins("pose-fade", []);
      if (fade.video) {
        try { fade.video.releaseDisplay(fade.texture); }
        catch { /* the released clip may already be gone */ }
      }
    }

    _playTransition(frames, onDone) {
      this._transitionQueue = [...frames];
      this._frameStore.replacePins("transition-playing", frames.map(texture => this._textureUrls.get(texture)).filter(Boolean));
      let idx = 0;
      const step = () => {
        if (idx >= this._transitionQueue.length) {
          this._transitionQueue = [];
          this._frameStore.replacePins("transition-playing", []);
          onDone && onDone();
          return;
        }
        this._applyFrame(this._transitionQueue[idx++]);
        setTimeout(step, 50);  // 50 ms transition frame interval
      };
      step();
    }
  }

  // ---------------------------------------------------------------------------
  class SpriteForgeRuntime {
    constructor(sprite) {
      this.sprite = sprite;
      this.graph = { nodes: [], edges: [] };
      this.rootNodeId = null;
      this.currentNodeId = null;
      this.pendingExpression = null;
      this.forcedNodeId = null;
      this.speechActive = false;
      this.lastSpeechEndedAt = Date.now();
      this.activeSpeechIntent = null;
      this.transitionHoldActive = false;
      this.postSpeechTimer = null;
      this.postSpeechHoldActive = false;
      this.deferredPresentationIntent = null;
      // Only a completed entry can be played backwards from its last frame.
      this.poseEntry = null;
      this.reversing = null;
      this.labelToIds = {};
      this.nodesById = {};
      this.nodeDurations = {};
      this.cfg = {};
      this._graphSignature = "";
      this.intentAliases = {
        work: "thinking",
        working: "thinking",
        provider_work: "thinking",
        tool_call: "thinking",
        coding: "thinking",
      };
    }

    loadGraph(payload) {
      const signature = JSON.stringify(payload || {});
      if (this._graphSignature === signature && this.currentNodeId) {
        return;
      }
      this._graphSignature = signature;
      this.graph = payload.graph || { nodes: [], edges: [] };
      this.rootNodeId = payload.rootNodeId || null;
      this.nodeDurations = payload.durations || {};
      this.cfg = payload.config || {};
      this.lastSpeechEndedAt = this.speechActive ? null : Date.now();
      this.nodesById = {};
      this.labelToIds = {};
      for (const node of this.graph.nodes || []) {
        this.nodesById[node.id] = node;
        const label = node.label || "";
        if (!this.labelToIds[label]) this.labelToIds[label] = [];
        this.labelToIds[label].push(node.id);
        if (!this.rootNodeId && node.isRoot) this.rootNodeId = node.id;
      }
      if (!this.rootNodeId && this.graph.nodes && this.graph.nodes.length) {
        this.rootNodeId = this.graph.nodes[0].id;
      }
      if (this.rootNodeId) this._playNode(this.rootNodeId);
      this._prefetchGraphEntries();
      console.log("[SpriteForgeRuntime] graph loaded:", (this.graph.nodes || []).length, "nodes");
    }

    refreshResourcePolicy() {
      if (!this.currentNodeId) return;
      this._prefetchGraphEntries();
      this._prefetchNodeNeighborhood(this.currentNodeId);
    }

    _prefetchGraphEntries() {
      const video = this.sprite?._frameResourcePolicy?.mode === "video";
      const entries = new Set([
        ...(video ? [this._label(this.rootNodeId)] : []),
        this.cfg.defaultSpeakingTriggerLabel, this.cfg.closedEyeSpeakingTriggerLabel,
        ...Object.values(this.cfg.emotionEntryByIntent || {}),
        ...(this.cfg.thinkingEntryLabels || []), ...(this.cfg.seriousEntryLabels || []),
        ...Object.values(this.cfg.postSpeechEmotionLabelByIntent || {}),
      ]);
      for (const edge of this.graph.edges || []) {
        if (edge.from === this.rootNodeId && (video ? Number(edge.prob || 0) >= 0 : Number(edge.prob || 0) === 0)) {
          entries.add(this._label(edge.to));
        }
      }
      this._prefetchLabels(entries, video ? 95 : "warm", {
        reason: "graph-entries", ...(video ? { headMs: 50 } : {}),
      });
    }

    trigger(label, options = {}) {
      if (!label) return;
      label = this._normalizeTriggerLabel(label);
      const afterSpeech = options && options.presentation_handoff === "after_speech";
      if (afterSpeech && (this.speechActive || this.postSpeechHoldActive)) {
        this.deferredPresentationIntent = label;
        if (this.speechActive) {
          this.setSpeaking(false);
          if (!this.postSpeechHoldActive) {
            this.deferredPresentationIntent = null;
            this.trigger(label);
          }
        }
        return;
      }
      this.deferredPresentationIntent = null;
      this._prefetchForTrigger(label, "interactive");
      this._clearPostSpeechTimer();
      this.transitionHoldActive = false;
      const intent = this._emotionIntent(label);
      if (intent && this.speechActive) {
        this.activeSpeechIntent = intent;
        label = (this.cfg.emotionEntryByIntent || {})[intent] || label;
        this._prefetchForTrigger(label, "interactive");
      }
      this.pendingExpression = label;
      this.sprite.clearHold();
      this._advanceNow();
      console.log("[SpriteForgeRuntime] intent:", label);
    }

    release(options = {}) {
      // PresentationClaimSet only serializes the non-default handoff.
      const handoff = options?.presentation_handoff ??
        (options?.source === "character_presentation" ? "immediate" : null);
      if (handoff === "after_speech") {
        // The speech state machine owns its one-second closed-mouth hold and
        // emotion-specific exit.  A presentation claim ending must not erase
        // that release animation; it only cancels an obsolete deferred pose.
        this.deferredPresentationIntent = null;
        if (this.speechActive) this.setSpeaking(false);
        if (this.postSpeechHoldActive) {
          console.log("[SpriteForgeRuntime] presentation released after speech");
          return;
        }
        // If playback ended before a speaking performance was entered, there
        // is no historical hold to preserve.  Release the stale claim now.
      }
      // Only a normal, renderer-local pose release can still reverse here.
      // Speech completion runs through the post-speech timer instead.
      if (handoff || this.speechActive || this.postSpeechHoldActive) this.poseEntry = null;
      this._clearPostSpeechTimer();
      this.deferredPresentationIntent = null;
      this.pendingExpression = null;
      this.forcedNodeId = null;
      this._prefetchLabels([], "interactive", { reason: "trigger" });
      if (this.speechActive) this.lastSpeechEndedAt = Date.now();
      this.speechActive = false;
      this.activeSpeechIntent = null;
      this.transitionHoldActive = false;
      this.sprite.setSpeaking(false);
      this.sprite.clearHold();
      if (this.rootNodeId) this._releaseTo(this.rootNodeId);
      console.log("[SpriteForgeRuntime] released to root");
    }

    _normalizeTriggerLabel(label) {
      const raw = String(label || "").trim();
      const key = raw.toLowerCase();
      const normalized = (this.cfg.triggerAliases || {})[key] || this.intentAliases[key] || raw;
      // Backend routing is authoritative and randomizes once before fan-out.
      // This deterministic fallback keeps direct browser/dev calls from
      // becoming no-ops without allowing GUI and wallpaper to disagree.
      return (this.cfg.semanticTriggerDefaults || {})[String(normalized).toLowerCase()] || normalized;
    }

    setSpeaking(speaking) {
      speaking = !!speaking;
      if (speaking) {
        const already = this.speechActive;
        this.speechActive = true;
        this.lastSpeechEndedAt = null;
        this.sprite.setSpeaking(true);
        this._clearPostSpeechTimer();
        this.deferredPresentationIntent = null;

        const currentLabel = this._label(this.currentNodeId);
        if (this.transitionHoldActive && this._has("transitionHoldLabels", currentLabel)) {
          this.forcedNodeId = this._nextAutoNode(this.currentNodeId);
          this.transitionHoldActive = false;
          this.sprite.clearHold();
          this._advanceNow();
          return;
        }
        const pendingIntent = this._emotionIntent(this.pendingExpression || "");
        if (pendingIntent) {
          this.activeSpeechIntent = pendingIntent;
          this.pendingExpression = (this.cfg.emotionEntryByIntent || {})[pendingIntent] || this.pendingExpression;
          this._prefetchForTrigger(this.pendingExpression, "speaking");
          this._advanceNow();
          return;
        }
        if (!already && !this.pendingExpression && !this._has("speakingReleaseLabels", currentLabel)) {
          let trigger = this.cfg.defaultSpeakingTriggerLabel || "speaking_short";
          const eligible = this._has("closedEyeEligibleLabels", currentLabel);
          const closedEye = this.cfg.closedEyeSpeakingTriggerLabel || "closed_eye_trans";
          const chance = Number(this.cfg.closedEyeSpeakingChance || 0);
          if (eligible && this._nodeByLabel(closedEye) && Math.random() < chance) {
            trigger = closedEye;
          }
          this.activeSpeechIntent = null;
          this.pendingExpression = trigger;
          this._prefetchForTrigger(trigger, "speaking");
          this._advanceNow();
        }
        return;
      }

      if (!this.speechActive && this.postSpeechHoldActive) {
        this.sprite.setSpeaking(false);
        return;
      }

      const currentLabel = this._label(this.currentNodeId);
      if (this.speechActive) this.lastSpeechEndedAt = Date.now();
      this.speechActive = false;
      this.sprite.setSpeaking(false);
      const pendingLabel = this.pendingExpression || "";
      const currentIsPerformance = this._has("speakingReleaseLabels", currentLabel);
      const pendingIsPerformance = this._has("speakingReleaseLabels", pendingLabel);
      if (pendingIsPerformance) this.pendingExpression = null;
      if (currentIsPerformance || pendingIsPerformance) {
        const releaseLabel = currentIsPerformance ? currentLabel : pendingLabel;
        const releaseNodeId = this._postSpeechReleaseNode(releaseLabel || currentLabel) || this.rootNodeId;
        if (typeof this.sprite.holdClosedFrame === "function") this.sprite.holdClosedFrame();
        else this.sprite.holdFrame(null);
        this._clearPostSpeechTimer();
        this.postSpeechHoldActive = true;
        this.postSpeechTimer = setTimeout(() => {
          this.postSpeechTimer = null;
          this.postSpeechHoldActive = false;
          this.activeSpeechIntent = null;
          this.sprite.clearHold();
          const deferredIntent = this.deferredPresentationIntent;
          this.deferredPresentationIntent = null;
          if (deferredIntent) {
            this.trigger(deferredIntent);
            return;
          }
          if (releaseNodeId) this._releaseTo(releaseNodeId);
          if (releaseNodeId && releaseNodeId !== this.rootNodeId) {
            this._schedulePostSpeechReleaseAdvance(releaseNodeId);
          }
        }, Number(this.cfg.postSpeechHoldSec || 1.0) * 1000);
      }
    }

    onCycleComplete(label) {
      if (this.reversing && label === this.reversing.label) {
        const nodeId = this.reversing.nodeId;
        this.reversing = null;
        this._playNode(nodeId, { release: true });
        return;
      }
      if (label !== this._label(this.currentNodeId)) return;
      if (this.poseEntry?.nodeId === this.currentNodeId) this.poseEntry.completed = true;
      if (!this.speechActive && this._has("transitionHoldLabels", label)) {
        this.transitionHoldActive = true;
        this.sprite.holdFrame(-1);
        if (this.poseEntry) this._prefetchNodeNeighborhood(this.currentNodeId);
        return;
      }
      this._advanceNow();
    }

    _advanceNow() {
      if (this.forcedNodeId) {
        const nodeId = this.forcedNodeId;
        this.forcedNodeId = null;
        this._playNode(nodeId);
        return;
      }
      if (this.pendingExpression) {
        const label = this.pendingExpression;
        this.pendingExpression = null;
        const entry = this._findTriggerEntry(label);
        if (entry) {
          this._playNode(entry);
          return;
        }
        const target = this._nodeByLabel(label);
        if (target) {
          this._playNode(target.id);
          return;
        }
        console.warn("[SpriteForgeRuntime] no trigger entry for:", label);
      }
      const next = this._nextAutoNode(this.currentNodeId);
      if (next) this._playNode(next);
    }

    _playNode(nodeId, options) {
      if (!nodeId || !this.nodesById[nodeId]) return;
      this.reversing = null;
      // A routed exit ends the old pose even if its target is another performance node.
      this.poseEntry = options?.release ? null : this._entryForNode(nodeId);
      this.currentNodeId = nodeId;
      this.transitionHoldActive = false;
      this.sprite.clearHold();
      const label = this._label(nodeId);
      // { release: true } marks the post-speech/release return to standing —
      // the only hop allowed to cross-fade, and only where the graph has no
      // authored release clip for it.
      this.sprite.setEmotion(label, { release: options && options.release === true });
      this._prefetchNodeNeighborhood(nodeId);
    }

    // The entry clip that brought her from standing into the current pose: a
    // transition clip entered from a non-performance node. Another transition
    // (for example thinking -> serious) or a return to standing forgets it.
    _entryForNode(nodeId) {
      if (this.cfg.reverseEntryOnRelease !== true || nodeId === this.rootNodeId) return null;
      const to = this._label(nodeId);
      const edges = this.graph.edges || [];
      if (this._has("transitionHoldLabels", to)) {
        // A direct trigger can bypass the graph and name a pose-to-pose clip.
        const outsidePose = id => {
          const label = this._label(id);
          return label && !this._has("speakingReleaseLabels", label) && !this._has("transitionHoldLabels", label);
        };
        if (!outsidePose(this.currentNodeId) || !edges.some(e => e.to === nodeId && outsidePose(e.from))) return null;
        return { nodeId, completed: false };
      }
      const entry = this.poseEntry;
      if (!entry?.completed || !this._has("speakingReleaseLabels", to)) return null;
      // Only automatic successors of this entry belong to its pose. A manual
      // shortcut is not evidence that its destination shares the same pose.
      return edges.some(e => e.from === entry.nodeId && e.to === nodeId && Number(e.prob) > 0) ? entry : null;
    }

    // Use the same eligibility test for warming and playback. An authored
    // transition may have arrived since we planned the next clip.
    _reverseForRelease(nodeId) {
      if (!this.poseEntry?.completed || nodeId !== this.rootNodeId) return null;
      if (this.sprite.hasTransitionFrames?.(this._label(this.currentNodeId), this._label(nodeId))) return null;
      return this.sprite.reversedClipLabel?.(this._label(this.poseEntry.nodeId));
    }

    // Release hop. Returning to the root from a pose that was entered through a
    // transition clip plays that clip backwards first (when enabled and no
    // transition frames are registered for the pair); the remaining hop then
    // uses the ordinary release cross-fade.
    _releaseTo(nodeId) {
      const label = this._reverseForRelease(nodeId);
      if (!label) {
        this._playNode(nodeId, { release: true });
        return;
      }
      this.poseEntry = null;
      // She is logically back at the root: speech during the reversal starts
      // from standing, and any played node ends the reversal.
      this.currentNodeId = nodeId;
      this.transitionHoldActive = false;
      this.sprite.clearHold();
      this.reversing = { label, nodeId };
      this.sprite.setEmotion(label, { release: true });
      this._prefetchNodeNeighborhood(nodeId);
    }

    _label(nodeId) {
      const node = this.nodesById[nodeId || ""];
      return node ? (node.label || "") : "";
    }

    _nodeByLabel(label) {
      const ids = this.labelToIds[label] || [];
      return ids.length ? this.nodesById[ids[0]] : null;
    }

    _prefetchLabels(labels, priority, options = {}) {
      if (this.sprite && typeof this.sprite.prefetchLabels === "function") {
        this.sprite.prefetchLabels(Array.from(labels || []).filter(Boolean), priority, options);
      }
    }

    _labelsForNodeIds(ids) {
      const labels = new Set();
      for (const id of ids || []) {
        const label = this._label(id);
        if (label) labels.add(label);
      }
      return labels;
    }

    _prefetchForTrigger(targetLabel, priority) {
      const labels = new Set([targetLabel]);
      const targetIds = this._triggerTargetIds(targetLabel);
      for (const label of this._labelsForNodeIds(targetIds)) labels.add(label);
      const entry = this._findTriggerEntry(targetLabel);
      if (entry) {
        labels.add(this._label(entry));
        const next = this._nextAutoNode(entry);
        if (next) labels.add(this._label(next));
      }
      this._prefetchLabels(labels, priority, { reason: "trigger" });
    }

    _prefetchNodeNeighborhood(nodeId) {
      const video = this.sprite?._frameResourcePolicy?.mode === "video";
      const edges = (this.graph.edges || [])
        .filter((e) => e.from === nodeId && (video ? Number(e.prob || 0) >= 0 : Number(e.prob || 0) > 0));
      // Video reserves natural and manual first hops. Static compatibility
      // keeps its original natural-successor set and longer head horizons.
      // Neither policy executes a graph decision.
      const next = this._labelsForNodeIds(edges.map(edge => edge.to));
      // Speech can exit through a deterministic release route rather than an
      // edge. Protect that known head too; retaining the current cycle must
      // not evict the return pose. This lookup consumes no random decision.
      const label = this._label(nodeId);
      if (this._has("speakingReleaseLabels", label)) {
        const releaseNodeId = this._postSpeechReleaseNode(label);
        const release = this._label(releaseNodeId);
        if (release) next.add(release);
        const reverse = this._reverseForRelease(releaseNodeId);
        if (reverse) next.add(reverse);
      }
      // Reserve every possible first hop before spending the budget on one
      // branch's longer tail. The current window prepares the body on entry;
      // the sprite still preserves a video's required decoder-start head.
      this._prefetchLabels(next, video ? 95 : "interactive", {
        reason: "graph-next", ...(video ? { headMs: 50 } : {}),
      });
    }

    _has(name, label) {
      const arr = this.cfg[name] || [];
      return arr.indexOf(label) >= 0;
    }

    _addSet(out, name) {
      for (const item of this.cfg[name] || []) out.add(item);
    }

    _emotionIntent(label) {
      return (this.cfg.emotionIntentByLabel || {})[label] || null;
    }

    _triggerTargetIds(targetLabel) {
      const labels = new Set([targetLabel]);
      if (this._has("seriousSpeakingLabels", targetLabel) || this._has("seriousEntryLabels", targetLabel)) {
        this._addSet(labels, "seriousSpeakingLabels");
        this._addSet(labels, "seriousEntryLabels");
      } else if (this._has("defaultSpeakingLabels", targetLabel)) {
        this._addSet(labels, "defaultSpeakingLabels");
      } else if (this._has("closedEyeSpeakingLabels", targetLabel)) {
        this._addSet(labels, "closedEyeSpeakingLabels");
      } else if (
        this._has("thinkingSpeakingLabels", targetLabel) ||
        this._has("thinkingEntryLabels", targetLabel) ||
        this._has("seriousExitLabels", targetLabel)
      ) {
        this._addSet(labels, "thinkingSpeakingLabels");
        this._addSet(labels, "thinkingEntryLabels");
        this._addSet(labels, "seriousExitLabels");
      } else {
        const intent = this._emotionIntent(targetLabel);
        if (intent) {
          for (const [label, labelIntent] of Object.entries(this.cfg.emotionIntentByLabel || {})) {
            if (labelIntent === intent) labels.add(label);
          }
        }
      }

      const ids = new Set();
      for (const label of labels) {
        for (const id of this.labelToIds[label] || []) ids.add(id);
      }
      return ids;
    }

    _findTriggerEntry(targetLabel) {
      const targetIds = this._triggerTargetIds(targetLabel);
      const current = this._firstHopToAny(this.currentNodeId, targetIds);
      if (current) return current;
      return this._firstHopToAny(this.rootNodeId, targetIds);
    }

    _firstHopToAny(startId, targetIds) {
      if (!startId || !targetIds || targetIds.size === 0) return null;
      if (targetIds.has(startId)) return startId;

      const visited = new Set([startId]);
      const queue = [{ nodeId: startId, firstHop: null }];
      while (queue.length) {
        const item = queue.shift();
        const allowManual = item.nodeId === startId;
        const edges = (this.graph.edges || [])
          .filter((e) => e.from === item.nodeId && ((Number(e.prob || 0) > 0) || (allowManual && Number(e.prob || 0) === 0)))
          .sort((a, b) => {
            const at = targetIds.has(a.to) ? 0 : 1;
            const bt = targetIds.has(b.to) ? 0 : 1;
            if (at !== bt) return at - bt;
            const am = Number(a.prob || 0) === 0 ? 0 : 1;
            const bm = Number(b.prob || 0) === 0 ? 0 : 1;
            return am - bm;
          });
        for (const edge of edges) {
          const nextId = edge.to;
          const hop = item.firstHop || nextId;
          if (targetIds.has(nextId)) return hop;
          if (visited.has(nextId)) continue;
          visited.add(nextId);
          queue.push({ nodeId: nextId, firstHop: hop });
        }
      }
      return null;
    }

    _nextAutoNode(fromId) {
      const standbyAllowed = !this.speechActive && this.lastSpeechEndedAt !== null
        && Date.now() - this.lastSpeechEndedAt >= Number(this.cfg.idleStandbyDelaySec ?? 30) * 1000;
      // Gate only automatic side entry; explicit expression paths still use
      // the authored graph and speech can interrupt without waiting.
      const edges = (this.graph.edges || []).filter((e) => e.from === fromId && Number(e.prob || 0) > 0
        && (standbyAllowed || this._label(e.to) !== (this.cfg.idleStandbyEntryLabel || "trans_standby")));
      if (!edges.length) return fromId;
      const total = edges.reduce((sum, e) => sum + Number(e.prob || 0), 0);
      let r = Math.random() * total;
      for (const edge of edges) {
        r -= Number(edge.prob || 0);
        if (r <= 0) return edge.to;
      }
      return edges[edges.length - 1].to;
    }

    _postSpeechReleaseNode(currentLabel) {
      if (this._has("nonEmotionSpeakingLabels", currentLabel)) return this.rootNodeId;
      const intent = this._emotionIntent(currentLabel) || this.activeSpeechIntent;
      const targetLabel = (this.cfg.postSpeechEmotionLabelByIntent || {})[intent || ""];
      const target = targetLabel ? this._nodeByLabel(targetLabel) : null;
      return target ? target.id : this.rootNodeId;
    }

    _schedulePostSpeechReleaseAdvance(releaseNodeId) {
      const durationMs = this._nodeDurationMs(releaseNodeId);
      this.postSpeechTimer = setTimeout(() => {
        this.postSpeechTimer = null;
        if (this.speechActive || this.currentNodeId !== releaseNodeId) return;
        this.sprite.clearHold();
        const next = this._nextAutoNode(releaseNodeId);
        this._playNode(next && next !== releaseNodeId ? next : this.rootNodeId, { release: true });
      }, durationMs);
    }

    _nodeDurationMs(nodeId) {
      const durationSec = Number(this.nodeDurations[nodeId]);
      if (Number.isFinite(durationSec) && durationSec > 0) {
        return Math.max(40, durationSec * 1000);
      }
      const fallbackSec = Number(this.cfg.postSpeechEmotionHoldSec || 1.0);
      return Math.max(40, fallbackSec * 1000);
    }

    _clearPostSpeechTimer() {
      if (this.postSpeechTimer) {
        clearTimeout(this.postSpeechTimer);
        this.postSpeechTimer = null;
      }
      this.postSpeechHoldActive = false;
    }
  }

  // Character rendering adapters live at their owning SDK boundary.

  // ---------------------------------------------------------------------------
  // Subtitle overlay
  // ---------------------------------------------------------------------------
  class SubtitleOverlay {
    constructor(stage) {
      this.container = new PIXI.Container();
      stage.addChild(this.container);

      this._bg = new PIXI.Graphics();
      this.container.addChild(this._bg);

      this._text = new PIXI.Text("", {
        fontFamily: "Arial, sans-serif",
        fontSize: 16,
        fill: 0xffffff,
        wordWrap: true,
        wordWrapWidth: 400,
        align: "center",
        dropShadow: true,
        dropShadowDistance: 1,
      });
      this._text.anchor.set(0.5, 1);
      this.container.addChild(this._text);
      this.container.visible = false;
    }

    setText(text) {
      this._text.text = text;
      this.container.visible = !!text;
      this._redrawBg();
    }

    resize(w, h) {
      this._text.style.wordWrapWidth = w - 40;
      this._text.x = w / 2;
      this._text.y = h - 10;
      this._redrawBg();
    }

    _redrawBg() {
      const b = this._text.getBounds();
      this._bg.clear();
      if (!this.container.visible) return;
      this._bg.beginFill(0x000000, 0.5);
      this._bg.drawRoundedRect(b.x - 8, b.y - 6, b.width + 16, b.height + 12, 8);
      this._bg.endFill();
    }
  }

  // ---------------------------------------------------------------------------
  // RenderApp — top-level orchestrator exposed to Python
  // ---------------------------------------------------------------------------
  class RenderApp {
    constructor() {
      this.graphicsProfile = graphicsProfile;
      this._sprite = new SpriteRenderer(app.stage);
      this._modelAdapter = null;
      this._modelKind = "";
      this._modelContainer = new PIXI.Container();
      this._subtitle = new SubtitleOverlay(app.stage);
      this._spriteforgeRuntime = new SpriteForgeRuntime(this._sprite);
      this._sprite.setCycleCompleteHandler((label) => this._spriteforgeRuntime.onCycleComplete(label));
      this._mode = "sprite";
      this._currentIntent = null;
      this._speaking = false;
      this._mouth = 0;
      this._characterConfig = null;
      this._frameSourceConfig = null;
      this._frameSourceGeneration = 0;
      this._frameSourcePending = null;
      this._frameVideoPackage = null;
      this._frameSourceFailed = false;
      this._frameSourceStatus = { mode: "static", reason: "video_pack_missing", budgetMiB: 2048 };
      this._sprite._frameVideoFailureHandler = error => {
        const generation = this._frameSourceGeneration;
        // A synchronous decoder failure can happen during source registration.
        // Retire the completed registration atomically on the next microtask.
        Promise.resolve().then(() => {
          if (generation === this._frameSourceGeneration && this._frameSourceConfig?.candidate) {
            this._fallbackFrameVideo(error);
          }
        });
      };
      window.addEventListener("unload", () => {
        this._frameSourceGeneration++;
        this._frameSourceController?.abort();
      }, { once: true });

      // Initialize layers: sprite below, Live2D above, subtitles on top.
      app.stage.removeChildren();
      app.stage.addChild(this._sprite.container);
      app.stage.addChild(this._modelContainer);
      app.stage.addChild(this._subtitle.container);

      this._modelContainer.visible = false;

      // PixiJS' own resize event, fired after resizeTo applies, is more
      // reliable than window.resize. The callback w/h are physical pixels, so
      // use app.screen for logical pixels.
      app.renderer.on('resize', () => {
        const w = app.screen.width;
        const h = app.screen.height;
        this._sprite.resize(w, h);
        this._modelAdapter?.setViewport(this._characterViewport || null);
        this._subtitle.resize(w, h);
        this._sprite._showFrame(this._sprite._frameIdx);
      });

      // Force one recalculation after the first ticker frame, when the canvas
      // already has the correct size.
      app.ticker.addOnce(() => this._onResize());
    }

    // ---- Public API ----

    setEmotion(emotion) {
      if (this._mode === "sprite") this._sprite.setEmotion(emotion);
      else this._modelAdapter?.applyIntent(emotion);
    }

    setSpeaking(speaking) {
      this._speaking = speaking === true;
      if (!this._speaking) this._mouth = 0;
      if (this._mode === "sprite") {
        if (this._spriteforgeRuntime.currentNodeId) this._spriteforgeRuntime.setSpeaking(speaking);
        else this._sprite.setSpeaking(speaking);
      } else this._modelAdapter?.setSpeaking(this._speaking);
    }

    setMouth(value) {
      if (this._mode === "sprite") this._sprite.setMouth(value);
      else {
        this._mouth = this._speaking ? Math.max(0, Math.min(1, Number(value) || 0)) : 0;
        this._modelAdapter?.setMouth(this._mouth);
      }
    }

    configureCharacter(config) {
      if (this._characterConfig?.runtime_id === config.runtime_id &&
          Number(config.revision) < Number(this._characterConfig.revision)) return Promise.resolve();
      if (this._characterConfig && this._characterConfig.runtime_id !== config.runtime_id) {
        this._currentIntent = null;
        this._speaking = false;
        this._mouth = 0;
      }
      if (this._characterConfig && JSON.stringify(this._characterConfig) === JSON.stringify(config)) return this._modelAdapter?.pending;
      const selected = config.backend || "sprite";
      const changed = this._mode !== selected;
      this._characterConfig = config;
      this._mode = selected;
      this._mouth = 0;
      if (changed) {
        this._spriteforgeRuntime.release();
        this._sprite.setSpeaking(false);
        this._sprite.setMouth(0);
      }
      this._sprite.setActive(selected === "sprite");
      this._configureFrameSource(selected === "sprite" ? config.frame_source : null);
      this._sprite.container.visible = selected === "sprite";
      this._modelContainer.visible = selected !== "sprite";
      if (selected !== "sprite") {
        if (!this._modelAdapter || this._modelKind !== selected) {
          this._modelAdapter?.destroy();
          this._modelAdapter = window.createModelCharacter(
            selected, app, status => this._reportCharacterStatus(status));
          this._modelKind = selected;
          this._modelContainer.addChild(this._modelAdapter.container);
          this._modelAdapter.setViewport(this._characterViewport || null);
          this._modelAdapter.setPaused(document.hidden);
        }
        this._modelAdapter.applyIntent(this._currentIntent?.semantic_label || this._currentIntent?.label || "normal");
        const adapter = this._modelAdapter;
        return adapter.configure(config).then(() => {
          if (adapter === this._modelAdapter && this._mode !== "sprite" &&
              this._characterConfig.runtime_id === config.runtime_id &&
              this._characterConfig.revision === config.revision && adapter.state === "ready") {
            adapter.setSpeaking(this._speaking);
            adapter.setMouth(this._mouth);
          }
        });
      }
      this._modelAdapter?.unload();
      this._sprite.setSpeaking(this._speaking);
      this._reportCharacterStatus(this.getCharacterStatus());
      return Promise.resolve();
    }

    getCharacterStatus() {
      if (this._mode !== "sprite") return this._modelAdapter?.status();
      const config = this._characterConfig || {};
      return {
        surface: config.surface || "render", profile_id: config.profile_id || "",
        revision: config.revision || 0, runtime_id: config.runtime_id || "", state: "ready",
        diagnostic: { frame_source: { ...this._frameSourceStatus } },
      };
    }

    _applyFrameSourcePolicy(mode, reason, error = null) {
      const budgetMiB = this._frameSourceConfig?.budgetMiB || (mode === "video" ? 384 : 2048);
      this._sprite._frameResourcePolicy = { mode, budgetMiB };
      this._sprite._frameStore.setBudgetBytes(budgetMiB * 1048576);
      const gc = app.renderer.textureGC;
      gc.maxIdle = mode === "video" ? 60 : 3600;
      gc.checkCountMax = mode === "video" ? 30 : 600;
      this._spriteforgeRuntime.refreshResourcePolicy();
      this._frameSourceStatus = { requested: this._frameSourceConfig?.requested || "auto", mode,
        budgetMiB, reason, gcMaxIdle: gc.maxIdle, gcCheckCountMax: gc.checkCountMax,
        ...(error ? { error: String(error.message || error) } : {}) };
      if (this._mode === "sprite") this._reportCharacterStatus(this.getCharacterStatus());
    }

    _configureFrameSource(config) {
      const next = config || null;
      if (JSON.stringify(next) === JSON.stringify(this._frameSourceConfig)) return;
      this._frameSourceController?.abort();
      this._frameSourceGeneration++;
      this._frameVideoPackage?.disable();
      this._frameVideoPackage = null;
      this._frameSourcePending = null;
      this._frameSourceFailed = false;
      this._frameSourceConfig = next;
      this._applyFrameSourcePolicy("static", next?.candidate ? "checking_video" : next?.reason || "video_pack_missing");
      this._startFrameVideo();
    }

    _fallbackFrameVideo(error) {
      this._frameSourceFailed = true;
      this._frameVideoPackage?.disable();
      this._frameVideoPackage = null;
      this._applyFrameSourcePolicy("static", "video_unavailable", error);
    }

    _startFrameVideo() {
      const config = this._frameSourceConfig;
      if (this._mode !== "sprite" || !config?.candidate || this._frameSourceFailed
          || !this._spriteforgeRuntime.currentNodeId || this._frameSourcePending || this._frameVideoPackage) return;
      const generation = this._frameSourceGeneration;
      const controller = this._frameSourceController = new AbortController();
      this._frameSourcePending = this._loadFrameVideoSources(config, controller.signal).then(installed => {
        if (generation !== this._frameSourceGeneration) { installed.disable(); return; }
        this._frameVideoPackage = installed;
        if (this._frameSourceFailed) { this._fallbackFrameVideo(new Error("Decoder startup failed")); return; }
        this._applyFrameSourcePolicy("video", "video_ready");
      }).catch(error => {
        if (generation === this._frameSourceGeneration && !controller.signal.aborted) this._fallbackFrameVideo(error);
      }).finally(() => {
        if (generation === this._frameSourceGeneration) this._frameSourcePending = null;
      });
    }

    async _loadFrameVideoSources(config, signal) {
      const url = new URL("./frame_video/hybrid_source.mjs", window.location.href);
      const module = await import(url.href);
      signal.throwIfAborted();
      return module.installHybridSources(this._sprite, app.renderer, PIXI,
        config.candidate.baseUrl, config.candidate.pack, { bundle: true, verifySupport: true, signal });
    }

    _reportCharacterStatus(status) {
      if (window.parent !== window) {
        window.parent.postMessage({ type: "amadeus.character.status", status }, "*");
      }
      window.dispatchEvent(new CustomEvent("amadeus-character-status", { detail: status }));
    }

    setSubtitle(text) {
      this._subtitle.setText(text);
    }

    loadSpriteFrames(emotion, urls) {
      this._sprite.loadFrames(emotion, urls);
    }

    loadTransitionFrames(fromEmotion, toEmotion, urls) {
      this._sprite.loadTransitionFrames(fromEmotion, toEmotion, urls);
    }

    setIdleAnimation(enabled) {
      this._sprite.setIdleAnimation(enabled);
    }

    setIdleFrameIntervalMs(emotion, intervalMs) {
      this._sprite.setIdleFrameIntervalMs(emotion, intervalMs);
    }

    setSpriteClipConfig(emotion, config) {
      this._sprite.setClipConfig(emotion, config);
    }

    loadMouthConfig(label, config) {
      this._sprite.loadMouthConfig(label, config);
    }

    loadSpriteForgeGraph(payload) {
      this._spriteforgeRuntime.loadGraph(payload || {});
      this._startFrameVideo();
    }

    triggerCharacterIntent(label, options = {}) {
      // A queued event resolved before a selection change belongs to that old
      // backend. Current semantic truth is replayed after the new config.
      if (options.backend && options.backend !== this._mode) return;
      this._currentIntent = { ...options, label };
      if (this._mode === "sprite") this._spriteforgeRuntime.trigger(label, options);
      else this._modelAdapter?.applyIntent(options.semantic_label || label);
    }

    releaseCharacter(options = {}) {
      this._currentIntent = null;
      if (this._mode === "sprite") this._spriteforgeRuntime.release(options);
      else this._modelAdapter?.release();
    }

    holdSpriteFrame(which) {
      this._sprite.holdFrame(which);
    }

    holdSpriteClosedFrame() {
      this._sprite.holdClosedFrame();
    }

    clearSpriteHold() {
      this._sprite.clearHold();
    }

    setCharacterViewportBounds(bounds) {
      this._characterViewport = bounds || null;
      this._sprite.setViewportBounds(bounds);
      this._modelAdapter?.setViewport(bounds);
    }

    setCharacterViewportMask(mask) {
      this._sprite.container.mask = mask || null;
      this._modelContainer.mask = mask || null;
    }

    getModelCharacterContainer() { return this._modelContainer; }

    getCharacterLayers() { return [this._sprite.container, this._modelContainer]; }

    getTextureStats() {
      return { ...this._sprite._frameStore.stats(), displayMiss: this._sprite._displayMisses };
    }

    getPixiApp() {
      return app;
    }

    setMode(mode) {
      const value = String(mode || "sprite").toLowerCase();
      if (["work", "working", "work_surface", "provider_work"].includes(value)) return;
      // The selected Host profile owns the backend. Legacy graph bootstrap
      // mode calls cannot override a selection or start loading a model.
      if (this._characterConfig || value !== "sprite") return;
      this._mode = "sprite";
      this._sprite.container.visible = true;
      this._modelContainer.visible = false;
    }

    // ---- Internals ----

    _onResize() {
      const w = app.screen.width;
      const h = app.screen.height;
      this._sprite.resize(w, h);
      this._modelAdapter?.setViewport(this._characterViewport || null);
      this._subtitle.resize(w, h);
      this._sprite._showFrame(this._sprite._frameIdx);
    }
  }

  // Mount the surface adapter for the existing Host bridge.
  window.renderApp = new RenderApp();
  console.log("[RenderEngine] renderer.js initialized");
  document.addEventListener("visibilitychange", () => window.renderApp._modelAdapter?.setPaused(document.hidden));
  window.addEventListener("unload", () => window.renderApp._modelAdapter?.destroy(), { once: true });

  // ---------------------------------------------------------------------------
  // Render bridge. Embedded GUI renderers reuse the authenticated parent
  // control-plane socket; standalone development retains the direct socket.
  // ---------------------------------------------------------------------------
  (function connectWs() {
    if (window.__DISABLE_RENDERER_WS__) {
      console.log("[RenderBridge] WebSocket disabled for this host");
      return;
    }

    function dispatchRenderEvent(method, params) {
      const app = window.renderApp;
      if (!app) return;
      const p = params || {};
      if (method === "render.emotion" || method === "render.sprite_frames") {
        console.log("[RenderBridge] recv: %s %s", method, JSON.stringify(p).slice(0, 120));
      }
      switch (method) {
        case "render.emotion":
          app.setEmotion(p.emotion);
          break;
        case "render.speaking":
          app.setSpeaking(p.speaking);
          break;
        case "render.mouth":
          app.setMouth(p.value);
          break;
        case "render.subtitle":
          app.setSubtitle(p.text || "");
          break;
        case "render.sprite_frames":
          app.loadSpriteFrames(p.emotion, p.urls || []);
          break;
        case "render.character_config":
          app.configureCharacter(p);
          break;
        case "render.mode":
          app.setMode(p.mode);
          break;
        case "render.idle_animation":
          app.setIdleAnimation(p.enabled);
          break;
        case "render.idle_frame_interval":
          app.setIdleFrameIntervalMs(p.emotion, p.intervalMs);
          break;
        case "render.sprite_clip_config":
          app.setSpriteClipConfig(p.emotion, p.config || {});
          break;
        case "render.mouth_config":
          app.loadMouthConfig(p.label, p.config || {});
          break;
        case "render.spriteforge_graph":
          app.loadSpriteForgeGraph(p);
          break;
        case "render.character_intent":
          app.triggerCharacterIntent(p.label, p);
          break;
        case "render.character_release":
          app.releaseCharacter(p);
          break;
        case "render.hold_frame":
          app.holdSpriteFrame(p.which);
          break;
        case "render.clear_hold":
          app.clearSpriteHold();
          break;
      }
    }

    if (window.parent !== window) {
      window.addEventListener("message", event => {
        if (event.source !== window.parent) return;
        const message = event.data;
        if (!message || message.type !== "amadeus.render.event") return;
        dispatchRenderEvent(String(message.method || ""), message.params || {});
      });
      console.log("[RenderBridge] using authenticated parent event channel");
      return;
    }

    // Read backend WS URL from query param, or default to port 17777
    const params = new URLSearchParams(window.location.search);
    const wsUrl = params.get("ws") || `ws://127.0.0.1:17777/ws`;

    let ws = null;
    let reconnectTimer = null;

    function doConnect() {
      if (ws && ws.readyState === WebSocket.OPEN) return;

      try {
        ws = new WebSocket(wsUrl);
      } catch (e) {
        console.warn("[RenderBridge] WebSocket connect failed:", e);
        scheduleReconnect();
        return;
      }

      ws.onopen = () => {
        console.log("[RenderBridge] connected to", wsUrl);
        if (reconnectTimer) { clearTimeout(reconnectTimer); reconnectTimer = null; }
        // Request a state replay from the server
        try { ws.send(JSON.stringify({method: "render.ready", params: {}})); } catch(e) {}
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          if (msg.type !== "evt") return;
          dispatchRenderEvent(msg.method, msg.params || {});
        } catch (e) {
          console.warn("[RenderBridge] message error:", e);
        }
      };

      ws.onclose = () => {
        console.log("[RenderBridge] disconnected");
        ws = null;
        scheduleReconnect();
      };

      ws.onerror = () => {
        ws = null;
        scheduleReconnect();
      };
    }

    function scheduleReconnect() {
      if (reconnectTimer) return;
      reconnectTimer = setTimeout(() => {
        reconnectTimer = null;
        doConnect();
      }, 2000);
    }

    doConnect();
  })();

})();
