/* TRE™ in Singapore — site behaviour (v2)
   - header scroll state, scroll progress, back-to-top
   - mobile navigation
   - staggered scroll reveal, stat count-up, button ripple, CTA spotlight
   - events grid (filters, countdown, past/upcoming) fed by events-data.js
   - contact form (mailto fallback or POST endpoint)
   All motion respects prefers-reduced-motion.
*/
(function () {
  'use strict';

  var REDUCED = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var ICONS = {
    calendar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>',
    clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
    pin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s7-6.2 7-12a7 7 0 0 0-14 0c0 5.8 7 12 7 12z"/><circle cx="12" cy="10" r="2.5"/></svg>',
    user: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg>',
    award: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="9" r="6"/><path d="M8.5 14 7 22l5-3 5 3-1.5-8"/></svg>',
    up: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5M5 12l7-7 7 7"/></svg>'
  };
  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  function $(sel, ctx) { return (ctx || document).querySelector(sel); }
  function $all(sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function parseDate(iso) {
    var m = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/.exec(iso || '');
    if (!m) return null;
    return new Date(+m[1], +m[2] - 1, +m[3], m[4] ? +m[4] : 0, m[5] ? +m[5] : 0);
  }
  function endOfDay(d) { var e = new Date(d); e.setHours(23, 59, 59, 999); return e; }
  function isExternal(url) { return /^https?:/.test(url || ''); }

  /* ---------- Header: scroll state + progress bar + back to top ---------- */
  function initChrome() {
    var header = $('.site-header');
    var bar = document.createElement('div'); bar.className = 'scroll-progress'; document.body.appendChild(bar);
    var top = document.createElement('button'); top.className = 'to-top'; top.type = 'button'; top.setAttribute('aria-label', 'Back to top'); top.innerHTML = ICONS.up;
    document.body.appendChild(top);
    top.addEventListener('click', function () { window.scrollTo({ top: 0, behavior: REDUCED ? 'auto' : 'smooth' }); });

    var ticking = false;
    /* see-through header (layer.css): it stays clear while the page's opening hero is still under it */
    var heroHead = document.body.classList.contains('hero-head') ? $('.under-head') : null;
    /* perf 8 Nov: every layout read happens first, then the writes (no forced reflow per scroll frame);
       sizes are cached and refreshed on resize, and the hero is only measured while it can still be under the bar */
    var hero = null, inner = null, copy = null, credit = null, hh = 0, maxY = 0, heroEnd = Infinity;
    function measure() {
      maxY = document.documentElement.scrollHeight - window.innerHeight;
      if (heroHead && header) {
        hero = heroHead.matches('.hx, .hero-full') ? heroHead : ($('.hx, .hero-full', heroHead) || heroHead);
        inner = $('.hx-inner, .hero-full-content', hero);
        copy = inner && (inner.querySelector('.hero-copy > *, .crumbs, .breadcrumb, h1') || inner.firstElementChild || inner);
        credit = $('.hx-credit', hero);
        hh = header.offsetHeight + 6;
        var r = hero.getBoundingClientRect(); heroEnd = r.bottom + (window.scrollY || 0);
      }
    }
    var state = {};
    function update() {
      var y = window.scrollY || document.documentElement.scrollTop;
      var past = null;
      if (hero) {
        if (y > heroEnd + 40) past = true;
        else {
          var reached = function (el) { if (!el) return false; var r = el.getBoundingClientRect(); return r.height > 0 && r.top < hh && r.bottom > 0; };
          past = hero.getBoundingClientRect().bottom <= hh || reached(copy) || (copy && copy.getBoundingClientRect().bottom <= 0) || reached(credit);
        }
      }
      /* writes only when something changed */
      var sc = y > 8, show = y > 640, k = (maxY > 0 ? Math.min(1, y / maxY) : 0).toFixed(3);
      if (header && state.sc !== sc) { header.classList.toggle('scrolled', sc); state.sc = sc; }
      if (past !== null && state.past !== past) { document.body.classList.toggle('past-hero', past); state.past = past; }
      if (state.k !== k) { bar.style.transform = 'scaleX(' + k + ')'; state.k = k; }   /* transform, not width */
      if (state.show !== show) { top.classList.toggle('show', show); state.show = show; }
      ticking = false;
    }
    window.addEventListener('scroll', function () { if (!ticking) { requestAnimationFrame(update); ticking = true; } }, { passive: true });
    var rz = 0;
    window.addEventListener('resize', function () { clearTimeout(rz); rz = setTimeout(function () { measure(); update(); }, 120); }, { passive: true });
    window.addEventListener('load', function () { measure(); update(); });
    if ('ResizeObserver' in window) { var ro = 0; new ResizeObserver(function () { clearTimeout(ro); ro = setTimeout(function () { measure(); update(); }, 200); }).observe(document.body); }
    measure(); update();
  }

  /* ---------- Navigation ---------- */
  function initNav() {
    var toggle = $('.nav-toggle'), nav = $('.nav');
    if (!toggle || !nav) return;
    function setOpen(open) { nav.classList.toggle('open', open); toggle.setAttribute('aria-expanded', open ? 'true' : 'false'); }
    toggle.addEventListener('click', function () { setOpen(!nav.classList.contains('open')); });
    document.addEventListener('click', function (e) { if (!nav.contains(e.target) && !toggle.contains(e.target)) setOpen(false); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') setOpen(false); });
  }

  /* ---------- Year ---------- */
  function initYear() { $all('[data-year]').forEach(function (el) { el.textContent = new Date().getFullYear(); }); }

  /* ---------- Reveal (staggered per parent) + count-up ---------- */
  function initReveal() {
    var els = $all('.reveal');
    // give siblings a stagger index
    var groups = new Map();
    els.forEach(function (el) {
      var p = el.parentElement; var n = groups.get(p) || 0; el.style.setProperty('--i', n); groups.set(p, n + 1);
    });
    if (!('IntersectionObserver' in window) || REDUCED) { els.forEach(function (el) { el.classList.add('in'); }); countUpAll(); return; }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add('in'); countUp(en.target); io.unobserve(en.target); }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
    els.forEach(function (el) { io.observe(el); });
    setTimeout(function () { els.forEach(function (el) { el.classList.add('in'); }); }, 2500);
  }
  function countUpAll() { $all('.stat b').forEach(animateNumber); }
  function countUp(scope) { $all('.stat b', scope).forEach(animateNumber); if (scope.matches && scope.matches('.stat')) animateNumber($('b', scope)); }
  function animateNumber(el) {
    if (!el || el.dataset.done) return;
    var text = el.textContent.trim();
    if (!/^\d{1,4}$/.test(text)) return; // only plain integers
    el.dataset.done = '1';
    var target = parseInt(text, 10), start = null, dur = 1100;
    if (REDUCED) { el.textContent = target; return; }
    function frame(ts) {
      if (!start) start = ts;
      var p = Math.min(1, (ts - start) / dur); var eased = 1 - Math.pow(1 - p, 3);
      el.textContent = Math.round(target * eased);
      if (p < 1) requestAnimationFrame(frame); else el.textContent = target;
    }
    requestAnimationFrame(frame);
  }

  /* ---------- Button ripple + CTA spotlight ---------- */
  function initInteractions() {
    if (REDUCED) return;
    document.addEventListener('pointerdown', function (e) {
      var btn = e.target.closest ? e.target.closest('.btn') : null;
      if (!btn) return;
      var r = btn.getBoundingClientRect(); var size = Math.max(r.width, r.height);
      var s = document.createElement('span'); s.className = 'ripple';
      s.style.width = s.style.height = size + 'px';
      s.style.left = (e.clientX - r.left - size / 2) + 'px'; s.style.top = (e.clientY - r.top - size / 2) + 'px';
      btn.appendChild(s); setTimeout(function () { s.remove(); }, 600);
    });
    $all('.cta-band').forEach(function (band) {
      band.addEventListener('pointermove', function (e) {
        var r = band.getBoundingClientRect();
        band.style.setProperty('--mx', ((e.clientX - r.left) / r.width * 100) + '%');
        band.style.setProperty('--my', ((e.clientY - r.top) / r.height * 100) + '%');
      });
    });
  }

  /* ---------- Events ---------- */
  /* Event times in the data are wall-clock times at the event's own place: Singapore by default, or ev.tz
     (Bucharest venues get 'Europe/Bucharest' automatically). Every visitor, in any time zone, sees the same moment:
     an event is "past" once its last day has ended there, and the countdown runs to the real start. */
  function eventTz(ev) { return ev.tz || (/bucharest|romania/i.test((ev.location || '') + ' ' + (ev.venue || '')) ? 'Europe/Bucharest' : 'Asia/Singapore'); }
  function tzOffset(tz, t) { /* minutes east of UTC in zone tz at instant t */
    try {
      var p = {};
      new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' })
        .formatToParts(new Date(t)).forEach(function (x) { p[x.type] = +x.value; });
      return Math.round((Date.UTC(p.year, p.month - 1, p.day, p.hour % 24, p.minute, p.second) - Math.floor(t / 1000) * 1000) / 60000);
    } catch (e) { return tz === 'Europe/Bucharest' ? 120 : 480; }
  }
  function zoned(y, mo, d, h, mi, tz) { var g = Date.UTC(y, mo, d, h, mi); var t = g - tzOffset(tz, g) * 60000; return new Date(g - tzOffset(tz, t) * 60000); }
  function eventDate(iso, tz, lastMoment) {
    var m = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/.exec(iso || ''); if (!m) return null;
    if (lastMoment) return new Date(zoned(+m[1], +m[2] - 1, +m[3], 23, 59, tz).getTime() + 59999);
    return zoned(+m[1], +m[2] - 1, +m[3], m[4] ? +m[4] : 0, m[5] ? +m[5] : 0, tz);
  }
  function normaliseEvents(list) {
    var now = new Date();
    return list.map(function (ev) {
      var tz = eventTz(ev);
      var start = eventDate(ev.start, tz);
      var end = eventDate(ev.end || ev.start, tz, true);
      var copy = Object.assign({}, ev);
      copy._tz = tz; copy._start = start; copy._end = end; copy._past = end < now; copy._soldOut = !!ev.soldOut; copy._live = !copy._past && start < now;
      copy._off = ev.status === 'postponed' || ev.status === 'cancelled';  /* never counted down to */
      return copy;
    });
  }
  window.TRE_normaliseEvents = normaliseEvents;  /* the chatbot uses the same rules */
  function chipFor(ev) {
    if (ev.chip) return { top: ev.chip.top, bottom: ev.chip.bottom };
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(ev.start || '');  /* the event's own calendar date, not the visitor's */
    return m ? { top: String(+m[3]), bottom: MONTHS[+m[2] - 1] + ' ' + m[1] } : { top: '', bottom: '' };
  }
  function themeFor(ev) {
    if (ev.theme) return ev.theme;
    switch (ev.category) { case 'Certification': return 'theme-deep'; case 'Workshop': return 'theme-bronze'; case 'Community': return 'theme-green'; case 'Coaching': return 'theme-orange'; default: return ''; }
  }
  function statusFor(ev) {
    if (ev._past) return '<span class="event-status past">Completed</span>';
    if (ev.status === 'cancelled') return '<span class="event-status soldout">Cancelled</span>';
    if (ev.status === 'postponed') return '<span class="event-status soldout">Postponed · waitlist open</span>';
    if (ev._soldOut) return '<span class="event-status soldout">Sold out · waitlist open</span>';
    if (ev._live) return '<span class="event-status progress">In progress · later modules open</span>';
    if (ev.sample) return '<span class="event-status">Sample listing · details to confirm</span>';
    if (ev.isNew) return '<span class="event-status new">New</span>';
    return '<span class="event-status live">Registration open</span>';
  }
  function detailUrl(ev) { return ev.page ? ROOT + ev.page : ev.slug ? recUrl('events', ev.slug) : (ev.link || '#'); }   /* ev.page: a card-only record whose page is a regular page (the 2027 packages) */
  var ROOT = (function () { var s = document.querySelector('script[src*="events-data.js"]'), src = s ? s.getAttribute('src') : ''; var m = /^(.*?)assets\/js\/events-data\.js/.exec(src); return m ? m[1] : (/\/web\/content\//.test(src) ? '/' : ''); })();   /* Odoo long-cache URL /web/content/<id>/... = site root (25 Nov 2026) */
  /* Clean URLs. A record with a static page generated by the build (window.TRE_STATIC) links to it;
     a record added to the data since the last build still works through the ?id= template. */
  function recUrl(kind, id) {
    if (kind === 'events') { var pg = (window.TRE_EVENTS || []).filter(function (e) { return e.slug === id && e.page; })[0]; if (pg) return ROOT + pg.page; }
    var list = (window.TRE_STATIC || {})[kind] || [];
    if (list.indexOf(id) > -1) return ROOT + kind + '/' + id;
    return ROOT + (kind === 'events' ? 'event' : 'facilitator') + '?id=' + encodeURIComponent(id);
  }
  /* a link from the data files: external as is, internal made ROOT-relative, record links via recUrl */
  function siteUrl(u) {
    if (!u || isExternal(u) || /^(mailto:|tel:|#|\/\/)/.test(u)) return u;
    var m = /^(event|facilitator)\?id=([^&#]+)(.*)$/.exec(u);
    if (m) return recUrl(m[1] === 'event' ? 'events' : 'facilitators', decodeURIComponent(m[2])) + m[3];
    return ROOT + u;
  }
  window.TRE_recUrl = recUrl;
  /* Responsive pictures. _src/images.py writes smaller WebP copies (<name>-<width>.webp) of the pictures in the data files and
     build.py lists them in window.TRE_IMG {path: [width, height, [variant widths]]}; pic() turns an entry into srcset + sizes,
     so a phone downloads a 480px poster instead of the 1920px original. A picture without an entry renders as before. */
  function picParts(src) {
    var s = String(src || ''), k = s.indexOf('?'), path = k < 0 ? s : s.slice(0, k);
    return { s: s, path: path, q: k < 0 ? '' : s.slice(k), m: (window.TRE_IMG || {})[path], stem: ROOT + path.replace(/\.[a-z0-9]+$/i, '') };
  }
  function pic(src, alt, sizes, extra) {
    var p = picParts(src), a = ' alt="' + esc(alt) + '"' + (extra || '');
    if (!p.m || !p.m[2] || !p.m[2].length) return '<img src="' + esc(ROOT + p.s) + '"' + a + '>';
    var set = p.m[2].map(function (w) { return p.stem + '-' + w + '.webp' + p.q + ' ' + w + 'w'; }).concat(ROOT + p.s + ' ' + p.m[0] + 'w');
    var img = '<img src="' + esc(ROOT + p.s) + '" srcset="' + esc(set.join(', ')) + '" sizes="' + esc(sizes) + '"' + a + '>';
    if (!p.m[3]) return img;
    /* AVIF twins (<name>.avif, same widths): browsers that read AVIF take them, the rest keep the WebP above */
    var av = p.m[2].map(function (w) { return p.stem + '-' + w + '.avif' + p.q + ' ' + w + 'w'; }).concat(p.stem + '.avif' + p.q + ' ' + p.m[0] + 'w');
    return '<picture><source type="image/avif" srcset="' + esc(av.join(', ')) + '" sizes="' + esc(sizes) + '">' + img + '</picture>';
  }
  function picUrl(src, max) {   /* the largest copy no wider than max (the lightbox does not need a 2000px original) */
    var p = picParts(src); if (!p.m || p.m[0] <= max) return ROOT + p.s;
    var fit = (p.m[2] || []).filter(function (w) { return w <= max; }).pop();
    return fit ? p.stem + '-' + fit + '.webp' + p.q : ROOT + p.s;
  }
  window.TRE_pic = pic;
  /* the hero photo main.js draws on event / profile pages: <base>-960/1600.webp, plus AVIF twins when the build lists
     them in window.TRE_HERO_AVIF (an AVIF <source> that is missing would not fall back, so only listed ones get one) */
  function heroPhoto(base, name) {
    var sizes = '(max-width: 760px) 50vw, 100vw';
    var img = '<img class="hx-photo" src="' + base + '-1600.webp" srcset="' + base + '-960.webp 960w, ' + base + '-1600.webp 1600w" sizes="' + sizes + '" alt="" fetchpriority="high" decoding="async">';
    if ((window.TRE_HERO_AVIF || []).indexOf(name) < 0) return img;
    return '<picture><source type="image/avif" srcset="' + base + '-960.avif 960w, ' + base + '-1600.avif 1600w" sizes="' + sizes + '">' + img + '</picture>';
  }
  function extLink(url, cls, label) { return '<a class="' + cls + '" href="' + esc(url) + '"' + (isExternal(url) ? ' target="_blank" rel="noopener"' : '') + '>' + esc(label) + '</a>'; }
  function renderCard(ev, i) {
    var chip = chipFor(ev);
    var meta = '<li class="m-date">' + ICONS.calendar + '<span>' + esc(ev.dateText) + '</span></li>';
    if (ev.timeText) meta += '<li class="m-time">' + ICONS.clock + '<span>' + esc(ev.timeText) + '</span></li>';
    meta += '<li class="m-loc">' + ICONS.pin + '<span>' + esc(ev.venue || ev.location) + (ev.format ? ' · ' + esc(ev.format) : '') + '</span></li>';
    if (ev.facilitator) meta += '<li class="m-who">' + ICONS.user + '<span>' + esc(ev.facilitator) + '</span></li>';
    if (ev.credits) meta += '<li class="m-cred">' + ICONS.award + '<span>' + esc(ev.credits) + '</span></li>';

    var price = ev.price
      ? '<div class="event-price">' + esc(ev.price) + (ev.priceNote ? '<small>' + esc(ev.priceNote) + '</small>' : '') + '</div>'
      : '<div class="event-price soft">' + esc(ev.priceText || 'Enquire for pricing') + '</div>';

    var details = ev.slug && !ev.page ? extLink(detailUrl(ev), 'btn btn-outline btn-sm', 'Details') : '';
    var action;
    if (ev._past) action = details || '<span class="btn btn-outline btn-sm disabled">Completed</span>';
    else if (ev._soldOut) action = details + extLink(ev.waitlistLink || ev.link || '#', 'btn btn-navy btn-sm', 'Join waitlist');
    else action = details + extLink(ev.link ? siteUrl(ev.link) : (detailUrl(ev) + (ev.details && ev.details.gate ? '#register' : '')), 'btn btn-primary btn-sm', ev.linkText || 'Register');

    var title = '<a href="' + esc(detailUrl(ev)) + '">' + esc(ev.title) + '</a>';
    var cardImg = ev.card || ev.image, media = cardImg
      ? '<div class="event-media has-img">' + pic(cardImg, '', '(max-width: 640px) 92vw, (max-width: 980px) 46vw, 362px', ' loading="lazy" decoding="async" onerror="var m=this.closest(\'.event-media\');if(m)m.classList.remove(\'has-img\');(this.closest(\'picture\')||this).remove()"')
      : '<div class="event-media ' + themeFor(ev) + '">';

    return '' +
      '<article class="event-card' + (ev._past ? ' is-past' : '') + '" style="--i:' + (i % 9) + '" data-category="' + esc(ev.category) + '" data-region="' + esc(ev.region) + '">' +
        media +
          '<div class="badges"><span class="badge">' + esc(ev.location) + '</span><span class="badge cat">' + esc(ev.category) + '</span></div>' +
          '<div class="date-chip"><b>' + esc(chip.top) + '</b><span>' + esc(chip.bottom) + '</span></div>' +
        '</div>' +
        '<div class="event-body">' +
          statusFor(ev) +
          '<h3>' + title + '</h3>' +
          '<ul class="event-meta">' + meta + '</ul>' +
          '<p class="event-desc">' + esc(ev.description) + '</p>' +
          '<div class="event-foot">' + price + '<div class="actions">' + action + '</div></div>' +
        '</div>' +
      '</article>';
  }

  /* ---------- Event detail page (event?id=slug) ---------- */
  /* ---------- Register-first gate (guest-facilitator events): the form comes first, the payment details after it ----------
     An event with details.gate shows a short form in its register box. Sending it (FormSubmit, like the contact form) swaps the
     box for step 2 - prices, payment buttons and the event's note. The unlock is remembered on this device (localStorage
     reg-<slug>). No payment address is rendered anywhere before that. */
  function gateFormHtml(ev, g) {
    var u = ev.slug;
    return '<div class="dt-gate" id="register" tabindex="-1" data-gate="' + esc(u) + '">' +
      '<div class="dt-gate-form"><p class="dt-gate-lead"><b>Step 1 of 2.</b> Tell us who you are. The payment details appear as soon as you send the form.</p>' +
      '<form class="dt-gform" data-gform>' +
      '<input type="hidden" name="_subject" value="' + esc('Event registration — ' + ev.title) + '">' +
      '<input type="hidden" name="event" value="' + esc(ev.title) + '"><input type="hidden" name="page" value="">' +
      '<input type="text" name="_honey" style="display:none" tabindex="-1" autocomplete="off" aria-hidden="true">' +
      '<div class="field"><label for="rg-name-' + u + '">Full name <span class="req">*</span></label><input id="rg-name-' + u + '" name="name" type="text" required autocomplete="name"></div>' +
      '<div class="field"><label for="rg-email-' + u + '">Email <span class="req">*</span></label><input id="rg-email-' + u + '" name="email" type="email" required autocomplete="email" placeholder="you@example.com"></div>' +
      '<div class="field"><label for="rg-phone-' + u + '">Phone / WhatsApp <span class="req">*</span></label><input id="rg-phone-' + u + '" name="phone" type="tel" required autocomplete="tel" placeholder="+65 …"></div>' +
      '<div class="field"><label for="rg-country-' + u + '">Country</label><input id="rg-country-' + u + '" name="country" type="text" autocomplete="country-name"></div>' +
      (g.discount ? '<div class="field"><label for="rg-code-' + u + '">Discount code</label><input id="rg-code-' + u + '" name="discount_code" type="text" autocomplete="off" autocapitalize="characters" spellcheck="false"></div>' : '') +
      '<div class="field"><label for="rg-msg-' + u + '">Message</label><textarea id="rg-msg-' + u + '" name="message" rows="3"></textarea></div>' +
      /* consent (general PDPA/GDPR standard): required, unchecked; the site has no privacy-policy page, so no link */
      '<label class="check dt-gate-check"><input type="checkbox" name="consent" required><span>I agree that my details will be collected and used to process my registration and to contact me about this event. <span class="req">*</span></span></label>' +
      '<button class="btn btn-primary" type="submit">Continue to registration</button>' +
      '</form></div>' +
      '<div class="dt-gate-pay" hidden></div></div>';
  }
  function initGate(ev, d) {
    var g = d && d.gate, box = g && document.getElementById('register'); if (!g || !box) return;
    var KEY = 'reg-' + ev.slug, wrap = $('.dt-gate-form', box), pay = $('.dt-gate-pay', box), form = $('[data-gform]', box);
    var btn = $('button[type="submit"]', form), label = btn.textContent;
    function firstField() { return $('input[name="name"]', form); }
    function focusEl(el) { if (!el) return; try { el.focus({ preventScroll: true }); } catch (x) { el.focus(); } }
    function getSaved() { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (x) { return null; } }
    function setSaved(v) { try { if (v) localStorage.setItem(KEY, JSON.stringify(v)); else localStorage.removeItem(KEY); } catch (x) { /* private mode */ } }
    function showForm(focus) { pay.hidden = true; pay.innerHTML = ''; wrap.hidden = false; if (focus) focusEl(firstField()); }
    /* one payment link (no copy-to-pay details) = step 2 sends the visitor on to that page by itself after sending the form */
    var AUTO = (g.pay || []).length === 1 && !g.copy;
    function payFor(saved) { return saved.disc && g.payDiscount ? [g.payDiscount] : (g.pay || []); }
    /* discount code -> SHA-256 of the trimmed upper-case code, compared with g.codeHash (the code itself is not in the page) */
    function codeMatches(code) {
      code = String(code || '').trim().toUpperCase();
      if (!code || !g.codeHash || !g.payDiscount || !(window.crypto && crypto.subtle && window.TextEncoder)) return Promise.resolve(false);
      return crypto.subtle.digest('SHA-256', new TextEncoder().encode(code)).then(function (buf) {
        return Array.prototype.map.call(new Uint8Array(buf), function (b) { return ('0' + b.toString(16)).slice(-2); }).join('') === g.codeHash;
      }, function () { return false; });
    }
    function showPay(saved, focus, leaving) {
      var first = String(saved.name || '').split(/\s+/)[0] || '';
      var withCode = !!(saved.code && g.discountNote);
      var h = '<h4 class="dt-gate-h" tabindex="-1">Complete your registration</h4>' +
        '<p class="dt-gate-thanks" role="status">Thank you' + (first ? ', ' + esc(first) : '') + (leaving ? ' — taking you to the secure payment page…' : ' — your details are with Isabelle.') + '</p>';
      var prices = (d.pricing || []).map(function (t) { return '<li><span>' + esc(t.label) + '</span><b>' + esc(t.price) + '</b></li>'; }).join('');
      if (prices) h += '<ul class="dt-gate-prices">' + prices + '</ul>';
      if (withCode) h += '<p class="dt-gate-code">' + esc(g.discountNote) + '</p>';
      if (saved.code && g.payDiscount && !saved.disc) h += '<p class="dt-gate-note">The discount code you entered was not recognised, so this is the public-price payment page. Questions? Email <span>bonjour&#64;bhd<span style="display:none">-no-spam</span>asia&#46;com</span>.</p>';
      h += '<div class="dt-gate-acts">' + payFor(saved).map(function (p) {
        var cls = 'btn ' + ((p.primary || saved.disc) && !withCode ? 'btn-primary' : 'btn-outline');
        /* auto-redirect events open the payment page in this tab (as the redirect does); others in a new tab as before */
        return '<a class="' + cls + '" href="' + esc(p.url) + '"' + (AUTO || !isExternal(p.url) ? '' : ' target="_blank" rel="noopener"') + '>' + esc(withCode && g.altLabel ? g.altLabel : p.label) + '</a>';
      }).join('') + '</div>';
      if (g.copy) h += '<div class="dt-gate-copy"><span class="dt-gate-copy-l">' + esc(g.copy.label) + '</span><span class="dt-gate-copy-r"><code>' + esc(g.copy.value) + '</code><button type="button" class="btn btn-outline btn-sm" data-copy>Copy</button></span><span class="dt-gate-copied" role="status" aria-live="polite"></span></div>';
      if (g.note) h += '<p class="dt-gate-note">' + esc(g.note) + '</p>';
      h += '<p class="dt-gate-again"><button type="button" class="dt-linkbtn" data-again>Not you? Register someone else</button></p>';
      pay.innerHTML = h; wrap.hidden = true; pay.hidden = false;
      var cp = $('[data-copy]', pay);
      if (cp) cp.addEventListener('click', function () {
        var v = g.copy.value, out = $('.dt-gate-copied', pay);
        function done(ok) { out.textContent = ok ? 'Copied' : 'Press Ctrl+C to copy'; setTimeout(function () { out.textContent = ''; }, 2500); }
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(v).then(function () { done(true); }, function () { done(false); });
        else { var t = document.createElement('textarea'); t.value = v; t.setAttribute('readonly', ''); t.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(t); t.select(); var ok = false; try { ok = document.execCommand('copy'); } catch (x) { ok = false; } document.body.removeChild(t); done(ok); }
      });
      $('[data-again]', pay).addEventListener('click', function () { setSaved(null); showForm(true); });
      if (focus) focusEl($('.dt-gate-h', pay));
    }
    var saved = getSaved();
    if (saved && saved.name) showPay(saved, false);
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!form.checkValidity()) { form.reportValidity(); return; }
      var data = {};
      $all('input, textarea', form).forEach(function (f) { if (f.name && f.type !== 'checkbox') data[f.name] = f.value.trim(); });
      var upd = (window.gdprConsentSummary && window.gdprConsentSummary(form)) || 'not recorded';
      var ts = new Date().toISOString();
      data.consent = 'yes (' + ts + ')';
      data.gdpr_consent = upd;
      data.message = (data.message ? data.message + '\n\n' : '') + 'Registration consent: yes (' + ts + ') | GDPR: ' + upd;
      data.page = location.origin + location.pathname;
      var fail = $('.form-fail', form); if (fail) fail.hidden = true;
      btn.disabled = true; btn.textContent = 'Sending…';
      function failed(s) {
        var body = ['Name: ' + data.name, 'Email: ' + data.email, 'Phone / WhatsApp: ' + data.phone, 'Country: ' + (data.country || '-')].concat(g.discount ? ['Discount code: ' + (data.discount_code || '-')] : [], ['Message: ' + (data.message || '-')]).join('\n');
        /* the send failed: still show the payment step (as hummingbeing.com / bhdasia.com do) and ask for the details by email; no automatic redirect */
        setSaved(s); form.reset(); showPay(s, true);
        var th = $('.dt-gate-thanks', pay), first = String(data.name || '').split(/\s+/)[0];
        if (th) th.innerHTML = 'Thank you' + (first ? ', ' + esc(first) : '') + '. Our form could not send your details just now &mdash; please <a href="mailto:' + 'bonjour' + '@' + 'bhdasia.com' + '?subject=' + encodeURIComponent('Event registration — ' + ev.title) + '&body=' + encodeURIComponent(body) + '">email them to Isabelle</a> (already written out).';
      }
      /* keepalive: the lead still arrives if the browser moves on to the payment page while it is being sent */
      var sent = post('https://formsubmit.co/ajax/' + 'bonjour' + '@' + 'bhdasia.com', data, true).then(function () { return 'ok'; }, function () { return 'fail'; });
      codeMatches(data.discount_code).then(function (disc) {
        var s = { name: data.name, code: !!data.discount_code, disc: disc };
        /* wait for the send, at most ~1.5 s on auto-redirect events (keepalive carries a slower send) */
        /* 2 Dec 2026: wait for Odoo to save the lead (up to 8 s; the spam check may still be getting its token) before moving on */
        var wait = AUTO ? Promise.race([sent, new Promise(function (r) { setTimeout(function () { r('slow'); }, 8000); })]) : sent;
        return wait.then(function (res) {
          if (res === 'fail') { failed(s); return; }
          setSaved(s); form.reset(); showPay(s, true, AUTO);
          if (AUTO) { var url = payFor(s)[0].url; setTimeout(function () { location.href = url; }, 1500); }
        });
      }).then(function () { btn.disabled = false; btn.textContent = label; });
    });
    /* every "Register" button on the page leads here: scroll to the box and put the cursor in the first field */
    function go(e) {
      if (e) e.preventDefault();
      box.scrollIntoView({ behavior: REDUCED ? 'auto' : 'smooth', block: 'center' });
      setTimeout(function () { focusEl(wrap.hidden ? $('.dt-gate-h', pay) : firstField()); }, REDUCED ? 0 : 450);
    }
    document.addEventListener('click', function (e) { var a = e.target.closest ? e.target.closest('a[href="#register"]') : null; if (a) go(e); });
    if (location.hash === '#register') setTimeout(function () { go(null); }, 350);
  }

  function initEventPage() {
    var root = $('#event-page'); if (!root || !window.TRE_EVENTS) return;
    var id = root.getAttribute('data-id') || new URLSearchParams(location.search).get('id') || '';
    if (!root.getAttribute('data-id') && ((window.TRE_STATIC || {}).events || []).indexOf(id) > -1) { location.replace(recUrl('events', id) + location.hash); return; }
    var events = normaliseEvents(window.TRE_EVENTS);
    var ev = events.filter(function (e) { return e.slug === id; })[0];
    if (!ev) {
      root.innerHTML = '<section class="section"><div class="container event-not-found"><h1>Event not found</h1><p class="muted">That event may have been renamed or removed. Browse the calendar for the latest dates.</p><div class="btn-row" style="justify-content:center"><a class="btn btn-primary" href="' + ROOT + 'events">Browse all events</a></div></div></section>'; root.classList.add('is-drawn');
      document.title = 'Event not found — TRE™ in Singapore';
      return;
    }
    var d = ev.details || {};
    if (!root.getAttribute('data-id')) {  /* the ?id= template has a generic head; a built page's own head is already right */
      document.title = ev.title + ' — TRE™ in Singapore';
      var md = $('meta[name="description"]'); if (md) md.setAttribute('content', d.summary || ev.description || '');
      var ogT = $('meta[property="og:title"]'); if (ogT) ogT.setAttribute('content', ev.title);
      var ogD = $('meta[property="og:description"]'); if (ogD) ogD.setAttribute('content', d.summary || ev.description || '');
      var ogI = $('meta[property="og:image"]'); if (ogI && ev.image) ogI.setAttribute('content', new URL(ROOT + ev.image, location.href).href);
    }

    var status = ev._past ? '<span class="badge soldout">Completed</span>' : ev.status === 'cancelled' ? '<span class="badge soldout">Cancelled</span>' : ev.status === 'postponed' ? '<span class="badge soldout">Postponed</span>' : ev._soldOut ? '<span class="badge soldout">Sold out</span>' : ev._live ? '<span class="badge">In progress</span>' : '';
    var primary = (d.register || []).filter(function (r) { return r.primary; })[0] || (d.register || [])[0];

    var h = '';
    /* hero background: a real session photo matched to the event type (the poster stays in the window) */
    var bgName = ({ Certification: 'hero-education', Workshop: 'hero-events' })[ev.category] || 'hero-events';
    var bg = ROOT + 'assets/img/gallery/' + bgName;
    /* 8 Nov 2026: the hero follows hummingbeing.com / bhdasia.com event pages - tag pills, the short title, a lead
       with the subtitle, Register + Details. The poster moved into the content column. */
    var tParts = String(ev.title).split(' — '), shortT = ev.shortTitle || tParts[0], subT = tParts.length > 1 ? tParts.slice(1).join(' — ') : '';
    var chip = chipFor(ev), daysTo = Math.ceil((ev._start - new Date()) / 864e5);
    var cred = /^(\d+\s+ICF\s+CC[A-Z]*s?)/i.exec(ev.credits || '');
    var pills = '<span class="dt-pill is-hl">' + esc(/online/i.test(ev.location || '') ? 'Online' : ev.location) + '</span>' +
      '<span class="dt-pill">' + esc(ev.category) + '</span>' +
      (chip.top ? '<span class="dt-pill">' + esc(chip.top + ' ' + chip.bottom) + '</span>' : '') +
      (ev.price ? '<span class="dt-pill">' + esc(ev.price) + '</span>' : '') +
      (cred ? '<span class="dt-pill">' + esc(cred[1]) + '</span>' : '') +
      (status ? status.replace('class="badge', 'class="dt-pill is-off') : (daysTo > 0 ? '<span class="dt-pill is-live"><i aria-hidden="true"></i>' + (daysTo === 1 ? 'Starts tomorrow' : 'Starts in ' + daysTo + ' days') + '</span>' : ''));
    var heroLead = (subT ? '<b>' + esc(subT) + '.</b> ' : '') + esc(ev.description || d.summary || '');
    h += '<section class="hx hx-evt hx-evt2" style="--fx:60%;--fy:55%">' +
      '<div class="hx-wash" aria-hidden="true"></div><canvas class="hx-tremor" aria-hidden="true"></canvas>' +
      '<div class="container hx-inner"><div class="hero-copy"><p class="crumbs"><a href="' + ROOT + 'events">Events</a> › ' + esc(ev.category) + '</p>' +
      '<div class="dt-pills">' + pills + '</div>' +
      '<h1>' + esc(shortT) + '</h1>' +
      '<p class="lead">' + heroLead + '</p>' +
      '<div class="btn-row">' + (ev._past ? '<a class="btn btn-ghost-light" href="' + ROOT + 'events">See upcoming events</a>' : (primary ? extLink(siteUrl(primary.url), 'btn btn-primary', primary.label) : '') + '<a class="btn btn-ghost-light" href="#about">Details &amp; questions</a>') + '</div></div>' +
      '</div></section>';
    /* ===== after the hero (dt-*): facts band · content column + sticky register box · related events · close.
       Styles: assets/css/detail.css · behaviour (rails, tier choice, prep ticks, sticky, phone register action): assets/js/detail.js ===== */
    var lines = function (s) { return String(s == null ? '' : s).split(' · ').map(function (x) { return '<span class="dt-ln">' + esc(x) + '</span>'; }).join('<span class="dt-sep"> · </span>'); };
    var lead = function (s) { var t = String(s == null ? '' : s), k = t.indexOf(' — '); return k > 0 ? '<b>' + esc(t.slice(0, k)) + '</b><span class="dt-sep"> — </span>' + esc(t.slice(k + 3)) : esc(t); };
    var fact = function (icon, label, value) { return '<div class="dt-fact"><dt>' + icon + label + '</dt><dd>' + lines(value) + '</dd></div>'; };
    var CHECK = '<svg class="dt-check" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path class="dt-ring" pathLength="1" d="M12 3a9 9 0 1 1 0 18a9 9 0 1 1 0-18"/><path class="dt-tick" pathLength="1" d="m7.9 12.3 2.8 2.8 5.5-5.9"/></svg>';
    var CLOSE = '<div class="dt-close"><svg class="dt-close-lines" aria-hidden="true" focusable="false"></svg>' +   /* three gold lines drawn to the panel's size by detail.js */
      '<h2>Ready to learn TRE™?</h2><div class="btn-row"><a class="btn btn-ghost-light" href="' + ROOT + 'facilitators">Find a certified provider</a><a class="btn btn-primary" href="/appointment/5">Book a certification intake call</a></div></div>';

    h += '<div class="container dt-facts-wrap"><dl class="dt-facts">' +
      fact(ICONS.calendar, 'Date', ev.dateText) +
      fact(ICONS.clock, 'Time', ev.timeText || (ev.end ? 'Full days — see programme' : 'See programme')) +
      fact(ICONS.pin, /online/i.test(ev.location || '') ? 'Format' : 'Where', (ev.venue || ev.location) + (ev.format ? ' · ' + ev.format : '')) +
      fact(ICONS.award, ev.credits ? 'Credits' : 'Investment', ev.credits || ev.price || ev.priceText || 'Enquire') +
      '</dl></div>';

    h += '<section class="dt-body"><div class="container dt-layout"><div class="dt-main">';
    var posterSrc = (d.posterTall && d.posterTall.src) || ev.image;
    if (posterSrc) h += '<figure class="dt-poster-fig dt-poster-top"><a href="' + esc(ROOT + posterSrc) + '" target="_blank" rel="noopener" aria-label="Open the full-size event poster">' + pic(posterSrc, (d.posterTall && d.posterTall.alt) || ev.title + ' — event poster', '(max-width: 520px) 92vw, 420px', (d.posterTall && d.posterTall.src ? ' width="1080" height="1350"' : '') + ' decoding="async" fetchpriority="high"') + '</a><figcaption>Tap to open the full-size poster to save or share it.</figcaption></figure>';
    var aboutP = (d.summary && (d.about || []).indexOf(d.summary) < 0 ? [d.summary] : []).concat(d.about || []);
    if (aboutP.length) h += '<div class="dt-sec dt-about" id="about"><p class="dt-eyebrow">About the ' + (ev.category === 'Certification' ? 'programme' : 'workshop') + '</p><h2>' + esc(d.aboutTitle || subT || 'About this event') + '</h2>' + aboutP.map(function (p) { return '<p>' + esc(p) + '</p>'; }).join('') + '</div>';
    if (d.includes && d.includes.length) h += '<div class="dt-sec dt-explore"><p class="dt-eyebrow">' + (ev.category === 'Certification' ? 'What is included' : 'What we will explore') + '</p><h2>' + (ev.category === 'Certification' ? 'Inside the programme' : 'In the session') + '</h2><ul class="dt-xl">' + d.includes.map(function (x) { var t = String(x), k = t.indexOf(' \u2014 '); return '<li>' + (k > 0 ? '<b>' + esc(t.slice(0, k)) + '.</b> ' + esc(t.charAt(k + 3).toUpperCase() + t.slice(k + 4)) : esc(t)) + '</li>'; }).join('') + '</ul></div>';
    if (d.forWho && d.forWho.length) h += '<div class="dt-sec dt-for"><p class="dt-eyebrow">Who this is for</p><h2>Who it is for</h2><ul class="dt-checks">' + d.forWho.map(function (x, i) { return '<li style="--i:' + i + '">' + CHECK + '<span>' + esc(x) + '</span></li>'; }).join('') + '</ul></div>';
    if (d.packages && d.packages.length) h += '<div class="dt-sec dt-pk" id="packages"><h2>Choose your package</h2><div class="dt-pk-grid">' + d.packages.map(function (p) {
      return '<a class="dt-pk-card' + (p.hl ? ' is-hl' : '') + '" href="' + esc(siteUrl(p.url)) + '"><span class="dt-pk-who">' + esc(p.who) + '</span><h3>' + esc(p.name) + '</h3><p class="dt-pk-price"><b>' + esc(p.price) + '</b> early bird<small>regular ' + esc(p.regular) + '</small></p><p>' + esc(p.text) + '</p><p class="dt-pk-inst">' + esc(p.inst) + '</p><span class="dt-pk-go">See the package</span></a>';
    }).join('') + '</div><p class="dt-fine">Early bird until 31 March 2027. Payment is by credit card only, and card charges are added on top of every instalment.</p></div>';
    if (d.schedule && d.schedule.length > 1) {
      /* the programme as a timeline: the rail draws with scroll and each node fills as the line reaches it (detail.js) */
      h += '<div class="dt-sec dt-prog"><h2 id="programme">Programme</h2><ol class="dt-steps" data-dt-rail="scroll">' + d.schedule.map(function (s) {
        return '<li class="dt-step"><span class="dt-node" aria-hidden="true"></span><p class="dt-when"><b>' + esc(s.when) + '</b> <span>' + esc(s.time || '') + '</span></p><h3>' + esc(s.title) + '</h3><p>' + esc(s.text) + '</p></li>';
      }).join('') + '</ol></div>';
    }
    if (d.bring && d.bring.length) h += '<div class="dt-sec dt-inc dt-bring"><h2>What to bring</h2><ul class="dt-incl">' + d.bring.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div>';
    h += '<div class="dt-slot" data-dt-slot></div>';   /* phones: detail.js moves the register box here, after the value and before the people */
    if (d.facilitators && d.facilitators.length) {
      /* presentation cards: match each event facilitator to the directory by name to pull the portrait, tags and contact buttons */
      var pool = window.TRE_FACILITATORS || [], FI = (typeof FAC_ICONS !== 'undefined') ? FAC_ICONS : {};
      h += '<div class="dt-sec dt-people"><p class="dt-eyebrow">Your facilitator' + (d.facilitators.length > 1 ? 's' : '') + '</p><h2>Led by ' + esc(d.facilitators.map(function (f) { return f.name; }).join(' & ')) + '</h2><div class="dt-people-list">' + d.facilitators.map(function (f) {
        var m = pool.filter(function (x) { return (x.name || '').toLowerCase() === (f.name || '').toLowerCase(); })[0];
        var profile = m ? recUrl('facilitators', m.id) : (f.link || '');
        var ext = isExternal(profile) ? ' target="_blank" rel="noopener"' : '';
        var initials = (m && m.initials) || (f.name || '').split(/\s+/).map(function (w) { return w.charAt(0); }).join('').slice(0, 3);
        var src = (m && m.photo) || f.photo || '';
        var face = src ? pic(src, f.name, '(max-width: 600px) 92px, 172px', ' loading="lazy" decoding="async"') : '<span class="dt-mono">' + esc(initials) + '</span>';
        var pcls = 'dt-portrait' + (src ? '' : ' is-mono');
        var portrait = profile ? '<a class="' + pcls + '" href="' + esc(profile) + '"' + ext + ' aria-label="View profile: ' + esc(f.name) + '">' + face + '</a>' : '<div class="' + pcls + '">' + face + '</div>';
        var tags = m ? (m.services || m.tags || []).slice(0, 4).map(function (t) { return '<span class="dt-tag">' + esc(t) + '</span>'; }).join('') : '';
        var meta = m ? (m.meta || []).slice(0, 2).map(function (x) { return '<li>' + (FI[x.icon] || ICONS.pin) + '<span>' + esc(x.text) + '</span></li>'; }).join('') : '';
        var c = (m && m.contact) || {}, acts = '';
        if (profile) acts += '<a class="btn btn-navy btn-sm" href="' + esc(profile) + '"' + ext + '>' + (m ? 'View profile' : esc(f.linkText || 'Learn more')) + '</a>';
        (f.links || []).forEach(function (l) { acts += '<a class="btn btn-outline btn-sm" href="' + esc(l.url) + '" target="_blank" rel="noopener">' + esc(l.label) + '</a>'; });
        if (c.email) acts += ctaLink(c.email, 'btn btn-outline btn-sm', 'email', /^mailto:/.test(c.email) ? 'Email' : 'Message');
        if (c.whatsapp) acts += ctaLink(c.whatsapp, 'btn btn-outline btn-sm', 'whatsapp', 'WhatsApp');
        if (c.book) acts += ctaLink(c.book, 'btn btn-outline btn-sm', 'book', 'Book now');
        return '<article class="dt-person">' + portrait +
          '<div class="dt-phead"><h3>' + (profile ? '<a class="dt-name" href="' + esc(profile) + '"' + ext + '>' + esc(f.name) + '</a>' : esc(f.name)) + '</h3><p class="dt-role">' + esc(f.role) + '</p></div>' +
          '<div class="dt-ptext"><p class="dt-bio">' + esc(f.bio) + '</p>' + (meta ? '<ul class="dt-pmeta">' + meta + '</ul>' : '') + (tags ? '<div class="dt-tags">' + tags + '</div>' : '') + (acts ? '<div class="dt-acts">' + acts + '</div>' : '') + '</div></article>';
      }).join('') + '</div>' + (d.partners ? '<p class="dt-partners">' + esc(d.partners) + '</p>' : '') + '</div>';
    }
    if (d.online) {
      /* online preparation: each step can be ticked off (detail.js); the text is unchanged */
      h += '<div class="dt-prep" id="prepare"><div class="dt-prep-head"><h2>Preparing for your online TRE™ session</h2>' +
        '<p>Everything your facilitator can offer you comes through the camera — so we must be able to see you <strong>head to toe, both standing and on the mat</strong>. Please test your camera before the session starts.</p></div>' +
        '<ul class="dt-prep-list"><li><span class="dt-prep-t"><strong>Space & camera:</strong> a room where the device can sit about 2–2.5 m away, landscape, roughly hip height — to the side of your mat, not at your head or feet.</span></li>' +
        '<li><span class="dt-prep-t"><strong>Kit:</strong> a yoga mat, a device with a camera (the bigger the screen the better), wireless headphones (required in group classes), reliable internet, and pillows, cushions or blankets.</span></li>' +
        '<li><span class="dt-prep-t"><strong>Lighting & clothing:</strong> light the room well and face the light; wear loose, stretchy, light-coloured trousers — dark clothing hides your tremors.</span></li>' +
        '<li><span class="dt-prep-t"><strong>Someone you trust nearby:</strong> in the same home or next door for the duration, with their name and phone number on your consent form.</span></li>' +
        '<li><span class="dt-prep-t"><strong>Zoom:</strong> install the Zoom app, sign in with the email you registered with, test camera and microphone, and join through the app (not the browser) a few minutes early.</span></li></ul>' +
        '<div class="btn-row"><a class="btn btn-light" href="' + ROOT + 'online-session-guide">Read the full set-up guide</a><a class="btn btn-ghost-light" href="' + esc(window.TRE_PREP_PDF || '#') + '" target="_blank" rel="noopener">Download the PDF guide</a></div></div>';
    }
    h += '</div>';

    /* sidebar: the register box stays in view on desktop */
    h += '<aside class="dt-side"><div class="dt-stick"><div class="dt-stick-in">';
    h += '<div class="dt-box dt-reg" id="dt-register"><h3>' + (ev._past ? 'This event has ended' : ev.status === 'cancelled' ? 'This event is cancelled' : ev.status === 'postponed' ? 'Postponed — waitlist' : ev._soldOut ? 'Sold out — waitlist' : 'Register') + '</h3>';
    var tier = function (label, sub, price, note, hl, out) {
      return '<div class="dt-tier' + (hl ? ' is-hl' : '') + (out ? ' is-out' : '') + '"><span class="dt-dot" aria-hidden="true"></span><div class="dt-tl">' + esc(label) + (sub ? '<small>' + esc(sub) + '</small>' : '') + '</div>' +
        '<div class="dt-tp"><b>' + esc(price) + '</b>' + (note ? '<small>' + esc(note) + '</small>' : '') + (out && !/sold out/i.test(note || '') ? '<span class="dt-out">Sold out</span>' : '') + '</div></div>';
    };
    if (d.pricing && d.pricing.length) h += '<div class="dt-tiers">' + d.pricing.map(function (t) { return tier(t.label, t.sub, t.price, t.note, t.hl, t.soldOut); }).join('') + '</div>';
    else if (ev.price) h += '<div class="dt-tiers">' + tier(ev.title, '', ev.price, ev.priceNote, true, false) + '</div>';
    else if (ev.priceText) h += '<p class="dt-pricetext">' + esc(ev.priceText) + '</p>';
    var gated = d.gate && !ev._past && !ev.status && !ev._soldOut;
    if (gated) h += gateFormHtml(ev, d.gate);
    else {
      h += '<div class="dt-reg-acts">';
      if (!ev._past) (d.register || []).forEach(function (r, i) { h += extLink(siteUrl(r.url), 'btn ' + (r.primary || i === 0 ? 'btn-primary' : 'btn-outline'), r.label); });
      else h += '<a class="btn btn-primary" href="' + ROOT + 'events">Browse upcoming events</a>';
      h += '</div>';
    }
    h +=  (d.pricingNote ? '<p class="dt-fine">' + esc(d.pricingNote) + '</p>' : '') + '</div>';
    h += '</div></div>';
    var posts = ((window.TRE_EVENT_POSTS || {})[ev.slug] || []);
    if (posts.length) h += '<div class="dt-box dt-posts"><h3>From the blog</h3><ul class="dt-links">' + posts.map(function (p) {
      return '<li><a class="dt-li" href="' + ROOT + p.url + '">' + ICONS.calendar + '<span>' + esc(p.title) + '<small>' + (p.kind === 'recap' ? 'Event recap' : 'Event preview') + '</small></span></a></li>';
    }).join('') + '</ul></div>';
    /* no 'Questions?' box by default (the page goes straight to registration); a record can ask for one (d.questions).
       The address is only ever shown obfuscated, never linked. */
    if (d.questions) h += '<div class="dt-box dt-qa"><h3>Questions?</h3><p class="dt-fine">Ask before you register — we’re glad to help.</p>' +
      '<p class="dt-fine"><span>bonjour&#64;bhd<span style="display:none">-no-spam</span>asia&#46;com</span><br><a href="https://wa.me/818065151778" target="_blank" rel="noopener">WhatsApp +81 80 6515 1778</a></p></div>';
    if (d.source) h += '<div class="dt-box dt-src"><p class="dt-fine">Details as published on <a href="' + esc(d.source) + '" target="_blank" rel="noopener">hummingbeing.com</a>.</p></div>';
    h += '</aside></div></section>';

    /* related events, then the close (both paths) */
    var others = events.filter(function (e) { return !e._past && !e._soldOut && !e.status && !e.cardOnly && e.slug !== ev.slug; }).sort(function (a, b) { return a._start - b._start; }).slice(0, 3);
    var mini = function (e) {
      var dd = Math.ceil((e._start - new Date()) / 864e5), img = e.card || e.image, t = String(e.title).split(' — ')[0];
      return '<a class="dt-mini" href="' + esc(detailUrl(e)) + '">' + (img ? '<span class="dt-mini-img">' + pic(img, '', '(max-width: 760px) 80vw, 360px', ' loading="lazy" decoding="async"') + '</span>' : '') +
        '<span class="dt-mini-b"><b>' + esc(t) + '</b><small>' + esc(e.dateText + (e.location ? ' · ' + e.location : '')) + '</small>' + (dd > 0 ? '<em>' + (dd === 1 ? 'Starts tomorrow' : 'Starts in ' + dd + ' days') + '</em>' : '') + '</span></a>';
    };
    if (others.length) h += '<section class="dt-related"><div class="container"><div class="dt-related-head"><div><p class="dt-eyebrow">Also available</p><h2>Other upcoming events</h2></div></div><div class="dt-minis" data-scroll-x>' + others.map(mini).join('') + '</div><div class="dt-all"><a class="btn btn-outline" href="' + ROOT + 'events">See all events</a></div>' + CLOSE + '</div></section>';
    else h += '<section class="dt-end"><div class="container"><div class="dt-related-head"><h2>More events coming in 2027</h2><a class="link-arrow" href="' + ROOT + 'events">See all events</a></div><p class="dt-fine" style="margin:0 0 var(--s5);font-size:1rem">New workshops and retreats with Isabelle and Simba are being scheduled across Asia and Europe.</p>' + CLOSE + '</div></section>';
    /* phones: a floating register action (shown by detail.js while the hero button and the register box are off screen) */
    if (!ev._past && primary) h += '<div class="dt-dock" hidden>' + extLink(siteUrl(primary.url), 'btn btn-primary btn-sm', primary.label) + '</div>';
    root.innerHTML = h; root.classList.add('is-drawn');
    if (gated) initGate(ev, d);
  }

  function initEvents() {
    if (!window.TRE_EVENTS) return;
    var events = normaliseEvents(window.TRE_EVENTS);
    // sold-out events live with the past ones ("Past and sold out events"), not in the upcoming list
    var upcoming = events.filter(function (e) { return !e._past && !e._soldOut; }).sort(function (a, b) { return a._start - b._start; });
    var past = events.filter(function (e) { return e._past || e._soldOut; }).sort(function (a, b) {
      if (!a._past !== !b._past) return a._past ? 1 : -1;            // sold out (not yet held) first, soonest first
      return a._past ? b._start - a._start : a._start - b._start;    // then past, most recent first
    });

    $all('[data-events-preview]').forEach(function (grid) {
      var n = parseInt(grid.getAttribute('data-events-preview'), 10) || 3;
      var list = upcoming.filter(function (e) { return !e.sample; }).slice(0, n);
      if (list.length < n) list = upcoming.slice(0, n);
      grid.innerHTML = list.map(renderCard).join('') || '<div class="event-empty">New events are announced soon. <a href="' + ROOT + 'contact">Contact us</a> to be notified.</div>';
    });

    var grid = $('#events-grid');
    if (grid) {
      var filters = $all('.filter-btn'); var current = 'all';
      function render() {
        var list;
        if (current === 'past') list = past;
        else if (current === 'speakers') list = upcoming.concat(past).filter(function (e) { return e.speakers; });   /* guest-speaker events (speakers: true), open ones first, then the ones that have ended */
        else list = upcoming.filter(function (e) {
          if (current === 'all') return true;
          if (current === 'certification') return e.category === 'Certification';
          if (current === 'community') return e.category === 'Community';
          if (current === 'workshop') return e.category === 'Workshop';
          return (e.region || '').toLowerCase() === current;
        });
        grid.innerHTML = list.length ? list.map(renderCard).join('')
          : '<div class="event-empty" style="grid-column:1/-1">No events in this category right now. <a href="' + ROOT + 'contact">Contact us</a> to hear about the next one.</div>';
        var pastWrap = $('#past-events'); if (pastWrap) pastWrap.hidden = (current !== 'all') || !past.length;
      }
      filters.forEach(function (btn) {
        btn.addEventListener('click', function () {
          filters.forEach(function (b) { b.classList.remove('active'); b.setAttribute('aria-selected', 'false'); });
          btn.classList.add('active'); btn.setAttribute('aria-selected', 'true'); current = btn.getAttribute('data-filter'); render();
        });
      });
      var pastGrid = $('#past-grid'); if (pastGrid) pastGrid.innerHTML = past.map(renderCard).join('');
      var counts = $('#event-count'); if (counts) counts.textContent = upcoming.length + ' upcoming · ' + past.length + ' past and sold out';
      render();
    }

    // Countdown to the next event that has not started (real listings preferred over samples; postponed and
    // cancelled events are skipped). When that event starts, the bar moves on to the next one without a reload.
    function nextEvent() {
      var t = new Date();
      var open = events.filter(function (e) { return e._start > t && !e._off; }).sort(function (a, b) {
        if (!!a._soldOut !== !!b._soldOut) return a._soldOut ? 1 : -1;  /* events you can still join come first */
        return a._start - b._start;
      });
      return open.filter(function (e) { return !e.sample; })[0] || open[0];
    }
    var next = nextEvent();
    var cd = $('#countdown');
    if (cd && next) {
      var link = $('#countdown-link'), target, cells = { d: $('#cd-d'), h: $('#cd-h'), m: $('#cd-m'), s: $('#cd-s') }, timer;
      function show(ev) {
        target = ev._start;
        $('#countdown-title').textContent = ev.title;
        $('#countdown-sub').textContent = ev.dateText + ' · ' + (ev.venue || ev.location);
        if (link) {
          link.href = ev.link ? siteUrl(ev.link) : (ev.slug && ev.details && ev.details.gate ? detailUrl(ev) + '#register' : ROOT + 'events');
          if (isExternal(ev.link)) { link.target = '_blank'; link.rel = 'noopener'; } else { link.removeAttribute('target'); link.removeAttribute('rel'); }
        }
      }
      function set(el, v) { if (el.textContent !== v) { el.textContent = v; if (!REDUCED && el.animate && !document.hidden) el.animate([{ opacity: .55 }, { opacity: 1 }], { duration: 600, easing: 'ease-out' }); } }   /* perf: no forced reflow each second */
      function tick() {
        if (target - new Date() <= 0) {
          var nx = nextEvent();
          if (!nx) { clearInterval(timer); var bar = cd.closest('.countdown-bar'); if (bar) bar.hidden = true; return; }
          show(nx);
        }
        var diff = Math.max(0, target - new Date());
        set(cells.d, String(Math.floor(diff / 86400000)));
        set(cells.h, ('0' + (Math.floor(diff / 3600000) % 24)).slice(-2));
        set(cells.m, ('0' + (Math.floor(diff / 60000) % 60)).slice(-2));
        set(cells.s, ('0' + (Math.floor(diff / 1000) % 60)).slice(-2));
      }
      show(next); tick(); timer = setInterval(tick, 1000);
    } else if (cd) { var barEl = cd.closest('.countdown-bar'); if (barEl) barEl.hidden = true; }
  }

  /* ---------- Featured facilitators: 3 per day, rotating through the whole pool ---------- */
  var FAC_ICONS = {
    pin: ICONS.pin,
    globe: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/></svg>',
    award: ICONS.award,
    group: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="9" cy="7" r="3.5"/><path d="M2 21a7 7 0 0 1 14 0"/></svg>',
    calendar: ICONS.calendar
  };
  function seededShuffle(arr, seed) {
    var a = arr.slice(), t = (seed >>> 0) || 1;
    function rnd() { t += 0x6D2B79F5; var x = Math.imul(t ^ (t >>> 15), 1 | t); x ^= x + Math.imul(x ^ (x >>> 7), 61 | x); return ((x ^ (x >>> 14)) >>> 0) / 4294967296; }
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)); var tmp = a[i]; a[i] = a[j]; a[j] = tmp; }
    return a;
  }
  /* Which three are featured on a given date (Singapore time)? Deterministic, so every visitor sees the same batch. */
  function featuredFor(date, K) {
    var pool = window.TRE_FACILITATORS || []; var N = pool.length; K = Math.min(K || 3, N); if (!N) return { list: [], day: 0, cycleDay: 0, perCycle: 0 };
    var sg = new Date(date.getTime() + (date.getTimezoneOffset() + 480) * 60000);            // shift to UTC+8
    var dayIndex = Math.floor(Date.UTC(sg.getFullYear(), sg.getMonth(), sg.getDate()) / 86400000);
    var perCycle = Math.ceil(N / K), cycle = Math.floor(dayIndex / perCycle), step = dayIndex % perCycle;
    /* shuffle real profiles and sample placeholders separately, then interleave them so every daily batch
       contains at least one real facilitator (placeholders never fill a whole batch) */
    var idx = pool.map(function (_, i) { return i; });
    var real = seededShuffle(idx.filter(function (i) { return !pool[i].sample; }), cycle * 7919 + 17);
    var samp = seededShuffle(idx.filter(function (i) { return pool[i].sample; }), cycle * 104729 + 31);
    var order = []; while (real.length || samp.length) { if (real.length) order.push(real.shift()); if (samp.length) order.push(samp.shift()); }
    var list = []; for (var j = 0; j < K; j++) list.push(pool[order[(step * K + j) % N]]);
    return { list: list, day: dayIndex, cycleDay: step + 1, perCycle: perCycle };
  }
  window.TRE_featuredFor = function (iso) { return featuredFor(iso ? new Date(iso) : new Date()).list.map(function (f) { return f.name; }); };
  var CTA_ICONS = {
    email: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg>',
    website: FAC_ICONS.globe,
    whatsapp: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1-.2.2-.6.8-.8 1-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.3-.4.7-1.3.1-.2 0-.3 0-.5l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.8 12 12 0 0 0 4.6 4c1.7.7 2.1.6 2.8.5.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.1-1.2 0-.1-.2-.2-.4-.3z"/></svg>',
    book: ICONS.calendar
  };
  function ctaLink(url, cls, icon, label) { return '<a class="' + cls + '" href="' + esc(url) + '"' + (isExternal(url) ? ' target="_blank" rel="noopener"' : '') + '>' + CTA_ICONS[icon] + esc(label) + '</a>'; }
  function shuffleArr(arr) { var a = arr.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function renderFacilitator(f, i, opts) {
    var featured = !!(opts && opts.featured);
    var meta = (f.meta || []).map(function (m) { return '<li>' + (FAC_ICONS[m.icon] || FAC_ICONS.pin) + '<span>' + esc(m.text) + '</span></li>'; }).join('');
    var c = f.contact, acts = '';
    if (c) {
      if (c.email) acts += ctaLink(c.email, 'btn btn-outline btn-sm', 'email', /^mailto:/.test(c.email) ? 'Email' : 'Message');
      if (c.whatsapp) acts += ctaLink(c.whatsapp, 'btn btn-outline btn-sm', 'whatsapp', 'WhatsApp');
      if (c.book) acts += ctaLink(c.book, 'btn btn-primary btn-sm', 'book', 'Book now');
    } else acts = (f.actions || []).map(function (a, k) { return extLink(a.url, 'btn ' + (k === 0 ? 'btn-primary' : 'btn-outline') + ' btn-sm', a.label); }).join('');
    var profile = recUrl('facilitators', f.id);
    return '<article class="fac-card reveal in" style="--i:' + i + '">' +
      (f.sample ? '<span class="fac-sample">Sample profile</span>' : '') +
      '<a class="fac-photo ' + esc(f.photoClass || '') + '" href="' + esc(profile) + '" aria-label="View profile: ' + esc(f.name) + '">' + (f.photo ? pic(f.photo, f.name, featured ? '(max-width: 640px) 92vw, (max-width: 980px) 46vw, 362px' : '(max-width: 640px) 104px, (max-width: 860px) 44vw, (max-width: 1100px) 28vw, 250px', ' loading="lazy" decoding="async"') : '<span class="initials">' + esc(f.initials || f.name.charAt(0)) + '</span>') + (featured ? '<span class="feat-badge">Featured</span>' : '') + '</a>' +
      '<div class="fac-body">' + (f.tag ? '<div class="tags"><span class="badge ' + esc(f.tagClass || 'badge-navy') + '">' + esc(f.tag) + '</span></div>' : '') +
      '<h3><a href="' + esc(profile) + '">' + esc(f.name) + '</a></h3><div class="fac-role">' + esc(f.role) + '</div>' +
      '<a class="link-arrow" href="' + esc(profile) + '">View profile</a><p>' + esc(f.bio) + '</p>' +
      (meta ? '<ul class="fac-meta">' + meta + '</ul>' : '') +
      (acts ? '<div class="fac-actions">' + acts + '</div>' : '') + '</div></article>';
  }

  /* ---------- Facilitator profile page (facilitator?id=slug) ---------- */
  var SOCIAL_ICONS = {
    linkedin: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M6.5 8.5H3.5V21h3V8.5zM5 3.5a1.75 1.75 0 1 0 0 3.5 1.75 1.75 0 0 0 0-3.5zM21 13.6c0-3.4-1.8-5.3-4.5-5.3-2 0-3 1.1-3.5 1.9V8.5h-3V21h3v-6.6c0-1.7.6-2.9 2.2-2.9 1.5 0 1.9 1.2 1.9 2.9V21H21v-7.4z"/></svg>',
    instagram: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor"/></svg>',
    youtube: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M23 7.2c-.3-1.2-1.1-2-2.3-2.3C18.9 4.5 12 4.5 12 4.5s-6.9 0-8.7.4C2.1 5.2 1.3 6 1 7.2.6 9 .6 12 .6 12s0 3 .4 4.8c.3 1.2 1.1 2 2.3 2.3 1.8.4 8.7.4 8.7.4s6.9 0 8.7-.4c1.2-.3 2-1.1 2.3-2.3.4-1.8.4-4.8.4-4.8s0-3-.4-4.8zM9.8 15.5v-7l6 3.5-6 3.5z"/></svg>',
    facebook: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M13.5 21v-7.5h2.6l.4-3h-3V8.6c0-.9.3-1.5 1.5-1.5h1.6V4.4c-.3 0-1.2-.1-2.3-.1-2.3 0-3.9 1.4-3.9 4v2.2H7.8v3h2.6V21h3.1z"/></svg>',
    website: FAC_ICONS.globe
  };
  function initFacilitatorPage() {
    var root = $('#facilitator-page'); if (!root || !window.TRE_FACILITATORS) return;
    var id = root.getAttribute('data-id') || new URLSearchParams(location.search).get('id') || '';
    if (!root.getAttribute('data-id') && ((window.TRE_STATIC || {}).facilitators || []).indexOf(id) > -1) { location.replace(recUrl('facilitators', id) + location.hash); return; }
    var f = window.TRE_FACILITATORS.filter(function (x) { return x.id === id; })[0];
    if (!f) {
      root.innerHTML = '<section class="section"><div class="container event-not-found"><h1>Profile not found</h1><p class="muted">That profile may have been renamed or removed.</p><div class="btn-row" style="justify-content:center"><a class="btn btn-primary" href="' + ROOT + 'facilitators">Browse all facilitators</a></div></div></section>'; root.classList.add('is-drawn');
      document.title = 'Profile not found — TRE™ in Singapore'; return;
    }
    if (!root.getAttribute('data-id')) {  /* the ?id= template has a generic head; a built page's own head is already right */
      document.title = f.name + ' — TRE™ provider in Singapore';
      var md = $('meta[name="description"]'); if (md) md.setAttribute('content', f.summary || f.bio || '');
      var ogT = $('meta[property="og:title"]'); if (ogT) ogT.setAttribute('content', f.name + ' — ' + f.role);
      var ogD = $('meta[property="og:description"]'); if (ogD) ogD.setAttribute('content', f.summary || f.bio || '');
      var ogI = $('meta[property="og:image"]'); if (ogI && f.photo) ogI.setAttribute('content', new URL(ROOT + f.photo, location.href).href);
    }

    var c = f.contact || {};
    var ctas = (c.book ? ctaLink(c.book, 'btn btn-primary', 'book', 'Book now') : '') + (c.email ? ctaLink(c.email, 'btn btn-ghost-light', 'email', /^mailto:/.test(c.email) ? 'Email' : 'Message') : '') + (c.whatsapp ? ctaLink(c.whatsapp, 'btn btn-ghost-light', 'whatsapp', 'WhatsApp') : '');
    var socials = (f.website ? '<a href="' + esc(f.website.url) + '"' + (isExternal(f.website.url) ? ' target="_blank" rel="noopener"' : '') + '>' + SOCIAL_ICONS.website + esc(f.website.label || 'Website') + '</a>' : '') +
      (f.socials || []).map(function (s) { return '<a href="' + esc(s.url) + '" target="_blank" rel="noopener">' + (SOCIAL_ICONS[s.type] || SOCIAL_ICONS.website) + esc(s.label || s.type) + '</a>'; }).join('');
    var fx = f.facts || {};

    /* hero background: the Asia TRE™ trainers photo (every listed trainer's community); the portrait stays in the window */
    var hb = ROOT + 'assets/img/gallery/hero-facilitators';   /* ROOT: profile pages live one folder down (/facilitators/<id>) */
    var h = '<section class="hx hx-fp" style="--fx:60%;--fy:44%;--shift:30%;--feather:30%">' +
      '<div class="hx-wash" aria-hidden="true"></div><canvas class="hx-tremor" aria-hidden="true"></canvas>' +
      '<div class="container hx-inner hx-split"><div>' +
      '<p class="crumbs"><a href="' + ROOT + 'facilitators">Providers</a> › ' + esc(f.tag || 'Profile') + '</p>' +
      '<h1>' + esc(f.name) + '</h1><p class="role">' + esc(f.role) + '</p>' +
      (f.sample ? '<div class="badges"><span class="badge">Sample profile</span></div>' : '') +
      '<p class="lead">' + esc(f.summary || f.bio) + '</p>' +
      '<div class="btn-row">' + ctas + '</div>' + (socials ? '<div class="fp-socials">' + socials + '</div>' : '') + '</div>' +
      '<div class="fp-photo hx-window ' + esc(f.photoClass || '') + '">' + (f.sample ? '<span class="fac-sample">Sample profile</span>' : '') + (f.photo ? pic(f.photo, f.name, '(max-width: 760px) 260px, (max-width: 900px) 300px, 340px', ' decoding="async" fetchpriority="high"') : '<span class="initials">' + esc(f.initials || f.name.charAt(0)) + '</span>') + '</div>' +
      '</div></section>';
    /* ===== after the hero (dt-*): services ticker · facts · about, credentials, offers, gallery, upcoming events + contact column · close.
       Styles: assets/css/detail.css · behaviour: assets/js/detail.js · gallery viewer: TRELayer.lightbox via [data-gallery] ===== */
    var lines = function (s) { return String(s == null ? '' : s).split(' · ').map(function (x) { return '<span class="dt-ln">' + esc(x) + '</span>'; }).join('<span class="dt-sep"> · </span>'); };
    var lead = function (s) { var t = String(s == null ? '' : s), k = t.indexOf(' — '); return k > 0 ? '<b>' + esc(t.slice(0, k)) + '</b><span class="dt-sep"> — </span>' + esc(t.slice(k + 3)) : esc(t); };
    var fact = function (icon, label, value) { return '<div class="dt-fact"><dt>' + icon + label + '</dt><dd>' + lines(value) + '</dd></div>'; };
    var CLOSE = '<div class="dt-close"><svg class="dt-close-lines" aria-hidden="true" focusable="false"></svg>' +   /* three gold lines drawn to the panel's size by detail.js */
      '<h2>Ready to learn TRE™?</h2><div class="btn-row"><a class="btn btn-ghost-light" href="' + ROOT + 'facilitators">Find a certified provider</a><a class="btn btn-primary" href="/appointment/5">Book a certification intake call</a></div></div>';
    if (f.services && f.services.length) {
      var tags = f.services.map(function (s) { return '<span>' + esc(s) + ' <i></i></span>'; }).join('');
      h += '<div class="marquee fp-ticker dt-ticker" aria-label="Services offered"><div class="marquee-track"><span>' + tags + '</span><span aria-hidden="true">' + tags + '</span></div></div>';
    }
    h += '<div class="container dt-facts-wrap is-flat"><dl class="dt-facts">' +
      fact(ICONS.pin, 'Where', fx.location || '—') + fact(FAC_ICONS.globe, 'Languages', fx.languages || '—') +
      fact(FAC_ICONS.group, 'Formats', fx.formats || '—') + fact(ICONS.award, 'Certification', fx.certified || '—') + '</dl></div>';

    var first = esc(f.name.split(' ')[0]);
    h += '<section class="dt-body"><div class="container dt-layout"><div class="dt-main">';
    if (f.about && f.about.length) h += '<div class="dt-sec dt-about"><h2>About ' + first + '</h2>' + f.about.map(function (p) { return '<p>' + esc(p) + '</p>'; }).join('') + '</div>';
    /* credentials as a drawn list: the rail draws once as it enters and each node fills as the line passes (detail.js) */
    if (f.highlights && f.highlights.length) h += '<div class="dt-sec dt-cred"><h2>Credentials & training</h2><ol class="dt-steps dt-creds" data-dt-rail="once">' + f.highlights.map(function (x) { return '<li class="dt-step"><span class="dt-node" aria-hidden="true"></span><p>' + lead(x) + '</p></li>'; }).join('') + '</ol></div>';
    if (f.offers && f.offers.length) h += '<div class="dt-sec dt-book"><h2>What you can book</h2><div class="dt-offers">' + f.offers.map(function (o) { return '<div class="dt-offer"><h3>' + esc(o.title) + '</h3><p>' + esc(o.text) + '</p></div>'; }).join('') + '</div></div>';
    if (f.gallery && f.gallery.length) {
      /* photo strip (drag on desktop, swipe on phones); a click opens TRELayer.lightbox — layer.js wires [data-gallery] */
      h += '<div class="dt-sec dt-photos"><h2 id="gallery">Gallery</h2><div class="lx-strip dt-gal" data-gallery>' + f.gallery.map(function (g) {
        var alt = esc(g.caption || f.name);
        return '<figure class="lx-media dt-shot"><a class="dt-shot-a" href="' + esc(picUrl(g.src, 1200)) + '" data-caption="' + alt + '">' + pic(g.src, g.caption || f.name, '(max-width: 700px) 64vw, (max-width: 1308px) 26vw, 340px', ' loading="lazy" decoding="async" onerror="this.closest(\'figure\').remove()"') + '</a>' + (g.caption ? '<figcaption>' + esc(g.caption) + '</figcaption>' : '') + '</figure>';
      }).join('') + '</div></div>';
    } else if (f.sample) {
      h += '<div class="dt-sec dt-photos"><h2 id="gallery">Gallery</h2><p class="muted">Photos are added when the provider is listed.</p></div>';
    }
    /* related events: explicit slugs + any event naming this facilitator */
    if (window.TRE_EVENTS) {
      var evs = normaliseEvents(window.TRE_EVENTS).filter(function (e) { return !e._past && ((f.events || []).indexOf(e.slug) >= 0 || (e.facilitator || '').indexOf(f.name) >= 0); }).sort(function (a, b) { return a._start - b._start; }).slice(0, 2);
      if (evs.length) h += '<div class="dt-sec dt-upcoming"><h2>Upcoming with ' + first + '</h2><div class="event-grid event-grid-2 dt-cards" data-scroll-x>' + evs.map(renderCard).join('') + '</div></div>';
    }
    h += '</div>';

    /* contact column: "Get in touch" + website & socials stay in view on desktop; "More facilitators" sits at the foot */
    h += '<aside class="dt-side"><div class="dt-stick"><div class="dt-stick-in">';
    h += '<div class="dt-box dt-reg"><h3>Get in touch</h3><div class="dt-reg-acts">' + (c.book ? ctaLink(c.book, 'btn btn-primary', 'book', 'Book now') : '') + (c.email ? ctaLink(c.email, 'btn btn-outline', 'email', /^mailto:/.test(c.email) ? 'Email' : 'Message') : '') + (c.whatsapp ? ctaLink(c.whatsapp, 'btn btn-outline', 'whatsapp', 'WhatsApp') : '') + '</div>' +
      (f.sample ? '<p class="dt-fine">Sample profile — enquiries go to TRE™ in Singapore, who will connect you with a certified provider.</p>' : '<p class="dt-fine">Questions before booking? Ask before the session rather than on the day — we are glad to help.</p>') + '</div>';
    if (f.website || (f.socials && f.socials.length)) {
      h += '<div class="dt-box"><h3>Website & socials</h3><ul class="dt-links">' + (f.website ? '<li><a class="dt-li" href="' + esc(f.website.url) + '"' + (isExternal(f.website.url) ? ' target="_blank" rel="noopener"' : '') + '>' + SOCIAL_ICONS.website + '<span>' + esc(f.website.label || 'Website') + '<small>Website</small></span></a></li>' : '') +
        (f.socials || []).map(function (s) { return '<li><a class="dt-li" href="' + esc(s.url) + '" target="_blank" rel="noopener">' + (SOCIAL_ICONS[s.type] || SOCIAL_ICONS.website) + '<span>' + esc(s.label || s.type) + '<small>' + esc(s.type.charAt(0).toUpperCase() + s.type.slice(1)) + '</small></span></a></li>'; }).join('') + '</ul></div>';
    }
    h += '</div></div>';
    h += '<div class="dt-box dt-more"><h3>More providers</h3><ul class="dt-links dt-faces">' + shuffleArr(window.TRE_FACILITATORS.filter(function (x) { return x.id !== f.id; })).slice(0, 4).map(function (x) { return '<li><a class="dt-li" href="' + recUrl('facilitators', x.id) + '">' + (x.photo ? pic(x.photo, '', '42px', ' loading="lazy" decoding="async"') : FAC_ICONS.group) + '<span>' + esc(x.name) + '<small>' + esc(x.tag || '') + (x.sample ? ' · sample' : '') + '</small></span></a></li>'; }).join('') +
      '<li><a class="dt-li" href="' + ROOT + 'facilitators#directory">' + ICONS.pin + '<span>All providers<small>Trainers and certified providers in Singapore</small></span></a></li></ul></div>';
    h += '</aside></div></section>';
    h += '<section class="dt-end"><div class="container">' + CLOSE + '</div></section>';
    root.innerHTML = h; root.classList.add('is-drawn');
  }

  /* ---------- Facilitators page: one shuffled grid + filters + search ---------- */
  function initFacilitatorsGrid() {
    var grid = $('[data-facilitators-grid]'); if (!grid || !window.TRE_FACILITATORS) return;
    var order = shuffleArr(window.TRE_FACILITATORS), kind = 'all', mode = 'all', q = '';
    var count = $('[data-fac-count]');
    function hay(f) { return [f.name, f.role, f.bio, f.tag, (f.services || []).join(' '), (f.meta || []).map(function (m) { return m.text; }).join(' '), f.facts && f.facts.location, f.facts && f.facts.languages].join(' ').toLowerCase(); }
    function render() {
      var list = order.filter(function (f) { return (kind === 'all' || f.kind === kind) && (mode === 'all' || (f.modes || []).indexOf(mode) >= 0) && (!q || hay(f).indexOf(q) >= 0); });
      grid.innerHTML = list.length ? list.map(function (f, i) { return renderFacilitator(f, i); }).join('') : '<div class="event-empty" style="grid-column:1/-1">No providers match those filters. <button type="button" class="link-arrow" data-fac-reset>Show everyone</button></div>';
      if (count) count.textContent = list.length + ' of ' + order.length + ' providers · order shuffles on every visit';
    }
    $all('[data-fac-filter="kind"] .filter-btn').forEach(function (b) { b.addEventListener('click', function () { $all('[data-fac-filter="kind"] .filter-btn').forEach(function (x) { x.classList.remove('active'); }); b.classList.add('active'); kind = b.getAttribute('data-value'); render(); }); });
    $all('[data-fac-filter="mode"] .chip').forEach(function (b) { b.addEventListener('click', function () { $all('[data-fac-filter="mode"] .chip').forEach(function (x) { x.classList.remove('active'); }); b.classList.add('active'); mode = b.getAttribute('data-value'); render(); }); });
    var search = $('[data-fac-search]'); if (search) search.addEventListener('input', function () { q = search.value.trim().toLowerCase(); render(); });
    var shuf = $('[data-fac-shuffle]'); if (shuf) shuf.addEventListener('click', function () { order = shuffleArr(order); render(); });
    grid.addEventListener('click', function (e) { if (e.target.closest('[data-fac-reset]')) { kind = 'all'; mode = 'all'; q = ''; if (search) search.value = ''; $all('[data-fac-filter] .filter-btn, [data-fac-filter] .chip').forEach(function (x) { x.classList.toggle('active', x.getAttribute('data-value') === 'all'); }); render(); } });
    render();
  }

  /* ---------- TRE™ explainer bubble: tap any "TRE™" to see what it stands for ---------- */
  var TRE_HTML = '<b>TRE™ — Tension &amp; Trauma Releasing Exercises</b><p>A series of seven simple exercises that switch on the body\'s natural tremor reflex (neurogenic tremors) to release deep muscular tension, stress and trauma from the nervous system.</p><p>Created by Dr. David Berceli, PhD, an international trauma-recovery specialist, after years of working with communities in conflict zones and natural disasters. It is now taught worldwide through certified providers.</p><p>TRE™ is a registered trademark of TRE For All, Inc. · <a href="' + ROOT + 'education">How TRE™ works</a></p>';
  function initTreTerm() {
    var scope = $('main') || document.body; if (!scope) return;
    var walker = document.createTreeWalker(scope, NodeFilter.SHOW_TEXT, { acceptNode: function (n) {
      if (!/TRE[®™]/.test(n.nodeValue)) return NodeFilter.FILTER_REJECT;
      /* links and buttons keep their own click behaviour (and flex gaps), so terms inside them are left as plain text */
      var p = n.parentElement; if (!p || p.closest('script,style,textarea,input,select,option,a,button,.btn,summary,.event-foot,.countdown-title,.tre-term,.tre-pop,.marquee,.fp-ticker,.cb-panel,svg,.brand,.hx-credit,figcaption,.lx-strip')) return NodeFilter.FILTER_REJECT;
      return NodeFilter.FILTER_ACCEPT; } });
    var nodes = []; while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach(function (n) {
      var parts = n.nodeValue.split(/(TRE[®™])/); if (parts.length < 2) return;
      var frag = document.createDocumentFragment();
      parts.forEach(function (t) {
        /* <abbr> rather than <span>: descendant selectors such as ".stat span{display:block}" must not restyle the term */
        if (/^TRE[®™]$/.test(t)) { var s = document.createElement('abbr'); s.className = 'tre-term'; s.setAttribute('role', 'button'); s.setAttribute('tabindex', '0'); s.setAttribute('title', 'What does TRE™ stand for?'); s.textContent = 'TRE™'; frag.appendChild(s); }
        else if (t) frag.appendChild(document.createTextNode(t));
      });
      n.parentNode.replaceChild(frag, n);
    });
    var pop = null;
    function closePop() { if (pop) { pop.remove(); pop = null; } }
    function openPop(term) {
      closePop();
      pop = document.createElement('div'); pop.className = 'tre-pop'; pop.setAttribute('role', 'dialog'); pop.innerHTML = TRE_HTML + '<button class="x" type="button" aria-label="Close">&times;</button>';
      document.body.appendChild(pop);
      var r = term.getBoundingClientRect(), w = pop.offsetWidth, h = pop.offsetHeight;
      var left = Math.min(Math.max(12, r.left + r.width / 2 - w / 2), window.innerWidth - w - 12), top = r.top - h - 12, below = false;
      if (top < 12) { top = r.bottom + 12; below = true; }
      pop.style.left = left + 'px'; pop.style.top = top + 'px'; pop.classList.toggle('below', below);
      pop.style.setProperty('--ax', Math.max(18, Math.min(w - 18, r.left + r.width / 2 - left)) + 'px');
      pop.querySelector('.x').addEventListener('click', closePop);
    }
    document.addEventListener('click', function (e) {
      var t = e.target.closest('.tre-term');
      if (t) { e.preventDefault(); e.stopPropagation(); if (pop && pop._for === t) { closePop(); return; } openPop(t); pop._for = t; return; }
      if (pop && !pop.contains(e.target)) closePop();
    });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closePop(); if ((e.key === 'Enter' || e.key === ' ') && e.target.classList && e.target.classList.contains('tre-term')) { e.preventDefault(); openPop(e.target); pop._for = e.target; } });
    window.addEventListener('scroll', closePop, { passive: true });
    window.addEventListener('resize', closePop);
  }

  /* ---------- Lobby ambience: soft generative pad at 10% volume, loops, toggle bottom-right ---------- */
  function initAmbient() {
    var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    var KEY = 'tre-ambient', pref = 'on'; try { pref = localStorage.getItem(KEY) || 'on'; } catch (e) {}
    var ctx = null, master = null, filter = null, timer = null, running = false, step = 0;
    var CHORDS = [[0, 4, 7, 11], [-3, 0, 4, 7], [-7, -3, 0, 4], [-5, -1, 2, 7], [0, 4, 7, 9], [-8, -3, 0, 4]]; // Cmaj7 · Am7 · Fmaj7 · G · C6 · Ebmaj-ish drift
    var BASE = 130.81; // C3
    var btn = document.createElement('button'); btn.type = 'button'; btn.className = 'snd-fab';
    btn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 10v4h3l4 4V6L7 10H4z"/><path class="w1" d="M15 9.5a4 4 0 0 1 0 5"/><path class="w2" d="M17.5 7a7.5 7.5 0 0 1 0 10"/></svg><span class="tip"></span>';
    document.body.appendChild(btn);
    function label() { btn.setAttribute('aria-label', running ? 'Turn lobby music off' : 'Turn lobby music on'); btn.querySelector('.tip').textContent = running ? 'Lobby music on · click to mute' : (pref === 'on' ? 'Lobby music starts on your first tap' : 'Lobby music off · click to play'); btn.classList.toggle('on', running); }
    function voice(freq, type, when, dur, peak) {
      var o = ctx.createOscillator(), g = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain();
      o.type = type; o.frequency.value = freq; lfo.frequency.value = 0.07 + Math.random() * 0.06; lg.gain.value = 2.2; lfo.connect(lg); lg.connect(o.detune);
      g.gain.setValueAtTime(0.0001, when); g.gain.exponentialRampToValueAtTime(peak, when + 3.5); g.gain.setValueAtTime(peak, when + dur - 4.5); g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
      o.connect(g); g.connect(filter); o.start(when); lfo.start(when); o.stop(when + dur + 0.1); lfo.stop(when + dur + 0.1);
    }
    function chord() {
      if (!running) return;
      var notes = CHORDS[step % CHORDS.length], t = ctx.currentTime, dur = 12;
      notes.forEach(function (n, k) { voice(BASE * Math.pow(2, n / 12) * (k === 3 ? 2 : 1), k % 2 ? 'triangle' : 'sine', t, dur, 0.16 / notes.length); });
      voice(BASE / 2 * Math.pow(2, notes[0] / 12), 'sine', t, dur, 0.09); // soft bass
      step++; timer = setTimeout(chord, 8000);
    }
    function start() {
      if (running) return;
      try { ctx = ctx || new AC(); } catch (e) { return; }
      if (ctx.state === 'suspended') ctx.resume();
      if (!master) { master = ctx.createGain(); master.gain.value = 0; master.connect(ctx.destination); filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 820; filter.Q.value = 0.4; filter.connect(master); }
      running = true; master.gain.cancelScheduledValues(ctx.currentTime); master.gain.setValueAtTime(master.gain.value, ctx.currentTime); master.gain.linearRampToValueAtTime(0.1, ctx.currentTime + 5); // 10% volume
      chord(); label();
    }
    function stop() {
      if (!running) return; running = false; clearTimeout(timer);
      master.gain.cancelScheduledValues(ctx.currentTime); master.gain.setValueAtTime(master.gain.value, ctx.currentTime); master.gain.linearRampToValueAtTime(0, ctx.currentTime + 1.2); label();
    }
    btn.addEventListener('click', function () { if (running) { stop(); pref = 'off'; } else { pref = 'on'; start(); } try { localStorage.setItem(KEY, pref); } catch (e) {} });
    function firstGesture() { document.removeEventListener('pointerdown', firstGesture); document.removeEventListener('keydown', firstGesture); if (pref === 'on') start(); }
    document.addEventListener('pointerdown', firstGesture); document.addEventListener('keydown', firstGesture);
    document.addEventListener('visibilitychange', function () { if (!ctx) return; if (document.hidden && running) ctx.suspend(); else if (!document.hidden && running) ctx.resume(); });
    label();
  }
  function initFeatured() {
    var grids = $all('[data-featured-facilitators]'); if (!grids.length || !window.TRE_FACILITATORS) return;
    /* a fresh random three on every page load (fair over time); keep at least one real, non-sample profile in the set */
    var pool = window.TRE_FACILITATORS, K = Math.min(3, pool.length);
    function rnd(arr) { var a = arr.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
    var list = rnd(pool).slice(0, K);
    if (list.length && !list.some(function (f) { return !f.sample; })) {
      var real = rnd(pool.filter(function (f) { return !f.sample; }))[0];
      if (real) list[Math.floor(Math.random() * list.length)] = real;
    }
    grids.forEach(function (grid) {
      grid.innerHTML = list.map(function (f, i) { return renderFacilitator(f, i, { featured: true }); }).join('');
      var note = $('[data-featured-note]'); if (note) note.textContent = 'A different three on every visit — refresh the page to meet more of the team, or browse everyone below.';
    });
  }

  /* ---------- Forms (FormSubmit) ----------
     FormSubmit answers {"success":"true"} when the message was delivered and {"success":"false", message} when it was
     not (for example while the form still awaits its one-time activation for this domain). Only a real "true" counts as
     sent; anything else shows what happened and a way to still reach Isabelle, with the message already written out. */
  var WA = '<a href="https://wa.me/818065151778" target="_blank" rel="noopener">WhatsApp +81 80 6515 1778</a>';
  /* Every form posts to the BHD / HummingBeing Lead Capture sheet (same Apps Script).
     4 Nov 2026: the emails to Isabelle's inbox now come from the Lead Capture Apps Script itself (one email per real lead, rows marked "Possible spam" are not emailed), not FormSubmit (it was down). So this stays false: the sheet send IS the email. true would ALSO email through FormSubmit = duplicates. */
  var LEAD_EMAIL_ON = false;
  var LEAD_SHEET = 'https://script.google.com/macros/s/AKfycbxkv934L8ffTxU1TPUiw3jn9Hu6KmdE0Ol1CcJRB_vWstls2xiZHHb-LErG5qHXdTuX/exec';
  var SHEET_KEYS = ['name', 'email', 'phone', 'event', 'inquiry', 'source', 'message', 'gdpr_consent'];
  /* Lead spam filter, 2026-11-04. Master copy for hummingbeing.com (scripts.js), bhdasia.com (shared.js)
     and tre-in-singapore.com (assets/js/main.js): keep the three copies identical to this body.
     The bots that hit these forms Aug-Nov 2026 fill every field with random letters (name "Tzmkk Vcmapym",
     message "AMvGAATvnQOehLrFlht") and use dotted Gmail addresses (o.ko.z.a.ta.l.u.9.3@gmail.com).
     Score: a random mixed-case word in any field = 2, a dotted Gmail address = 1, an unpronounceable
     name word = 1. 2 or more = bot: the lead still goes to the Lead Capture sheet, marked "Possible spam",
     but no email is sent. Tested on all 46 sheet rows to 4 Nov 2026: 35/35 bots caught, 0 real people flagged. */
  function leadLooksLikeBot(d) {
    d = d || {};
    var vals = [], k, i, score = 0;
    for (k in d) {
      if (Object.prototype.hasOwnProperty.call(d, k) && k.charAt(0) !== '_' && typeof d[k] === 'string') vals.push(d[k]);
    }
    /* 1) a random mixed-case word: 10+ letters with 3+ capitals after the first letter and 3+ lower-case letters */
    var words = vals.join(' ').match(/[A-Za-z]{10,}/g) || [];
    for (i = 0; i < words.length; i++) {
      var up = (words[i].slice(1).match(/[A-Z]/g) || []).length, lo = (words[i].match(/[a-z]/g) || []).length;
      if (up >= 3 && lo >= 3) { score += 2; break; }
    }
    /* 2) a dotted Gmail address: 4+ dot-separated parts, or 3+ parts of one or two characters (j.p.smith@ passes) */
    var em = String(d.email || d.Email || '').trim().toLowerCase().match(/^([^@\s]+)@(gmail|googlemail)\.com$/);
    if (em) {
      var parts = em[1].split('.'), short = 0;
      for (i = 0; i < parts.length; i++) if (parts[i].length <= 2) short++;
      if (parts.length >= 4 || short >= 3) score += 1;
    }
    /* 3) an unpronounceable name word (plain a-z only): 4+ letters with no vowel, or 5+ consonants in a row */
    var nm = String(d.name || d.fullname || d.Name || '').toLowerCase().split(/\s+/);
    for (i = 0; i < nm.length; i++) {
      if (/^[a-z]{4,}$/.test(nm[i]) && (!/[aeiouy]/.test(nm[i]) || /[bcdfghjklmnpqrstvwxz]{5,}/.test(nm[i]))) { score += 1; break; }
    }
    return score >= 2;
  }
  function post(endpoint, data, keepalive) {
    /* 2 Dec 2026 (owner): on Odoo (www.tre-in-singapore.com) every form goes to the Odoo CRM (or the newsletter list)
       only - no Lead Capture sheet, no email to Isabelle's inbox. Salesperson = Isabelle (website settings). */
    if ((/formsubmit\.co/.test(endpoint) || endpoint === 'odoo') && window.__treOdooSend) {
      var b0 = false;
      try { b0 = leadLooksLikeBot(data); } catch (e) {}
      var od = {}; Object.keys(data).forEach(function (k) { od[k] = data[k]; });
      if (b0) od.interest = 'Possible spam — ' + (od.interest || '');
      return window.__treOdooSend(od);
    }
    if (/formsubmit\.co/.test(endpoint)) {
      var bot = false;
      try { bot = leadLooksLikeBot(data); } catch (e) {}
      var sd = { source: 'TRE Singapore website — ' + location.pathname, inquiry: data.interest || '' }, extra = [];
      Object.keys(data).forEach(function (k) {
        if (k.charAt(0) === '_' || !data[k]) return;
        if (SHEET_KEYS.indexOf(k) > -1) sd[k] = data[k]; else extra.push(k + ': ' + data[k]);
      });
      if (extra.length) sd.message = (sd.message ? sd.message + '\n\n' : '') + extra.join('\n');
      if (bot) sd.inquiry = 'Possible spam — ' + (sd.inquiry || '');
      var logged = fetch(LEAD_SHEET, { method: 'POST', mode: 'no-cors', keepalive: !!keepalive, body: new URLSearchParams(sd) }).then(function () {});
      /* emails paused or a bot: the sheet row is all (a bot still sees the normal thank-you) */
      if (!LEAD_EMAIL_ON || bot) return logged;
      /* The email is best-effort: FormSubmit has outages (all requests 522 on 4 Nov 2026). The sheet row is the record,
         so the visitor's thank-you depends on the sheet; only if the sheet send fails does the email result decide. */
      var mailed = send(endpoint, data, keepalive);
      mailed.catch(function () {});
      return logged.then(null, function () { return mailed; });
    }
    return send(endpoint, data, keepalive);
  }
  function send(endpoint, data, keepalive) {
    return fetch(endpoint, { method: 'POST', keepalive: !!keepalive, headers: { 'Accept': 'application/json', 'Content-Type': 'application/json' }, body: JSON.stringify(data) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok || String(j.success) !== 'true') throw new Error(j.message || 'Not sent'); }); });
  }
  function note(scope, cls, html, after) {   /* a message box after `after` (created once; filled a beat later so screen readers announce it) */
    var box = $('.' + cls, scope), fresh = !box;
    if (fresh) { box = document.createElement('div'); box.className = cls; box.setAttribute('role', cls === 'form-fail' ? 'alert' : 'status'); after.parentNode.insertBefore(box, after.nextSibling); }
    box.hidden = false;
    if (fresh) setTimeout(function () { box.innerHTML = html; }, 60); else box.innerHTML = html;
    return box;
  }
  /* The FormSubmit address lives only here, never in a form's action=, so form-crawling spam bots (they POST straight to
     the action URL) can't reach the inbox. isBot(): honeypot filled, sent within 3 s of page load, or links in the
     name/phone = a bot; it gets the normal thank-you but nothing is sent. */
  var FS = 'https://formsubmit.co/ajax/' + 'bonjour' + '@' + 'bhdasia.com', LOADED = Date.now();
  function isBot(form) {
    var hp = form.querySelector('[name="_honey"]'), nm = form.querySelector('[name="name"]'), ph = form.querySelector('[name="phone"]');
    var name = nm ? nm.value : '', phone = ph ? ph.value : '';
    return !!(hp && hp.value) || Date.now() - LOADED < 3000 || /https?:|www\.|\.com\b/i.test(name + ' ' + phone) || /[^0-9+()\-.\s]/.test(phone);
  }
  /* 2 Dec 2026 (owner: "same fix as HummingBeing"): after the thank-you only the thank-you shows - the emptied form and its
     greyed button are hidden (style.display, as the site CSS can beat the hidden attribute), with a "Send another message" link */
  function sentView(form, keep, again) {
    var hid = [];
    Array.prototype.forEach.call(form.children, function (c) { if (c !== keep && c.style.display !== 'none') { hid.push(c); c.style.display = 'none'; } });
    var a = document.createElement('p'); a.className = 'form-again'; a.style.margin = '.8rem 0 0';
    a.innerHTML = '<button type="button" style="background:none;border:0;padding:0;color:#1c3d7a;font:inherit;font-weight:600;text-decoration:underline;text-underline-offset:3px;cursor:pointer">' + (again || 'Send another message') + '</button>';
    keep.parentNode.insertBefore(a, keep.nextSibling);
    a.querySelector('button').addEventListener('click', function () {
      hid.forEach(function (c) { c.style.display = ''; }); a.remove(); keep.classList.remove('show');
      var f = form.querySelector('input:not([type=hidden]):not([name=_honey])'); if (f) { try { f.focus(); } catch (e) {} }
    });
    try { keep.setAttribute('tabindex', '-1'); keep.style.outline = 'none'; keep.focus({ preventScroll: true }); } catch (e) {}
    var r = keep.getBoundingClientRect(); if (r.top < 90 || r.bottom > window.innerHeight) keep.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }
  window.__treSentView = sentView;
  function initForm(form) {
    var success = $('.form-success', form), btn = $('button[type="submit"]', form), label = btn.textContent;
    var to = form.getAttribute('data-mailto') || ('bonjour' + '@' + 'bhdasia.com');
    function mailto(data) {
      var subject = '[TRE Singapore website] ' + (data.interest || 'Enquiry') + ' — ' + (data.name || '');
      var lines = ['Name: ' + data.name, 'Email: ' + data.email, 'Phone / WhatsApp: ' + (data.phone || '-'), 'I am: ' + (data.who || '-'),
        'Interested in: ' + (data.interest || '-'), '', 'Message:', data.message || '-', '', 'Consent: ' + (data.gdpr_consent || '-')];
      return 'mailto:' + to + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(lines.join('\n'));
    }
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!form.checkValidity()) { form.reportValidity(); return; }
      var data = {};
      $all('input, select, textarea', form).forEach(function (f) { if (!f.name) return; data[f.name] = f.type === 'checkbox' ? (f.checked ? 'Yes' : 'No') : f.value.trim(); });
      var ep = form.getAttribute('data-endpoint'), endpoint = ep === 'formsubmit' ? FS : (ep === 'odoo' ? (window.__treOdooSend ? 'odoo' : FS) : ep), fail = $('.form-fail', form);
      if (fail) fail.hidden = true;
      if (isBot(form)) { form.reset(); success.innerHTML = 'Thank you — your message is on its way to Isabelle.'; success.classList.add('show'); return; }
      if (endpoint && (isExternal(endpoint) || endpoint === 'odoo')) {
        btn.disabled = true; btn.textContent = 'Sending…';
        post(endpoint, data)
          .then(function () {
            form.reset();
            success.innerHTML = 'Thank you — your message is on its way to Isabelle, who replies within 1–2 working days. For anything urgent, ' + WA + '.';
            success.classList.add('show');
            sentView(form, success);
          })
          .catch(function () {
            note(form, 'form-fail', 'Sorry — the form could not send your message just now. <a href="' + esc(mailto(data)) + '">Send it by email instead</a> (your message is already written out) or ' + WA + '.', btn);
          })
          .then(function () { btn.disabled = false; btn.textContent = label; });
        return;
      }
      window.location.href = mailto(data);
      success.classList.add('show');
    });
  }
  /* other FormSubmit forms (the newsletter, marked data-formsubmit): sent in the page, answered in the page */
  function initSignup(form) {
    var btn = $('button[type="submit"]', form), label = btn ? btn.textContent : '';
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!window.fetch || !btn) return;
      if (!form.checkValidity()) { form.reportValidity(); return; }
      var data = {};
      $all('input', form).forEach(function (f) { if (f.name && f.name !== '_next') data[f.name] = f.value.trim(); });
      if (isBot(form)) { form.reset(); note(form.parentNode, 'form-success', 'Thank you — you are on the list for the monthly email with new articles and event dates.', form).classList.add('show'); return; }
      btn.disabled = true; btn.textContent = 'Subscribing…';
      var fail = $('.form-fail', form.parentNode); if (fail) fail.hidden = true;
      post(FS, data)
        .then(function () {
          form.reset(); note(form.parentNode, 'form-success', 'Thank you — you are on the list for the monthly email with new articles and event dates.', form).classList.add('show');
          /* 2 Dec 2026: only the thank-you stays (the form and its consent box are hidden) */
          form.style.display = 'none'; var gb = $('.gdpr-box', form.parentNode); if (gb) gb.style.display = 'none';
        })
        .catch(function () { note(form.parentNode, 'form-fail', 'Sorry — the sign-up did not go through just now. <a href="mailto:' + 'bonjour' + '@' + 'bhdasia.com' + '?subject=' + encodeURIComponent('Newsletter sign-up') + '&body=' + encodeURIComponent('Please add ' + (data.email || 'me') + ' to the monthly TRE in Singapore email.') + '">Email Isabelle to be added</a> instead.', form); })
        .then(function () { btn.disabled = false; btn.textContent = label; });
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    initChrome(); initNav(); initYear(); initReveal(); initInteractions(); initEvents(); initEventPage(); initFeatured(); initFacilitatorPage(); initFacilitatorsGrid(); initTreTerm(); initAmbient();
    var form = document.getElementById('contact-form'); if (form) initForm(form);
    $all('form[data-formsubmit]').forEach(initSignup);
  });
})();

/* BHD-A16 Odoo copy: begin */
(function () {
  var SITE = "TRE Singapore", LIST = 3, KEY = "0x4AAAAAAFzBZajh6muadkH3";
  var EVENTS = {"/event-body-in-the-room": 5, "/event-breath-as-medicine": 12, "/event-art-of-conscious-rest": 13, "/event-intro-tre-singapore-2027": 14, "/event-shaking-to-shaping-singapore": 15, "/event-tre-module1-lisbon": 16, "/event-tre-certification-lisbon": 17, "/event-tre-module1-online-scotland": 18, "/event-certification-2027": 6, "/event-certification-2027-foundational": 6, "/event-certification-2027-growth": 6, "/event-certification-2027-refresher": 6, "/certification-2027-foundational": 6, "/certification-2027-growth": 6, "/certification-2027-refresher": 6, "/events/breath-as-medicine": 12, "/events/art-of-conscious-rest": 13, "/events/intro-tre-singapore-2027": 14, "/events/shaking-to-shaping-singapore-2027": 15, "/events/tre-module-1-lisbon-2027": 16, "/events/tre-certification-lisbon-2027": 17, "/events/tre-module-1-online-tre-scotland-2027": 18};
  var realFetch = window.fetch.bind(window), recent = {}, tsLoading = null;
  /* 2 Dec (v2): like Rico's HummingBeing code, start the spam check when the page opens, so a token is ready
     before the visitor presses Send (and any 'Verify you are human' box shows before typing, not after). */
  var tok = '', waiters = [], wid = null, used = false, asking = false, tsBox = null;
  function gotToken(t) { tok = t || ''; var w = waiters; waiters = []; w.forEach(function (f) { f(tok); }); }
  function loadTs() {
    if (tsLoading) { return tsLoading; }
    tsLoading = new Promise(function (r) { var sc = document.createElement('script'); sc.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'; sc.async = true; sc.onload = r; sc.onerror = r; document.head.appendChild(sc); });
    return tsLoading;
  }
  function renderTs() {
    if (!KEY) { return; }
    loadTs().then(function () {
      if (!window.turnstile) { return; }
      if (wid !== null) { return; }
      /* 2 Dec 2026 (same as the HummingBeing fix): invisible unless Cloudflare asks "Verify you are human"; then it shows
         in a small card at the bottom of the screen with one line saying why, and the send waits (up to 90 s) for the tick */
      var card = document.createElement('div'); card.id = 'tre-ts-card'; card.setAttribute('role', 'dialog'); card.setAttribute('aria-label', 'Security check');
      var SHUT = 'position:fixed;left:8px;bottom:8px;z-index:2147483000;height:0;overflow:hidden';
      card.style.cssText = SHUT;
      card.innerHTML = '<p style="margin:0 0 8px;max-width:320px;font:600 14px/1.45 Inter,system-ui,sans-serif;color:#1c3d7a">One last step: please tick the box so your details reach Isabelle.</p>';
      tsBox = document.createElement('div'); card.appendChild(tsBox); document.body.appendChild(card);
      try {
        wid = window.turnstile.render(tsBox, { sitekey: KEY, size: 'flexible', appearance: 'interaction-only', callback: gotToken,
          'expired-callback': function () { tok = ''; },
          'error-callback': function () { tok = ''; return true; },
          'before-interactive-callback': function () { asking = true; card.style.cssText = 'position:fixed;left:50%;bottom:16px;transform:translateX(-50%);z-index:2147483001;width:max-content;max-width:calc(100vw - 32px);background:#fff;border-radius:14px;padding:14px 16px 10px;box-shadow:0 12px 40px rgba(15,31,61,.3)'; },
          'after-interactive-callback': function () { asking = false; card.style.cssText = SHUT; } });
      } catch (e) {}
    });
  }
  /* 2 Dec 2026: a spent token is replaced only when the next one is needed - never straight after a send, which made a
     "Verify you are human" box pop up after the visitor's thank-you. Waits 20 s, or up to 90 s while Cloudflare asks. */
  function turnstileToken() {
    if (!KEY) { return Promise.resolve(''); }
    if (tok) { var t = tok; tok = ''; used = true; return Promise.resolve(t); }
    if (used && wid !== null) { used = false; try { window.turnstile.reset(wid); } catch (e) {} }
    renderTs();
    return new Promise(function (ok) {
      var t0 = Date.now(), fin = false, done = function (t) { if (!fin) { fin = true; tok = ''; if (t) { used = true; } ok(t || ''); } };
      waiters.push(done);
      (function wait() { setTimeout(function () { if (fin) { return; } if (asking && Date.now() - t0 < 90000) { wait(); return; } done(''); }, 20000); })();
    });
  }
  window.__treToken = turnstileToken;   /* also used by the /contact page's own Odoo handler (one widget per page) */
  /* 3 Dec 2026 (owner, mobile audit): the check starts on the first tap into a form, not on page load - the
     "Verify you are human" card covered buttons on pages people only read */
  function startEarly() {
    if (!document.querySelector('form input[type=email]')) { return; }
    var go = function (e) { var f = e.target && e.target.closest ? e.target.closest('form') : null; if (f && f.querySelector('input[type=email]')) { document.removeEventListener('focusin', go, true); renderTs(); } };
    document.addEventListener('focusin', go, true);
  }
  if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', startEarly); } else { startEarly(); }
  function toObj(body) {
    var o = {};
    try {
      if (!body) { return o; }
      if (typeof body === 'string') {
        try { o = JSON.parse(body); } catch (e) { new URLSearchParams(body).forEach(function (v, k) { o[k] = v; }); }
      } else if (body.forEach) { body.forEach(function (v, k) { if (typeof v === 'string') { o[k] = v; } }); }
    } catch (e) {}
    return o;
  }
  function pick(o, keys) { for (var i = 0; i !== keys.length; i++) { var v = o[keys[i]]; if (v) { return String(v).trim(); } } return ''; }
  /* 2 Dec 2026 (owner: "proper formatting of leads"): same lead layout as HummingBeing. Title "<Name> — <what> (TRE Singapore)";
     Notes = short sections (MESSAGE, ANSWERS, CONSENT, SUBMITTED, SOURCE) as plain lines (Odoo escapes HTML in Notes and
     makes paragraphs from blank lines). Keep "Event registration" in titles and "Website: TRE Singapore" / "Interest:" in
     Notes: Odoo's "Categorise website leads" rule reads them for the tags and the event. Name, email and phone are in
     the lead's own fields, so they are not repeated. Also used by the /contact page's own Odoo handler. */
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function sgt(ms) {
    var x = new Date((+ms || Date.now()) + 8 * 3600e3), h = x.getUTCHours(), m = x.getUTCMinutes();
    return x.getUTCDate() + ' ' + MON[x.getUTCMonth()] + ' ' + x.getUTCFullYear() + ', ' + (h % 12 || 12) + ':' + (m < 10 ? '0' : '') + m + ' ' + (h < 12 ? 'AM' : 'PM') + ' (SGT)';
  }
  function yn(v) { return /^(yes|y|on|true|1)$/i.test(String(v).trim()) ? 'Yes' : 'No'; }
  var SKIP = { name: 1, Name: 1, fullname: 1, full_name: 1, 'Full name': 1, email: 1, Email: 1, _replyto: 1, phone: 1, Phone: 1, whatsapp: 1, WhatsApp: 1, mobile: 1,
    message: 1, Message: 1, enquiry: 1, description: 1, Notes: 1, consent: 1, gdpr_consent: 1, csrf_token: 1, page: 1, interest: 1, Interest: 1, website_url: 1 };
  var LBL = { who: 'I am', inquiry: 'Enquiry', event: 'Event', country: 'Country', discount_code: 'Discount code', code: 'Discount code',
    price_plan: 'Price', payment_plan: 'Payment plan', date: 'Date', session: 'Session', location: 'Location', heard: 'Heard about us via' };
  function format(o, interest, name, email) {
    interest = String(interest || 'Website enquiry');
    var spam = /^Possible spam/.test(interest);
    var i = interest.replace(/^Possible spam\s*—\s*/, '') || 'Website enquiry';
    var reg = /^Event registration/i.test(i), what = i;
    var title = (document.title || '').split('|')[0].replace(/\s*[—–-]\s*TRE (in )?Singapore\s*$/i, '').trim();
    if (reg) { what = 'Event registration: ' + (i.replace(/^Event registration\s*[—:-]?\s*/i, '').trim() || title || 'event'); }
    else if (i !== 'Website enquiry') { what = 'Enquiry: ' + i; }
    var msg = pick(o, ['message', 'Message', 'enquiry', 'description', 'Notes']);
    var ans = [];
    if (!reg && i !== 'Website enquiry') { ans.push('Interest: ' + i); }
    Object.keys(o).forEach(function (k) {
      if (k.charAt(0) === '_' || SKIP[k] || !o[k]) { return; }
      var v = String(o[k]).slice(0, 2000), l = LBL[k] || (k.charAt(0).toUpperCase() + k.slice(1)).replace(/_/g, ' ');
      if (/^(Yes|No)$/.test(v) && !LBL[k]) { return; }   /* unnamed tick boxes: the consent ones are on the CONSENT lines */
      if (v === i || k === 'source') { return; }          /* already in the title / Interest line */
      ans.push(l + ': ' + v);
    });
    var con = [], proc = false;
    String(o.gdpr_consent || '').split(/\s*\|\s*/).forEach(function (p) {
      var m = p.match(/^(Agreed to processing of details|Marketing email\/SMS|Share with partners\/JV):\s*(\S+)/i);
      if (!m) { return; }
      if (/^Agreed/i.test(m[1])) { proc = true; con.push('Use of my details for this request: ' + yn(m[2])); }
      else { con.push((/^Marketing/i.test(m[1]) ? 'Marketing email/SMS' : 'Share with partners/JV') + ': ' + yn(m[2])); }
    });
    if (o.consent && !proc) { con.unshift('Use of my details for this request: ' + yn(o.consent)); }
    var path = location.pathname.replace(/\.html$/, '').replace(/\/$/, '') || '/';
    var form = /contact/.test(path) ? 'Contact form' : reg ? 'Event registration form' : /certification/.test(path) ? 'Certification enquiry form' : 'Website form';
    var S = [];
    if (msg) { S.push('MESSAGE\n' + msg); }
    if (ans.length) { S.push('ANSWERS\n' + ans.join('\n')); }
    S.push('CONSENT\n' + (con.length ? con.join('\n') : 'Not recorded'));
    S.push('SUBMITTED\n' + sgt(o._ts));
    S.push('SOURCE\nWebsite: ' + SITE + '\nForm: ' + form + '\nPage: ' + (path === '/' ? 'Home' : (title || path)) + '\nLink: ' + location.href +
      (spam ? '\nCheck: Possible spam (flagged by the spam check)' : ''));
    return { reg: reg, text: S.join('\n\n'), title: (spam ? 'Possible spam — ' : '') + (name || email || 'Website visitor') + ' — ' + what + ' (' + SITE + ')' };
  }
  window.__treLeadFormat = function (o, interest) { return format(o, interest, pick(o, ['name', 'Name', 'fullname']), pick(o, ['email', 'Email'])); };
  function mirror(o) {
    var email = pick(o, ['email', 'Email', '_replyto', 'newsletter_email', 'e-mail']);
    if (!email || email.indexOf('@') === -1) { return; }
    if (pick(o, ['_honey', 'website_url'])) { return; }
    var name = pick(o, ['name', 'Name', 'fullname', 'full_name', 'Full name']), msg = pick(o, ['message', 'Message', 'enquiry', 'description', 'Notes']);
    var kind = (pick(o, ['_subject', 'inquiry', 'Inquiry', 'type', 'form']) + ' ' + Object.keys(o).join(' ')).toLowerCase();
    var news = kind.indexOf('newsletter') !== -1 || kind.indexOf('subscribe') !== -1 || (!name ? !msg : false);
    var sig = email + '|' + (news ? 'n' : 'l'), now = Date.now();
    if (recent[sig] ? now - recent[sig] !== Math.max(now - recent[sig], 60000) : false) { return recent['p' + sig]; }
    recent[sig] = now;
    var pr = turnstileToken().then(function (t) {
      if (news) {
        return realFetch('/website_mass_mailing/subscribe', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ jsonrpc: '2.0', method: 'call', params: { list_id: LIST, value: email, subscription_type: 'email', turnstile_captcha: t } }) });
      }
      var path = location.pathname.replace(/\.html$/, '').replace(/\/$/, '').replace(/^\/[a-z][a-z]_[A-Z][A-Z]/, '');
      var interest = pick(o, ['interest', 'Interest', 'inquiry', 'Inquiry', 'event', 'Event', 'source', '_subject']);
      if (!interest) { interest = (EVENTS[path] || /^\/events?\//.test(path) || o.consent) ? 'Event registration — ' + (document.title || '').split(/[|—]/)[0].trim() : 'Website enquiry'; }
      var fd = new FormData();
      if (window.odoo) { if (window.odoo.csrf_token) { fd.append('csrf_token', window.odoo.csrf_token); } }
      if (t) { fd.append('turnstile_captcha', t); }
      var fmt = format(o, interest, name, email);
      fd.append('name', fmt.title);
      fd.append('contact_name', name);
      fd.append('email_from', email);
      fd.append('phone', pick(o, ['phone', 'Phone', 'whatsapp', 'WhatsApp', 'mobile']));
      if (EVENTS[path]) { fd.append('event_id', String(EVENTS[path])); }
      fd.append('description', fmt.text);
      return realFetch('/website/form/crm.lead', { method: 'POST', body: fd, credentials: 'same-origin', keepalive: true });
    }).then(function (r) {
      if (!r || !r.ok) { throw new Error('HTTP ' + (r && r.status)); }
      return r.json().then(function (j) {
        if (news) { var res = j && j.result; if (!j || j.error || !res || res.toast_type === 'danger' || res.toast_type === 'warning') { throw new Error('subscribe refused'); } return j; }
        if (!j || !j.id) { throw new Error('lead not saved'); }
        return j;
      });
    });
    pr.catch(function () { recent[sig] = 0; });
    recent['p' + sig] = pr;
    return pr;
  }
  window.__bhdOdooMirror = function (body) { var p = mirror(toObj(body)); if (p) { p.catch(function () {}); } };
  /* main.js post(): the form's data goes to Odoo only; resolves once Odoo saved it (one retry with a fresh token) */
  window.__treOdooSend = function (o) {
    var go = function () { return mirror(o) || Promise.reject(new Error('no email or honeypot')); };
    return go().catch(function () { recent = {}; return go(); });
  };  /* for tests: what Rico's form would send */
  window.fetch = function (input, init) {
    try {
      var url = String(input ? (input.url || input) : '');
      if (url.indexOf('formsubmit.co') !== -1 || url.indexOf('script.google.com/macros') !== -1) {
        if (init) { var mp = mirror(toObj(init.body)); if (mp) { mp.catch(function () {}); } }
      }
    } catch (e) {}
    return realFetch(input, init);
  };
})();
/* BHD-A16 Odoo copy: end */

/* 3 Dec 2026 (owner): TRE forms follow the same format as the HummingBeing forms - "Fields marked * are required." above
   the fields and sentence-case labels with a red * (CSS in style.css). The event register form is built later by this file,
   so it is watched for. */
(function () {
  var MAP = { 'name': 'Full name', 'your name': 'Full name', 'email address': 'Email', 'whatsapp / phone': 'Phone / WhatsApp' };
  function std(f) {
    if (!f || f.getAttribute('data-std')) return;
    f.setAttribute('data-std', '1');
    var labels = f.querySelectorAll('.field > label');
    for (var j = 0; j < labels.length; j++) {
      var l = labels[j], star = l.querySelector('.req'), c = l.htmlFor ? document.getElementById(l.htmlFor) : l.parentNode.querySelector('input,select,textarea');
      var t = l.textContent.replace(/\*/g, '').replace(/\s*\(optional\)\s*/i, ' ').replace(/\s+/g, ' ').trim();
      l.textContent = MAP[t.toLowerCase()] || t;
      if (c && c.required) { var s = star || document.createElement('span'); s.className = 'req'; s.textContent = '*'; s.setAttribute('aria-hidden', 'true'); l.appendChild(document.createTextNode(' ')); l.appendChild(s); }
    }
    var first = f.querySelector('.form-row, .field');
    if (first && !f.querySelector('.tn-req-note')) {
      var p = document.createElement('p'); p.className = 'tn-req-note'; p.textContent = 'Fields marked * are required.';
      first.parentNode.insertBefore(p, first);
    }
  }
  function run() { var fs = document.querySelectorAll('#contact-form, form.dt-gform'); for (var k = 0; k < fs.length; k++) std(fs[k]); }
  function init() {
    run();
    if (window.MutationObserver) {
      var mo = new MutationObserver(function () { if (document.querySelector('form.dt-gform:not([data-std])')) run(); });
      mo.observe(document.body, { childList: true, subtree: true });
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();

/* 3 Dec 2026 (mobile audit): shorter facilitator search placeholder (the long one was cut off on phones) */
(function () { function run() { var i = document.querySelector('.fac-search input'); if (i) i.placeholder = 'Search facilitators'; } if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run); else run(); })();
