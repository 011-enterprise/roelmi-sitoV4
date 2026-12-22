/* ==========================================================================
   About us
   1. Video dell'apertura nel riquadro a destra, in loop (si ferma con
      Stop animation / reduced-motion: resta il fotogramma fermo)
   2. What we do: la frase si accende parola per parola scorrendo
   3. Our Approach: la linea della sequenza si riempie scorrendo
   4. Timeline: la scena resta ferma e gli anni scorrono di lato
      (da tastiera: il focus su un link porta l'anno in vista)
   Con Stop animation / reduced-motion: linea piena, timeline come riga
   scorrevole a mano.
   ========================================================================== */

(function () {
  'use strict';

  function clamp(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }

  // el: la sezione da controllare (la timeline ha il suo Stop animation)
  function motionOn(el) {
    return window.RoelmiMotion ? !window.RoelmiMotion.isPaused(el) : true;
  }

  /* ------------------------------------------------------------------------
     1. Video dell'apertura
     ------------------------------------------------------------------------ */

  var video = document.querySelector('.ab-video');
  function syncVideo() {
    if (!video) return;
    if (!motionOn()) { video.pause(); return; }
    var p = video.play();
    if (p && p.catch) p.catch(function () {});
  }
  if (video) {
    video.muted = true;
    if (video.dataset.src) video.src = video.dataset.src;
    // File mancante: resta il fotogramma di anteprima
    video.addEventListener('error', function () { video.removeAttribute('src'); video.load(); }, true);
  }


  /* ------------------------------------------------------------------------
     2. What we do: la frase si accende parola per parola scorrendo (come
        Who We Are in home). Le parole si dividono sul posto, così i link e
        i grassetti restano veri e lo screen reader legge la frase intera.
        Con Stop animation / reduced-motion: tutta accesa.
     ------------------------------------------------------------------------ */

  var statement = document.querySelector('.ab-statement');
  var words = [];

  function splitWords(el) {
    Array.prototype.slice.call(el.childNodes).forEach(function (node) {
      if (node.nodeType === 3) {
        var frag = document.createDocumentFragment();
        node.textContent.split(/(\s+)/).forEach(function (part) {
          if (!part) return;
          if (/^\s+$/.test(part)) {
            frag.appendChild(document.createTextNode(part));
          } else {
            var w = document.createElement('span');
            w.className = 'ab-word';
            w.textContent = part;
            frag.appendChild(w);
            words.push(w);
          }
        });
        el.replaceChild(frag, node);
      } else if (node.nodeType === 1) {
        splitWords(node);
      }
    });
  }

  if (statement) {
    splitWords(statement);
    statement.classList.add('is-ready');
  }

  function renderWords() {
    if (!statement) return;
    var vh = window.innerHeight;
    var r = statement.getBoundingClientRect();
    // si accende mentre la frase sale dall'85% dello schermo
    var p = motionOn() ? clamp((vh * 0.85 - r.top) / (r.height + vh * 0.5)) : 1;
    var lit = Math.round(p * words.length);
    for (var i = 0; i < words.length; i++) {
      words[i].classList.toggle('is-lit', i < lit);
    }
  }

  /* ------------------------------------------------------------------------
     3. Our Approach: linea della sequenza
     ------------------------------------------------------------------------ */

  var steps = document.querySelector('.ab-steps');
  var stepItems = steps ? Array.prototype.slice.call(steps.querySelectorAll('.ab-step')) : [];

  function renderSteps() {
    if (!steps) return;
    var p = 1;
    if (motionOn()) {
      var r = steps.getBoundingClientRect();
      var vh = window.innerHeight;
      // si riempie mentre le fasi salgono dal 90% al 10% dello schermo
      // (04/11/2026, Chiara: "troppo veloce"; prima dall'80% al 35%)
      p = clamp((vh * 0.9 - r.top) / (vh * 0.8));
    }
    steps.style.setProperty('--steps-p', p.toFixed(3));
    stepItems.forEach(function (it, i) {
      it.classList.toggle('is-on', p >= (i / stepItems.length) + 0.02 || p === 1);
    });
  }

  /* ------------------------------------------------------------------------
     4. Timeline orizzontale
     ------------------------------------------------------------------------ */

  var tl = document.querySelector('.ab-timeline');
  var track = tl && tl.querySelector('.ab-tl-track');
  var distance = 0;

  function measureTimeline() {
    if (!tl || !track) return;
    // 24/11/2026 (Chiara, spazi su telefono): la timeline si blocca e scorre
    // con lo scroll solo da 900px. Su tablet e telefono le schede scorrono di
    // lato con il dito (overflow-x + aggancio), senza schermata ferma vuota
    // 03/12/2026 (Chiara): sotto 900px le schede scorrono di lato insieme
    // alla pagina (senza bloccare la sezione): vedi linkTimeline()
    tl.classList.toggle('is-linked', motionOn(tl) && !window.matchMedia('(min-width: 900px)').matches);
    lastY = window.scrollY;
    if (!motionOn(tl) || !window.matchMedia('(min-width: 900px)').matches) {
      tl.classList.remove('is-pinned');
      tl.style.height = '';
      tl.style.removeProperty('--tl-x');
      tl.style.removeProperty('--tl-p');
      distance = 0;
      return;
    }
    tl.classList.add('is-pinned');
    distance = Math.max(0, track.scrollWidth - document.documentElement.clientWidth);
    tl.style.height = (window.innerHeight + distance) + 'px';
  }

  function renderTimeline() {
    if (!tl || !distance) return;
    var p = clamp(-tl.getBoundingClientRect().top / distance);
    tl.style.setProperty('--tl-x', (-p * distance).toFixed(1) + 'px');
    tl.style.setProperty('--tl-p', p.toFixed(3));
  }

  /* Telefono e tablet (03/12/2026, Chiara: "scorra con la pagina"):
     mentre la timeline attraversa lo schermo, ogni pixel di scroll verticale
     sposta la riga di lato (scrollLeft relativo, non assoluto: dito e frecce
     continuano a funzionare e la posizione scelta non salta). La riga fa
     tutto il percorso mentre la sezione passa da sotto lo schermo a sopra.
     La barra di avanzamento segue la posizione della riga. Con Stop
     animation / reduced-motion niente collegamento (resta il dito) */
  var viewport = tl && tl.querySelector('.ab-tl-viewport');
  var lastY = window.scrollY;
  var linkX = 0;

  function linkTimeline() {
    var y = window.scrollY, dy = y - lastY;
    lastY = y;
    if (!viewport || !tl.classList.contains('is-linked') || !dy) return;
    var r = tl.getBoundingClientRect();
    if (r.bottom < 0 || r.top > window.innerHeight) return;
    var max = viewport.scrollWidth - viewport.clientWidth;
    if (max <= 0) return;
    var run = 0.8 * (r.height + window.innerHeight);
    // posizione con i decimali (scrollLeft si arrotonda): se dito o frecce
    // hanno spostato la riga si riparte da lì
    if (Math.abs(viewport.scrollLeft - linkX) > 2) linkX = viewport.scrollLeft;
    linkX = Math.min(max, Math.max(0, linkX + dy * max / run));
    viewport.scrollLeft = linkX;
  }

  function renderTimelineBar() {
    if (!viewport || distance) return;
    var max = viewport.scrollWidth - viewport.clientWidth;
    tl.style.setProperty('--tl-p', (max > 0 ? clamp(viewport.scrollLeft / max) : 0).toFixed(3));
  }

  if (viewport) viewport.addEventListener('scroll', renderTimelineBar, { passive: true });

  // Tab su un link di un anno fuori schermo: la pagina scorre fino a lui
  if (track) {
    track.addEventListener('focusin', function (e) {
      if (!distance) return;
      var item = e.target.closest('.ab-tl-item');
      if (!item) return;
      var x = Math.min(distance, Math.max(0, item.offsetLeft - 24));
      var top = tl.getBoundingClientRect().top + window.scrollY;
      window.scrollTo({ top: top + x, behavior: 'auto' });
    });
  }

  /* ------------------------------------------------------------------------
     Eventi
     ------------------------------------------------------------------------ */

  function onScroll() {
    renderWords();
    renderSteps();
    renderTimeline();
    linkTimeline();
  }

  function onChange() {
    syncVideo();
    measureTimeline();
    onScroll();
  }

  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', function () { measureTimeline(); onScroll(); });
  window.addEventListener('load', function () { measureTimeline(); onScroll(); });
  if (window.RoelmiMotion) window.RoelmiMotion.onChange(onChange);
  onChange();
})();
