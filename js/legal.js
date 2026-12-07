/* ==========================================================================
   Pagine legali (07/12/2026, genera-legal.js)
   - Indice: sotto 1024px parte chiuso (tendina "Contents"), da 1024px
     sempre aperto e fermo a sinistra. Senza JS resta aperto ovunque
   - Sezione che si sta leggendo: la sua voce dell indice prende
     aria-current="location" (evidenziata dal CSS)
   - Clic su una voce sotto 1024px: la tendina si richiude
   ========================================================================== */
(function () {
  'use strict';

  var toc = document.querySelector('[data-legal-toc]');
  if (!toc) return;

  var wide = window.matchMedia('(min-width: 1024px)');
  var links = Array.prototype.slice.call(toc.querySelectorAll('a[href^="#section-"]'));

  function sync() { toc.open = wide.matches; }
  sync();
  if (wide.addEventListener) wide.addEventListener('change', sync);
  else if (wide.addListener) wide.addListener(sync);

  // da 1024px niente chiusura (il titolo non è cliccabile, ma anche da tastiera)
  toc.addEventListener('toggle', function () {
    if (wide.matches && !toc.open) toc.open = true;
  });

  links.forEach(function (a) {
    a.addEventListener('click', function () {
      if (!wide.matches) toc.open = false;
    });
  });

  if (!('IntersectionObserver' in window)) return;

  var sections = links.map(function (a) {
    return document.getElementById(a.getAttribute('href').slice(1));
  }).filter(Boolean);

  function mark(id) {
    links.forEach(function (a) {
      if (a.getAttribute('href') === '#' + id) a.setAttribute('aria-current', 'location');
      else a.removeAttribute('aria-current');
    });
  }

  // la sezione "attiva" è l ultima il cui titolo ha superato il 30% dello schermo
  var io = new IntersectionObserver(function () {
    var current = null;
    sections.forEach(function (s) {
      if (s.getBoundingClientRect().top < window.innerHeight * 0.3) current = s.id;
    });
    if (!current && sections.length) current = sections[0].id;
    mark(current);
  }, { rootMargin: '0px 0px -70% 0px', threshold: [0, 1] });

  sections.forEach(function (s) { io.observe(s); });
})();
