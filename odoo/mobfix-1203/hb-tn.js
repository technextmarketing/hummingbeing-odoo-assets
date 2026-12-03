/* hummingbeing.com - funnel layer (8 Nov 2026, preview branch technext-style).
   1) Every .tn-lead-form sends the lead through sendLead() (Google Sheet + email, same backend as before),
      then shows a thank-you with "Pick a time now" (Calendly), so every booking is a known lead first.
   2) Home "Next events" feed: the next 3 bookable events, read from /events (the single source of truth).
   3) Calm site: hero videos on older pages show their still poster instead of playing. */
(function () {
  'use strict';
  var d = document;
  function track(ev, p) { try { (window.dataLayer = window.dataLayer || []).push(Object.assign({ event: ev }, p || {})); } catch (e) {} }

  /* ---------- 1. lead forms ---------- */
  function initForm(f) {
    if (f.dataset.tnOn) return; f.dataset.tnOn = '1';
    var t0 = Date.now(), started = false;
    var err = f.querySelector('.tn-form-err'), card = f.closest('.tn-formcard'), ok = card && card.querySelector('.tn-form-ok');
    var errTxt = err ? err.textContent : '';
    f.addEventListener('input', function () { if (!started) { started = true; track('form_start', { form_source: f.dataset.source || '' }); } }, { once: false });
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      if (err) err.textContent = errTxt;
      var v = function (n) { var el = f.elements[n]; return el ? String(el.value || '').trim() : ''; };
      var need = ['fullname', 'email', 'phone'], bad = [];
      need.forEach(function (n) { var el = f.elements[n]; if (!el) return; var x = v(n);
        var invalid = !x || (n === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(x)) || (n === 'phone' && x.replace(/\D/g, '').length < 7);
        el.setAttribute('aria-invalid', invalid ? 'true' : 'false'); if (invalid) bad.push(el); });
      var cons = f.querySelector('input[name="consent"][required]');
      if (cons && !cons.checked) bad.push(cons);
      if (bad.length) { if (err) err.hidden = false; bad[0].focus(); return; }
      if (err) err.hidden = true;
      if (v('_honey')) { done(); return; } /* hidden trap field filled = bot: pretend success, send nothing */
      /* 25 Nov 2026 lead audit: a very fast submit (phone autofill after "Book a free call") was silently dropped -
         now it is still sent, flagged for review, so no real lead is ever lost */
      var fast = Date.now() - t0 < 3000;
      var gd = f.querySelector('[name="gdpr_consent"]');
      var data = {
        name: v('fullname'), email: v('email'), phone: v('phone'),
        event: '', inquiry: (fast ? 'Possible spam (sent within 3 s) — ' : '') + (v('interest') || 'Free discovery call'),
        source: (f.dataset.source || 'Free call form') + ' · ' + (location.pathname === '/' ? 'home' : location.pathname.replace(/^\//, '').replace(/\.html$/, '')),
        message: v('message')
      };
      if (gd && gd.value) data.gdpr_consent = gd.value;
      /* 2 Dec 2026: the thank-you shows only once Odoo has the lead; while sending, the button says so, and if
         Cloudflare asks "Verify you are human" its box is in the form above the button and the send waits for the tick */
      var btn = f.querySelector('button[type=submit]'), label = btn ? btn.innerHTML : '';
      if (btn) { btn.disabled = true; btn.style.opacity = '.7'; btn.innerHTML = 'Sending…'; }
      data._inline = 1; data._kind = 'call';   /* every .tn-lead-form is the free-call form */
      var sent;
      try { sent = typeof window.sendLead === 'function' ? Promise.resolve(window.sendLead(data)) : Promise.reject(new Error('no sender')); }
      catch (x) { sent = Promise.reject(x); }
      sent.then(function () {
        track('generate_lead', { form_source: data.source, interest: data.inquiry });
        done();
      }, function () {
        if (btn) { btn.disabled = false; btn.style.opacity = ''; btn.innerHTML = label; }
        if (err) { err.textContent = 'Sorry, your details did not reach us just now. Please press the button again, or WhatsApp Isabelle.'; err.hidden = false; }
      });
    });
    function done() {
      f.hidden = true; f.style.display = 'none';   /* .tn-form{display:grid} beats the hidden attribute */
      var head = card && card.querySelector('.tn-form-head'); if (head) { head.hidden = true; head.style.display = 'none'; }
      if (ok) { ok.hidden = false; ok.style.outline = 'none'; ok.focus({ preventScroll: true }); }   /* focus for screen readers, no black frame */
    }
  }
  var PAGE_INTEREST = { '/holistic-mastermind': '1:1 TRE™ sessions', '/tre-certification': 'TRE™ certification', '/retreats-workshops': 'Retreat or team workshop' };
  function forms() {
    var hint = (d.querySelector('[data-interest]') || {}).getAttribute ? d.querySelector('[data-interest]').getAttribute('data-interest') : PAGE_INTEREST[location.pathname.replace(/\.html$/, '')];
    d.querySelectorAll('form.tn-lead-form').forEach(function (f) {
      initForm(f);
      var sel = f.elements.interest;
      if (hint && sel && !sel.value) [].forEach.call(sel.options, function (o) { if (o.text === hint) sel.value = o.value || o.text; });
    });
  }

  /* any "book a call" link on the page jumps to the page's own form (no page change, no lost visitor) */
  function localBook() {
    var form = d.getElementById('start') || d.getElementById('contact-form'); if (!form) return;
    d.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('a[href="/book"],a[href="/#start"],a[href="#start"]');
      if (!a || a.closest('nav .nav-links')) return;
      e.preventDefault(); track('cta_click', { cta: a.dataset.cta || a.textContent.trim().slice(0, 40) });
      form.scrollIntoView({ behavior: 'smooth', block: 'start' });
      var first = form.querySelector('input:not([type=hidden]):not(.tn-hp)'); if (first) setTimeout(function () { first.focus({ preventScroll: true }); }, 450);
    });
  }

  /* ---------- 2. next events feed ---------- */
  function feed() {
    var box = d.getElementById('tn-evts'); if (!box) return;
    var max = +box.dataset.max || 3;
    fetch('/events', { credentials: 'same-origin' }).then(function (r) { return r.text(); }).then(function (h) {
      var doc = new DOMParser().parseFromString(h, 'text/html');
      var now = new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10); /* SGT date */
      var seen = {}, list = [];
      doc.querySelectorAll('#evt-grid article.evt-card').forEach(function (c) {
        if (c.hasAttribute('data-sold') || c.classList.contains('is-sold')) return;
        var end = c.getAttribute('data-end') || c.getAttribute('data-start') || ''; if (end && end < now) return;
        var a = c.querySelector('.evt-card-thumb, h3 a, a[href^="/event"]'); if (!a) return;
        var href = a.getAttribute('href').split('#')[0]; if (seen[href]) return; seen[href] = 1;
        var img = c.querySelector('img'), date = c.querySelector('.evt-date-tag'), loc = c.querySelector('.evt-tag.loc');
        list.push({ s: c.getAttribute('data-start') || '9999', href: href, title: (c.querySelector('h3') || {}).textContent || '',
          img: img ? img.getAttribute('src') : '', alt: img ? img.getAttribute('alt') : '', date: date ? date.textContent : '', loc: loc ? loc.textContent : '' });
      });
      list.sort(function (a, b) { return a.s < b.s ? -1 : 1; });
      if (!list.length) return;
      box.innerHTML = list.slice(0, max).map(function (e) {
        var esc = function (s) { return String(s).replace(/[&<>"]/g, function (m) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]; }); };
        return '<a class="tn-card tn-evt" href="' + esc(e.href) + '"><img src="/' + esc(e.img.replace(/^\//, '')) + '" alt="' + esc(e.alt) + '" loading="lazy" decoding="async" width="640" height="360">' +
          '<div><span class="tn-d">' + esc(e.date) + '</span><h3>' + esc(e.title.trim()) + '</h3><span class="tn-where">' + esc(e.loc || '') + '</span></div></a>';
      }).join('');
    }).catch(function () {});
  }

  /* ---------- 3. calm: still posters instead of looping hero videos ---------- */
  function calmVideos() {
    d.querySelectorAll('video.hero-video, .page-hero video, .event-hero video, .hero video').forEach(function (v) {
      v.removeAttribute('autoplay'); v.autoplay = false; v.preload = 'none'; try { v.pause(); } catch (e) {}
    });
  }

  function go() { calmVideos(); forms(); localBook(); feed(); setTimeout(forms, 600); }
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', go); else go();
})();

/* ---------- home hero (9 Nov 2026): silk lines, breathing label, pointer depth, count-up ---------- */
(function () {
  'use strict';
  var hero = document.querySelector('.hb-hero'); if (!hero) return;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  /* silk: fine gold lines drifting like breath */
  var cv = hero.querySelector('.hb-silk'), ctx = cv && cv.getContext('2d'), W = 0, H = 0, dpr = Math.min(window.devicePixelRatio || 1, 2), t0 = performance.now(), on = true;
  function size() { if (!cv) return; var r = hero.getBoundingClientRect(); W = r.width; H = r.height; cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); }
  function draw(now) {
    if (!ctx) return; var t = (now - t0) / 1000; ctx.clearRect(0, 0, W, H);
    var n = 16;
    for (var i = 0; i < n; i++) {
      var k = i / (n - 1), a = .05 + .16 * Math.sin(Math.PI * k);
      ctx.beginPath(); ctx.lineWidth = i % 5 === 2 ? 1.3 : .8; ctx.strokeStyle = 'rgba(245,166,35,' + a.toFixed(3) + ')';
      for (var x = -20; x <= W + 20; x += 14) {
        var u = x / W, base = H * (.58 + .34 * k) - u * H * .38;
        var y = base + Math.sin(u * 5.2 + t * .35 + k * 2.4) * (18 + 26 * k) + Math.sin(u * 11 - t * .22 + i) * 6;
        if (x === -20) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    if (!reduce && on) requestAnimationFrame(draw);
  }
  size(); requestAnimationFrame(draw);
  window.addEventListener('resize', function () { size(); if (reduce) requestAnimationFrame(draw); });
  if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { var v = es[0].isIntersecting; if (v && !on && !reduce) { on = true; requestAnimationFrame(draw); } on = v; }).observe(hero);
  /* breathing label, in time with the rings (8 s cycle) */
  var lab = hero.querySelector('.hb-blabel');
  if (lab && !reduce) { var inh = true; setInterval(function () { inh = !inh; lab.textContent = inh ? 'Breathe in' : 'Breathe out'; }, 4000); }
  /* pointer depth on chips + rings */
  var stage = hero.querySelector('.hb-stage'), layers = [].slice.call(hero.querySelectorAll('[data-depth]')), rings = hero.querySelector('.hb-rings'), isa = hero.querySelector('.hb-isa');
  if (fine && !reduce && stage) {
    var tx = 0, ty = 0, cx = 0, cy = 0, raf = 0;
    hero.addEventListener('pointermove', function (e) { var r = hero.getBoundingClientRect(); tx = (e.clientX - r.left) / r.width - .5; ty = (e.clientY - r.top) / r.height - .5; if (!raf) raf = requestAnimationFrame(step); });
    hero.addEventListener('pointerleave', function () { tx = 0; ty = 0; if (!raf) raf = requestAnimationFrame(step); });
    function step() {
      cx += (tx - cx) * .08; cy += (ty - cy) * .08;
      layers.forEach(function (l) { var d = +l.dataset.depth; l.style.translate = (cx * d).toFixed(1) + 'px ' + (cy * d).toFixed(1) + 'px'; });
      if (rings) rings.style.translate = (cx * -12).toFixed(1) + 'px ' + (cy * -12).toFixed(1) + 'px';
      if (isa) isa.style.translate = (cx * 8).toFixed(1) + 'px 0';
      raf = (Math.abs(tx - cx) > .001 || Math.abs(ty - cy) > .001) ? requestAnimationFrame(step) : 0;
    }
  }
  /* count-up facts */
  if (!reduce) hero.querySelectorAll('[data-count]').forEach(function (b, i) {
    var to = +b.dataset.count, suf = b.dataset.suffix || '', st = null; b.textContent = '0' + suf;
    setTimeout(function () { requestAnimationFrame(function tick(now) { if (!st) st = now; var p = Math.min(1, (now - st) / 1400); b.textContent = Math.round(to * (1 - Math.pow(1 - p, 3))) + suf; if (p < 1) requestAnimationFrame(tick); }); }, 900 + i * 150);
  });
})();

/* ---------- icons without tiles + gentle motion; cards without glow; chatbot a11y (9 Nov) ---------- */
(function () {
  'use strict';
  var SKIP = 'nav, footer, .btn, button, .soc, .top-float, .wa-float, .hb-chat-btn, .hb-chat-win, .tn-form, .gdpr-box, .evt-tag, .evt-date-tag, .ecx, .hb-hero, .hb-world, .hm-node, [class*="orbit"], .hm-map, .hm-sys';
  function filled(cs) { return (cs.backgroundColor && cs.backgroundColor !== 'rgba(0, 0, 0, 0)' && cs.backgroundColor !== 'transparent') || (cs.backgroundImage && cs.backgroundImage !== 'none'); }
  function run() {
    var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var io = !reduce && 'IntersectionObserver' in window ? new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('hb-ico-in'); io.unobserve(e.target); } }); }, { threshold: .4 }) : null;
    document.querySelectorAll('i[class*="fa-"]').forEach(function (i) {
      if (i.closest(SKIP)) return;
      var p = i.parentElement, target = null, ci = getComputedStyle(i);
      if (filled(ci) && parseFloat(ci.width) >= 28) target = i;
      else if (p && p.children.length === 1 && !p.textContent.trim()) target = p;
      if (!target) return;
      target.classList.add('hb-ico');
      if (io) { target.classList.add('hb-ico-anim'); io.observe(target); }
      var host = target.parentElement, k = 0;
      while (host && k < 4 && host !== document.body) { if (/card|item|path|tile|box|step|trait|fact|feature|offer|pill|cell|panel|node/i.test(typeof host.className === 'string' ? host.className : '')) { host.classList.add('hb-ico-host'); break; } host = host.parentElement; k++; }
    });
    document.querySelectorAll('[class*="card"],[class*="path"],[class*="panel"],[class*="offer"],[class*="tile"]').forEach(function (c) {
      if (c.closest('.hb-hero, nav, footer')) return;
      ['::before', '::after'].forEach(function (ps) { var bi = getComputedStyle(c, ps).backgroundImage || ''; if (/radial-gradient/.test(bi)) c.classList.add('hb-noglow'); });
    });
  }
  function chat() {
    var x = document.getElementById('hb-chat-x'), btn = document.getElementById('hb-chat-btn'), inp = document.getElementById('hb-input'), send = document.querySelector('.hb-send'), win = document.getElementById('hb-chat-win');
    if (!win) return;
    if (x) x.setAttribute('aria-label', 'Close chat');
    if (send) send.setAttribute('aria-label', 'Send message');
    if (inp) inp.setAttribute('aria-label', 'Type your question');
    if (btn) { btn.setAttribute('role', 'button'); btn.setAttribute('tabindex', '0'); btn.setAttribute('aria-label', 'Open chat'); btn.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); btn.click(); } }); }
    win.setAttribute('role', 'dialog'); win.setAttribute('aria-label', 'HummingBeing assistant');
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && win.classList.contains('open')) { win.classList.remove('open'); if (btn) btn.focus(); } });
    win.addEventListener('click', function (e) {
      var a = e.target.closest('a.hb-link-btn'), start = document.getElementById('start');
      if (a && start && /\/book\b/.test(a.getAttribute('href') || '')) { e.preventDefault(); win.classList.remove('open'); start.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
    });
  }
  function go() { setTimeout(function () { run(); chat(); }, 60); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
})();

/* ---------- compact descriptions (9 Nov): card text to 3 lines with "More"; long text columns fold after 2 paragraphs ---------- */
(function () {
  'use strict';
  var SKIP = 'nav, footer, form, .hb-chat-win, .tn-faq, details, .faq-item, .hb-faq, .hb-hero, .tn-lead, .evt-card, .home-evt-card, .ecx, .gdpr-box, blockquote, [class*="quote"], [class*="testi"], .hb-world, .steps, .step, .hb-q, .hb-bird, .hx-opanel, [class*="opanel"], .rw-arc, .tc-how, .hb-globe';
  var CARD = /(^|\s)([\w-]*card[\w-]*|[\w-]+-item|[\w-]+-path|[\w-]+-step|step|[\w-]*trait[\w-]*|[\w-]*pillar[\w-]*|[\w-]*offer[\w-]*|[\w-]+-panel|[\w-]+-fact|[\w-]+-box|philo-item)(\s|$)/;
  function btn(label) { var b = document.createElement('button'); b.type = 'button'; b.className = 'hb-more'; b.textContent = label; b.setAttribute('aria-expanded', 'false'); return b; }
  function clampCards() {
    document.querySelectorAll('main p, section p').forEach(function (p) {
      if (p.closest(SKIP) || p.dataset.hbC) return;
      var host = p.parentElement, k = 0, inCard = false;
      while (host && k < 4) { if (CARD.test(typeof host.className === 'string' ? host.className : '')) { inCard = true; break; } host = host.parentElement; k++; }
      if (!inCard) return;
      var lh = parseFloat(getComputedStyle(p).lineHeight) || 22;
      if (p.scrollHeight <= lh * 2.4) return;
      p.dataset.hbC = '1'; p.classList.add('hb-clamp');
      var b = btn('More'); p.after(b);
      b.addEventListener('click', function () { var o = p.classList.toggle('hb-open'); b.setAttribute('aria-expanded', o ? 'true' : 'false'); b.textContent = o ? 'Less' : 'More'; });
    });
  }
  function foldColumns() {
    var seen = new Set();
    document.querySelectorAll('main p, section p').forEach(function (p) {
      var col = p.parentElement; if (!col || seen.has(col) || p.closest(SKIP)) return; seen.add(col);
      if (CARD.test(typeof col.className === 'string' ? col.className : '')) return;
      var ps = [].filter.call(col.children, function (c) { return c.tagName === 'P' && !c.classList.contains('hb-clamp') && c.textContent.trim().length > 60; });
      if (ps.length < 3) return;
      var rest = ps.slice(2), words = rest.reduce(function (n, x) { return n + x.textContent.split(/\s+/).length; }, 0);
      if (words < 25) return;
      rest.forEach(function (x) { x.classList.add('hb-fold-rest'); x.hidden = true; });
      var b = btn('Read more'); rest[rest.length - 1].after(b);
      b.addEventListener('click', function () { var open = b.getAttribute('aria-expanded') !== 'true'; rest.forEach(function (x) { x.hidden = !open; }); b.setAttribute('aria-expanded', open ? 'true' : 'false'); b.textContent = open ? 'Show less' : 'Read more'; });
    });
  }
  function go() { setTimeout(function () { foldColumns(); clampCards(); }, 120); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
})();

/* ---------- section video loops (9 Nov): silent, play only while on screen, poster only for reduced motion ---------- */
(function () {
  'use strict';
  var vids = [].slice.call(document.querySelectorAll('video[data-hb-vid]'));
  if (!vids.length) return;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  vids.forEach(function (v) { v.muted = true; v.setAttribute('muted', ''); v.removeAttribute('controls'); });
  if (reduce || !('IntersectionObserver' in window)) return;
  /* 25 Nov 2026 a11y audit (WCAG 2.2.2): tap / click / Enter / Space pauses a loop and plays it again; a paused loop
     stays paused when it scrolls back into view */
  var io = new IntersectionObserver(function (es) {
    es.forEach(function (e) {
      var v = e.target;
      if (e.isIntersecting) { if (v.dataset.hbPaused) return; if (v.preload === 'none') { v.preload = 'auto'; v.load(); } var p = v.play(); if (p && p.catch) p.catch(function () {}); }
      else v.pause();
    });
  }, { threshold: .25 });
  vids.forEach(function (v) {
    io.observe(v);
    v.setAttribute('tabindex', '0'); v.setAttribute('role', 'button'); v.setAttribute('aria-label', 'Pause video'); v.style.cursor = 'pointer';
    var toggle = function () {
      if (v.paused) { delete v.dataset.hbPaused; var p = v.play(); if (p && p.catch) p.catch(function () {}); v.setAttribute('aria-label', 'Pause video'); }
      else { v.dataset.hbPaused = '1'; v.pause(); v.setAttribute('aria-label', 'Play video'); }
    };
    v.addEventListener('click', toggle);
    v.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); } });
  });
})();

/* ---------- primary buttons: dark-blue wave layer (9 Nov) ---------- */
(function () {
  'use strict';
  var SEL = '.btn, .tn-btn, .nav-cta, .hb-link-btn, .tn-form button[type=submit], #contact-form button[type=submit]';
  var NOT = /(^|\s)(btn-outline|evt-btn-2|home-evt-btn2|tn-btn-2|btn-secondary|btn-dark|btn-soldout|btn-ended|ce-soldbtn)(\s|$)/;
  function add(root) {
    (root || document).querySelectorAll(SEL).forEach(function (b) {
      if (b.classList.contains('hb-has-wave') || NOT.test(b.className) || b.closest('.hb-chat-btn')) return;
      var w = document.createElement('span'); w.className = 'hb-bwave'; w.setAttribute('aria-hidden', 'true');
      b.insertBefore(w, b.firstChild); b.classList.add('hb-has-wave');
    });
  }
  function go() { add(); setTimeout(add, 900); setTimeout(add, 2500); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
  var mo = new MutationObserver(function (ms) { ms.forEach(function (m) { m.addedNodes.forEach(function (n) { if (n.nodeType === 1) add(n.parentNode || n); }); }); });
  mo.observe(document.documentElement, { childList: true, subtree: true });
})();

/* ---------- Odoo native forms (24 Nov 2026) ----------
   When this site is served by Odoo (www.hummingbeing.com = bhdasia database, website 2), every form that
   calls sendLead() is answered by Odoo itself instead of the Google Sheet:
   - free-call / contact / programme enquiries and event registrations -> CRM lead (website_crm form,
     team "BHD Asia - all websites", salesperson Isabelle, so Odoo emails her each lead);
   - newsletter sign-ups (inquiry "Newsletter signup") -> Email Marketing list "HummingBeing newsletter".
   Odoo protects its public forms with Cloudflare Turnstile, so pages with a form load the same invisible
   Turnstile widget Odoo's own forms use and keep a fresh token ready (no wait before the event-payment
   redirect). Bot-looking leads keep the "Possible spam" title. Off Odoo nothing changes.
   2 Dec 2026 (owner): Odoo CRM ONLY - no Lead Capture sheet / no email to Isabelle's inbox any more. A lead Odoo
   refuses is retried once with a fresh spam-check token; it is also kept on this browser until Odoo confirms it and
   re-sent on the visitor's next page view, and if it still fails the visitor sees a note to try again or WhatsApp. */
(function () {
  'use strict';
  var O = window.odoo;
  if (!O || !O.csrf_token || typeof window.sendLead !== 'function') return;
  var LIST_ID = 2, SITEKEY = '0x4AAAAAAFzBZajh6muadkH3';
  /* page -> Odoo event (bhdasia DB, synced 24 Nov 2026): registration leads carry the event in CRM */
  var EVENTS = { '/event-body-in-the-room': 5, '/event-breath-as-medicine': 12, '/event-art-of-conscious-rest': 13,
    '/event-intro-tre-singapore-2027': 14, '/event-shaking-to-shaping-singapore': 15, '/event-tre-module1-lisbon': 16,
    '/event-tre-certification-lisbon': 17, '/event-tre-module1-online-scotland': 18, '/event-certification-2027': 6,
    '/event-certification-2027-foundational': 6, '/event-certification-2027-growth': 6, '/event-certification-2027-refresher': 6 };
  var tok = null, wid = null, box = null, panel = null, waiters = [], asking = false, used = false;
  function hasForm() { return !!document.querySelector('form.tn-lead-form, #contact-form, #reg-config, form input[type=email]'); }
  function gotToken(t) { tok = t; var w = waiters; waiters = []; w.forEach(function (f) { f(t); }); }
  function render() {
    if (!window.turnstile || wid !== null) return;
    box = document.createElement('div'); box.className = 'hb-ts';
    /* 25 Nov 2026 phone audit: the widget stays invisible unless Cloudflare needs the visitor to tick "Verify you are
       human"; when it does, that box belongs in the main form above its button, not pinned over the page corner. */
    var forms = [].slice.call(document.querySelectorAll('form')).filter(function (f) { return f.querySelector('input[type=email]'); });
    forms.sort(function (a, b) { return b.querySelectorAll('input,select,textarea').length - a.querySelectorAll('input,select,textarea').length; });
    var f = forms[0], btn = f && f.querySelector('button[type=submit], input[type=submit], button:not([type])');
    /* collapsed (no empty gap above the button) until Cloudflare actually asks for the tick */
    var SHUT = 'height:0;margin:0;max-width:100%;overflow:hidden', OPEN = 'height:auto;margin:.6rem 0;max-width:100%;overflow:hidden';
    if (btn && btn.parentNode) { box.style.cssText = SHUT; btn.parentNode.insertBefore(box, btn); }
    else if (f) { box.style.cssText = SHUT; f.appendChild(box); }
    else { SHUT = 'position:fixed;left:12px;bottom:12px;z-index:2147483000;height:0;overflow:hidden'; OPEN = 'position:fixed;left:12px;bottom:12px;z-index:2147483000';
      box.style.cssText = SHUT; document.body.appendChild(box); }
    /* 2 Dec 2026 (owner: fix /book): some pages (Book a Session, event registrations) hide their form the moment it is
       sent, so a "Verify you are human" box asked for after that sat inside a hidden form and nobody could tick it.
       When Cloudflare asks and the box cannot be seen, the check moves to a small card at the bottom of the screen. */
    var OPTS = { sitekey: SITEKEY, appearance: 'interaction-only',   /* 2 Dec 2026: no fixed action (newsletter refused 'website_form' tokens) */
      callback: gotToken, 'expired-callback': function () { tok = null; },
      'error-callback': function () { tok = null; },
      'before-interactive-callback': function () {
        asking = true; box.style.cssText = OPEN;
        if (panel && panel.contains(box)) panel.style.display = '';
        else if (!box.getClientRects().length) setTimeout(moveOut, 0);
      },
      'after-interactive-callback': function () { asking = false; box.style.cssText = SHUT; if (panel) panel.style.display = 'none'; } };
    function moveOut() {
      if (panel || !window.turnstile) return;
      try { window.turnstile.remove(wid); } catch (e) {}
      panel = document.createElement('div'); panel.id = 'hb-ts-panel'; panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', 'Security check');
      panel.style.cssText = 'position:fixed;left:50%;bottom:16px;transform:translateX(-50%);z-index:2147483001;width:max-content;max-width:calc(100vw - 32px);background:#fff;color:#1d2433;border-radius:12px;padding:14px 16px 10px;font-size:14px;line-height:1.5;box-shadow:0 12px 40px rgba(0,0,0,.3)';
      panel.innerHTML = '<p style="margin:0 0 8px;max-width:320px">One last step: please tick the box so your details reach Isabelle.</p>';
      box = document.createElement('div'); box.className = 'hb-ts';
      SHUT = 'max-width:100%;overflow:hidden'; OPEN = SHUT; box.style.cssText = SHUT;
      panel.appendChild(box); document.body.appendChild(panel);
      try { wid = window.turnstile.render(box, OPTS); } catch (e) { wid = null; }
    }
    try { wid = window.turnstile.render(box, OPTS); } catch (e) { wid = null; }
  }
  function loadTs() {
    if (window.turnstile) { render(); return; }
    if (document.getElementById('hb-ts-api')) return;
    var sc = document.createElement('script'); sc.id = 'hb-ts-api'; sc.async = true;
    sc.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    sc.onload = render; document.head.appendChild(sc);
  }
  function token(ms) {   /* a fresh token, or null after ms */
    if (tok) { var t = tok; tok = null; used = true; return Promise.resolve(t); }
    /* the last token was spent: ask Cloudflare for the next one only now (not straight after a send, which
       could pop up a "Verify you are human" box after the visitor's thank-you) */
    if (used && wid !== null) { used = false; reset(); }
    loadTs();
    return new Promise(function (res) {
      var t0 = Date.now(), done = false, f = function (t) { if (!done) { done = true; tok = null; if (t) used = true; res(t); } };
      waiters.push(f);
      (function wait() { setTimeout(function () { if (done) return; if (asking && Date.now() - t0 < 90000) { wait(); return; } f(null); }, ms); })();
    });
  }
  function reset() { try { if (window.turnstile && wid !== null) window.turnstile.reset(wid); } catch (e) {} }
  var QKEY = 'hb-lead-queue-v1';
  function q(v) { try { if (v === undefined) return JSON.parse(localStorage.getItem(QKEY) || '[]'); if (v.length) localStorage.setItem(QKEY, JSON.stringify(v)); else localStorage.removeItem(QKEY); } catch (e) {} return []; }
  function qAdd(d) { var l = q(); l.push(d); q(l.slice(-5)); }
  function qDel(d) { q(q().filter(function (x) { return x._qid !== d._qid; })); }
  function failNote() {
    if (document.getElementById('hb-lead-fail')) return;
    var n = document.createElement('div'); n.id = 'hb-lead-fail'; n.setAttribute('role', 'alert');
    n.style.cssText = 'position:fixed;left:50%;bottom:16px;transform:translateX(-50%);z-index:2147483001;max-width:min(520px,calc(100vw - 32px));background:#1d2433;color:#fff;border-radius:12px;padding:14px 16px;font-size:14px;line-height:1.5;box-shadow:0 12px 40px rgba(0,0,0,.3)';
    n.innerHTML = 'Sorry, your details did not reach us just now. Please send the form again, or <a href="https://wa.me/818065151778" target="_blank" rel="noopener" style="color:#F5A623;font-weight:700">WhatsApp Isabelle</a>. <button type="button" style="margin-left:6px;background:none;border:0;color:#fff;text-decoration:underline;cursor:pointer;font:inherit">Close</button>';
    n.querySelector('button').addEventListener('click', function () { n.remove(); });
    document.body.appendChild(n);
  }
  /* 2 Dec 2026 (owner: "proper formatting of leads"): one layout for every HummingBeing lead in Odoo CRM.
     Title "<Name> — <what> (HummingBeing)". Notes = short sections (MESSAGE, ANSWERS, CONSENT, SUBMITTED, SOURCE),
     plain lines: Odoo's website form escapes HTML and makes paragraphs from blank lines itself.
     Keep the words "Event registration" / "Discovery call" in titles and "Website: HummingBeing", "Interest:",
     "Service:" in Notes: Odoo's "Categorise website leads" rule reads them for the tags and the event. */
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function sgt(ms) {   /* "2 Dec 2026, 3:36 PM (SGT)" - Singapore time, UTC+8, no daylight saving */
    var x = new Date((+ms || Date.now()) + 8 * 3600e3), h = x.getUTCHours(), m = x.getUTCMinutes();
    return x.getUTCDate() + ' ' + MON[x.getUTCMonth()] + ' ' + x.getUTCFullYear() + ', ' + (h % 12 || 12) + ':' + (m < 10 ? '0' : '') + m + ' ' + (h < 12 ? 'AM' : 'PM') + ' (SGT)';
  }
  var YN = function (v) { return /^(yes|y|on|true|1)$/i.test(String(v).trim()) ? 'Yes' : 'No'; };
  function consentLines(sum, agreed) {   /* "Agreed to processing of details: YES | Marketing email/SMS: no | ..." -> one line per box */
    var out = [], proc = false;
    String(sum || '').replace(/^GDPR:\s*/i, '').split(/\s*\|\s*/).forEach(function (p) {
      var m = p.match(/^(Agreed to processing of details|Marketing email\/SMS|Share with partners\/JV):\s*(\S+)/i);
      if (!m) return;
      if (/^Agreed/i.test(m[1])) { proc = true; out.push('Use of my details for this request: ' + YN(m[2])); }
      else out.push((/^Marketing/i.test(m[1]) ? 'Marketing email/SMS' : 'Share with partners/JV') + ': ' + YN(m[2]));
    });
    if (agreed && !proc) out.unshift('Use of my details for this request: Yes');
    return out.length ? out : ['Not recorded'];
  }
  function notes(d) {
    var src = String(d.source || ''), inq = String(d.inquiry || ''), spam = '';
    var sp = inq.match(/^Possible spam(?: \(([^)]*)\))?\s*—\s*/);
    if (sp) { spam = sp[1] ? 'Possible spam (' + sp[1] + ')' : 'Possible spam (flagged by the spam check)'; inq = inq.slice(sp[0].length); }
    var title = String(d._title || '').split('|')[0].replace(/\s*[—–-]\s*HummingBeing\s*$/i, '').trim();
    var path = ''; try { path = new URL(d._page || location.href).pathname; } catch (e) {}
    /* message: the form's own text; labelled bits some forms pack into it ("Country: x | Heard via: y") become answers */
    var msg = [], got = {}, agreed = false;
    String(d.message || '').split(/\s*\|\s*/).forEach(function (p) {
      if (!p) return;
      var m = p.match(/^(Heard via|Country|Discount code|Payment plan|Message|Registration consent|GDPR|Agreed to processing of details|Marketing email\/SMS|Share with partners\/JV):\s*([\s\S]*)$/i);
      if (!m) { if (!/^\d{4}-\d\d-\d\dT[\d:.]+Z\)?$/.test(p)) msg.push(p); return; }
      var k = m[1].toLowerCase(), v = m[2].trim();
      if (k === 'message') { if (v) msg.push(v); }
      else if (k === 'registration consent') agreed = /^yes/i.test(v);
      else if (k === 'gdpr' || k === 'agreed to processing of details' || k === 'marketing email/sms' || k === 'share with partners/jv') { /* on the CONSENT lines */ }
      else if (v && v !== '—' && v !== '-') got[k] = v;
    });
    var reg = /^Event registration/i.test(inq), book = /Book a Session/i.test(src), call = d._kind === 'call';
    var ev = reg ? (inq.replace(/^Event registration\s*(?:enquiry)?\s*[—:-]?\s*/i, '').trim() || title || 'event') : '';
    var what = reg ? 'Event registration: ' + ev
      : book ? 'Session booking' + (inq ? ': ' + inq : '')
      : call ? 'Discovery call' + (inq && inq !== 'Free discovery call' ? ': ' + inq : '')
      : (inq || 'Website enquiry');
    var ans = [];
    if (call && inq && inq !== 'Free discovery call') ans.push('Interest: ' + inq);
    if (book && inq) ans.push('Service: ' + inq);
    if (reg) ans.push('Event: ' + ev);
    if (d.event && d.event !== ev) ans.push((book ? 'Location: ' : 'Date / option: ') + d.event);
    if (d.payment_plan || got['payment plan']) ans.push('Payment plan: ' + (d.payment_plan || got['payment plan']));
    if (d.country || got.country) ans.push('Country: ' + (d.country || got.country));
    if (got['discount code'] || d.code) ans.push('Discount code: ' + (got['discount code'] || d.code));
    if (got['heard via']) ans.push('Heard about us via: ' + got['heard via']);
    if (!call && !reg && !book && inq) ans.unshift('Enquiry: ' + inq);
    var form = call ? (src.split(' · ')[0] || 'Free call form') : book ? 'Book a session form' : reg ? 'Event registration form' : (src.split(' · ')[0] || 'Website form');
    var S = [];
    if (msg.length) S.push('MESSAGE\n' + msg.join('\n'));
    if (ans.length) S.push('ANSWERS\n' + ans.join('\n'));
    S.push('CONSENT\n' + consentLines(d.gdpr_consent, agreed || reg).join('\n'));
    S.push('SUBMITTED\n' + sgt(d._ts));
    S.push('SOURCE\nWebsite: HummingBeing\nForm: ' + form + '\nPage: ' + (path === '/' ? 'Home' : (title || path)) + '\nLink: ' + (d._page || location.href) +
      (spam ? '\nCheck: ' + spam : ''));
    var who = d.name || d.email || 'Website visitor';
    return { reg: reg, text: S.join('\n\n'), title: (spam ? 'Possible spam — ' : '') + who + ' — ' + what + ' (HummingBeing)' };
  }
  window.hbLeadNotes = notes;   /* for checks in the console */
  function lead(d, t) {
    var fd = new FormData();
    fd.append('csrf_token', O.csrf_token);
    fd.append('turnstile_captcha', t);
    var nl = notes(d);
    fd.append('name', nl.title);
    fd.append('contact_name', d.name || '');
    fd.append('email_from', d.email || '');
    fd.append('phone', d.phone || '');
    var loc = d._page ? new URL(d._page) : location;
    var evId = EVENTS[loc.pathname.replace(/\.html$/, '').replace(/\/$/, '')];
    if (evId && nl.reg) fd.append('event_id', String(evId));
    fd.append('description', nl.text);
    return fetch('/website/form/crm.lead', { method: 'POST', body: fd, credentials: 'same-origin', keepalive: true })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (j) { if (!j || !j.id) throw new Error('lead not saved'); return j; });
  }
  function subscribe(email, t) {
    return fetch('/website_mass_mailing/subscribe', {
      method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', method: 'call', params: { list_id: LIST_ID, value: email, subscription_type: 'email', turnstile_captcha: t } })
    }).then(function (r) { return r.json(); })
      .then(function (j) {
        var res = j && j.result;
        if (!j || j.error || !res || res.toast_type === 'danger' || res.toast_type === 'warning') throw new Error('subscribe refused');
        return j;
      });
  }
  function attempt(data, news, ms) {
    return token(ms).then(function (t) {
      if (!t) throw new Error('no turnstile token');
      return news ? subscribe(data.email, t) : lead(data, t);
    }).then(function (j) { return j; }, function (e) { used = false; reset(); throw e; });
  }
  /* one send at a time: every send needs its own spam-check token (a token used twice is refused) */
  var chain = Promise.resolve();
  function deliver(data, quiet) {
    var news = !/^Possible spam/.test(data.inquiry || '') && data.email && /newsletter/i.test(data.inquiry || '');
    var p = chain.then(function () {
      return attempt(data, news, 8000).catch(function () { return attempt(data, news, 12000); });
    }).then(function (j) { qDel(data); return j; },
      function (e) { if (data._inline) qDel(data); else if (!quiet) failNote(); throw e; });   /* the form itself says so and the visitor sends again */
    chain = p.catch(function () {});
    return p;
  }
  window.sendLead = function (data) {
    data = data || {};
    if (!data.gdpr_consent && window.gdprConsentSummary) { try { data.gdpr_consent = window.gdprConsentSummary(); } catch (e) {} }
    var bot = false;
    try { bot = window.leadLooksLikeBot(data); } catch (e) {}
    if (bot && !/^Possible spam/.test(data.inquiry || '')) data.inquiry = 'Possible spam — ' + (data.inquiry || '');
    data._qid = Date.now() + '-' + Math.random().toString(36).slice(2, 8);
    data._page = location.href; data._title = document.title; data._ts = Date.now();
    qAdd(data);
    return deliver(data, false);
  };
  /* a lead kept from an earlier page (send cut off by a page change, or refused) goes again, quietly */
  function resend() { q().forEach(function (d) { deliver(d, true).catch(function () {}); }); }
  function boot() { if (hasForm() || q().length) loadTs(); if (q().length) setTimeout(resend, 1500); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();


/* 3 Dec 2026 (owner): every HB form follows the home free-call form — labels "Your name *" with a red star,
   "Fields marked * are required." above the fields, phone required on /book (same as every lead form). CSS in hb-tn.css. */
(function () {
  var MAP = { 'first name': 'First name', 'last name': 'Last name', 'email address': 'Email', 'email': 'Email',
              'whatsapp / phone': 'Phone / WhatsApp', 'phone / whatsapp': 'Phone / WhatsApp', 'full name': 'Full name' };
  function run() {
    var forms = document.querySelectorAll('form.evtl-form, form.bk-form');
    for (var k = 0; k < forms.length; k++) {
      var f = forms[k];
      if (f.classList.contains('bk-form')) { var ph = f.querySelector('#phone'); if (ph) ph.required = true; }
      var labels = f.querySelectorAll('.evtl-field > label, .bk-fld > label');
      for (var j = 0; j < labels.length; j++) {
        var l = labels[j]; if (l.getAttribute('data-std')) continue;
        var c = l.htmlFor ? document.getElementById(l.htmlFor) : l.parentNode.querySelector('input,select,textarea');
        var t = l.textContent.replace(/\*/g, '').replace(/\s*\(optional\)\s*/i, ' ').replace(/\s+/g, ' ').trim();
        l.textContent = MAP[t.toLowerCase()] || t;
        if (c && c.required) { var i = document.createElement('i'); i.textContent = '*'; i.setAttribute('aria-hidden', 'true'); l.appendChild(document.createTextNode(' ')); l.appendChild(i); }
        l.setAttribute('data-std', '1');
      }
      if (!f.querySelector('.tn-req-note')) {
        var first = f.querySelector('.evtl-field, .form-row, .bk-fld');
        if (first) { var p = document.createElement('p'); p.className = 'tn-req-note'; p.textContent = 'Fields marked * are required.'; first.parentNode.insertBefore(p, first); }
      }
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run); else run();
})();

/* 3 Dec 2026 (owner, mobile audit): a past event page keeps no working registration - the form is replaced by a
   short note and the "Register" buttons point to upcoming events. */
(function () {
  function run() {
    if (!document.querySelector('.ce-status.is-past')) return;
    var forms = document.querySelectorAll('form.evtl-form, form.reg-form');
    for (var i = 0; i < forms.length; i++) {
      var f = forms[i]; if (f.getAttribute('data-past')) continue; f.setAttribute('data-past', '1');
      var p = document.createElement('p'); p.className = 'tn-req-note';
      p.innerHTML = 'This event has passed, so registration is closed. <a href="/events">See upcoming events</a>.';
      f.parentNode.insertBefore(p, f); f.style.display = 'none';
      var gb = f.parentNode.querySelector('.gdpr-box'); if (gb && !f.contains(gb)) gb.style.display = 'none';
      var ps = f.parentNode.querySelectorAll('p'); for (var q = 0; q < ps.length; q++) { if (/discount code\? Enter it above/i.test(ps[q].textContent)) ps[q].style.display = 'none'; }
    }
    var as = document.querySelectorAll('a[href="#register"]');
    for (var j = 0; j < as.length; j++) { as[j].setAttribute('href', '/events'); as[j].textContent = 'See upcoming events'; }
  }
  /* the "passed" badge is drawn by the page's own script, so check again once the page has finished */
  function later() { run(); setTimeout(run, 1500); setTimeout(run, 4000); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', later); else later();
  window.addEventListener('load', run);
})();
