// Num Rush — BUILD_19: one stage, scaled to fit. Loaded after config.js and before game.js.
// Everything in the game is laid out inside #nrStage, STAGE_H units tall and between STAGE_MIN_W and STAGE_MAX_W wide.
// This file owns: the fit (scale, centring, safe areas), the legibility and touch floors, the rotate screen, touch mode,
// gesture blocking, fullscreen, the name-entry keyboard rule, pause-on-hide, and the stage-unit helpers game.js uses.
(function () {
  'use strict';
  const C = window.CONFIG;
  const D = C.display;
  const T = C.text.display;
  const root = document.documentElement;
  const vp = document.getElementById('nrViewport');
  const st = document.getElementById('nrStage');
  const insetProbe = document.getElementById('nrInsets');
  const rotateEl = document.getElementById('nrRotate');
  let infoEl = null; // dev tools's stage-info overlay: created on demand, removed when dev tools is locked
  const loadingEl = document.getElementById('nrLoading');
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  const Stage = {
    W: D.STAGE_MIN_W, H: D.STAGE_H, scale: 1, ox: 0, oy: 0,
    vw: 0, vh: 0,
    insets: { l: 0, r: 0, t: 0, b: 0 },
    wc: 'normal',
    touch: false,          // a touch device, or force touch mode
    force: false,          // dev tools: treat the mouse as touch
    rotated: false,        // the rotate screen is showing
    held: new Set(),       // reasons the game is on hold ('rotate', 'hidden')
    fits: 0,
    el: st,
  };

  // ---------- Coordinates: screen pixels <-> stage units ----------
  Stage.pt = (e) => ({ x: (e.clientX - Stage.ox) / Stage.scale, y: (e.clientY - Stage.oy) / Stage.scale });
  Stage.toScreen = (x, y) => ({ x: x * Stage.scale + Stage.ox, y: y * Stage.scale + Stage.oy });
  Stage.rect = (el) => {
    const r = el.getBoundingClientRect();
    const s = Stage.scale;
    const left = (r.left - Stage.ox) / s;
    const top = (r.top - Stage.oy) / s;
    const width = r.width / s;
    const height = r.height / s;
    return { left, top, width, height, right: left + width, bottom: top + height, x: left, y: top };
  };
  Element.prototype.stageRect = function () { return Stage.rect(this); };

  // ---------- Insets ----------
  function readInsets() {
    const dbg = D.SAFE_AREA_DEBUG;
    const o = Stage.debugInsets || dbg;
    if (o && (o.left || o.right || o.top || o.bottom)) return { l: o.left || 0, r: o.right || 0, t: o.top || 0, b: o.bottom || 0 };
    const cs = getComputedStyle(insetProbe);
    return { l: parseFloat(cs.paddingLeft) || 0, r: parseFloat(cs.paddingRight) || 0, t: parseFloat(cs.paddingTop) || 0, b: parseFloat(cs.paddingBottom) || 0 };
  }

  // ---------- Touch mode ----------
  // A phone or tablet, even when an embedded window does not report a coarse pointer: any coarse pointer with no hover-capable one,
  // or a touch screen on a mobile or iPad user agent.
  function isTouchDevice() {
    const mm = (q) => !!(window.matchMedia && window.matchMedia(q).matches);
    if (mm('(pointer: coarse)')) return true;
    if (mm('(any-pointer: coarse)') && !mm('(any-hover: hover)')) return true;
    const ua = navigator.userAgent || '';
    const touchPoints = navigator.maxTouchPoints || 0;
    if (touchPoints > 0 && /Android|iPhone|iPad|iPod|Mobile/i.test(ua)) return true;
    return touchPoints > 1 && /Macintosh/i.test(ua); // iPadOS reports a Mac
  }
  Stage.standalone = !!((window.matchMedia && window.matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches) || navigator.standalone);
  function detectTouch() {
    Stage.touch = !!(isTouchDevice() || Stage.force);
    root.classList.toggle('touch-mode', Stage.touch);
  }
  Stage.setForceTouch = (on) => { Stage.force = !!on; detectTouch(); applyHold(); fit(true); updateInfo(); };
  // Is this pointer event a finger or a pen (or the mouse in force touch mode)?
  Stage.isTouchEvent = (e) => Stage.force || (e && e.pointerType && e.pointerType !== 'mouse');

  // ---------- The fit ----------
  let inputFocused = false;
  function viewportSize() {
    const v = window.visualViewport;
    return { w: Math.round(v && v.width ? v.width : window.innerWidth), h: Math.round(v && v.height ? v.height : window.innerHeight) };
  }
  function fit(force) {
    if (inputFocused && !force) return;                    // the on-screen keyboard resizes the viewport: ignore it while typing
    const { w, h } = viewportSize();
    const ins = readInsets();
    const aw = Math.max(1, w - ins.l - ins.r);
    const ah = Math.max(1, h - ins.t - ins.b);
    const sw = clamp((aw / ah) * D.STAGE_H, D.STAGE_MIN_W, D.STAGE_MAX_W);
    const scale = Math.min(aw / sw, ah / D.STAGE_H);
    const ox = ins.l + (aw - sw * scale) / 2;
    const oy = ins.t + (ah - D.STAGE_H * scale) / 2;
    Object.assign(Stage, { W: sw, H: D.STAGE_H, scale, ox, oy, vw: w, vh: h, insets: ins });
    Stage.wc = sw < D.WIDTH_CLASS_NARROW_BELOW ? 'narrow' : sw > D.WIDTH_CLASS_WIDE_ABOVE ? 'wide' : 'normal';
    st.style.width = sw + 'px';
    st.style.height = D.STAGE_H + 'px';
    st.style.transform = `translate(${ox}px, ${oy}px) scale(${scale})`;
    const s = st.style;
    s.setProperty('--sw', sw / 100 + 'px');                   // 1% of the stage width, replaces vw
    s.setProperty('--stage-w', sw + 'px');
    s.setProperty('--stage-h', D.STAGE_H + 'px');
    s.setProperty('--scale', String(scale));
    const tf = Math.max(D.MIN_TEXT_PX / scale, D.DESIGN_MIN_TEXT_UNITS);   // the text floor in stage units: 11 physical px, and never under the design minimum
    Stage.tf = tf;
    s.setProperty('--tf', tf + 'px');
    Stage.tfr = C.receipt.TEXT_PX / scale; Stage.tfs = C.receipt.SMALL_PX / scale;   // BUILD_35 A: the result popups' and the end screen's floors (14 px, small lines 12 px) in stage units
    s.setProperty('--tfr', Stage.tfr + 'px'); s.setProperty('--tfs', Stage.tfs + 'px');
    s.setProperty('--tt', D.MIN_TOUCH_PX / scale + 'px');    // the touch floor, in stage units
    root.setAttribute('data-wc', Stage.wc);
    root.classList.toggle('compact', scale < D.COMPACT_BELOW_SCALE - 1e-6);
    const g = D.GAP_BY_CLASS[Stage.wc];
    s.setProperty('--wc-pad', g.pad + 'px');
    s.setProperty('--wc-gap', g.gap + 'px');
    s.setProperty('--wc-hand', String(g.hand));
    root.style.setProperty('--sw', sw / 100 + 'px');
    root.style.setProperty('--tf', tf + 'px');
    root.style.setProperty('--tfr', Stage.tfr + 'px'); root.style.setProperty('--tfs', Stage.tfs + 'px');
    root.style.setProperty('--tt', D.MIN_TOUCH_PX / scale + 'px');
    Stage.fits++;
    cancelDrag();
    detectTouch();
    checkRotate(w, h);
    window.dispatchEvent(new CustomEvent('nr:fit'));
    scheduleTargets();
    updateInfo();
  }
  let fitQueued = false;
  function queueFit() {
    fit();                                                    // synchronously, so the next frame is already right
    if (!fitQueued) { fitQueued = true; requestAnimationFrame(() => { fitQueued = false; fit(); }); }   // and once more after the browser settles
  }
  Stage.fit = fit;
  window.addEventListener('resize', queueFit);
  window.addEventListener('orientationchange', queueFit);
  if (window.visualViewport) window.visualViewport.addEventListener('resize', queueFit);

  // A drag in progress is cancelled when the window changes (game.js registers its cancel here).
  let dragCancel = null;
  Stage.setDragCancel = (fn) => { dragCancel = fn; };
  function cancelDrag() { if (dragCancel) { try { dragCancel(); } catch (e) { /* the drag is gone either way */ } } }

  // ---------- Rotate screen and holds ----------
  function applyHold() {
    const on = Stage.held.size > 0;
    document.body.classList.toggle('host-hold', on);
    document.getAnimations().forEach((a) => {
      try {
        if (a.effect && a.effect.target && a.effect.target.closest && a.effect.target.closest('#nrRotate, #hintOverlay')) return; // these overlays keep fading and tipping
        if (on) { if (a.playState === 'running') { a.pause(); a._heldByStage = true; } }
        else if (a._heldByStage) { a._heldByStage = false; a.play(); }
      } catch (e) { /* finished */ }
    });
    window.dispatchEvent(new CustomEvent(on ? 'nr:hold' : 'nr:unhold', { detail: [...Stage.held] }));
  }
  Stage.hold = (why) => { if (!Stage.held.has(why)) { Stage.held.add(why); applyHold(); } };
  Stage.release = (why) => { if (Stage.held.delete(why)) applyHold(); };
  Stage.isHeld = () => Stage.held.size > 0;
  // BUILD_23 C1: the rotate screen shows only on a touch device in portrait, and only once portrait has lasted ROTATE_SHOW_DELAY_MS (a quick tilt never
  // flashes it). It fades in and out (ROTATE_FADE_MS). While it shows, the game is on hold (no timer, no input); when it goes, nothing has changed.
  let rotWant = false;
  let rotTimer = 0;
  let rotHide = 0;
  function showRotate(on) {
    if (on === Stage.rotated) return;
    Stage.rotated = on;
    clearTimeout(rotHide);
    document.body.classList.toggle('rotate-open', on);
    if (on) {
      rotateEl.classList.add('shown');
      void rotateEl.offsetWidth; // so the fade starts from 0
      rotateEl.classList.add('show');
      Stage.hold('rotate');
    } else {
      rotateEl.classList.remove('show');
      rotHide = setTimeout(() => rotateEl.classList.remove('shown'), D.ROTATE_FADE_MS + 30);
      Stage.release('rotate');
    }
  }
  function checkRotate(w, h) {
    const want = Stage.touch && h > w;
    if (want === rotWant) return;
    rotWant = want;
    clearTimeout(rotTimer);
    if (want) rotTimer = setTimeout(() => { if (rotWant) showRotate(true); }, D.ROTATE_SHOW_DELAY_MS);
    else showRotate(false);
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) Stage.hold('hidden'); else Stage.release('hidden'); });
  if (document.hidden) Stage.held.add('hidden');

  // ---------- Fullscreen ----------
  const fsEl = root;
  const fsSupported = !!(document.fullscreenEnabled || document.webkitFullscreenEnabled);
  const fsActive = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
  Stage.fullscreenSupported = fsSupported;
  // BUILD_23 C2: Play and Continue call this inside the tap: fullscreen where the browser has it, then the landscape lock; anything refused is ignored.
  Stage.enterFullscreen = () => {
    try {
      if (!fsSupported || fsActive()) return;
      const p = (fsEl.requestFullscreen || fsEl.webkitRequestFullscreen).call(fsEl);
      const lock = () => { try { if (screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(() => {}); } catch (e) { /* refused */ } };
      if (p && p.then) p.then(lock, () => {}); else lock();
    } catch (e) { /* refused: the game just starts */ }
  };
  Stage.toggleFullscreen = async () => {
    if (!fsSupported) return false;
    try {
      if (fsActive()) {
        await (document.exitFullscreen || document.webkitExitFullscreen).call(document);
      } else {
        await (fsEl.requestFullscreen || fsEl.webkitRequestFullscreen).call(fsEl);
        if (screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(() => {});   // where supported
      }
    } catch (e) { return false; }
    return true;
  };
  function syncFsButtons() {
    document.querySelectorAll('[data-fullscreen]').forEach((b) => {
      b.classList.toggle('hidden', !fsSupported);
      b.textContent = fsActive() ? T.exitFullscreen : T.fullscreen;
    });
  }
  document.addEventListener('fullscreenchange', () => { syncFsButtons(); queueFit(); });
  document.addEventListener('webkitfullscreenchange', () => { syncFsButtons(); queueFit(); });
  document.querySelectorAll('[data-fullscreen]').forEach((b) => b.addEventListener('click', () => Stage.toggleFullscreen()));
  syncFsButtons();

  // ---------- Gestures: no zoom, no pull-to-refresh, no selection, no context menu ----------
  const textInput = (el) => el && el.closest && el.closest('input, textarea, [contenteditable="true"]');
  document.addEventListener('contextmenu', (e) => { if (!textInput(e.target)) e.preventDefault(); });
  document.addEventListener('selectstart', (e) => { if (!textInput(e.target)) e.preventDefault(); });
  document.addEventListener('dragstart', (e) => e.preventDefault());
  ['gesturestart', 'gesturechange', 'gestureend'].forEach((t) => document.addEventListener(t, (e) => e.preventDefault(), { passive: false }));
  document.addEventListener('touchmove', (e) => { if (e.touches && e.touches.length > 1) e.preventDefault(); }, { passive: false });
  document.addEventListener('wheel', (e) => { if (e.ctrlKey) e.preventDefault(); }, { passive: false });
  document.addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && ['+', '-', '=', '0'].includes(e.key)) e.preventDefault(); });
  // Double-tap zoom is off through touch-action: manipulation (style.css); a touchend handler would also swallow real taps made in quick succession.

  // ---------- Name entry: the keyboard must not rescale the stage ----------
  const TEXT_SEL = 'input[type="text"], input:not([type]), textarea';
  let kbdPanel = null;
  document.addEventListener('focusin', (e) => {
    if (!(e.target && e.target.matches && e.target.matches(TEXT_SEL))) return;
    inputFocused = true;
    document.body.classList.add('kbd-open');
    // The panel slides up so the input sits KEYBOARD_INPUT_TOP units from the top of the stage, clear of the keyboard. The stage is not rescaled.
    const input = e.target;
    requestAnimationFrame(() => {
      const panel = input.closest('.panel, .perks-screen, .home');
      if (!panel || !inputFocused) return;
      kbdPanel = panel;
      panel.style.marginTop = '';
      const z = parseFloat(getComputedStyle(panel).zoom) || 1;
      const targetTop = Stage.oy + D.KEYBOARD_INPUT_TOP * Stage.scale;
      const dy = input.getBoundingClientRect().top - targetTop;
      if (dy > 0.5) panel.style.marginTop = -dy / (Stage.scale * z) + 'px';
    });
  });
  document.addEventListener('focusout', (e) => {
    if (!(e.target && e.target.matches && e.target.matches(TEXT_SEL))) return;
    setTimeout(() => {
      if (document.activeElement && document.activeElement.matches && document.activeElement.matches(TEXT_SEL)) return;
      inputFocused = false;
      document.body.classList.remove('kbd-open');
      if (kbdPanel) { kbdPanel.style.marginTop = ''; kbdPanel = null; }
      fit(true);
    }, D.KEYBOARD_REFIT_DELAY_MS);
  });
  Stage.inputFocused = () => inputFocused;

  // ---------- Touch floor: an invisible hit area around small controls ----------
  // A real child element (.hit) is used, so it never fights with a control's own pseudo-elements.
  let targetFrame = 0;
  let lastTargets = 0;
  function scheduleTargets() {
    if (targetFrame) return;
    const wait = Math.max(0, D.TARGET_PASS_MIN_MS - (performance.now() - lastTargets));
    targetFrame = setTimeout(() => { targetFrame = requestAnimationFrame(() => { targetFrame = 0; lastTargets = performance.now(); fitTargets(); }); }, wait);
  }
  Stage.stats = { targetsMs: 0, targetsRuns: 0, fightMs: 0 };
  function fitTargets() {
    const t0 = performance.now();
    fitTargets0();
    Stage.stats.targetsMs += performance.now() - t0;
    Stage.stats.targetsRuns++;
  }
  function fitTargets0() {
    const k = Stage.scale;
    const need = D.MIN_TOUCH_PX;                         // physical pixels
    const els = [...st.querySelectorAll(D.TAP_SELECTOR)].filter((el) => !el.classList.contains('hit') && !el.closest(D.TAP_EXEMPT_SELECTOR));
    const reads = els.map((el) => [el, el.getBoundingClientRect()]);
    mutating = true;
    for (const [el, r] of reads) {
      if (!r.width && !r.height) continue;
      const pad = el.id === 'enemy' && Stage.touch ? D.TOUCH_TAP_PAD_PX * k : 0;   // physical
      const tight = !!el.closest('#hudLeft .perk-bar, #hudLeft .relic-bar');
      const pcs = tight ? getComputedStyle(el.parentElement) : null;
      const gx = tight ? (parseFloat(pcs.columnGap) || 0) * k : 0, gy = tight ? (parseFloat(pcs.rowGap) || 0) * k : 0;
      const needX = Math.max(pad, (Math.min(need, tight ? r.width + gx : need) - r.width) / 2);
      const needY = Math.max(pad, (Math.min(need, tight ? r.height + gy : need) - r.height) / 2);
      let hit = null;
      for (const c of el.children) { if (c.classList && c.classList.contains('hit')) { hit = c; break; } }
      if (needX <= 0.3 && needY <= 0.3) { if (hit) hit.remove(); continue; }
      if (!hit) {
        hit = document.createElement('i');
        hit.className = 'hit';
        hit.setAttribute('aria-hidden', 'true');
        el.appendChild(hit);
        if (getComputedStyle(el).position === 'static') el.classList.add('has-hit');
      }
      // The hit box is centred on the control and sized to the touch floor. The control may be zoomed (--ui-button), so the first
      // guess is corrected from what the browser really shows.
      let tw = Math.max(need, r.width + 2 * pad), th = Math.max(need, r.height + 2 * pad);   // target size, physical px
      // BUILD_21: neighbouring icons in the perk and relic rows may touch but never cover each other, so their tap area stops at the gap
      if (el.closest('#hudLeft .perk-bar, #hudLeft .relic-bar')) { const pcs = getComputedStyle(el.parentElement); tw = Math.min(tw, r.width + (parseFloat(pcs.columnGap) || 0) * k); th = Math.min(th, r.height + (parseFloat(pcs.rowGap) || 0) * k); }
      hit.style.cssText = 'left:50%;top:50%;transform:translate(-50%,-50%);';
      let w = tw / k, h = th / k;
      for (let i = 0; i < 2; i++) {
        hit.style.width = w + 'px';
        hit.style.height = h + 'px';
        const m = hit.getBoundingClientRect();
        if (m.width > 0.1) w *= tw / m.width;
        if (m.height > 0.1) h *= th / m.height;
      }
      hit.style.width = w + 'px';
      hit.style.height = h + 'px';
    }
    mutating = false;
  }
  let mutating = false;
  // Our own changes (.hit children, the has-hit class) must not trigger another pass.
  const isHit = (n) => n.nodeType === 1 && n.classList.contains('hit');
  new MutationObserver((recs) => {
    if (mutating) return;
    for (const r of recs) {
      if (r.type === 'childList') {
        if ([...r.addedNodes, ...r.removedNodes].some((n) => !isHit(n))) return scheduleTargets();
      } else if (r.type === 'attributes') {
        if (isHit(r.target) || !r.target.matches(D.TAP_SELECTOR)) continue;
        if (r.attributeName === 'class') {
          const was = (r.oldValue || '').replace(/has-hit/g, '').replace(/s+/g, ' ').trim();
          const now = r.target.className.replace(/has-hit/g, '').replace(/s+/g, ' ').trim();
          if (was === now) continue;
        }
        return scheduleTargets();
      }
    }
  }).observe(st, { childList: true, subtree: true, attributes: true, attributeOldValue: true, attributeFilter: ['class'] });
  Stage.fitTargets = fitTargets;

  // ---------- dev tools: stage info ----------
  function updateInfo() {
    if (!infoEl) return;
    const i = Stage.insets;
    infoEl.textContent = T.stageInfo({
      vw: Stage.vw, vh: Stage.vh, sw: Math.round(Stage.W), sh: Stage.H, scale: Stage.scale.toFixed(3),
      l: i.l, r: i.r, t: i.t, b: i.b, pointer: Stage.touch ? (Stage.force ? 'touch (forced)' : 'coarse') : 'fine', wc: Stage.wc,
    });
  }
  Stage.toggleInfo = (on) => {
    const want = on === undefined ? !infoEl : !!on;
    if (want && !infoEl) { infoEl = document.createElement('pre'); infoEl.id = 'nrInfo'; document.body.appendChild(infoEl); }
    if (!want && infoEl) { infoEl.remove(); infoEl = null; }
    updateInfo();
    return !!infoEl;
  };
  Stage.setInsets = (o) => { Stage.debugInsets = o; fit(true); };

  // ---------- Frame-time sampler (performance report) ----------
  Stage.perf = (() => {
    let run = null;
    return {
      start() {
        run = { t: [], last: 0, on: true, idle: 0, long: [] };
        try { run.po = new PerformanceObserver((l) => l.getEntries().forEach((e) => run && run.long.push(e.duration))); run.po.observe({ entryTypes: ['long-animation-frame'] }); } catch (e) { try { run.po.observe({ entryTypes: ['longtask'] }); } catch (e2) { /* not supported */ } }
        const tick = (n) => { if (!run || !run.on) return; if (run.last) { const d = n - run.last; if (d > D.PERF_IDLE_GAP_MS) run.idle++; else run.t.push(d); } run.last = n; requestAnimationFrame(tick); };
        requestAnimationFrame(tick);
      },
      stop() {
        if (!run) return null;
        run.on = false;
        if (run.po) run.po.disconnect();
        const t = run.t.slice().sort((a, b) => a - b);
        const avg = t.reduce((a, b) => a + b, 0) / (t.length || 1);
        const r = { frames: t.length, avgMs: +avg.toFixed(2), p95Ms: +(t[Math.floor(t.length * 0.95)] || 0).toFixed(2), maxMs: +(t[t.length - 1] || 0).toFixed(2), over2x: t.filter((x) => x > D.FRAME_BUDGET_MS * 2).length, fps: +(1000 / (avg || 1)).toFixed(1), idleGaps: run.idle, longFrames: run.long.length, longestMs: +(Math.max(0, ...run.long)).toFixed(0) };
        run = null;
        return r;
      },
    };
  })();

  // ---------- Loading state ----------
  Stage.ready = () => { setTimeout(() => { if (loadingEl) loadingEl.classList.add('gone'); document.body.classList.remove('loading'); }, D.LOADING_MIN_MS); };

  // ---------- Start ----------
  window.Stage = Stage;
  rotateEl.style.setProperty('--rot-fade', D.ROTATE_FADE_MS + 'ms');
  rotateEl.style.setProperty('--rot-anim', D.ROTATE_ANIM_MS + 'ms');
  rotateEl.style.setProperty('--rot-margin', D.ROTATE_SIDE_MARGIN_PCT + '%');
  rotateEl.style.setProperty('--rot-title', D.ROTATE_TITLE_PX + 'px');
  rotateEl.style.setProperty('--rot-sub', D.ROTATE_SUB_PX + 'px');
  rotateEl.style.setProperty('--rot-hint', D.ROTATE_HINT_PX + 'px');
  rotateEl.style.setProperty('--rot-icon', D.ROTATE_ICON_PX + 'px');
  document.getElementById('nrRotateTitle').textContent = T.rotateTitle;
  document.getElementById('nrRotateSub').textContent = T.rotateSub;
  document.getElementById('nrRotateHint').textContent = T.rotateHint;
  if (loadingEl) document.getElementById('nrLoadingText').textContent = T.loading;
  detectTouch();
  fit(true);
  syncFsButtons();
})();
