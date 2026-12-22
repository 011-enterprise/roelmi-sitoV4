/* ==========================================================================
   Ricerca del sito (search.html, 22/12/2026)
   - Indice in js/search-data.js (window.ROELMI_SEARCH, generato)
   - Tutte le parole cercate devono esserci, come inizio di parola, senza
     badare a maiuscole, accenti e ®. "selectsieve" = "Select SIEVE"
   - Ordine: prima chi ha la parola nel titolo, poi nelle caratteristiche
     (benefici, applicazioni…), poi nel testo; a parità gli ingredienti
   - Filtri per tipo con il numero di risultati; 10 alla volta, "Load more"
     porta il focus sul primo appena comparso
   - La parola sta nell'indirizzo (?q=…): il link si può condividere e il
     tasto Indietro funziona. Non viene mandata a nessuno
   - Dopo una ricerca il focus va al titolo dei risultati, che dice la parola;
     arrivando dalla lente della barra la pagina scende ai risultati
   Senza JS: restano le pagine principali.
   ========================================================================== */

(function () {
  'use strict';

  var DATA = window.ROELMI_SEARCH || [];
  var form = document.getElementById('seForm');
  var list = document.getElementById('seList');
  if (!form || !list) return;

  var input = document.getElementById('seSearch');
  var heading = document.getElementById('seHeading');
  var found = document.getElementById('seFound');
  var status = document.getElementById('seStatus');
  var none = document.getElementById('seNone');
  var start = document.getElementById('seStart');
  var more = document.getElementById('seMore');
  var pills = Array.prototype.slice.call(document.querySelectorAll('.se-filters .bp-filter'));

  var PAGE = 10;
  var TYPES = { ingredients: 'Ingredient', formulas: 'Formula', press: 'Tech Press', news: 'News & events', pages: 'Page' };
  var BONUS = { ingredients: 3, pages: 2, news: 1, press: 1, formulas: 0 };
  var START_TITLE = heading.textContent;
  var DOC_TITLE = document.title;

  var query = '';
  var cat = 'all';
  var shown = PAGE;
  var results = [];

  function norm(s) {
    return String(s || '').toLowerCase()
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/[®™]/g, '')
      .replace(/[^a-z0-9]+/g, ' ').trim();
  }

  // Testi già pronti per il confronto (spazio davanti = inizio di parola)
  var INDEX = DATA.map(function (e, i) {
    var t = norm(e.t);
    return { e: e, i: i, t: ' ' + t, tight: t.replace(/ /g, ''), k: ' ' + norm(e.k), d: ' ' + norm(e.d) };
  });

  function score(x, words, tight) {
    var total = 0;
    for (var w = 0; w < words.length; w++) {
      var key = ' ' + words[w];
      if ((x.t + ' ').indexOf(key + ' ') !== -1) total += 14;
      else if (x.t.indexOf(key) !== -1) total += 10;
      else if (x.k.indexOf(key) !== -1) total += 4;
      else if (x.d.indexOf(key) !== -1) total += 2;
      else { total = 0; break; }
    }
    // Parole attaccate o staccate rispetto al nome
    if (tight.length > 3 && x.tight.indexOf(tight) !== -1) total += x.tight.indexOf(tight) === 0 ? 20 : 8;
    return total ? total + (BONUS[x.e.c] || 0) : 0;
  }

  function search(q) {
    var n = norm(q);
    if (!n) return [];
    var words = n.split(' ');
    var tight = n.replace(/ /g, '');
    return INDEX.map(function (x) { return { x: x, s: score(x, words, tight) }; })
      .filter(function (r) { return r.s > 0; })
      .sort(function (a, b) { return b.s - a.s || a.x.i - b.x.i; })
      .map(function (r) { return r.x.e; });
  }

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text) regText(n, text);
    return n;
  }

  // ® piccola in apice (<sup class="reg">, base.css)
  function regText(target, text) {
    text.split('®').forEach(function (part, i) {
      if (i) {
        var sup = document.createElement('sup');
        sup.className = 'reg';
        sup.textContent = '®';
        target.appendChild(sup);
      }
      if (part) target.appendChild(document.createTextNode(part));
    });
  }

  function row(e) {
    var li = el('li', 'se-item');
    li.appendChild(el('span', 'se-type', TYPES[e.c]));
    var body = el('div', 'se-body');
    var h = el('h3', 'se-name');
    var a = el('a', 'se-link', e.t);
    a.href = e.u;
    h.appendChild(a);
    body.appendChild(h);
    if (e.d) body.appendChild(el('p', 'se-text', e.d));
    li.appendChild(body);
    return li;
  }

  function inCat() {
    return cat === 'all' ? results : results.filter(function (e) { return e.c === cat; });
  }

  function catName() {
    if (cat === 'all') return '';
    var p = pills.filter(function (b) { return b.getAttribute('data-cat') === cat; })[0];
    return p ? ' in ' + p.firstChild.textContent.trim() : '';
  }

  function draw(focusFrom) {
    var items = inCat();
    var visible = Math.min(shown, items.length);
    list.textContent = '';
    items.slice(0, visible).forEach(function (e) { list.appendChild(row(e)); });
    more.hidden = visible >= items.length;
    var noun = items.length === 1 ? ' result' : ' results';
    status.textContent = visible < items.length
      ? 'Showing ' + visible + ' of ' + items.length + noun + catName() + '.'
      : items.length + noun + catName() + '.';
    if (typeof focusFrom === 'number' && list.children[focusFrom]) {
      list.children[focusFrom].querySelector('.se-link').focus();
    }
  }

  function setCat(c) {
    cat = c;
    shown = PAGE;
    pills.forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-cat') === c ? 'true' : 'false'); });
  }

  // Tutta la pagina per la parola q
  function show(q) {
    query = q.trim();
    input.value = query;
    results = search(query);
    setCat('all');

    var has = results.length > 0;
    found.hidden = !has;
    none.hidden = !query || has;
    start.hidden = has;
    heading.textContent = !query ? START_TITLE : (has ? 'Results for “' : 'No results for “') + query + '”';
    document.title = query ? 'Search: ' + query + ' | ROELMI HPC' : DOC_TITLE;

    pills.forEach(function (b) {
      var c = b.getAttribute('data-cat');
      var n = c === 'all' ? results.length : results.filter(function (e) { return e.c === c; }).length;
      b.querySelector('.se-n').textContent = n;
      b.hidden = c !== 'all' && !n;
    });
    if (has) draw();
    else { list.textContent = ''; status.textContent = ''; }
  }

  function fromUrl() {
    return new URLSearchParams(location.search).get('q') || '';
  }

  function toResults() {
    heading.focus({ preventScroll: true });
    heading.scrollIntoView({ block: 'start' });
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var q = input.value.trim();
    if (!q) { input.focus(); return; }
    if (q !== query) {
      try { history.pushState(null, '', '?q=' + encodeURIComponent(q)); } catch (err) {}
    }
    show(q);
    toResults();
  });

  window.addEventListener('popstate', function () { show(fromUrl()); });

  pills.forEach(function (b) {
    b.addEventListener('click', function () {
      setCat(b.getAttribute('data-cat'));
      draw();
    });
  });

  more.addEventListener('click', function () {
    var from = shown;
    shown += PAGE;
    draw(from);
  });

  show(fromUrl());

  // Arrivo con una parola già cercata: si vedono subito i risultati. Con
  // Indietro o ricarica il browser rimette la pagina dov'era
  var nav = performance.getEntriesByType && performance.getEntriesByType('navigation')[0];
  if (query && !location.hash && (!nav || nav.type === 'navigate')) {
    window.addEventListener('load', function () { heading.scrollIntoView({ block: 'start' }); });
  }
})();
