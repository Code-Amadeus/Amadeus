(function () {
  "use strict";

  const params = new URLSearchParams(window.location.search || "");
  const windowsComposer = params.get("windowsComposer") === "1";
  const freeControls = params.get("freeControls") === "1";
  let initialCanvasPending = windowsComposer;
  const surface = window.createCrtCanvasSurface();
  const keyboardComposer = window.createWallpaperKeyboardComposer
    ? window.createWallpaperKeyboardComposer({ startCollapsed: windowsComposer, controls: windowsComposer })
    : null;
  let bridgePort = normalizePort(params.get("bridgePort"));
  let sliceBounds = null;
  let canvasBounds = null;
  let keyboardInputToggleBounds = null;
  let keyboardComposerBounds = null;
  let wallpaperImageSize = null;
  let eventSource = null;
  let shapeFrame = 0;
  let shapeFlushTimer = 0;
  let shapeRetryTimer = 0;

  function normalizePort(value) {
    const port = Number(value);
    return Number.isInteger(port) && port > 0 && port <= 65535 ? String(port) : "";
  }

  function bridgeEndpoint(path) {
    return "http://127.0.0.1:" + bridgePort + "/wallpaper/" + path;
  }

  function normalizeBounds(value) {
    if (!value || typeof value !== "object") return null;
    const bounds = {
      x: Number(value.x),
      y: Number(value.y),
      width: Number(value.width),
      height: Number(value.height),
    };
    return Object.values(bounds).every(Number.isFinite) && bounds.width > 0 && bounds.height > 0
      ? bounds
      : null;
  }

  function projectToSlice(bounds) {
    if (!bounds) return null;
    if (freeControls) {
      // The transparent window spans the whole display while the wallpaper art
      // covers it like a desktop "fill": reproduce the scene's
      // aspect-preserving cover transform so normalized art coordinates land
      // where the artwork actually paints them.
      const image = wallpaperImageSize || [window.innerWidth, window.innerHeight];
      const scale = Math.max(window.innerWidth / image[0], window.innerHeight / image[1]);
      const offsetX = (window.innerWidth - image[0] * scale) / 2;
      const offsetY = (window.innerHeight - image[1] * scale) / 2;
      return {
        x: offsetX + bounds.x * image[0] * scale,
        y: offsetY + bounds.y * image[1] * scale,
        width: bounds.width * image[0] * scale,
        height: bounds.height * image[1] * scale,
      };
    }
    if (!sliceBounds || !sliceBounds.width || !sliceBounds.height) return null;
    return {
      x: (bounds.x - sliceBounds.x) / sliceBounds.width * window.innerWidth,
      y: (bounds.y - sliceBounds.y) / sliceBounds.height * window.innerHeight,
      width: bounds.width / sliceBounds.width * window.innerWidth,
      height: bounds.height / sliceBounds.height * window.innerHeight,
    };
  }

  function layoutSurface() {
    const canvas = projectToSlice(canvasBounds);
    if (canvas) surface.layout(canvas);
    const toggle = projectToSlice(keyboardInputToggleBounds);
    const composer = projectToSlice(keyboardComposerBounds);
    if (keyboardComposer && toggle && composer) keyboardComposer.layout(toggle, composer);
    applyControlPositions();
    scheduleShapeUpdate();
  }

  function applyCall(call) {
    if (!call || typeof call !== "object") return;
    if (call.method === "setCanvas") {
      const payload = (call.args && call.args[0]) || {};
      surface.setPayload(initialCanvasPending ? { ...payload, expanded: false } : payload);
      initialCanvasPending = false;
      scheduleShapeUpdate();
    } else if (call.method === "toggleCanvas") {
      surface.toggle();
      scheduleShapeUpdate();
    } else if (call.method === "setCanvasPresentation") {
      surface.setPresentation((call.args && call.args[0]) || {});
      scheduleShapeUpdate();
    } else if (call.method === "composerEvent") {
      if (keyboardComposer) keyboardComposer.onEvent((call.args && call.args[0]) || {});
    } else if (call.method === "setAttention") {
      surface.setAttention((call.args && call.args[0]) || {});
      scheduleShapeUpdate();
    }
  }

  // --- Optional draggable Work controls (freeControls=1) -------------------
  // The Work status button and the task card keep their authored positions by
  // default. With freeControls the slice window spans the display and each
  // control can be dragged anywhere on it; positions persist as normalized
  // window coordinates through the main process (the 127.0.0.1:<assetPort>
  // origin changes every run, so localStorage cannot hold them), and a
  // right-click restores the authored position.

  const DRAG_THRESHOLD_PX = 5;
  const EDGE_MARGIN_PX = 24;
  const CARD_HANDLE_SELECTOR = ".crt-canvas-semantic-header";
  const CONTROL_SELECTORS = {
    status: ".crt-canvas-surface-status",
    card: ".crt-canvas-surface-card",
  };
  let savedControlPositions = {};
  let suppressClickOn = null;
  let draggingControl = null;

  function controlRoot() {
    return document.querySelector(".crt-canvas-surface");
  }

  function loadControlPositions() {
    const bridge = window.amadeus;
    if (!bridge || typeof bridge.getControlPositions !== "function") return;
    bridge.getControlPositions().then(saved => {
      const positions = {};
      for (const key of Object.keys(CONTROL_SELECTORS)) {
        const pos = saved && saved[key];
        const x = pos && Number(pos.x);
        const y = pos && Number(pos.y);
        if (Number.isFinite(x) && Number.isFinite(y)) positions[key] = { x, y };
      }
      savedControlPositions = positions;
      applyControlPositions();
    }).catch(() => { /* unreadable storage starts clean */ });
  }

  function persistControlPositions() {
    const bridge = window.amadeus;
    if (!bridge || typeof bridge.setControlPositions !== "function") return;
    bridge.setControlPositions(savedControlPositions)
      .catch(() => { /* a dropped save still leaves dragging functional */ });
  }

  loadControlPositions();

  // Controls stay absolutely positioned inside the surface root so their
  // stylesheet sizes keep working; pinning only replaces their left/top with
  // pixel offsets converted from window coordinates.
  function pinAt(element, clientX, clientY, rootRect) {
    element.style.left = Math.round(clientX - rootRect.left) + "px";
    element.style.top = Math.round(clientY - rootRect.top) + "px";
    element.style.right = "auto";
  }

  function pinWithinDragBounds(key, element, clientX, clientY, rootRect) {
    const rect = element.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const handle = key === "card" ? element.querySelector(CARD_HANDLE_SELECTOR) : null;
    const grip = handle ? handle.getBoundingClientRect() : rect;
    const margin = Math.min(EDGE_MARGIN_PX, Math.max(8, Math.min(grip.width, grip.height) / 2));
    const offsetX = grip.left - rect.left;
    const offsetY = grip.top - rect.top;
    const left = Math.min(Math.max(clientX, margin - grip.width - offsetX), window.innerWidth - margin - offsetX);
    const top = Math.min(Math.max(clientY, margin - grip.height - offsetY), window.innerHeight - margin - offsetY);
    pinAt(element, left, top, rootRect);
  }

  function applyControlPositions() {
    if (!freeControls) return;
    const root = controlRoot();
    if (!root) return;
    const rootRect = root.getBoundingClientRect();
    for (const key of Object.keys(CONTROL_SELECTORS)) {
      const pos = savedControlPositions[key];
      const element = pos && document.querySelector(CONTROL_SELECTORS[key]);
      if (!element || element === draggingControl) continue;
      pinWithinDragBounds(key, element, pos.x * window.innerWidth, pos.y * window.innerHeight, rootRect);
    }
  }

  function rememberControlPosition(key, element) {
    const rect = element.getBoundingClientRect();
    if (!window.innerWidth || !window.innerHeight) return;
    savedControlPositions[key] = {
      x: Math.min(Math.max(rect.left / window.innerWidth, -1), 1),
      y: Math.min(Math.max(rect.top / window.innerHeight, -1), 1),
    };
    persistControlPositions();
  }

  function resetControlPosition(key, element) {
    delete savedControlPositions[key];
    persistControlPositions();
    element.style.left = "";
    element.style.top = "";
    element.style.right = "";
    scheduleShapeUpdate();
  }

  function beginControlDrag(element) {
    const root = controlRoot();
    const rect = element.getBoundingClientRect();
    const rootRect = root ? root.getBoundingClientRect() : { left: 0, top: 0 };
    pinAt(element, rect.left, rect.top, rootRect);
    return { left: rect.left, top: rect.top, rootRect };
  }

  // The click that ends a drag must not toggle the control. The flag is read
  // by a single document capture listener; a cancelled drag may never produce
  // the click, so the flag clears itself on the next task.
  function suppressResultClick(element) {
    suppressClickOn = element;
    window.setTimeout(() => {
      if (suppressClickOn === element) suppressClickOn = null;
    }, 0);
  }

  function attachControlDrag(key, element, handlePredicate) {
    if (!element) return;
    element.addEventListener("pointerdown", (event) => {
      if (event.button !== 0) return;
      if (handlePredicate && !handlePredicate(event)) return;
      const startX = event.clientX;
      const startY = event.clientY;
      let pin = null;
      const onMove = (move) => {
        if (pin === null
          && Math.hypot(move.clientX - startX, move.clientY - startY) < DRAG_THRESHOLD_PX) return;
        if (pin === null) {
          draggingControl = element;
          pin = beginControlDrag(element);
        }
        pinWithinDragBounds(key, element, pin.left + move.clientX - startX, pin.top + move.clientY - startY, pin.rootRect);
        scheduleShapeUpdate();
      };
      const onDone = () => {
        window.removeEventListener("pointermove", onMove, true);
        window.removeEventListener("pointerup", onDone, true);
        window.removeEventListener("pointercancel", onDone, true);
        if (pin === null) return;
        draggingControl = null;
        rememberControlPosition(key, element);
        suppressResultClick(element);
      };
      window.addEventListener("pointermove", onMove, true);
      window.addEventListener("pointerup", onDone, true);
      window.addEventListener("pointercancel", onDone, true);
    });
    element.addEventListener("contextmenu", (event) => {
      if (handlePredicate && !handlePredicate(event)) return;
      event.preventDefault();
      resetControlPosition(key, element);
    });
  }

  function enableDraggableControls() {
    const root = controlRoot();
    // Let pinned controls leave the authored surface rect; the card clips its
    // own content, so unclipping the root exposes nothing extra.
    if (root) root.style.overflow = "visible";
    const status = document.querySelector(CONTROL_SELECTORS.status);
    const card = document.querySelector(CONTROL_SELECTORS.card);
    attachControlDrag("status", status);
    attachControlDrag("card", card, (event) => (
      event.target
      && typeof event.target.closest === "function"
      && Boolean(event.target.closest(CARD_HANDLE_SELECTOR))
    ));
    if (typeof ResizeObserver === "function") {
      const observer = new ResizeObserver(() => {
        applyControlPositions();
        scheduleShapeUpdate();
      });
      if (status) observer.observe(status);
      if (card) observer.observe(card);
    }
    document.addEventListener("click", (event) => {
      if (!suppressClickOn) return;
      const element = suppressClickOn;
      suppressClickOn = null;
      if (element.contains(event.target)) {
        event.preventDefault();
        event.stopPropagation();
      }
    }, true);
  }

  // -------------------------------------------------------------------------

  function visibleInteractiveRects() {
    const targets = [
      { selector: ".crt-canvas-surface-dot", padding: 10 },
      { selector: ".crt-canvas-surface-status", padding: 10 },
      { selector: ".crt-canvas-surface-card", padding: 52 },
      { selector: "#wallpaper-keyboard-toggle:not([hidden])", padding: 4 },
      { selector: "#wallpaper-keyboard-composer:not([hidden])", padding: 4 },
      { selector: ".composer-window-picker:not([hidden])", padding: 4 },
    ];
    return targets.flatMap(({ selector, padding }) => (
      Array.from(document.querySelectorAll(selector)).map((element) => ({ element, padding }))
    )).map(({ element, padding }) => {
      const style = window.getComputedStyle(element);
      const rect = element.getBoundingClientRect();
      if (
        style.display === "none"
        || style.visibility === "hidden"
        || style.pointerEvents === "none"
        || rect.width <= 0
        || rect.height <= 0
      ) return null;
      const left = Math.max(0, Math.floor(rect.left - padding));
      const top = Math.max(0, Math.floor(rect.top - padding));
      const right = Math.min(window.innerWidth, Math.ceil(rect.right + padding));
      const bottom = Math.min(window.innerHeight, Math.ceil(rect.bottom + padding));
      return { x: left, y: top, width: right - left, height: bottom - top };
    }).filter((rect) => rect && rect.width > 0 && rect.height > 0);
  }

  function flushShapeUpdate() {
    if (shapeFrame) window.cancelAnimationFrame(shapeFrame);
    if (shapeFlushTimer) window.clearTimeout(shapeFlushTimer);
    shapeFrame = 0;
    shapeFlushTimer = 0;
    const api = window.amadeus;
    if (!api || typeof api.setElectronSliceShape !== "function") return;
    Promise.resolve(api.setElectronSliceShape(visibleInteractiveRects())).then((accepted) => {
      if (accepted === true || shapeRetryTimer) return;
      shapeRetryTimer = window.setTimeout(() => {
        shapeRetryTimer = 0;
        scheduleShapeUpdate();
      }, 250);
    }, () => {
      if (shapeRetryTimer) return;
      shapeRetryTimer = window.setTimeout(() => {
        shapeRetryTimer = 0;
        scheduleShapeUpdate();
      }, 250);
    });
  }

  function scheduleShapeUpdate() {
    if (shapeFrame || shapeFlushTimer) return;
    shapeFrame = window.requestAnimationFrame(flushShapeUpdate);
    // Chromium may suspend rAF while a transparent BrowserWindow is hidden.
    // The timeout breaks the readiness deadlock without polling after commit.
    shapeFlushTimer = window.setTimeout(flushShapeUpdate, 50);
  }

  async function resolveBridge() {
    const response = await fetch(window.location.origin + "/wallpaper/bridge-info", { cache: "no-store" });
    if (!response.ok) throw new Error("bridge discovery failed: HTTP " + response.status);
    const info = await response.json();
    bridgePort = normalizePort(info.bridgePort) || bridgePort;
    if (!bridgePort) throw new Error("wallpaper bridge is unavailable");
    sliceBounds = normalizeBounds(info.sliceBounds);
    canvasBounds = normalizeBounds(info.canvasBounds);
    keyboardInputToggleBounds = normalizeBounds(info.keyboardInputToggleBounds);
    keyboardComposerBounds = normalizeBounds(info.keyboardComposerBounds);
    wallpaperImageSize = normalizeImageSize(info.wallpaperImageSize);
    function normalizeImageSize(value) {
      if (!Array.isArray(value) || value.length < 2) return null;
      const width = Number(value[0]);
      const height = Number(value[1]);
      return Number.isFinite(width) && Number.isFinite(height) && width > 0 && height > 0
        ? [width, height]
        : null;
    }
    window.__amadeusBridgePort = bridgePort;
    window.__amadeusBridgeToken = String(info.bridgeToken || "");
    if (keyboardComposer) keyboardComposer.configure(bridgePort, window.__amadeusBridgeToken);
    layoutSurface();
  }

  function connectCanvasEvents() {
    if (eventSource) eventSource.close();
    eventSource = new EventSource(bridgeEndpoint("canvas-events"));
    eventSource.onerror = () => { window.__amadeusBridgeToken = ""; };
    eventSource.onopen = async () => {
      // A reopened backend may have a new action credential at the same port.
      if (!window.__amadeusBridgeToken) {
        try { await resolveBridge(); }
        catch (error) { console.warn("[ElectronSlice] bridge rediscovery failed", error); }
      }
    };
    eventSource.onmessage = (event) => {
      try {
        applyCall(JSON.parse(event.data));
      } catch (error) {
        console.warn("[ElectronSlice] ignored malformed canvas event", error);
      }
    };
  }

  async function start() {
    if (freeControls) enableDraggableControls();
    layoutSurface();
    const root = document.body;
    if (root) {
      new MutationObserver(scheduleShapeUpdate).observe(root, {
        attributes: true,
        childList: true,
        subtree: true,
      });
      if (typeof ResizeObserver === "function") {
        new ResizeObserver(scheduleShapeUpdate).observe(root);
      }
    }
    window.addEventListener("resize", layoutSurface, { passive: true });
    await resolveBridge();
    // The subscription starts with current Canvas state, including reconnects.
    connectCanvasEvents();
    scheduleShapeUpdate();
  }

  start().catch((error) => {
    console.error("[ElectronSlice] startup failed", error);
    window.setTimeout(() => window.location.reload(), 2000);
  });
})();
