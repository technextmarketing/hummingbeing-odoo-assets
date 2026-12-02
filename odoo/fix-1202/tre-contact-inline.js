
(function () {
  var TS_SRC = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
  function val(form, n) { var f = form.querySelector('[name="' + n + '"]'); return f ? (f.type === 'checkbox' ? (f.checked ? 'Yes' : 'No') : f.value.trim()) : ''; }
  function token(form) {
    var key = form.getAttribute('data-turnstile');
    if (!key) { return Promise.resolve(''); }
    return new Promise(function (ok, bad) {
      function go() {
        var box = form.querySelector('.bhd-ts') || document.createElement('div'); box.className = 'bhd-ts'; box.style.margin = '8px 0'; form.appendChild(box);
        window.turnstile.render(box, { sitekey: key, size: 'flexible', appearance: 'interaction-only', callback: ok, 'error-callback': function () { bad(); return true; } });
      }
      if (window.turnstile) { go(); return; }
      setTimeout(bad, 20000);
      var sc = document.createElement('script'); sc.src = TS_SRC; sc.async = true; sc.onload = go; sc.onerror = bad; document.head.appendChild(sc);
    });
  }
  document.addEventListener('submit', function (e) {
    var form = e.target;
    if (!form || form.id !== 'contact-form' || form.getAttribute('data-endpoint') !== 'odoo') { return; }
    e.preventDefault(); e.stopImmediatePropagation();
    if (!form.checkValidity()) { form.reportValidity(); return; }
    var success = form.querySelector('.form-success'), btn = form.querySelector('button[type="submit"]'), label = btn.textContent;
    if (val(form, '_honey')) { form.reset(); success.textContent = 'Thank you, your message is on its way to Isabelle.'; success.classList.add('show'); return; }
    var name = val(form, 'name'), interest = val(form, 'interest');
    var fd = new FormData();
    fd.append('contact_name', name);
    fd.append('email_from', val(form, 'email'));
    fd.append('phone', val(form, 'phone'));
    /* 2 Dec 2026: same clean lead layout as every other TRE / HummingBeing form (main.js window.__treLeadFormat) */
    var lf = window.__treLeadFormat ? window.__treLeadFormat({ name: name, email: val(form, 'email'), who: val(form, 'who'), interest: interest, message: val(form, 'message'), consent: val(form, 'consent'), gdpr_consent: val(form, 'gdpr_consent') }, interest || 'Website enquiry') : null;
    fd.append('name', lf ? lf.title : 'TRE Singapore website: ' + (interest || 'Enquiry') + ' (' + name + ')');
    fd.append('description', lf ? lf.text : 'Website: TRE Singapore\n' + 'I am: ' + (val(form, 'who') || '-') + '\nInterested in: ' + (interest || '-') + '\n\n' + val(form, 'message') + '\n\nConsent to use my details for this enquiry: ' + val(form, 'consent') + '\n' + (val(form, 'gdpr_consent') || ''));
    var oldFail = form.querySelector('.form-fail'); if (oldFail) { oldFail.hidden = true; }
    btn.disabled = true; btn.textContent = 'Sending…';
    /* 2 Dec 2026 (same fix as HummingBeing): one spam-check widget per page (main.js window.__treToken: ready before Send,
       never reset straight after a send, waits while "Verify you are human" shows); one retry with a fresh token */
    function getToken() { return window.__treToken ? window.__treToken() : token(form); }
    function attempt() {
      return getToken().then(function (t) {
        fd.delete('turnstile_captcha');
        if (t) { fd.append('turnstile_captcha', t); }
        return fetch('/website/form/crm.lead', { method: 'POST', body: fd, credentials: 'same-origin' });
      }).then(function (r) { return r.json(); }).then(function (res) { if (!res || !res.id) { throw new Error('not saved'); } return res; });
    }
    attempt().catch(function () { return attempt(); }).then(function (res) {
      form.reset();
      success.textContent = 'Thank you, your message is on its way to Isabelle, who replies within 1 to 2 working days. For anything urgent, WhatsApp +81 80 6515 1778.';
      success.classList.add('show');
      if (window.__treSentView) { window.__treSentView(form, success); }
    }).catch(function () {
      /* 2 Dec 2026: Odoo did not save it (twice) - say so in the form, keep what was typed (no FormSubmit / email fallback) */
      var fail = form.querySelector('.form-fail');
      if (!fail) { fail = document.createElement('div'); fail.className = 'form-fail'; fail.setAttribute('role', 'alert'); btn.parentNode.insertBefore(fail, btn.nextSibling); }
      fail.hidden = false;
      fail.innerHTML = 'Sorry, your message did not reach us just now. Please press Send again, or <a href="https://wa.me/818065151778" target="_blank" rel="noopener">WhatsApp Isabelle on +81 80 6515 1778</a>.';
    }).then(function () { btn.disabled = false; btn.textContent = label; });
  }, true);
})();
