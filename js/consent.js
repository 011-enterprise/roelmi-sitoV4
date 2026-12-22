/* ==========================================================================
   Banner dei cookie e preferenze (07/12/2026, Chiara: CookieHub non ci sarà
   nel sito nuovo, il banner lo facciamo noi; Google Analytics e reCaptcha
   restano). Testi NOSTRI, da far approvare.
   - Prima visita (o scelta più vecchia di 6 mesi): banner in basso a
     sinistra, NON modale, messo nel codice subito dopo lo skip link (si
     raggiunge subito col Tab). "Reject all" e "Accept all" hanno lo stesso
     peso; "Customize" apre la finestra delle preferenze
   - Finestra delle preferenze (<dialog> nativo, Esc chiude senza salvare):
     Necessary sempre attivi, interruttori (checkbox role="switch") per
     Preferences, Analytics, Marketing. Si riapre in ogni momento dal bottone
     "Cookie settings" del footer (data-consent-open)
   - La scelta si salva in localStorage "roelmi-consent" (elencato nella
     Cookie Policy). Revocando Analytics si cancellano i cookie _ga*
   - Script che richiedono il consenso: scriverli come
     <script type="text/plain" data-consent="analytics" data-src="…">
     e questo file li attiva solo dopo il consenso (es. Google Analytics,
     quando ci sarà il codice). Evento "roelmi:consent" sul document
   - API: window.RoelmiConsent.has(cat), .grant([cat…]), .open(opener)
   - Video YouTube (js/product-video.js): servono Preferences e Marketing
   ========================================================================== */
(function () {
  'use strict';

  var KEY = 'roelmi-consent';
  var VERSION = 1;
  var MAX_AGE = 182 * 24 * 60 * 60 * 1000;   // 6 mesi, poi si richiede
  var CATS = ['preferences', 'analytics', 'marketing'];
  // Le pagine legali non sono ancora collegate (nota 355): quando lo
  // saranno, mettere 'cookie-policy.html'
  var POLICY_URL = 'cookie-policy.html';

  var html = document.documentElement;
  var state = read();
  var banner = null;
  var dialog = null;
  var opener = null;

  function read() {
    try {
      var s = JSON.parse(window.localStorage.getItem(KEY));
      if (!s || s.v !== VERSION || !s.c || Date.now() - s.t > MAX_AGE) return null;
      return s;
    } catch (e) {
      return null;
    }
  }

  function has(cat) {
    return cat === 'necessary' || !!(state && state.c[cat]);
  }

  function save(choices) {
    var before = state ? state.c : {};
    var c = {};
    CATS.forEach(function (k) { c[k] = !!choices[k]; });
    state = { v: VERSION, t: Date.now(), c: c };
    try { window.localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* niente memoria: si richiede alla prossima pagina */ }
    if (before.analytics && !c.analytics) dropCookies(/^_ga/);
    html.classList.remove('consent-pending');
    hideBanner();
    activate();
    document.dispatchEvent(new CustomEvent('roelmi:consent', { detail: c }));
  }

  function all(value) {
    var c = {};
    CATS.forEach(function (k) { c[k] = value; });
    return c;
  }

  // Cookie di terze parti già scritti (es. _ga) su questo dominio e sui padri
  function dropCookies(re) {
    var parts = location.hostname.split('.');
    document.cookie.split(';').forEach(function (raw) {
      var name = raw.split('=')[0].trim();
      if (!re.test(name)) return;
      for (var i = 0; i < parts.length; i++) {
        var domain = parts.slice(i).join('.');
        document.cookie = name + '=; Max-Age=0; path=/; domain=' + domain;
      }
      document.cookie = name + '=; Max-Age=0; path=/';
    });
  }

  function activate() {
    var list = document.querySelectorAll('script[type="text/plain"][data-consent]');
    Array.prototype.forEach.call(list, function (old) {
      if (old.hasAttribute('data-consent-done') || !has(old.getAttribute('data-consent'))) return;
      old.setAttribute('data-consent-done', '');
      var s = document.createElement('script');
      Array.prototype.forEach.call(old.attributes, function (a) {
        if (a.name === 'type' || a.name === 'data-src' || a.name === 'data-consent' || a.name === 'data-consent-done') return;
        s.setAttribute(a.name, a.value);
      });
      if (old.getAttribute('data-src')) s.src = old.getAttribute('data-src');
      else s.text = old.text;
      old.parentNode.insertBefore(s, old.nextSibling);
    });
  }

  /* ---------- Banner ---------- */
  function buildBanner() {
    banner = document.createElement('section');
    banner.className = 'cs-banner theme-light';
    banner.setAttribute('aria-labelledby', 'csBannerTitle');
    banner.hidden = true;
    banner.innerHTML =
      '<h2 class="cs-title" id="csBannerTitle">Cookies on this website</h2>' +
      '<p class="cs-text">We use the cookies needed for the website to work. With your consent, we also use analytics cookies (Google Analytics) to understand how the website is used, and YouTube cookies to play the videos. You can change your choice at any time from “Cookie settings” at the bottom of every page. <a href="' + POLICY_URL + '">Cookie Policy</a></p>' +
      '<div class="cs-actions">' +
        '<button class="btn btn--solid" type="button" data-cs="reject">Reject all</button>' +
        '<button class="btn btn--solid" type="button" data-cs="accept">Accept all</button>' +
        '<button class="btn btn--outline cs-customize" type="button" aria-haspopup="dialog" data-cs="customize">Customize</button>' +
      '</div>';

    var skip = document.querySelector('.skip-link');
    if (skip && skip.parentNode === document.body) skip.insertAdjacentElement('afterend', banner);
    else document.body.insertBefore(banner, document.body.firstChild);

    banner.addEventListener('click', function (e) {
      var b = e.target.closest('[data-cs]');
      if (!b) return;
      var what = b.getAttribute('data-cs');
      if (what === 'accept') save(all(true));
      else if (what === 'reject') save(all(false));
      else open(b);
    });
  }

  function showBanner() {
    if (!banner) buildBanner();
    banner.hidden = false;
    requestAnimationFrame(function () { banner.classList.add('is-visible'); });
  }

  function hideBanner() {
    if (!banner || banner.hidden) return;
    var hadFocus = banner.contains(document.activeElement);
    banner.classList.remove('is-visible');
    banner.hidden = true;
    // il fuoco non deve perdersi: va all inizio del contenuto
    if (hadFocus) {
      var main = document.getElementById('main');
      if (main) main.focus({ preventScroll: true });
    }
  }

  /* ---------- Finestra delle preferenze ---------- */
  var CAT_TEXT = {
    necessary: ['Necessary', 'Needed for the website to work and to keep it secure, for example the spam protection of the forms (Google reCaptcha) and the memory of your cookie choices. They cannot be switched off.'],
    preferences: ['Preferences', 'Let the website remember your choices and play the videos hosted on YouTube.'],
    analytics: ['Analytics', 'Help us understand how visitors use the website (Google Analytics), so we can improve it.'],
    marketing: ['Marketing', 'Used by YouTube to show you relevant content and advertising across websites.']
  };

  function buildDialog() {
    dialog = document.createElement('dialog');
    dialog.className = 'cs-dialog theme-light';
    dialog.setAttribute('aria-labelledby', 'csDialogTitle');

    var rows = ['necessary'].concat(CATS).map(function (k) {
      var t = CAT_TEXT[k];
      var ctrl = k === 'necessary'
        ? '<span class="cs-always">Always active</span>'
        : '<label class="cs-switch"><input type="checkbox" role="switch" id="cs-' + k + '" data-cat="' + k + '" aria-labelledby="cs-h-' + k + '" aria-describedby="cs-d-' + k + '"></label>';
      return '<li class="cs-cat">' +
        '<div class="cs-cat-head"><h3 class="cs-cat-title" id="cs-h-' + k + '">' + t[0] + '</h3>' + ctrl + '</div>' +
        '<p class="cs-cat-text" id="cs-d-' + k + '">' + t[1] + '</p></li>';
    }).join('');

    dialog.innerHTML =
      '<div class="cs-dialog-inner">' +
        '<h2 class="cs-title" id="csDialogTitle">Cookie settings</h2>' +
        '<button class="cs-close" type="button" data-cs="close"><span class="sr-only">Close without saving</span>' +
          '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6L6 18"/></svg></button>' +
        '<p class="cs-text">Choose which cookies we can use. You can change your choice at any time. <a href="' + POLICY_URL + '">Cookie Policy</a></p>' +
        '<ul class="cs-cats" role="list">' + rows + '</ul>' +
        '<div class="cs-actions">' +
          '<button class="btn btn--solid" type="button" data-cs="save">Save my choices</button>' +
          '<button class="btn btn--outline" type="button" data-cs="reject">Reject all</button>' +
          '<button class="btn btn--outline" type="button" data-cs="accept">Accept all</button>' +
        '</div>' +
      '</div>';
    document.body.appendChild(dialog);

    dialog.addEventListener('click', function (e) {
      if (e.target === dialog) { dialog.close(); return; }
      var b = e.target.closest('[data-cs]');
      if (!b) return;
      var what = b.getAttribute('data-cs');
      if (what === 'close') { dialog.close(); return; }
      if (what === 'accept') save(all(true));
      else if (what === 'reject') save(all(false));
      else if (what === 'save') {
        var c = {};
        Array.prototype.forEach.call(dialog.querySelectorAll('[data-cat]'), function (i) { c[i.getAttribute('data-cat')] = i.checked; });
        save(c);
      }
      dialog.close();
    });

    dialog.addEventListener('close', function () {
      var back = opener && document.contains(opener) && !opener.closest('[hidden]') ? opener : null;
      if (!back && banner && !banner.hidden) back = banner.querySelector('[data-cs="customize"]');
      // aperta da un altra finestra (es. il video) il cui bottone non c è più
      if (!back) {
        var other = document.querySelector('dialog[open]:not(.cs-dialog)');
        if (other) back = other.querySelector('iframe, video, button, [href]');
      }
      if (!back) back = document.getElementById('main');   // es. aperta dal banner, ora chiuso
      if (back) back.focus({ preventScroll: true });
    });
  }

  function open(from) {
    if (!dialog) buildDialog();
    if (typeof dialog.showModal !== 'function') return;
    opener = from || document.activeElement;
    Array.prototype.forEach.call(dialog.querySelectorAll('[data-cat]'), function (i) {
      i.checked = has(i.getAttribute('data-cat'));
    });
    dialog.showModal();
  }

  // Bottone "Cookie settings" del footer (e altri con data-consent-open)
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-consent-open]');
    if (!b) return;
    e.preventDefault();
    open(b);
  });

  window.RoelmiConsent = {
    has: has,
    open: open,
    grant: function (cats) {
      var c = {};
      CATS.forEach(function (k) { c[k] = has(k) || cats.indexOf(k) !== -1; });
      save(c);
    }
  };

  if (state) {
    activate();
  } else {
    html.classList.add('consent-pending');
    showBanner();
  }
})();
