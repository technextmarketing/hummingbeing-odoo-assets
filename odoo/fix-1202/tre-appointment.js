/* TRE in Singapore - Discovery Call booking (Odoo appointment type 5, website 3 only). TechNext, 2 Dec 2026.
   Loaded only on /appointment/5 pages + its /calendar/view confirmation (view trex.appointment_brand).
   Same structure as the HummingBeing version (hbx.appointment_brand, website 2), TRE wording + classes.
   Native Odoo flow is kept: this only adds layout (cards, sections, Isabelle card) and the site's consent
   standard: the Confirm button stays greyed (.gdpr-locked, aria-disabled, click stopped) until name, email,
   phone and the required "processing of my details" box are done. The answers are Odoo appointment
   questions, so they are saved with the booking and the lead. */
(function () {
  'use strict';
  var PRIVACY = 'https://bhdasia.com/privacy';
  var WA = 'https://wa.me/818065151778';
  var ISA = '/web/content/1846/isabelle-her-story.webp';

  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }

  /* ---------- right column: Isabelle + facts + WhatsApp ---------- */
  function aside() {
    var inner = $('.o_appointment_details_column_inner');
    if (!inner || inner.__tr) return;
    inner.__tr = 1;
    var facts = el('div', 'trap-facts');
    while (inner.firstChild) facts.appendChild(inner.firstChild);
    var isa = el('div', 'trap-isa',
      '<img src="' + ISA + '" alt="Isabelle Claus Teixeira" width="96" height="96" loading="eager">' +
      '<h3>Isabelle Claus Teixeira</h3><p class="trap-role">Founder of TRE&trade; in Singapore &middot; Certifying Trainer</p>' +
      '<p class="trap-isa-t">A free 30-minute call to talk through sessions, events or the TRE&trade; certification pathway.</p>');
    var wa = el('div', 'trap-wa',
      '<h3>Prefer WhatsApp?</h3><p>Message Isabelle directly if no time here suits you.</p>' +
      '<a href="' + WA + '" target="_blank" rel="noopener">WhatsApp Isabelle</a>');
    inner.appendChild(isa); inner.appendChild(facts); inner.appendChild(wa);
  }

  /* ---------- step 1: date + time ---------- */
  function step1() {
    var box = $('.o_appointment_info');
    if (!box || box.__tr) return;
    box.__tr = 1;
    var opts = $('.o_wappointment_type_options', box) || box;
    var h = el('div', 'trap-head', '<h2 class="trap-card-h">Pick a date &amp; time</h2>' +
      '<p class="trap-card-sub">Choose a highlighted day, then a time that suits you. The call is free, online and takes 30 minutes.</p>');
    opts.insertBefore(h, opts.firstChild);
  }

  /* ---------- step 2: your details ---------- */
  function star(label) {
    if (!label || label.__tr) return;
    label.__tr = 1;
    var t = label.textContent.replace(/\s+/g, ' ').trim(), req = /\*$/.test(t);
    t = t.replace(/\s*\*$/, '');
    if (t === 'Full name') t = 'Your name';
    label.textContent = t + (req ? ' ' : '');
    if (req) { var i = el('i', 'trap-req', '*'); i.setAttribute('aria-hidden', 'true'); label.appendChild(i); }
  }
  function linkify(node) {
    $$('label', node).forEach(function (l) {
      var walker = document.createTreeWalker(l, NodeFilter.SHOW_TEXT), n, hit = [];
      while ((n = walker.nextNode())) if (n.nodeValue.indexOf('Privacy Policy') > -1) hit.push(n);
      hit.forEach(function (t) {
        var parts = t.nodeValue.split('Privacy Policy'), frag = document.createDocumentFragment();
        parts.forEach(function (p, i) {
          frag.appendChild(document.createTextNode(p));
          if (i < parts.length - 1) {
            var a = el('a', null, 'Privacy Policy'); a.href = PRIVACY; a.target = '_blank'; a.rel = 'noopener';
            a.addEventListener('click', function (e) { e.stopPropagation(); });
            frag.appendChild(a);
          }
        });
        t.parentNode.replaceChild(frag, t);
      });
    });
  }
  function step2() {
    var form = $('form.appointment_submit_form');
    if (!form || form.__tr) return;
    form.__tr = 1;
    var btn = $('.o_appointment_form_confirm_btn', form);
    var name = $('input[name=name]', form), email = $('input[name=email]', form);
    var phone = $('input[type=phone]', form);
    var blocks = $$(':scope > div', form);
    var nameBox = name && name.closest('div'), emailBox = email && email.closest('div');

    /* labels + placeholders */
    $$('label.form-label, label.fw-normal', form).forEach(star);
    if (name) name.placeholder = 'Your full name';
    if (email) email.placeholder = 'you@example.com';
    if (nameBox) nameBox.classList.add('g-col-lg-6');
    /* 2 Dec 2026 (owner): TRE site shows only TRE choices - the HummingBeing-only options
       "Somatic coaching" (answer 4) and "Mindfulness programme" (answer 5) are taken out of the list here; HB + BHD still show all */
    $$('select[name=question_7] option', form).forEach(function (o) { if (o.value === '4' || o.value === '5') o.parentNode.removeChild(o); });

    /* head + progress */
    var head = el('div', 'g-col-12 trap-head',
      '<h2 class="trap-card-h">Your details</h2>' +
      '<p class="trap-card-sub">Isabelle reads every booking herself and uses these details to prepare for your call.</p>' +
      '<div class="trap-prog" aria-live="polite"><span class="trap-prog-t">0 of 4 required done</span><i></i></div>');
    form.insertBefore(head, nameBox || form.firstChild);
    var sec1 = el('div', 'g-col-12 trap-sec', '<b>01</b>About you');
    form.insertBefore(sec1, nameBox || head.nextSibling);

    /* consent questions = the checkbox questions; session question = the text box (select stays next to phone) */
    var consent = [], session = [];
    blocks.forEach(function (b) {
      if (b === nameBox || b === emailBox) return;
      if ($('.checkbox-group', b)) consent.push(b);
      else if ($('textarea', b)) session.push(b);
    });
    if (session.length) {
      var sec2 = el('div', 'g-col-12 trap-sec', '<b>02</b>About your call');
      form.insertBefore(sec2, session[0]);
    }
    var err = null;
    if (consent.length) {
      var sec3 = el('div', 'g-col-12 trap-sec', '<b>' + (session.length ? '03' : '02') + '</b>Your consent');
      var wrap = el('div', 'g-col-12 trap-consent');
      /* consent goes right above the button, like the site's consent box */
      var btnBox = btn ? btn.closest('.o_not_editable') || btn.parentNode : null;
      var at = btnBox && btnBox.parentNode === form ? btnBox : consent[0];
      form.insertBefore(sec3, at);
      form.insertBefore(wrap, at);
      consent.forEach(function (b) {
        b.className = '';
        var g = $('.checkbox-group', b);
        if (g && g.classList.contains('required')) {
          $$('.checkbox label', g).forEach(function (l) {
            var i = el('b', 'trap-req', ' *'); i.setAttribute('aria-hidden', 'true'); l.appendChild(i);
            var cb = $('input', l); if (cb) cb.setAttribute('aria-required', 'true');
          });
        }
        /* label = [checkbox][text]: keep the text (and its link) in one span so it wraps as one block */
        $$('.checkbox label', b).forEach(function (l) {
          var cbx = $('input', l), sp = el('span', 'trap-cb-t');
          Array.prototype.slice.call(l.childNodes).forEach(function (n) { if (n !== cbx) sp.appendChild(n); });
          l.appendChild(sp);
        });
        wrap.appendChild(b);
      });
      linkify(wrap);
      err = el('p', 'trap-err', ''); err.setAttribute('role', 'alert'); err.hidden = true;
      wrap.appendChild(err);
    }

    /* button */
    if (btn) {
      btn.textContent = 'Confirm my free call';
      var fine = el('p', 'trap-fine', 'Free &middot; 30 minutes &middot; online. You can reschedule or cancel up to 24 hours before.');
      btn.parentNode.appendChild(fine);
    }

    /* site consent standard: lock until required fields + required box */
    function reqFields() {
      return $$('input, select, textarea', form).filter(function (f) {
        return f.required && f.type !== 'hidden' && f.type !== 'checkbox' && !f.disabled && f.name && !/turnstile/i.test(f.name + ' ' + f.className);
      });
    }
    function reqGroups() { return $$('.checkbox-group.required', form); }
    function groupOk(g) { return !!$('input[type=checkbox]:checked', g); }
    function counts() {
      var f = reqFields(), g = reqGroups(), done = 0;
      f.forEach(function (x) { if (x.checkValidity()) done++; });
      g.forEach(function (x) { if (groupOk(x)) done++; });
      return { done: done, all: f.length + g.length };
    }
    function ready() { var c = counts(); return c.done === c.all; }
    var progT = $('.trap-prog-t', form), progI = $('.trap-prog i', form);
    function lock() {
      var c = counts(), off = c.done < c.all;
      if (progT) progT.textContent = c.done + ' of ' + c.all + ' required done';
      if (progI) progI.style.setProperty('--p', (c.all ? Math.round(100 * c.done / c.all) : 100) + '%');
      if (!btn) return;
      btn.classList.toggle('gdpr-locked', off);
      if (off) btn.setAttribute('aria-disabled', 'true'); else btn.removeAttribute('aria-disabled');
      if (!off && err) err.hidden = true;
    }
    form.addEventListener('input', lock);
    form.addEventListener('change', lock);
    document.addEventListener('click', function (e) {
      var b = e.target && e.target.closest ? e.target.closest('.o_appointment_form_confirm_btn') : null;
      if (!b || !form.contains(b) || ready()) return;
      e.preventDefault(); e.stopImmediatePropagation();
      var bad = reqFields().filter(function (f) { return !f.checkValidity(); })[0];
      if (bad) { bad.reportValidity ? bad.reportValidity() : bad.focus(); return; }
      var g = reqGroups().filter(function (x) { return !groupOk(x); })[0];
      if (g && err) {
        err.textContent = 'Please tick the box to agree to the processing of your details.';
        err.hidden = false;
        var cb = $('input[type=checkbox]', g); if (cb) cb.focus();
      }
    }, true);
    lock(); setTimeout(lock, 600); setTimeout(lock, 1500);
  }

  /* ---------- step 3: confirmation ---------- */
  function step3() {
    var det = $('.o_appointment_validation_details');
    if (!det || det.__tr) return;
    det.__tr = 1;
    var main = $(':scope > .col-md-8', det);
    if (!main || $('h2', main) && /Cancelled/.test($('h2', main).textContent)) return;
    var top = main.firstElementChild;
    var next = el('div', 'trap-nextbox',
      '<h3 class="trap-next-h">What happens next</h3><ol class="trap-next">' +
      '<li><b>1</b><span>Add the call to your calendar with the buttons below.</span></li>' +
      '<li><b>2</b><span>Need another time? Use <strong>Reschedule</strong> or <strong>Cancel</strong>, up to 24 hours before your call.</span></li>' +
      '<li><b>3</b><span>Questions before we meet? <a href="' + WA + '" target="_blank" rel="noopener">Message Isabelle on WhatsApp</a>.</span></li></ol>');
    if (top && top.nextSibling) main.insertBefore(next, top.nextSibling); else main.appendChild(next);
  }

  /* 2 Dec 2026 (owner): two Odoo wordings - "already in touch with them" -> "her" (the call is always with Isabelle),
     "Pick a Time" -> "Pick a time" (matches "Pick a date & time") */
  function words() {
    var root = $('main'); if (!root || !document.createTreeWalker) return;
    var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null), n;
    while ((n = w.nextNode())) {
      var v = n.nodeValue;
      if (v.indexOf('already in touch with them') !== -1) n.nodeValue = v.replace('already in touch with them', 'already in touch with her');
      else if (v.trim() === 'Pick a Time') n.nodeValue = v.replace('Pick a Time', 'Pick a time');
    }
  }

  function run() { aside(); step1(); step2(); step3(); words(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run); else run();
  /* Odoo draws parts of the page after load */
  if (window.MutationObserver) {
    var t = null;
    new MutationObserver(function () { clearTimeout(t); t = setTimeout(run, 30); }).observe(document.documentElement, { childList: true, subtree: true });
  }
})();
