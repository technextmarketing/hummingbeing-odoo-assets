/* TRE™ in Singapore — interactive layer (2026-09-29)
   Loaded after main.js on every page. Public API: window.TRELayer
     .reduced / .fine           motion + pointer capability flags
     .onVisible(el, cb, opts)   run cb(entry, isIn) as el enters / leaves the viewport
     .tremor(canvas, opts)      tremor-line field: breathes, trembles under the pointer, settles
     .draw(root)                wire every [data-draw] path under root (one-shot or data-draw="scroll")
     .parallax(root)            wire every [data-parallax] under root (sets --par in px)
     .lightbox(items, index)    items = [{src, caption}]
     .strip(el)                 drag-to-scroll for an .lx-strip (mouse)
     .motion                    the site-wide pause: .paused, .toggle(), .on(fn(paused)), .clock()
   Everything degrades to a still, complete page under prefers-reduced-motion.
*/
(function () {
  'use strict';

  var REDUCED = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var FINE = window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  function $(s, c) { return (c || document).querySelector(s); }
  function $all(s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }

  /* =========================================================
     MOTION SWITCH (WCAG 2.2.2) — one site-wide pause for everything that moves on its own: the home video, the slow
     hero photo drift, the tremor lines' breathing and idle pulses, the ribbons. While paused the lines still answer the
     visitor's own pointer, then settle back to still. The choice is remembered ('tre-motion' in localStorage; head.html
     sets html.motion-paused before the first paint) and shared by open tabs. Under prefers-reduced-motion nothing
     moves in the first place, so no switch is shown.
     ========================================================= */
  var MKEY = 'tre-motion', root = document.documentElement, subs = [];
  var paused = root.classList.contains('motion-paused'), pausedAt = paused ? performance.now() : 0, pausedFor = 0;
  function clock() { return (paused ? pausedAt : performance.now()) - pausedFor; }   /* a clock that stands still while paused */
  function setPaused(p, save) {
    p = !!p; if (p === paused) return;
    var now = performance.now();
    if (p) pausedAt = now; else pausedFor += now - pausedAt;
    paused = p; root.classList.toggle('motion-paused', p);
    if (save !== false) { try { if (p) localStorage.setItem(MKEY, 'paused'); else localStorage.removeItem(MKEY); } catch (e) {} }
    subs.forEach(function (fn) { try { fn(p); } catch (e) {} });
  }
  window.addEventListener('storage', function (e) { if (e.key === MKEY) setPaused(e.newValue === 'paused', false); });
  var motion = { toggle: function () { setPaused(!paused); }, set: setPaused, on: function (fn) { subs.push(fn); }, clock: clock };
  Object.defineProperty(motion, 'paused', { get: function () { return paused; } });

  var ICON_PAUSE = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M9 6.5v11M15 6.5v11"/></svg>';
  var ICON_PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M8.5 6.4v11.2a.6.6 0 0 0 .9.5l9-5.6a.6.6 0 0 0 0-1l-9-5.6a.6.6 0 0 0-.9.5z"/></svg>';
  /* the pause / play control (one per hero and ribbon; they all drive the same switch) */
  function motionButton(cls) {
    var b = document.createElement('button'); b.type = 'button'; b.className = 'mo-btn ' + (cls || '');
    b.innerHTML = '<span class="mo-i mo-pause">' + ICON_PAUSE + '</span><span class="mo-i mo-play">' + ICON_PLAY + '</span>';
    function label() { var t = paused ? 'Play animation' : 'Pause animation'; b.setAttribute('aria-label', t); b.title = t; }
    b.addEventListener('click', function (e) { e.stopPropagation(); setPaused(!paused); });
    motion.on(label); label();
    return b;
  }

  /* ---------- visibility helper ---------- */
  function onVisible(el, cb, opts) {
    if (!el) return;
    if (!('IntersectionObserver' in window)) { cb(null, true); return; }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { cb(en, en.isIntersecting); if (en.isIntersecting && opts && opts.once) io.unobserve(el); });
    }, { threshold: (opts && opts.threshold) || 0, rootMargin: (opts && opts.rootMargin) || '0px' });
    io.observe(el);
    return io;
  }

  /* =========================================================
     TREMOR FIELD — fine horizontal lines that breathe on a slow cycle.
     Where the pointer passes they shiver (a small, fast tremor) and then
     settle over ~1.2 s: charge -> release -> settle.
     ========================================================= */
  var scrolling = false, scrollT = 0;
  window.addEventListener('scroll', function () { scrolling = true; clearTimeout(scrollT); scrollT = setTimeout(function () { scrolling = false; }, 140); }, { passive: true });
  function tremor(canvas, opts) {
    if (!canvas || !canvas.getContext) return null;
    var o = {
      lines: 7, top: 0.6, bottom: 0.95,                // vertical band, as fractions of the canvas height
      colors: ['201,164,92', '139,107,69', '201,164,92', '184,154,114'],   // gold / bronze only
      alpha: [0.18, 0.45], width: 1.5,
      amp: 17, wave: [360, 640], breath: 8,            // breath cycle in seconds
      fade: 0.55,                                      // (kept for page scripts that pass it)
      rest: 0, restAmt: 0.5, settleRight: false, fadeEnd: 0.46,       // heroes: resting shiver under the copy + flat toward the photo
      reach: 150, shiver: 7, settle: 2.3,              // pointer radius (px), tremor amplitude (px), decay rate
      source: null,                                    // element that receives pointer events (default: canvas parent)
      idlePulse: 9                                     // seconds between gentle auto pulses (0 = off)
    };
    for (var k in (opts || {})) o[k] = opts[k];
    var ctx = canvas.getContext('2d'), dpr = Math.min(1.5, window.devicePixelRatio || 1);   /* perf: thin lines need no 2x/3x backing store */
    var w = 0, h = 0, lines = [], running = false, raf = 0, last = 0, t0 = performance.now(), c0 = clock();
    var px = -1e4, py = -1e4, lastMove = 0, pulse = null, visible = false;

    function build() {
      lines = [];
      for (var i = 0; i < o.lines; i++) {
        var k = o.lines === 1 ? 0.5 : i / (o.lines - 1), mid = 1 - Math.abs(k - 0.5) * 2;
        lines.push({
          k: k, phase: Math.random() * Math.PI * 2, speed: 0.28 + Math.random() * 0.22,
          lambda: lerp(o.wave[0], o.wave[1], Math.random()), color: o.colors[i % o.colors.length],
          alpha: lerp(o.alpha[0], o.alpha[1], mid), energy: new Float32Array(0)
        });
      }
    }
    function size() {
      var r = canvas.getBoundingClientRect();
      w = Math.max(1, r.width); h = Math.max(1, r.height);
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      var n = Math.ceil((w + 40) / 8) + 1;
      lines.forEach(function (L) { L.energy = new Float32Array(n); });
    }
    function draw(now) {
      /* perf 8 Nov: ~30 fps is plenty for a slow breath, and the field rests while the page is scrolling */
      if (running && ((last && now - last < 31) || scrolling)) { raf = requestAnimationFrame(draw); return; }
      var dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016); last = now;
      /* tw drives the breathing wave and stands still while motion is paused; t keeps time for the pointer's shiver */
      var t = (now - t0) / 1000, tw = (clock() - c0) / 1000, breath = 0.62 + 0.38 * Math.sin(tw * 2 * Math.PI / o.breath), act = 0;
      /* idle pulse: a slow wave of release travels along one line */
      if (!REDUCED && !paused && o.idlePulse && !pulse && now - lastMove > o.idlePulse * 1000 && (!lastMove || now - lastMove > 2500)) {
        pulse = { x: -60, line: Math.floor(Math.random() * lines.length), speed: w / 3.2 }; lastMove = now;
      }
      var still = paused && now - lastMove > 160;            /* paused: a resting pointer stops charging the lines */
      var pX = still ? -1e4 : px, pY = still ? -1e4 : py;
      if (pulse) { pulse.x += pulse.speed * dt; if (pulse.x > w + 80) pulse = null; }
      ctx.clearRect(0, 0, w, h);
      for (var li = 0; li < lines.length; li++) {
        var L = lines[li], baseY = (o.top + (o.bottom - o.top) * L.k) * h, E = L.energy;
        ctx.beginPath();
        for (var i = 0, x = -20; i < E.length; i++, x += 8) {
          /* target energy from the pointer (distance to this point of the line) */
          var dx = x - pX, dy = baseY - pY, d2 = dx * dx + dy * dy, R = o.reach, target = 0;
          if (d2 < R * R * 4) target = Math.exp(-d2 / (2 * R * R * 0.5));
          if (pulse && pulse.line === li) { var q = x - pulse.x; target = Math.max(target, 0.55 * Math.exp(-(q * q) / (2 * 90 * 90))); }
          E[i] += (target - E[i]) * (target > E[i] ? 1 - Math.exp(-dt * 9) : 1 - Math.exp(-dt * o.settle));
          if (E[i] > act) act = E[i];
          /* charge -> release -> settle, left to right: the wave is strongest under the copy and flat by the photo */
          var u = clamp((x + 20) / (w + 40), 0, 1);
          var env = o.settleRight ? Math.min(1, u / 0.06) * Math.pow(1 - u, 1.35) : Math.sin(Math.PI * u) * (1 - o.fade * u * u);
          var restE = o.rest && !paused ? Math.pow(Math.max(0, 1 - u / o.rest), 2) * o.restAmt : 0;
          var y = baseY + Math.sin(x / L.lambda * 2 * Math.PI + L.phase + tw * L.speed) * o.amp * breath * env;
          var sh = Math.max(E[i], restE);
          if (sh > 0.003) y += Math.sin(t * 19 + x * 0.085 + L.phase) * o.shiver * sh;
          if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        if (o.settleRight) {                         /* full strength under the copy, gone just past it (fadeEnd), so no line crosses the people in the photo */
          if (!L.grad || L.gw !== w) {
            var fe = o.fadeEnd, fs = Math.max(0.15, fe - 0.21);
            L.gw = w; L.grad = ctx.createLinearGradient(0, 0, w, 0);
            L.grad.addColorStop(0, 'rgba(' + L.color + ',' + L.alpha + ')'); L.grad.addColorStop(fs, 'rgba(' + L.color + ',' + L.alpha + ')');
            L.grad.addColorStop(fe, 'rgba(' + L.color + ',0)'); L.grad.addColorStop(1, 'rgba(' + L.color + ',0)');
          }
          ctx.strokeStyle = L.grad;
        } else ctx.strokeStyle = 'rgba(' + L.color + ',' + L.alpha + ')';
        ctx.lineWidth = o.width; ctx.stroke();
      }
      /* paused: keep drawing only while the visitor's own touch is still settling, then rest on a still frame */
      if (running) { if (!paused || act > 0.004 || pulse) raf = requestAnimationFrame(draw); else running = false; }
    }
    function start() { if (running || REDUCED) return; running = true; last = 0; raf = requestAnimationFrame(draw); }
    function stop() { running = false; cancelAnimationFrame(raf); }
    function wake() { if (paused && visible && !document.hidden) start(); }   /* paused: a touch draws until it settles */

    build(); size();
    if (REDUCED) { draw(t0 + 2000); }                   // one calm still frame
    var src = o.source || canvas.parentElement;
    if (!REDUCED && src) {
      src.addEventListener('pointermove', function (e) {
        var r = canvas.getBoundingClientRect(); px = e.clientX - r.left; py = e.clientY - r.top; lastMove = performance.now(); wake();
      }, { passive: true });
      src.addEventListener('pointerleave', function () { px = py = -1e4; });
    }
    var ro = 'ResizeObserver' in window ? new ResizeObserver(function () { size(); if (REDUCED) draw(t0 + 2000); else if (!running) draw(performance.now()); }) : null;
    if (ro) ro.observe(canvas);
    onVisible(canvas, function (en, isIn) { visible = isIn; if (isIn && !document.hidden) start(); else stop(); });
    document.addEventListener('visibilitychange', function () { if (document.hidden) stop(); else if (visible) start(); });
    motion.on(function (p) { if (!p && visible && !document.hidden) start(); });   /* pausing lets the loop wind down by itself */
    return {
      pulse: function (x, line) { pulse = { x: x == null ? -60 : x, line: line == null ? Math.floor(lines.length / 2) : line, speed: w / 3.2 }; wake(); },
      poke: function (x, y) { px = x; py = y; lastMove = performance.now(); wake(); },
      stop: stop, start: start
    };
  }

  /* =========================================================
     HEROES — every .hx and the home .hero-full get the tremor field,
     pointer parallax on the photo and (over the photo side) the lens.
     ========================================================= */
  /* =========================================================
     RELEASE FIELD (8 Nov 2026) - the animated background of every hero except the home page's.
     No photo: a navy room with two drifting light orbs (CSS, compositor only) and one canvas:
       - contour lines that breathe like a body at rest and bend apart around the pointer,
       - a click / tap sends a "release" shockwave that ripples through the lines as a tremor,
       - gold dust that drifts upward and scatters from the pointer,
       - idle pulses so it stays alive on phones.
     One rAF loop, ~30 fps at rest and 60 fps while the pointer moves, stops off screen / in a
     background tab / with the motion switch; one still frame under reduced motion.
     ========================================================= */
  var THEMES = {
    gold:   { line: '201,164,92',  glow: '255,214,140', dust: '232,196,120' },
    blue:   { line: '120,165,235', glow: '196,220,255', dust: '210,190,140' },
    bronze: { line: '214,150,112', glow: '255,200,160', dust: '236,186,140' },
    mist:   { line: '170,196,224', glow: '255,236,200', dust: '226,206,160' }
  };
  function themeFor(hero) {
    if (hero.getAttribute('data-theme')) return hero.getAttribute('data-theme');
    var p = location.pathname;
    if (/\/(events|event)\b/.test(p)) return 'gold';
    if (/(education|certification|online-session-guide|certified-tre-providers)/.test(p)) return 'blue';
    if (/\/blog/.test(p)) return 'bronze';
    return 'mist';
  }
  function field(hero) {
    var canvas = $('.hx-tremor', hero);
    if (!canvas) { canvas = document.createElement('canvas'); canvas.setAttribute('aria-hidden', 'true'); hero.insertBefore(canvas, $('.hx-inner, .container', hero)); }
    canvas.className = 'hx-tremor hx-field';
    var theme = themeFor(hero), T = THEMES[theme] || THEMES.gold;
    hero.classList.add('hx-live'); hero.setAttribute('data-theme', theme);
    if (!$('.hx-aura', hero)) {
      var aura = document.createElement('div'); aura.className = 'hx-aura'; aura.setAttribute('aria-hidden', 'true');
      aura.innerHTML = '<i class="o1"></i><i class="o2"></i><i class="o3"></i>';
      hero.insertBefore(aura, hero.firstChild);
    }
    var auraEl = $('.hx-aura', hero);
    var ctx = canvas.getContext('2d'), dpr = Math.min(1.5, window.devicePixelRatio || 1);
    var W = 1, H = 1, N = 18, STEP = 12, seed = 0;
    for (var si = 0; si < location.pathname.length; si++) seed = (seed * 31 + location.pathname.charCodeAt(si)) % 997;
    var ph = seed / 997 * Math.PI * 2;
    var px = -1e4, py = -1e4, sx = -1e4, sy = -1e4, power = 0, inside = false, lastMove = 0;
    var waves = [], dust = [], running = false, raf = 0, last = 0, t0 = performance.now(), visible = false, lastPulse = performance.now();

    function size() {
      var r = hero.getBoundingClientRect();
      W = Math.max(1, r.width); H = Math.max(1, r.height);
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      N = Math.round(clamp(H / 30, 12, 24)); STEP = W < 700 ? 14 : 11;
      var want = W < 700 ? 22 : 46;
      while (dust.length < want) dust.push(newDust(true));
      dust.length = want;
    }
    function newDust(anywhere) {
      return { x: Math.random() * W, y: anywhere ? Math.random() * H : H + 10, vx: (Math.random() - .5) * 6, vy: -(6 + Math.random() * 14),
               r: .6 + Math.random() * 1.6, a: .25 + Math.random() * .55, tw: Math.random() * 6.28 };
    }
    function pulse(x, y, amp) { waves.push({ x: x, y: y, t: performance.now(), amp: amp || 1 }); if (waves.length > 5) waves.shift(); wake(); }

    function draw(now) {
      var active = inside && now - lastMove < 1200;
      var minGap = active || waves.length ? 15 : 31;                 /* ~60 fps while touched, ~30 fps at rest */
      if (running && last && now - last < minGap) { raf = requestAnimationFrame(draw); return; }
      var dt = Math.min(.05, last ? (now - last) / 1000 : .016); last = now;
      var t = (now - t0) / 1000;
      var still = paused;
      var tw = still ? 0 : t;
      /* pointer smoothing + strength */
      sx += (px - sx) * Math.min(1, dt * 9); sy += (py - sy) * Math.min(1, dt * 9);
      power += ((inside ? 1 : 0) - power) * Math.min(1, dt * 4);
      if (auraEl && inside) { auraEl.style.setProperty('--mx', ((sx / W) - .5).toFixed(3)); auraEl.style.setProperty('--my', ((sy / H) - .5).toFixed(3)); }
      /* idle release pulse every ~6 s so it is alive without a pointer */
      if (!REDUCED && !still && now - lastPulse > 6000 && now - lastMove > 2500) { lastPulse = now; pulse(W * (.55 + Math.random() * .4), H * (.25 + Math.random() * .55), .7); }
      waves = waves.filter(function (w) { return (now - w.t) < 3200; });

      ctx.clearRect(0, 0, W, H);
      var breath = .62 + .38 * Math.sin(tw * 2 * Math.PI / 9 + ph);
      var R = Math.max(120, Math.min(220, W * .14)), R2 = 2 * R * R;
      var amp = Math.max(10, Math.min(26, H * .035));
      ctx.beginPath();
      for (var i = 0; i < N; i++) {
        var k = i / (N - 1), base = H * (.06 + .9 * k);
        for (var x = -STEP, j = 0; x <= W + STEP; x += STEP, j++) {
          var y = base + amp * breath * (Math.sin(x * .0062 + tw * .55 + i * .52 + ph) * .62 + Math.sin(x * .0131 - tw * .33 + i * 1.27) * .38);
          /* the pointer parts the lines like a hand on water */
          var dx = x - sx, dy = base - sy, d2 = dx * dx + dy * dy;
          if (power > .01 && d2 < R2 * 4) { var g = Math.exp(-d2 / R2); y += (dy >= 0 ? 1 : -1) * g * 42 * power; }
          /* release waves: a travelling ring that shivers the lines as it passes */
          for (var wi = 0; wi < waves.length; wi++) {
            var wv = waves[wi], age = (now - wv.t) / 1000, rad = age * 420, dd = Math.sqrt((x - wv.x) * (x - wv.x) + (base - wv.y) * (base - wv.y)) - rad;
            if (dd > -90 && dd < 90) y += Math.sin(dd * .11 - age * 18) * Math.exp(-(dd * dd) / 2600) * 22 * wv.amp * Math.max(0, 1 - age / 3.2);
          }
          if (j === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
      }
      /* pass 1: the field, quiet behind the copy (left) and stronger toward the right */
      var lg = ctx.createLinearGradient(0, 0, W, 0);
      var narrow = W < 700;
      lg.addColorStop(0, 'rgba(' + T.line + ',' + (narrow ? .16 : .1) + ')');
      lg.addColorStop(.5, 'rgba(' + T.line + ',' + (narrow ? .22 : .26) + ')');
      lg.addColorStop(1, 'rgba(' + T.line + ',.42)');
      ctx.lineWidth = 1.1; ctx.strokeStyle = lg; ctx.stroke();
      /* pass 2: light where the pointer is */
      if (power > .02) {
        var rg = ctx.createRadialGradient(sx, sy, 0, sx, sy, R * 1.6);
        rg.addColorStop(0, 'rgba(' + T.glow + ',' + (.85 * power).toFixed(3) + ')');
        rg.addColorStop(1, 'rgba(' + T.glow + ',0)');
        ctx.lineWidth = 1.6; ctx.strokeStyle = rg; ctx.stroke();
      }
      /* the resonance core: concentric rings on the open side that breathe, wobble with the waves and lean to the pointer */
      var cxC = narrow ? W * .92 : W * .76, cyC = narrow ? H * .9 : H * .52, RC = narrow ? Math.min(W, H) * .32 : Math.min(H * .36, W * .2);
      cxC += (sx > -1e3 ? (sx - cxC) * .06 * power : 0); cyC += (sy > -1e3 ? (sy - cyC) * .06 * power : 0);
      for (var ri = 0; ri < 7; ri++) {
        var rr = RC * (.28 + ri * .13) * (.94 + .06 * breath), wob = 3 + ri * 1.4;
        ctx.beginPath();
        for (var ai = 0; ai <= 64; ai++) {
          var an = ai / 64 * 6.2832, rx = rr + Math.sin(an * 3 + tw * (.7 + ri * .08) + ri) * wob + Math.sin(an * 5 - tw * .9 + ri * 2) * wob * .5;
          for (var wq = 0; wq < waves.length; wq++) {
            var wz = waves[wq], az = (now - wz.t) / 1000, ux = cxC + Math.cos(an) * rr - wz.x, uy = cyC + Math.sin(an) * rr - wz.y, dz = Math.sqrt(ux * ux + uy * uy) - az * 420;
            if (dz > -80 && dz < 80) rx += Math.sin(dz * .12 - az * 16) * Math.exp(-(dz * dz) / 2400) * 10 * wz.amp * Math.max(0, 1 - az / 3.2);
          }
          var qx = cxC + Math.cos(an) * rx, qy = cyC + Math.sin(an) * rx * .92;
          if (ai === 0) ctx.moveTo(qx, qy); else ctx.lineTo(qx, qy);
        }
        ctx.strokeStyle = 'rgba(' + (ri % 2 ? T.line : T.glow) + ',' + ((narrow ? .1 : .16) + (6 - ri) * .022 + .12 * power).toFixed(3) + ')';
        ctx.lineWidth = ri === 0 ? 1.6 : 1; ctx.stroke();
      }
      var cg = ctx.createRadialGradient(cxC, cyC, 0, cxC, cyC, RC * .5);
      cg.addColorStop(0, 'rgba(' + T.glow + ',' + (.16 + .1 * breath).toFixed(3) + ')'); cg.addColorStop(1, 'rgba(' + T.glow + ',0)');
      ctx.fillStyle = cg; ctx.fillRect(cxC - RC, cyC - RC, RC * 2, RC * 2);
      /* the release rings themselves */
      for (var wj = 0; wj < waves.length; wj++) {
        var w2 = waves[wj], a2 = (now - w2.t) / 1000, fade = Math.max(0, 1 - a2 / 2.4);
        /* 2 Dec 2026: a ring stamped a moment after this frame's clock has a negative age -> negative radius ->
           canvas arc() throws "IndexSizeError" and the frame stops; skip it until it has started */
        if (fade <= 0 || a2 < 0) continue;
        ctx.beginPath(); ctx.arc(w2.x, w2.y, a2 * 420, 0, 6.2832);
        ctx.strokeStyle = 'rgba(' + T.glow + ',' + (.32 * fade * w2.amp).toFixed(3) + ')'; ctx.lineWidth = 1.4; ctx.stroke();
        ctx.beginPath(); ctx.arc(w2.x, w2.y, Math.max(0, a2 * 420 - 26), 0, 6.2832);
        ctx.strokeStyle = 'rgba(' + T.line + ',' + (.18 * fade * w2.amp).toFixed(3) + ')'; ctx.lineWidth = 1; ctx.stroke();
      }
      /* gold dust: rises, twinkles, scatters from the pointer and from release rings */
      for (var di = 0; di < dust.length; di++) {
        var p = dust[di];
        if (!still) {
          var ddx = p.x - sx, ddy = p.y - sy, dd2 = ddx * ddx + ddy * ddy;
          if (power > .02 && dd2 < 16000) { var f = (1 - dd2 / 16000) * 260 * power; var dl = Math.sqrt(dd2) || 1; p.vx += ddx / dl * f * dt; p.vy += ddy / dl * f * dt; }
          for (var wk = 0; wk < waves.length; wk++) {
            var w3 = waves[wk], a3 = (now - w3.t) / 1000, ex = p.x - w3.x, ey = p.y - w3.y, el = Math.sqrt(ex * ex + ey * ey) || 1;
            if (Math.abs(el - a3 * 420) < 30) { p.vx += ex / el * 90 * dt * w3.amp; p.vy += ey / el * 90 * dt * w3.amp; }
          }
          p.vx *= (1 - dt * 1.4); p.vy += (-(8 + p.r * 6) - p.vy) * dt * .8;
          p.x += p.vx * dt; p.y += p.vy * dt; p.tw += dt * 2.2;
          if (p.y < -12 || p.x < -20 || p.x > W + 20) dust[di] = p = newDust(false);
        }
        var al = p.a * (.55 + .45 * Math.sin(p.tw)) * (narrow ? .8 : clamp(p.x / W + .25, .25, 1));
        ctx.fillStyle = 'rgba(' + T.dust + ',' + al.toFixed(3) + ')';
        ctx.fillRect(p.x, p.y, p.r * 1.6, p.r * 1.6);
      }
      if (running) {
        if (!still || waves.length || power > .02) raf = requestAnimationFrame(draw); else running = false;
      }
    }
    function start() { if (running || REDUCED) return; running = true; last = 0; raf = requestAnimationFrame(draw); }
    function stop() { running = false; cancelAnimationFrame(raf); }
    function wake() { if (visible && !document.hidden) start(); }

    size();
    if (REDUCED) { draw(t0 + 4000); }
    if (!REDUCED) {
      hero.addEventListener('pointermove', function (e) {
        var r = hero.getBoundingClientRect(); px = e.clientX - r.left; py = e.clientY - r.top;
        if (!inside) { sx = px; sy = py; } inside = true; lastMove = performance.now(); wake();
      }, { passive: true });
      hero.addEventListener('pointerleave', function () { inside = false; });
      hero.addEventListener('pointerdown', function (e) {
        if (e.target.closest && e.target.closest('a,button,input,select,textarea,label')) return;
        var r = hero.getBoundingClientRect(); px = e.clientX - r.left; py = e.clientY - r.top;
        if (e.pointerType !== 'mouse') { sx = px; sy = py; }
        pulse(px, py, 1.15); lastPulse = performance.now();
      }, { passive: true });
    }
    var rt = 0;
    if ('ResizeObserver' in window) new ResizeObserver(function () { clearTimeout(rt); rt = setTimeout(function () { size(); if (REDUCED || !running) draw(performance.now()); }, 80); }).observe(hero);
    onVisible(hero, function (en, isIn) { visible = isIn; hero.classList.toggle('is-off', !isIn); if (isIn && !document.hidden) start(); else stop(); });
    document.addEventListener('visibilitychange', function () { if (document.hidden) stop(); else if (visible) start(); });
    motion.on(function (p) { if (!p) wake(); });
    /* first beat: one soft release from the right so the field introduces itself */
    if (!REDUCED) setTimeout(function () { pulse(W * .78, H * .5, .9); lastPulse = performance.now(); }, 650);
  }

  function initHeroes() {
    $all('.hx, .hero-full').forEach(function (hero) {
      if (!hero.classList.contains('hero-full')) {   /* every hero but the home page's: the animated field, no photo */
        field(hero);
        if (!REDUCED && !$('.mo-btn', hero)) hero.appendChild(motionButton('mo-hero'));
        return;
      }
      var canvas = $('.hx-tremor', hero);
      if (!canvas) { canvas = document.createElement('canvas'); canvas.className = 'hx-tremor'; canvas.setAttribute('aria-hidden', 'true'); var content = $('.hero-full-content, .hx-inner, .container', hero); hero.insertBefore(canvas, content); }
      tremor(canvas, { source: hero, top: hero.classList.contains('hero-full') ? 0.62 : 0.56, rest: 0.46, settleRight: true,
        fadeEnd: parseFloat(getComputedStyle(hero).getPropertyValue('--lines-end')) || 0.46 });
      if (!REDUCED && !$('.mo-btn', hero)) hero.appendChild(motionButton('mo-hero'));
      onVisible(hero, function (en, isIn) { hero.classList.toggle('is-off', !isIn); });   /* perf: the photo's slow push stops off screen */
      if (REDUCED || !FINE) return;
      var tx = 0, ty = 0, cx = 0, cy = 0, lens = 0, lensT = 0, lx = 0, ly = 0, raf = 0, active = false;
      function loop() {
        cx = lerp(cx, tx, 0.08); cy = lerp(cy, ty, 0.08); lens = lerp(lens, lensT, 0.1);
        hero.style.setProperty('--px', cx.toFixed(2) + 'px'); hero.style.setProperty('--py', cy.toFixed(2) + 'px');
        hero.style.setProperty('--lens', lens.toFixed(3));
        hero.style.setProperty('--lx', lx.toFixed(0) + 'px'); hero.style.setProperty('--ly', ly.toFixed(0) + 'px');
        var win = $('.hx-window', hero); if (win) { win.style.setProperty('--wx', (-cx * 0.6).toFixed(2) + 'px'); win.style.setProperty('--wy', (-cy * 0.6).toFixed(2) + 'px'); }
        if (active || Math.abs(cx - tx) > 0.05 || Math.abs(lens - lensT) > 0.005) raf = requestAnimationFrame(loop); else raf = 0;
      }
      hero.addEventListener('pointermove', function (e) {
        var r = hero.getBoundingClientRect(), nx = (e.clientX - r.left) / r.width, ny = (e.clientY - r.top) / r.height;
        tx = (0.5 - nx) * 16; ty = (0.5 - ny) * 10;
        lx = e.clientX - r.left; ly = e.clientY - r.top;
        lensT = hero.classList.contains('hx') && nx > 0.5 && !e.target.closest('a,button,.hx-window') ? 1 : 0;
        active = true; if (!raf) raf = requestAnimationFrame(loop);
      }, { passive: true });
      hero.addEventListener('pointerleave', function () { tx = ty = 0; lensT = 0; active = false; if (!raf) raf = requestAnimationFrame(loop); });
    });
  }

  /* =========================================================
     HOME VIDEO — the hero shows its still photo first (the page's largest paint); the loop starts after the page has
     loaded, in a lighter 960px cut on phones, never with reduced motion or a data saver, pauses off screen and with
     the motion switch. The video fades in over the identical still once it plays.
     ========================================================= */
  function initVideo() {
    var v = $('.hero-full .hero-video'); if (!v) return;
    var conn = navigator.connection || {};
    if (REDUCED || conn.saveData || /(^|-)2g$/.test(conn.effectiveType || '')) { v.remove(); return; }
    var base = v.getAttribute(window.matchMedia('(max-width: 960px)').matches ? 'data-src-narrow' : 'data-src-wide');
    if (!base) return;
    var ready = false, loaded = false, inView = true;
    v.muted = true;
    function sync() {
      if (!ready) return;
      if (!paused && inView && !document.hidden) {
        if (!loaded) { loaded = true; v.innerHTML = '<source src="' + base + '.webm" type="video/webm"><source src="' + base + '.mp4" type="video/mp4">'; v.preload = 'auto'; v.load(); }
        var p = v.play(); if (p && p.catch) p.catch(function () {});
      } else if (loaded) v.pause();
    }
    v.addEventListener('playing', function () { v.classList.add('is-on'); });
    function begin() { ready = true; sync(); }
    if (document.readyState === 'complete') setTimeout(begin, 400); else window.addEventListener('load', function () { setTimeout(begin, 400); });
    onVisible(v.closest('.hero-full') || v, function (en, isIn) { inView = isIn; sync(); });
    document.addEventListener('visibilitychange', sync);
    motion.on(sync);
  }

  /* RIBBONS — every scrolling .marquee gets the pause / play control (beside it when the strip itself is aria-hidden) */
  function initRibbons() {
    if (REDUCED) return;
    $all('.marquee').forEach(function (m) {
      var host = m.getAttribute('aria-hidden') === 'true' ? m.parentElement : m;
      if (!host || $('.mo-btn', host)) return;
      var prev = host.previousElementSibling;   /* a ribbon right under a hero shares the hero's control */
      while (prev && /^(STYLE|SCRIPT|LINK|TEMPLATE)$/.test(prev.tagName)) prev = prev.previousElementSibling;
      if (prev && prev.matches('.hx, .hero-full') && $('.mo-btn', prev)) return;
      if (getComputedStyle(host).position === 'static') host.style.position = 'relative';
      host.appendChild(motionButton('mo-strip'));
    });
  }

  /* =========================================================
     BUTTONS — pointer glow coordinates + a small magnetic pull
     ========================================================= */
  function initButtons() {
    if (REDUCED || !FINE) return;
    document.addEventListener('pointermove', function (e) {
      var b = e.target.closest ? e.target.closest('.btn') : null; if (!b) return;
      var r = b.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
      b.style.setProperty('--bx', x + 'px'); b.style.setProperty('--by', y + 'px');
      var mx = clamp((x - r.width / 2) * 0.14, -5, 5), my = clamp((y - r.height / 2) * 0.22, -3, 3);
      b.classList.add('is-magnet'); b.style.translate = mx.toFixed(1) + 'px ' + my.toFixed(1) + 'px';
    }, { passive: true });
    document.addEventListener('pointerout', function (e) {
      var b = e.target.closest ? e.target.closest('.btn') : null; if (!b || (e.relatedTarget && b.contains(e.relatedTarget))) return;
      b.classList.remove('is-magnet'); b.style.translate = '';
    }, { passive: true });
  }

  /* =========================================================
     PHONE MENU SHEET — main.js toggles .nav.open; this syncs the page
     ========================================================= */
  function initMenu() {
    var nav = $('.nav'), toggle = $('.nav-toggle'); if (!nav || !toggle) return;
    if (!$('.nav-extra', nav)) {
      var ex = document.createElement('div'); ex.className = 'nav-extra';
      ex.innerHTML = '<span>Questions? Isabelle replies personally.</span><a href="https://wa.me/818065151778" target="_blank" rel="noopener">WhatsApp +81 80 6515 1778</a><span>bonjour&#64;bhd<span style="display:none">-no-spam</span>asia&#46;com</span>';
      nav.appendChild(ex);
    }
    var sync = function () {
      var open = nav.classList.contains('open');
      document.documentElement.classList.toggle('menu-open', open && window.innerWidth <= 980);
      if (open && window.innerWidth <= 980) { var first = $('a', nav); if (first) setTimeout(function () { first.focus({ preventScroll: true }); }, 60); }
    };
    new MutationObserver(sync).observe(nav, { attributes: true, attributeFilter: ['class'] });
    nav.addEventListener('click', function (e) { if (e.target.closest('a')) { nav.classList.remove('open'); toggle.setAttribute('aria-expanded', 'false'); } });
    window.addEventListener('resize', function () { if (window.innerWidth > 980 && nav.classList.contains('open')) { nav.classList.remove('open'); toggle.setAttribute('aria-expanded', 'false'); } });
  }

  /* =========================================================
     DRAWN LINES — [data-draw] (one-shot as it enters) or [data-draw="scroll"]
     ========================================================= */
  var scrollers = [];
  function draw(root) {
    $all('[data-draw]', root).forEach(function (p) {
      if (p.__drawn) return; p.__drawn = true;
      var len = p.getTotalLength ? Math.ceil(p.getTotalLength()) : 1000;
      p.style.setProperty('--len', len);
      if (REDUCED) { p.style.setProperty('--p', 1); return; }
      if (p.getAttribute('data-draw') === 'scroll') { p.style.setProperty('--p', 0); scrollers.push(p); onScroll(); return; }
      p.style.setProperty('--p', 0);
      onVisible(p, function (en, isIn) {
        if (!isIn) return;
        var t0 = performance.now(), dur = parseFloat(p.getAttribute('data-draw-dur')) || 1600;
        (function step(now) { var k = clamp((now - t0) / dur, 0, 1); p.style.setProperty('--p', (1 - Math.pow(1 - k, 3)).toFixed(4)); if (k < 1) requestAnimationFrame(step); })(t0);
      }, { once: true, threshold: 0.2 });
    });
  }
  /* [data-parallax]: children drift a few px against the scroll */
  var parallaxers = [];
  function parallax(root) { if (REDUCED) return; $all('[data-parallax]', root).forEach(function (el) { if (!el.__par) { el.__par = true; parallaxers.push(el); } }); onScroll(); }
  var ticking = false;
  function onScroll() {
    if (ticking) return; ticking = true;
    requestAnimationFrame(function () {
      ticking = false; var vh = window.innerHeight;
      scrollers.forEach(function (p) {
        /* the drawn tip follows the reading line (~60% down the viewport); short graphics draw over half a screen of scroll */
        var box = (p.ownerSVGElement || p).getBoundingClientRect();
        var k = clamp((vh * 0.6 - box.top) / Math.max(box.height, vh * 0.5), 0, 1);
        p.style.setProperty('--p', k.toFixed(4));
      });
      parallaxers.forEach(function (el) {
        var r = el.getBoundingClientRect(); if (r.bottom < -100 || r.top > vh + 100) return;
        var k = ((r.top + r.height / 2) - vh / 2) / vh, amt = parseFloat(el.getAttribute('data-parallax')) || 24;
        el.style.setProperty('--par', (-k * amt).toFixed(1) + 'px');
      });
    });
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll, { passive: true });

  /* =========================================================
     LIGHTBOX + STRIP
     ========================================================= */
  function lightbox(items, index) {
    if (!items || !items.length) return;
    var i = index || 0, prevFocus = document.activeElement;
    var lb = document.createElement('figure'); lb.className = 'lx-lightbox'; lb.setAttribute('role', 'dialog'); lb.setAttribute('aria-modal', 'true'); lb.setAttribute('aria-label', 'Photo viewer');
    lb.innerHTML = '<span class="lx-lb-count"></span><img alt=""><figcaption></figcaption>' +
      '<button type="button" class="lx-lb-close" aria-label="Close"></button>' +
      (items.length > 1 ? '<button type="button" class="lx-lb-prev" aria-label="Previous photo"></button><button type="button" class="lx-lb-next" aria-label="Next photo"></button>' : '');
    document.body.appendChild(lb); document.documentElement.style.overflow = 'hidden';
    var img = $('img', lb), cap = $('figcaption', lb), cnt = $('.lx-lb-count', lb);
    function show(n) { i = (n + items.length) % items.length; img.src = items[i].src; img.alt = items[i].caption || ''; cap.textContent = items[i].caption || ''; cnt.textContent = (i + 1) + ' / ' + items.length; }
    function close() { lb.remove(); document.documentElement.style.overflow = ''; document.removeEventListener('keydown', key); if (prevFocus && prevFocus.focus) prevFocus.focus(); }
    function key(e) { if (e.key === 'Escape') close(); else if (e.key === 'ArrowLeft') show(i - 1); else if (e.key === 'ArrowRight') show(i + 1); }
    lb.addEventListener('click', function (e) { if (e.target.closest('.lx-lb-prev')) show(i - 1); else if (e.target.closest('.lx-lb-next')) show(i + 1); else if (e.target === lb || e.target.closest('.lx-lb-close')) close(); });
    var sx = null; lb.addEventListener('touchstart', function (e) { sx = e.touches[0].clientX; }, { passive: true });
    lb.addEventListener('touchend', function (e) { if (sx == null) return; var d = e.changedTouches[0].clientX - sx; if (Math.abs(d) > 40) show(i + (d < 0 ? 1 : -1)); sx = null; });
    document.addEventListener('keydown', key); show(i); $('.lx-lb-close', lb).focus();
  }
  function strip(el) {
    if (!el || el.__strip || !FINE) return; el.__strip = true;
    var down = false, sx = 0, sl = 0, moved = false;
    el.addEventListener('pointerdown', function (e) { if (e.pointerType !== 'mouse') return; down = true; moved = false; sx = e.clientX; sl = el.scrollLeft; });
    window.addEventListener('pointermove', function (e) { if (!down) return; var d = e.clientX - sx; if (Math.abs(d) > 4) { moved = true; el.classList.add('is-drag'); } el.scrollLeft = sl - d; });
    window.addEventListener('pointerup', function () { if (!down) return; down = false; el.classList.remove('is-drag'); });
    el.addEventListener('click', function (e) { if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; } }, true);
  }
  /* declarative galleries: <div data-gallery> … <a href="big.webp" data-caption="…"> … </div> */
  function initGalleries() {
    $all('[data-gallery]').forEach(function (g) {
      if (g.classList.contains('lx-strip')) strip(g);
      g.addEventListener('click', function (e) {
        var a = e.target.closest('a[href]'); if (!a || !g.contains(a)) return; e.preventDefault();
        var links = $all('a[href]', g), items = links.map(function (x) { return { src: x.getAttribute('href'), caption: x.getAttribute('data-caption') || ($('img', x) || {}).alt || '' }; });
        lightbox(items, links.indexOf(a));
      });
    });
  }

  /* .is-orange = this primary button's fill is orange (a page may repaint some primaries navy) */
  function tagOrange(b) {
    var m = /rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(getComputedStyle(b).backgroundColor || '');
    var orange = !!m && +m[1] > 185 && +m[2] > 90 && +m[2] < 175 && +m[3] < 110;
    if (orange === b.classList.contains('is-orange')) return;
    var t = b.style.transition; b.style.transition = 'none';
    b.classList.toggle('is-orange', orange);
    void b.offsetWidth; b.style.transition = t;
  }
  /* one orange action in view: the header CTA turns navy while any other orange primary is on screen */
  function initCtaQuiet() {
    var head = $('.site-header .nav .btn-primary'); if (!head || !('IntersectionObserver' in window)) return;
    var seen = new Set();
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting && e.target.classList.contains('is-orange')) seen.add(e.target); else seen.delete(e.target); });
      head.classList.toggle('is-quiet', seen.size > 0);
    }, { threshold: 0.01 });
    function watch() {
      $all('.btn-primary').forEach(function (b) {
        tagOrange(b);
        if (!b.__cq && !b.closest('.site-header')) { b.__cq = true; io.observe(b); }
      });
    }
    watch(); tagOrange(head);
    var mq = 0;
    if ('MutationObserver' in window) new MutationObserver(function (ms) {
      /* perf 8 Nov: only when elements were added (not the countdown's text), once per frame */
      for (var i = 0; i < ms.length; i++) { var a = ms[i].addedNodes; for (var j = 0; j < a.length; j++) if (a[j].nodeType === 1) { if (!mq) mq = requestAnimationFrame(function () { mq = 0; watch(); }); return; } }
    }).observe($('main') || document.body, { childList: true, subtree: true });
    var rt = 0; window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(watch, 200); }, { passive: true });
  }

  window.TRELayer = { reduced: REDUCED, fine: FINE, onVisible: onVisible, tremor: tremor, draw: draw, parallax: parallax, lightbox: lightbox, strip: strip, motion: motion };

  function boot() { initHeroes(); initVideo(); initRibbons(); initButtons(); initMenu(); draw(document); parallax(document); initGalleries(); initCtaQuiet(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
