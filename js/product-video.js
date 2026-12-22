/* ==========================================================================
   Video della pagina prodotto in una finestra (27/11/2026, richiesta della
   cliente: bottone "Watch the video" nei Technical details invece del video
   nella pagina). <dialog> nativo: Esc chiude, il fuoco resta nella finestra.
   Il lettore si carica SOLO all apertura (niente peso né tracciamento prima)
   e si toglie alla chiusura, così il video si ferma. data-video-src:
   - link "embed" (YouTube / Vimeo) → iframe
   - file .mp4 / .webm → <video controls>
   - vuoto → resta il segnaposto
   Il video parte solo quando lo avvia chi guarda (niente autoplay)
   ========================================================================== */
(function () {
  'use strict';

  // 01/12/2026: due bottoni aprono la stessa finestra, "Watch the video"
  // nei Technical details (.pd-watch) e la seconda CTA dell apertura
  // (data-video-open); alla chiusura il fuoco torna a quello usato
  var btns = Array.prototype.slice.call(document.querySelectorAll('.pd-watch, [data-video-open]'));
  var dialog = document.getElementById('pdVideo');
  if (!btns.length || !dialog || typeof dialog.showModal !== 'function') return;
  var opener = btns[0];

  var frame = dialog.querySelector('.pd-video-frame');
  var src = frame.getAttribute('data-video-src');
  var title = frame.getAttribute('data-video-title') || 'Video';
  var placeholder = frame.innerHTML;

  // Banner dei cookie (js/consent.js, 07/12/2026): i video di YouTube
  // scrivono cookie di Preferences e Marketing, quindi senza quel consenso
  // al posto del lettore c è un messaggio con "Accept and watch"
  var YT = /youtube/i.test(src || '');
  function allowed() {
    var c = window.RoelmiConsent;
    return !YT || !c || (c.has('preferences') && c.has('marketing'));
  }

  function gate() {
    frame.innerHTML =
      '<div class="pd-video-gate theme-dark">' +
        '<p>This video is hosted on YouTube, which uses Preferences and Marketing cookies. To watch it here, please accept them.</p>' +
        '<div class="cs-actions">' +
          '<button class="btn btn--solid" type="button" data-video-consent>Accept and watch</button>' +
          '<button class="btn btn--outline" type="button" aria-haspopup="dialog" data-consent-open>Cookie settings</button>' +
        '</div>' +
      '</div>';
    frame.querySelector('[data-video-consent]').addEventListener('click', function () {
      window.RoelmiConsent.grant(['preferences', 'marketing']);
    });
  }

  // Consenso dato (dal messaggio o dalle preferenze) con la finestra aperta
  document.addEventListener('roelmi:consent', function () {
    if (dialog.open && frame.querySelector('.pd-video-gate') && allowed()) {
      load();
      // dopo che la finestra delle preferenze (se aperta) si è chiusa
      setTimeout(function () {
        var player = frame.querySelector('iframe, video');
        if (player) player.focus();
      }, 0);
    }
  });

  function load() {
    if (!src) return;
    if (!allowed()) { gate(); return; }
    frame.innerHTML = '';
    var el;
    if (/\.(mp4|webm)(\?|$)/i.test(src)) {
      el = document.createElement('video');
      el.controls = true;
      el.preload = 'metadata';
      el.src = src;
    } else {
      el = document.createElement('iframe');
      el.src = src;
      el.title = title;
      el.allow = 'encrypted-media; picture-in-picture; fullscreen';
      el.allowFullscreen = true;
    }
    frame.appendChild(el);
  }

  function unload() {
    frame.innerHTML = placeholder;
  }

  btns.forEach(function (b) {
    b.addEventListener('click', function () {
      opener = b;
      load();
      dialog.showModal();
    });
  });

  dialog.querySelector('[data-video-close]').addEventListener('click', function () {
    dialog.close();
  });

  // Clic sullo sfondo scuro fuori dalla finestra: chiude
  dialog.addEventListener('click', function (e) {
    if (e.target === dialog) dialog.close();
  });

  dialog.addEventListener('close', function () {
    unload();
    opener.focus();
  });
})();
