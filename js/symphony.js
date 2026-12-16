/* ==========================================================================
   Pagina SYMPHONY (14/12/2026, versione 2)
   (L apertura è la .page-hero standard, ferma: niente script)
   2. Best of the month: linguette (tablist) con frecce, Home e Fine; un
      prodotto alla volta. Senza JS i 4 prodotti stanno uno sotto l altro.
   3. Main categories: pillole-filtro (aria-pressed) + riga nascosta
      aria-live con il numero dei prodotti visibili.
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

    var filter = function (cat) {
      var count = 0;
      var label = '';
      pills.forEach(function (p) {
        var on = p.getAttribute('data-cat') === cat;
        p.setAttribute('aria-pressed', on ? 'true' : 'false');
        if (on) label = p.textContent.trim();
      });
      items.forEach(function (li) {
        var on = cat === 'all' || li.getAttribute('data-cat') === cat;
        li.hidden = !on;
        if (on) count += 1;
      });
      if (status) {
        status.textContent = count + (count === 1 ? ' product' : ' products') +
          (cat === 'all' ? ' in all categories' : ' in ' + label) + '.';
      }
    };

    pills.forEach(function (p) {
      p.addEventListener('click', function () { filter(p.getAttribute('data-cat')); });
    });
  }
  /* ---------------------------------------------------------------- 4
     16/12/2026, telefono (sotto 600px, due schede per riga): il testo di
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
