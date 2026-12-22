/* ==========================================================================
   Pagina SYMPHONY (14/12/2026, versione 2)
   (L apertura è la .page-hero standard, ferma: niente script)
   2. Best of the month: linguette (tablist) con frecce, Home e Fine; un
      prodotto alla volta. Senza JS i 4 prodotti stanno uno sotto l altro.
   3. Main categories: pillole-filtro (aria-pressed) + riga nascosta
      aria-live con il numero dei prodotti visibili. Su telefono 6 schede
      alla volta con "Load more" (22/12/2026, Costanza), come nel Finder.
   4. Telefono: testo dei prodotti a 3 righe con "Read more" (16/12/2026).
   ========================================================================== */
(function () {
  'use strict';

  function motionOn() {
    var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var paused = window.RoelmiMotion ? window.RoelmiMotion.isPaused() : false;
    return !reduced && !paused;
  }

  /* ---------------------------------------------------------------- 2 */
  var show = document.querySelector('[data-sy-tabs]');
  if (show) {
    var tabs = Array.prototype.slice.call(show.querySelectorAll('[role="tab"]'));
    var panels = Array.prototype.slice.call(show.querySelectorAll('[data-sy-panel]'));

    panels.forEach(function (p, n) {
      p.setAttribute('role', 'tabpanel');
      p.setAttribute('aria-labelledby', 'sy-tab-' + n);
      p.hidden = n !== 0;
    });

    var select = function (n, focus) {
      tabs.forEach(function (t, i) {
        var on = i === n;
        t.setAttribute('aria-selected', on ? 'true' : 'false');
        t.tabIndex = on ? 0 : -1;
      });
      panels.forEach(function (p, i) {
        var on = i === n;
        if (on && p.hidden) {
          p.hidden = false;
          p.classList.remove('is-entering');
          void p.offsetWidth;   // riparte l animazione
          if (motionOn()) p.classList.add('is-entering');
        } else if (!on) {
          p.hidden = true;
        }
      });
      if (focus) tabs[n].focus();
    };

    tabs.forEach(function (t, n) {
      t.addEventListener('click', function () { select(n, false); });
      t.addEventListener('keydown', function (ev) {
        var last = tabs.length - 1;
        var to = null;
        if (ev.key === 'ArrowRight') to = n === last ? 0 : n + 1;
        else if (ev.key === 'ArrowLeft') to = n === 0 ? last : n - 1;
        else if (ev.key === 'Home') to = 0;
        else if (ev.key === 'End') to = last;
        if (to !== null) { ev.preventDefault(); select(to, true); }
      });
    });
  }

  /* ---------------------------------------------------------------- 3 */
  var bar = document.querySelector('[data-sy-filter]');
  if (bar) {
    var pills = Array.prototype.slice.call(bar.querySelectorAll('[data-cat]'));
    var items = Array.prototype.slice.call(document.querySelectorAll('.sy-grid > li[data-cat]'));
    var status = document.querySelector('[data-sy-status]');

    // Telefono (sotto 600px): 6 schede alla volta (3 righe da 2)
    var PAGE = 6;
    var small = window.matchMedia ? window.matchMedia('(max-width: 599.98px)') : null;
    var current = 'all';
    var shown = PAGE;
    var grid = document.querySelector('.sy-grid');
    var load = document.createElement('div');
    load.className = 'sy-load';
    load.hidden = true;
    load.innerHTML = '<p class="sy-load-count"></p>' +
      '<span class="sy-load-bar" aria-hidden="true"><span class="sy-load-fill"></span></span>' +
      '<button class="btn btn--outline" type="button">Load more products</button>';
    grid.parentNode.insertBefore(load, grid.nextSibling);

    var inCat = function () {
      return items.filter(function (li) { return current === 'all' || li.getAttribute('data-cat') === current; });
    };

    // Mostra le schede della categoria, fino al limite su telefono
    var paginate = function () {
      var list = inCat();
      var limit = small && small.matches ? Math.min(shown, list.length) : list.length;
      items.forEach(function (li) { li.hidden = true; });
      list.forEach(function (li, i) { li.hidden = i >= limit; });
      load.hidden = limit >= list.length;
      load.querySelector('.sy-load-count').textContent = 'Showing ' + limit + ' of ' + list.length + ' products';
      load.querySelector('.sy-load-fill').style.width = (limit / list.length * 100) + '%';
      return { limit: limit, total: list.length };
    };

    var filter = function (cat) {
      var label = '';
      current = cat;
      shown = PAGE;
      pills.forEach(function (p) {
        var on = p.getAttribute('data-cat') === cat;
        p.setAttribute('aria-pressed', on ? 'true' : 'false');
        if (on) label = p.textContent.trim();
      });
      var n = paginate();
      var count = n.total;
      if (status) {
        status.textContent = (n.limit < count ? 'Showing ' + n.limit + ' of ' : '') + count + (count === 1 ? ' product' : ' products') +
          (cat === 'all' ? ' in all categories' : ' in ' + label) + '.';
      }
    };

    pills.forEach(function (p) {
      p.addEventListener('click', function () { filter(p.getAttribute('data-cat')); });
    });

    // Il focus va alla prima scheda appena comparsa
    load.querySelector('button').addEventListener('click', function () {
      var next = inCat()[shown];
      shown += PAGE;
      var n = paginate();
      if (status) {
        status.textContent = (n.limit < n.total ? 'Showing ' + n.limit + ' of ' : 'Showing all ') + n.total + ' products.';
      }
      if (next) {
        next.setAttribute('tabindex', '-1');
        next.focus();
      }
    });

    paginate();
    if (small && small.addEventListener) small.addEventListener('change', paginate);
    else if (small && small.addListener) small.addListener(paginate);
  }
  /* ---------------------------------------------------------------- 4
     16/12/2026, telefono (sotto 600px): il testo di
     ogni prodotto si ferma a 3 righe con "Read more" (aria-expanded). Senza
     JS e da tablet in su il testo è intero e il bottone non c è */
  var texts = Array.prototype.slice.call(document.querySelectorAll('.sy-grid .sy-prod-text'));
  var phone = window.matchMedia ? window.matchMedia('(max-width: 599.98px)') : null;
  if (texts.length && phone) {
    texts.forEach(function (p, i) {
      var name = p.closest('.sy-prod').querySelector('.sy-prod-name');
      p.id = p.id || 'sy-prod-text-' + i;
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'sy-more';
      b.setAttribute('aria-controls', p.id);
      b.setAttribute('aria-expanded', 'false');
      b.innerHTML = '<span class="sy-more-label">Read more</span><span class="sr-only"> about ' +
        (name ? name.textContent.trim() : 'this product') + '</span>';
      p.parentNode.insertBefore(b, p.nextSibling);
      b.addEventListener('click', function () {
        var open = b.getAttribute('aria-expanded') !== 'true';
        b.setAttribute('aria-expanded', open ? 'true' : 'false');
        b.querySelector('.sy-more-label').textContent = open ? 'Read less' : 'Read more';
        p.classList.toggle('is-clamped', !open);
      });
    });
    var sync = function () {
      texts.forEach(function (p) {
        var b = p.nextSibling;
        if (phone.matches) {
          p.classList.toggle('is-clamped', b.getAttribute('aria-expanded') !== 'true');
          b.hidden = false;
        } else {
          p.classList.remove('is-clamped');
          b.hidden = true;
        }
      });
    };
    sync();
    if (phone.addEventListener) phone.addEventListener('change', sync);
    else if (phone.addListener) phone.addListener(sync);
  }
})();
