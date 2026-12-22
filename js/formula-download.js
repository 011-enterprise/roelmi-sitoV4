/* ==========================================================================
   Formula singola (modello pagina prodotto) — download del PDF (25/11/2026)
   - "Download formula" nell apertura: la prima volta apre il modulo nel
     <dialog> (focus intrappolato ed Esc dal browser); inviato il modulo
     (js/form.js lancia fm:success) l utente resta riconosciuto in questo
     browser (localStorage, solo il nome) e i download successivi sono
     diretti, con "Downloading as … Not you?"
   - PROTOTIPO: il PDF arriverà da WordPress (Download Manager); qui solo il
     messaggio. Mail del 24/11: "utente riconosciuto finché non svuota la cache"
   ========================================================================== */

(function () {
  'use strict';

  var btn = document.querySelector('[data-formula-download]');
  var dialog = document.getElementById('foDialog');
  if (!btn || !dialog) return;

  var KEY = 'roelmi-formula-user';
  var status = document.querySelector('[data-formula-status]');
  var known = document.querySelector('[data-formula-known]');
  var form = document.getElementById('foForm');

  function user() {
    try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { return null; }
  }

  function showKnown() {
    var u = user();
    known.textContent = '';
    known.hidden = !u;
    // 22/12/2026 (AccessiWay, 4.1.2): il bottone annuncia la finestra solo
    // quando la apre davvero; se l'utente è riconosciuto scarica subito
    if (u) { btn.removeAttribute('aria-haspopup'); btn.removeAttribute('aria-controls'); }
    else { btn.setAttribute('aria-haspopup', 'dialog'); btn.setAttribute('aria-controls', 'foDialog'); }
    if (!u) return;
    known.appendChild(document.createTextNode('Downloading as ' + u.name + '. '));
    var forget = document.createElement('button');
    forget.type = 'button';
    forget.className = 'pd-forget';
    forget.textContent = 'Not you?';
    forget.addEventListener('click', function () {
      try { localStorage.removeItem(KEY); } catch (e) {}
      clearTimeout(timer);
      status.textContent = '';
      count = 0;
      showKnown();
      btn.focus();
    });
    known.appendChild(forget);
  }

  /* 22/12/2026 (AccessiWay, 4.1.3): il messaggio non veniva letto perché era
     scritto mentre la finestra era ancora aperta (il resto della pagina è
     inerte) e subito dopo il focus tornava al bottone. Ora si scrive a
     finestra chiusa, dopo il focus; la riga si svuota prima, così viene letto
     anche se il testo è uguale a quello del download precedente */
  var timer = 0;
  var pending = '';
  var count = 0;   // download chiesti in questa pagina

  function download(name) {
    clearTimeout(timer);
    status.textContent = '';
    timer = setTimeout(function () { say(name); }, 600);
  }

  function say(name) {
    // Dal secondo clic il testo cambia: si vede e si sente che il bottone
    // funziona ancora (22/12/2026, AccessiWay 4.1.2)
    count += 1;
    status.textContent = (count > 1 ? 'Download requested again, ' : 'Thank you, ') + name + '. On the live website the formula sheet (PDF) downloads here.';
  }

  btn.addEventListener('click', function () {
    var u = user();
    if (u) { download(u.name); return; }
    dialog.showModal();
  });

  dialog.querySelector('[data-formula-close]').addEventListener('click', function () { dialog.close(); });
  // Clic sul fondo scuro fuori dal riquadro: chiude
  dialog.addEventListener('click', function (e) { if (e.target === dialog) dialog.close(); });
  dialog.addEventListener('close', function () {
    btn.focus();
    if (pending) { download(pending); pending = ''; }
  });

  form.addEventListener('fm:success', function () {
    var name = form.elements.name.value.trim();
    try { localStorage.setItem(KEY, JSON.stringify({ name: name })); } catch (e) {}
    pending = name;
    showKnown();
    dialog.close();
  });

  showKnown();
})();
