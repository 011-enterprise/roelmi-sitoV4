/* ==========================================================================
   Frecce "precedente / successiva" per le righe di schede che scorrono di
   lato (02/12/2026, retest AccessiWay n. 33, WCAG 2.5.1 Pointer Gestures:
   a 320px, telefono o zoom 400%, le altre schede si vedevano solo
   trascinando col dito; serve un'alternativa con un clic).

   - Vale per tutte le righe elencate in SCROLLERS (home, pagine prodotto,
     blog, articoli, Markets, NIP, About)
   - Le frecce compaiono SOLO quando la riga scorre davvero di lato
     (overflow-x auto e contenuto più largo): su desktop, dove le schede sono
     in griglia, restano nascoste
   - Una freccia sposta di una scheda (l'aggancio del CSS allinea la scheda)
   - A inizio / fine riga la freccia è "spenta" (aria-disabled) ma resta
     raggiungibile con il Tab, così il focus non si perde
   - Con reduced-motion lo spostamento è immediato
   ========================================================================== */

(function () {
  'use strict';

  var SCROLLERS = [
    '.np-cards',
    '.blog-grid',
    '.portfolio-grid',
    '.fx-grid.pd-related-grid',
    '.dv-lines-list',
    '.np-pillars-grid',
    '.ab-tl-viewport'
  ].join(', ');

  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  var ARROW = '<svg viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="M3 8h10M9 4l4 4-4 4"/></svg>';
  var uid = 0;

  function items(scroller) {
    var kids = scroller.children;
    // Timeline di About: la riga è un <ol> dentro il contenitore che scorre
    if (kids.length === 1 && kids[0].children.length > 1) return kids[0].children;
    return kids;
  }

  function step(scroller) {
    var list = items(scroller);
    if (list.length < 2) return scroller.clientWidth * 0.8;
    var d = list[1].getBoundingClientRect().left - list[0].getBoundingClientRect().left;
    return Math.abs(d) || scroller.clientWidth * 0.8;
  }

  function scrolls(scroller) {
    var ox = getComputedStyle(scroller).overflowX;
    return (ox === 'auto' || ox === 'scroll') && scroller.scrollWidth > scroller.clientWidth + 2;
  }

  function setup(scroller) {
    if (!scroller.id) scroller.id = 'scroller-' + (++uid);

    var nav = document.createElement('div');
    nav.className = 'scroller-nav';
    nav.hidden = true;
    nav.innerHTML =
      '<button class="scroller-btn scroller-btn--prev" type="button" aria-label="Show previous items" aria-controls="' + scroller.id + '">' + ARROW + '</button>' +
      '<button class="scroller-btn scroller-btn--next" type="button" aria-label="Show next items" aria-controls="' + scroller.id + '">' + ARROW + '</button>';
    scroller.insertAdjacentElement('afterend', nav);

    var prev = nav.querySelector('.scroller-btn--prev');
    var next = nav.querySelector('.scroller-btn--next');

    function update() {
      nav.hidden = !scrolls(scroller);
      if (nav.hidden) return;
      var max = scroller.scrollWidth - scroller.clientWidth;
      prev.setAttribute('aria-disabled', scroller.scrollLeft <= 2 ? 'true' : 'false');
      next.setAttribute('aria-disabled', scroller.scrollLeft >= max - 2 ? 'true' : 'false');
    }

    function go(dir, btn) {
      if (btn.getAttribute('aria-disabled') === 'true') return;
      scroller.scrollBy({ left: dir * step(scroller), behavior: reduce.matches ? 'auto' : 'smooth' });
    }

    prev.addEventListener('click', function () { go(-1, prev); });
    next.addEventListener('click', function () { go(1, next); });

    var raf = 0;
    scroller.addEventListener('scroll', function () {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(update);
    }, { passive: true });

    if ('ResizeObserver' in window) new ResizeObserver(update).observe(scroller);
    window.addEventListener('resize', update);
    window.addEventListener('load', update);
    update();
  }

  Array.prototype.forEach.call(document.querySelectorAll(SCROLLERS), setup);
})();
