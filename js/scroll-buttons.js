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
   - A inizio / fine riga la freccia è "spenta" (aria-disabled) e
     fuori dal percorso del Tab (tabindex -1; 22/12/2026, AccessiWay NIP
     4.1.2). Non si usa "disabled": se la freccia si spegne mentre ha il
     focus, il focus resta lì e il Tab dopo va avanti da quel punto
   - Con reduced-motion lo spostamento è immediato
   - 10/12/2026 (AccessiWay 04/12, Personal Care 4.1.2 "Our lines"): quando
     la riga scorre (cioè è un carosello) prende lo schema carousel del W3C
     (APG): il contenitore di riga e frecce diventa region con
     aria-roledescription "carousel" e il nome del titolo della sezione,
     ogni scheda è role group + aria-roledescription "slide" + "N of M",
     la lista diventa role none (un li con role group la romperebbe), le
     frecce si chiamano "Previous / Next slide". Quando torna griglia
     (desktop) tutto torna com era: lista normale, niente carosello.
     La timeline di About ha lo schema già scritto nell HTML: non si tocca
   - 22/12/2026 (AccessiWay 22/12, NIP 4.1.2): il carosello era il .container
     della sezione e si portava dentro anche il titolo. Ora riga e frecce
     hanno un contenitore proprio (.scroller-box, creato qui): è lui la
     region "carousel", titolo e testi della sezione restano fuori
   - 10/12/2026 (Excel AccessiWay 04/12, soluzione dei punti 1, 3, 4): in
     modalità carosello le slide fuori dalla vista (visibili per meno di
     metà) sono nascoste alle tecnologie assistive (aria-hidden + inert: né
     lette né raggiungibili col Tab; si arriva alle altre con le frecce).
     Si aggiorna a ogni scorrimento. Vale anche per la timeline quando
     scorre di lato (non quando è ferma e la guida lo scroll della pagina)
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
    // 10/12/2026 (AccessiWay, timeline di About): un carosello può dare
    // nomi e bersaglio propri alle frecce (data-prev-label, data-next-label,
    // data-controls = id del contenitore delle slide)
    var d = scroller.dataset;
    var ctrl = d.controls || scroller.id;
    var fixed = !!d.controls;   // schema carosello già nell HTML (timeline)
    nav.innerHTML =
      '<button class="scroller-btn scroller-btn--prev" type="button" aria-label="' + (d.prevLabel || 'Previous slide') + '" aria-controls="' + ctrl + '">' + ARROW + '</button>' +
      '<button class="scroller-btn scroller-btn--next" type="button" aria-label="' + (d.nextLabel || 'Next slide') + '" aria-controls="' + ctrl + '">' + ARROW + '</button>';
    if (!fixed) {
      var wrap = document.createElement('div');
      wrap.className = 'scroller-box';
      scroller.parentNode.insertBefore(wrap, scroller);
      wrap.appendChild(scroller);
    }
    // Nel codice le frecce vengono PRIMA delle schede (a vista restano sotto,
    // order in base.css): dopo "Next slide" il Tab entra nella scheda appena
    // arrivata invece di uscire dal carosello (22/12/2026, AccessiWay 2.4.3)
    scroller.insertAdjacentElement('beforebegin', nav);

    var prev = nav.querySelector('.scroller-btn--prev');
    var next = nav.querySelector('.scroller-btn--next');

    // Contenitore del carosello: SOLO la riga e le frecce (.scroller-box).
    // Nome = titolo della sezione, che resta fuori
    var box = scroller.parentElement;
    var section = scroller.closest('section');
    var titleId = section && section.getAttribute('aria-labelledby');
    var isCarousel = false;

    function setCarousel(on) {
      if (on === isCarousel || fixed) return;
      isCarousel = on;
      var list = items(scroller);
      if (on) {
        box.setAttribute('role', 'region');
        box.setAttribute('aria-roledescription', 'carousel');
        if (titleId) box.setAttribute('aria-labelledby', titleId);
        if (/^(UL|OL)$/.test(scroller.tagName)) scroller.setAttribute('role', 'none');
        Array.prototype.forEach.call(list, function (el, i) {
          el.setAttribute('role', 'group');
          el.setAttribute('aria-roledescription', 'slide');
          el.setAttribute('aria-label', (i + 1) + ' of ' + list.length);
        });
      } else {
        box.removeAttribute('role');
        box.removeAttribute('aria-labelledby');
        box.removeAttribute('aria-roledescription');
        if (scroller.getAttribute('role') === 'none') scroller.removeAttribute('role');
        Array.prototype.forEach.call(list, function (el) {
          el.removeAttribute('role');
          el.removeAttribute('aria-roledescription');
          el.removeAttribute('aria-label');
        });
      }
    }

    function hideOffscreen(on) {
      var box = scroller.getBoundingClientRect();
      Array.prototype.forEach.call(items(scroller), function (el) {
        var hide = false;
        if (on) {
          var r = el.getBoundingClientRect();
          var seen = Math.min(r.right, box.right) - Math.max(r.left, box.left);
          hide = r.width > 0 && seen < r.width / 2;
        }
        if (hide) { el.setAttribute('aria-hidden', 'true'); el.inert = true; }
        else if (el.inert || el.hasAttribute('aria-hidden')) { el.removeAttribute('aria-hidden'); el.inert = false; }
      });
    }

    function setOff(btn, off) {
      btn.setAttribute('aria-disabled', off ? 'true' : 'false');
      if (off) btn.setAttribute('tabindex', '-1');
      else btn.removeAttribute('tabindex');
    }

    function update() {
      nav.hidden = !scrolls(scroller);
      setCarousel(!nav.hidden);
      hideOffscreen(!nav.hidden);
      if (nav.hidden) return;
      var max = scroller.scrollWidth - scroller.clientWidth;
      setOff(prev, scroller.scrollLeft <= 2);
      setOff(next, scroller.scrollLeft >= max - 2);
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
