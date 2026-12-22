/* ==========================================================================
   Blog — ricerca, categorie e "Load more news"
   - Ricerca: parole nel titolo e nella frase della scheda, mentre si scrive
   - Categorie: pillole con aria-pressed (una sola attiva, "All" = tutte le
     notizie). 22/12/2026: le schede "Tech Press" sono ingredienti, non
     notizie: con "All" si vedono solo se si cerca qualcosa; scegliendo Tech
     Press se ne vedono 12 alla volta. ?cat=tech-press nell'indirizzo apre la
     categoria (link "Tech Press" delle pagine ingrediente)
   - Le due cose lavorano insieme; si vedono 6 schede, "Load more news" ne
     mostra altre 6 e porta il focus sulla prima appena comparsa
   - La riga di stato (aria-live) dice quante news si vedono
   - Nessun risultato: messaggio + "Show all news" che azzera i filtri
   Senza JS si vedono tutte le schede (filtri nascosti dal CSS).
   ========================================================================== */

(function () {
  'use strict';

  var grid = document.getElementById('bpGrid');
  if (!grid) return;

  var PRESS = 'tech-press';
  var posts = Array.prototype.slice.call(grid.querySelectorAll('.post'));
  var pills = Array.prototype.slice.call(document.querySelectorAll('.bp-filter'));
  var form = document.getElementById('bpSearchForm');
  var input = document.getElementById('bpSearch');
  var status = document.getElementById('bpStatus');
  var empty = document.getElementById('bpEmpty');
  var reset = document.getElementById('bpReset');
  var more = document.getElementById('bpMore');

  var cat = 'all';
  var shown = page();

  // Schede per volta: gli ingredienti sono tanti e senza testo
  function page() { return cat === PRESS ? 12 : 6; }

  function textOf(post) {
    var t = post.querySelector('.post-title');
    var x = post.querySelector('.post-text');
    return ((t ? t.textContent : '') + ' ' + (x ? x.textContent : '')).toLowerCase();
  }

  function catName() {
    var p = pills.filter(function (b) { return b.getAttribute('data-cat') === cat; })[0];
    return p ? p.textContent.trim() : '';
  }

  function matching() {
    var q = input.value.trim().toLowerCase();
    return posts.filter(function (post) {
      var c = post.getAttribute('data-cat');
      var okCat = cat === 'all' ? (c !== PRESS || !!q) : c === cat;
      return okCat && (!q || textOf(post).indexOf(q) !== -1);
    });
  }

  // Parola giusta: notizie, ingredienti o (cercando in tutto) risultati
  function noun(n, q) {
    if (cat === PRESS) return n === 1 ? 'ingredient' : 'ingredients';
    if (cat === 'all' && q) return n === 1 ? 'result' : 'results';
    return 'news';
  }

  function render(focusFrom) {
    var list = matching();
    var q = input.value.trim();

    posts.forEach(function (p) { p.hidden = true; });
    list.forEach(function (p, i) { p.hidden = i >= shown; });

    var visible = Math.min(shown, list.length);
    more.hidden = list.length <= shown;
    empty.hidden = list.length > 0;

    // Riga di stato: quante news e con quali filtri
    var where = cat === 'all' ? '' : ' in ' + catName();
    var what = q ? ' for "' + q + '"' : '';
    if (!list.length) {
      status.textContent = 'No ' + noun(0, q) + where + what + '.';
    } else if (visible < list.length) {
      status.textContent = 'Showing ' + visible + ' of ' + list.length + ' ' + noun(list.length, q) + where + what + '.';
    } else {
      status.textContent = list.length + ' ' + noun(list.length, q) + where + what + '.';
    }
    more.textContent = 'Load more ' + noun(2, q);

    // "Load more": il focus va sulla prima scheda appena comparsa
    if (typeof focusFrom === 'number' && list[focusFrom]) {
      var link = list[focusFrom].querySelector('.post-link');
      if (link) link.focus();
    }
  }

  pills.forEach(function (btn) {
    btn.addEventListener('click', function () {
      cat = btn.getAttribute('data-cat');
      pills.forEach(function (b) { b.setAttribute('aria-pressed', b === btn ? 'true' : 'false'); });
      shown = page();
      render();
    });
  });

  input.addEventListener('input', function () {
    shown = page();
    render();
  });

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    shown = page();
    render();
  });

  more.addEventListener('click', function () {
    var from = shown;
    shown += page();
    render(from);
  });

  reset.addEventListener('click', function () {
    input.value = '';
    cat = 'all';
    pills.forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-cat') === 'all' ? 'true' : 'false'); });
    shown = page();
    render();
    input.focus();
  });

  // ?cat=… nell'indirizzo
  var want = new URLSearchParams(location.search).get('cat');
  pills.forEach(function (b) {
    if (b.getAttribute('data-cat') !== want) return;
    cat = want;
    pills.forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
    shown = page();
  });

  render();
  // 24/11/2026: la riga di stato diventa "live" solo dopo il primo calcolo,
  // così lo screen reader non la annuncia all'apertura della pagina ma solo
  // quando si filtra, si cerca o si caricano altre news
  status.setAttribute('aria-live', 'polite');
})();
