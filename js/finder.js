/* ==========================================================================
   Ingredient Finder
   - Filtri: OR dentro lo stesso gruppo, AND tra gruppi diversi
   - Ricerca libera su nome, linea, funzione, descrizione, benefici, mercato
   - Filtri e ricerca finiscono nell'indirizzo (?q=…&market=…): link
     condivisibile; arrivando dalla home (?q=hydration) la ricerca è già fatta
   - Numero di risultati annunciato (role="status")
   - Mobile: pannello filtri a tutto schermo (focus intrappolato, Esc)
   - Video dell'apertura: gira in loop, si ferma con Stop animation
   - Cataloghi in schede (03/12/2026, come Amitahc): Personal Care /
     Nutraceutical cambiano filtri e prodotti; ?catalog=nutra nell'indirizzo;
     i vecchi link ?market=… aprono la scheda giusta
   ========================================================================== */

(function () {
  'use strict';

  // Nome del prodotto con la ® piccola in apice (<sup class="reg">, base.css)
  function regName(target, text) {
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

  /* Ordine delle schede (23/11/2026, richiesta della cliente nella call di
     venerdì): non divise per mercato ma alternate, una cosmetica e una
     nutraceutica, in ordine casuale dentro ciascun gruppo; finiti i nutra, i
     cosmetici restanti in ordine casuale. Il caso viene da un "seme" salvato
     per la visita (sessionStorage): tornando indietro o filtrando l'ordine
     resta lo stesso, a una nuova visita cambia. Senza sessionStorage: un
     ordine nuovo a ogni caricamento */
  function seededRandom(seed) {
    return function () {
      seed |= 0; seed = seed + 0x6D2B79F5 | 0;
      var t = Math.imul(seed ^ seed >>> 15, 1 | seed);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  function visitSeed() {
    var seed;
    try { seed = parseInt(sessionStorage.getItem('roelmi-finder-seed'), 10); } catch (e) {}
    if (!seed) {
      seed = Math.floor(Math.random() * 2147483646) + 1;
      try { sessionStorage.setItem('roelmi-finder-seed', String(seed)); } catch (e) {}
    }
    return seed;
  }

  function mixedOrder(items) {
    var rand = seededRandom(visitSeed());
    var shuffle = function (a) {
      for (var i = a.length - 1; i > 0; i--) {
        var j = Math.floor(rand() * (i + 1));
        var t = a[i]; a[i] = a[j]; a[j] = t;
      }
      return a;
    };
    var isNutra = function (it) { return (it.market || []).indexOf('Nutraceutical') !== -1; };
    var nutra = shuffle(items.filter(isNutra));
    var care = shuffle(items.filter(function (it) { return !isNutra(it); }));
    var out = [];
    while (care.length || nutra.length) {
      if (care.length) out.push(care.shift());
      if (nutra.length) out.push(nutra.shift());
    }
    return out;
  }

  /* Stesso modello per la Formulation Area (25/11/2026): se la pagina
     definisce window.ROELMI_FINDER (js/formulas-data.js) valgono i suoi dati,
     i suoi campi dei filtri e le sue parole; schede uguali, contenuti diversi.
     Senza configurazione: il catalogo degli ingredienti, come prima */
  var CFG = window.ROELMI_FINDER || null;
  var DATA = CFG ? CFG.data : mixedOrder(window.ROELMI_INGREDIENTS || []);
  var NOUN = CFG && CFG.noun ? CFG.noun : ['ingredient', 'ingredients'];
  var form = document.getElementById('fxForm');
  var grid = document.getElementById('fxGrid');
  var countEl = document.getElementById('fxCount');
  if (!form || !grid) return;

  var panel = document.getElementById('fxFilters');
  var searchForm = document.querySelector('.fx-search');
  var searchInput = document.getElementById('fxSearch');
  var activeList = document.querySelector('.fx-active');
  var empty = document.querySelector('.fx-empty');
  var openBtn = document.querySelector('.fx-open');
  var openCount = document.querySelector('.fx-open-count');
  var closeBtn = document.querySelector('.fx-filters-close');
  var applyBtn = document.querySelector('.fx-apply');
  var clearBtns = document.querySelectorAll('.fx-clear');
  var mobileMq = window.matchMedia('(max-width: 899.98px)');

  // Gruppo del filtro → campo del dato
  var FIELDS = CFG && CFG.fields ? CFG.fields : {
    market: 'market', application: 'applications', function: 'functionality', benefit: 'benefits',
    origin: 'origin', cert: 'certifications', line: 'line', segment: 'segment', source: 'source'
  };   // 14/12/2026: gruppi dall'Excel dei filtri della cliente (genera-ingredient-finder.js)
  var KEYS = Object.keys(FIELDS);

  var query = '';

  /* Cataloghi (03/12/2026): schede .fx-catalog (role="tab") sopra filtri e
     risultati. Ogni scheda ha il suo mercato (data-market) e i suoi gruppi
     di filtri (.fx-group[data-catalog]); quelli dell'altra scheda sono
     hidden e i loro filtri si azzerano al cambio. Senza schede (Formulation
     Area) tutto come prima */
  var tabs = Array.prototype.slice.call(document.querySelectorAll('.fx-catalog'));
  var tabPanel = document.getElementById('fxPanel');
  var catalog = tabs.length ? tabs[0].getAttribute('data-catalog') : null;

  function tabOf(id) {
    return tabs.filter(function (t) { return t.getAttribute('data-catalog') === id; })[0];
  }

  function catalogMarket() {
    var t = tabOf(catalog);
    return t ? t.getAttribute('data-market') : null;
  }

  function inCatalog(item) {
    var m = catalogMarket();
    return !m || asList(item.market).indexOf(m) !== -1;
  }

  function catalogData() {
    return DATA.filter(inCatalog);
  }

  // Mostra la scheda e i suoi filtri (non disegna: lo fa render)
  function showCatalog(id) {
    if (!tabOf(id)) return;
    catalog = id;
    tabs.forEach(function (t) {
      var on = t.getAttribute('data-catalog') === id;
      t.setAttribute('aria-selected', on ? 'true' : 'false');
      t.tabIndex = on ? 0 : -1;
    });
    if (tabPanel) tabPanel.setAttribute('aria-labelledby', tabOf(id).id);
    form.querySelectorAll('.fx-group[data-catalog]').forEach(function (g) {
      var on = g.getAttribute('data-catalog') === id;
      g.hidden = !on;
      if (!on) g.querySelectorAll('input').forEach(function (b) { b.checked = false; });
    });
  }

  function boxes() {
    return Array.prototype.slice.call(form.querySelectorAll('.fx-group:not([hidden]) input[type="checkbox"]'));
  }

  function selected() {
    var sel = {};
    KEYS.forEach(function (k) { sel[k] = []; });
    boxes().forEach(function (b) { if (b.checked) sel[b.name].push(b.value); });
    return sel;
  }

  function labelOf(box) {
    return box.parentNode.querySelector('span').textContent;
  }

  function groupTitleOf(key) {
    var box = form.querySelector('.fx-group:not([hidden]) input[name="' + key + '"]');
    var legend = box && box.closest('fieldset').querySelector('legend');
    return legend ? legend.textContent : key;
  }

  /* ------------------------------------------------------------------------
     Filtro
     ------------------------------------------------------------------------ */

  function asList(v) {
    return Array.isArray(v) ? v : (v ? [v] : []);
  }

  function matches(item, sel, q) {
    for (var i = 0; i < KEYS.length; i++) {
      var k = KEYS[i];
      if (!sel[k].length) continue;
      var values = asList(item[FIELDS[k]]);
      var hit = sel[k].some(function (v) { return values.indexOf(v) !== -1; });
      if (!hit) return false;
    }
    if (q) {
      var text = [item.name, item.line, item.function, item.description, item.search]
        .concat(asList(item.benefits), asList(item.segment), asList(item.market)).join(' ').toLowerCase();
      if (text.indexOf(q.toLowerCase()) === -1) return false;
    }
    return true;
  }

  /* ------------------------------------------------------------------------
     Schede
     ------------------------------------------------------------------------ */

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text) n.textContent = text;
    return n;
  }

  // Pittogrammi delle forme fisiche (images/pittogrammi, PNG provvisori)
  var PICTOS = {
    'powder': 'images/pittogrammi/POLVERI.png',
    'wax': 'images/pittogrammi/CERE.png',
    'wax-pearls': 'images/pittogrammi/CERE-PERLE.png',
    'liquid': 'images/pittogrammi/LIQUIDI.png',
    'liquid-gel': 'images/pittogrammi/LIQUIDI-GEL.png'
  };

  function card(item) {
    var li = el('li', 'fx-card');
    var art = el('article');

    var name = el('h3', 'fx-card-name');
    // Prodotti senza pagina (19/11/2026, WCAG 2.4.4): il nome è testo, non un
    // link che non porta da nessuna parte; niente "Discover more" (più sotto)
    var hasPage = !!item.link && item.link !== '#';
    var link = el(hasPage ? 'a' : 'span', 'fx-card-link' + (hasPage ? '' : ' fx-card-link--none'));
    regName(link, item.name);
    if (hasPage) link.href = item.link;
    name.appendChild(link);
    art.appendChild(name);
    // La riga della funzione c'è sempre, anche vuota (prodotti in bozza,
    // 16/11/2026): la scheda sta su 4 righe condivise (subgrid, finder.css);
    // senza, mercato e riquadro scalano di una riga e l'etichetta si allunga
    var fn = el('p', 'fx-card-function');
    regName(fn, item.function || '');   // ® in apice (formule: nomi degli ingredienti)
    if (!item.function) fn.setAttribute('aria-hidden', 'true');
    art.appendChild(fn);

    // Etichetta del mercato: Personal Care = Antique, Nutraceutical = Olive
    var pills = el('p', 'market-pills fx-card-markets');
    // Prodotti con un colore di linea: l'etichetta è la linea, nel suo colore
    var LINES = { beaulixir: 'Beaulixir', seidotech: 'SeidoTech', glitter: 'Glitter' };
    // 18/11/2026: colore del PRODOTTO dalle specifiche della cliente (hex,
    // pillBg/pillFg già calcolati per il contrasto, lineLabel = linea)
    if (item.hex && item.lineLabel) {
      var pill = el('span', 'market-pill market-pill--line', item.lineLabel);
      pill.style.backgroundColor = item.pillBg;
      pill.style.color = item.pillFg;
      pills.appendChild(pill);
    } else if (item.color && LINES[item.color]) {
      pills.appendChild(el('span', 'market-pill market-pill--' + item.color, LINES[item.color]));
    } else {
      asList(item.market).forEach(function (m) {
        pills.appendChild(el('span', 'market-pill' + (m === 'Nutraceutical' ? ' market-pill--nutra' : ''), m));
      });
    }
    // Seconda etichetta, chiara (formule: il tipo di formula, 25/11/2026)
    if (item.extraPill) pills.appendChild(el('span', 'market-pill market-pill--outline', item.extraPill));
    art.appendChild(pills);

    var media = el('div', 'fx-card-media');
    var picto = PICTOS[item.form];
    if (picto) {
      // PROVA SITO 4: pittogramma della forma fisica in vetro, protagonista
      // del riquadro (decorativo). Colore della forma dietro = mercato
      media.classList.add('fx-card-media--picto');
      var visual = el('div', 'picto' + (asList(item.market)[0] === 'Nutraceutical' ? ' picto--nutra' : ''));
      // Colore della linea di prodotto (base.css), se il cliente l'ha dato
      if (item.hex) {
        visual.classList.add('picto--line-custom');
        visual.style.setProperty('--line-color', item.hex);
        // Multicolor (ColorGLAM, ColorEST): il riquadro si riempie col gradiente
        if (item.grad) {
          visual.classList.add('picto--grad');
          visual.style.setProperty('--line-grad', item.grad);
        }
      } else if (item.color) visual.classList.add('picto--line-' + item.color);
      visual.setAttribute('aria-hidden', 'true');
      var frame = el('span', 'picto-frame');
      frame.appendChild(el('span', 'picto-blob'));
      visual.appendChild(frame);
      var pimg = el('img', 'picto-img');
      pimg.src = picto;
      pimg.alt = '';
      pimg.loading = 'lazy';
      pimg.decoding = 'async';
      visual.appendChild(pimg);
      media.appendChild(visual);
    } else {
      // Foto (formule: foto del formato, decorativa: il tipo è già scritto)
      media.classList.add('fx-card-media--photo');
      var img = el('img');
      img.src = item.texture;
      img.alt = '';
      img.loading = 'lazy';
      img.decoding = 'async';
      media.appendChild(img);
    }

    var glass = el('div', 'fx-card-glass');
    if (item.description) glass.appendChild(el('p', '', item.description));
    // Sotto la descrizione solo le certificazioni (mercato, tecnologia e tipo
    // non si ripetono: il mercato è già nell'etichetta sopra l'immagine)
    if (asList(item.certifications).length) {
      var tags = el('ul', 'fx-card-tags');
      tags.setAttribute('aria-label', item.tagsLabel || 'Certifications');
      item.certifications.forEach(function (c) { tags.appendChild(el('li', '', c)); });
      glass.appendChild(tags);
    }
    // "Discover more →" come in Our Portfolio (06/11/2026); solo a vista:
    // il link vero è il nome
    if (hasPage) {
      var more = el('span', 'fx-card-more', 'Discover more');
      more.setAttribute('aria-hidden', 'true');
      glass.appendChild(more);
    }
    media.appendChild(glass);
    art.appendChild(media);
    li.appendChild(art);
    return li;
  }

  /* ------------------------------------------------------------------------
     Disegno
     ------------------------------------------------------------------------ */

  function plural(n) {
    return n + ' ' + (n === 1 ? NOUN[0] : NOUN[1]);
  }

  /* Telefono (19/11/2026, Chiara): 8 schede alla volta, poi "Load more" con
     il conteggio ("Showing 8 of 48 ingredients"). Le schede oltre il limite
     sono hidden (fuori da tastiera e screen reader). Dopo "Load more" il
     focus va alla prima scheda nuova. */
  /* 20/11/2026 (Chiara): anche su desktop, 12 schede alla volta (3–4 righe) */
  var phoneMq = window.matchMedia('(max-width: 599.98px)');
  function pageSize() { return phoneMq.matches ? 8 : 12; }
  var shown = pageSize();
  var more = document.createElement('div');
  more.className = 'fx-more';
  more.hidden = true;
  var moreText = el('p', 'fx-more-count', '');
  var moreBar = el('span', 'fx-more-bar');
  moreBar.setAttribute('aria-hidden', 'true');
  var moreFill = el('span', 'fx-more-fill');
  moreBar.appendChild(moreFill);
  var moreBtn = el('button', 'btn btn--outline fx-more-btn', 'Load more');
  moreBtn.type = 'button';
  more.appendChild(moreText);
  more.appendChild(moreBar);
  more.appendChild(moreBtn);
  grid.parentNode.insertBefore(more, grid.nextSibling);

  function paginate() {
    var items = grid.children;
    var total = items.length;
    var limit = Math.min(shown, total);
    for (var i = 0; i < total; i++) items[i].hidden = i >= limit;
    more.hidden = limit >= total;
    if (!more.hidden) {
      moreText.textContent = 'Showing ' + limit + ' of ' + plural(total);
      moreFill.style.width = (limit / total * 100) + '%';
    }
  }

  moreBtn.addEventListener('click', function () {
    var first = shown;
    shown += pageSize();
    paginate();
    var next = grid.children[first];
    if (next) {
      next.setAttribute('tabindex', '-1');
      next.focus();
    }
  });

  phoneMq.addEventListener('change', function () { shown = Math.max(shown, pageSize()); paginate(); });

  function render(fromUser) {
    var sel = selected();
    var all = catalogData();
    var list = all.filter(function (it) { return matches(it, sel, query); });
    var filtering = query || KEYS.some(function (k) { return sel[k].length; });

    grid.textContent = '';
    list.forEach(function (it) { grid.appendChild(card(it)); });
    shown = pageSize();
    paginate();

    countEl.textContent = filtering ? list.length + ' of ' + plural(all.length) : plural(all.length);
    // Con le schede lo screen reader sente anche il catalogo ("… in Nutraceutical")
    if (catalog) countEl.appendChild(el('span', 'sr-only', ' in ' + tabOf(catalog).textContent));
    empty.hidden = list.length > 0;
    grid.hidden = list.length === 0;
    if (applyBtn) applyBtn.textContent = 'Show ' + plural(list.length);

    // Numero di filtri scelti per gruppo e in totale
    var total = 0;
    KEYS.forEach(function (k) {
      total += sel[k].length;
      var box = form.querySelector('.fx-group:not([hidden]) input[name="' + k + '"]');
      var c = box && box.closest('details').querySelector('.fx-group-count');
      if (c) c.textContent = sel[k].length ? String(sel[k].length) : '';
    });
    if (openCount) openCount.textContent = total ? String(total) : '';
    if (openBtn) openBtn.setAttribute('aria-label', total ? 'Filters, ' + total + ' selected' : 'Filters');

    renderActive();
    if (fromUser) writeUrl(sel);
  }

  // Filtri attivi: pillole con × (bottoni veri, con nome per lo screen reader)
  function renderActive() {
    activeList.textContent = '';
    if (query) {
      activeList.appendChild(chip('Search: ' + query, 'Remove search “' + query + '”', function () {
        query = '';
        searchInput.value = '';
      }));
    }
    boxes().forEach(function (b) {
      if (!b.checked) return;
      activeList.appendChild(chip(labelOf(b), 'Remove filter ' + groupTitleOf(b.name) + ': ' + labelOf(b), function () {
        b.checked = false;
      }));
    });
  }

  function chip(text, aria, onRemove) {
    var li = el('li');
    var btn = el('button', 'fx-chip');
    btn.type = 'button';
    btn.setAttribute('aria-label', aria);
    btn.appendChild(el('span', '', text));
    btn.addEventListener('click', function () {
      // Dopo la rimozione il focus va alla pillola successiva, o al conteggio
      var items = Array.prototype.slice.call(activeList.querySelectorAll('.fx-chip'));
      var i = items.indexOf(btn);
      onRemove();
      render(true);
      var next = activeList.querySelectorAll('.fx-chip')[i] || activeList.querySelectorAll('.fx-chip')[i - 1];
      if (next) next.focus();
      else { countEl.setAttribute('tabindex', '-1'); countEl.focus(); }
    });
    li.appendChild(btn);
    return li;
  }

  /* ------------------------------------------------------------------------
     Indirizzo della pagina (link condivisibile)
     ------------------------------------------------------------------------ */

  function writeUrl(sel) {
    var params = new URLSearchParams();
    if (catalog && tabs[0] && catalog !== tabs[0].getAttribute('data-catalog')) params.set('catalog', catalog);
    if (query) params.set('q', query);
    KEYS.forEach(function (k) { if (sel[k].length) params.set(k, sel[k].join('|')); });
    var s = params.toString();
    history.replaceState(null, '', location.pathname + (s ? '?' + s : ''));
  }

  function readUrl() {
    var params = new URLSearchParams(location.search);
    query = (params.get('q') || '').trim();
    searchInput.value = query;
    if (tabs.length) {
      // Scheda: ?catalog=…; i vecchi link ?market=Nutraceutical (percorso
      // dei prodotti, divisioni) aprono la scheda di quel mercato; arrivando
      // con una ricerca (header) e nessuna scheda: la prima che ha risultati
      var id = params.get('catalog');
      var market = (params.get('market') || '').split('|')[0];
      if (!tabOf(id) && market) {
        tabs.forEach(function (t) { if (t.getAttribute('data-market') === market) id = t.getAttribute('data-catalog'); });
      }
      // Link con un filtro (es. ?line=ExceptionHYAL dalle pagine prodotto):
      // la scheda che ha quel filtro
      if (!tabOf(id)) {
        tabs.some(function (t) {
          var c = t.getAttribute('data-catalog');
          var hit = KEYS.some(function (k) {
            return (params.get(k) || '').split('|').filter(Boolean).some(function (v) {
              return Array.prototype.some.call(form.querySelectorAll('.fx-group[data-catalog="' + c + '"] input[name="' + k + '"]'), function (b) { return b.value === v; });
            });
          });
          if (hit) id = c;
          return hit;
        });
      }
      if (!tabOf(id) && query) {
        var none = { };
        KEYS.forEach(function (k) { none[k] = []; });
        tabs.some(function (t) {
          var m = t.getAttribute('data-market');
          var hit = DATA.some(function (it) { return asList(it.market).indexOf(m) !== -1 && matches(it, none, query); });
          if (hit) id = t.getAttribute('data-catalog');
          return hit;
        });
      }
      showCatalog(tabOf(id) ? id : catalog);
    }
    KEYS.forEach(function (k) {
      var vals = (params.get(k) || '').split('|').filter(Boolean);
      form.querySelectorAll('.fx-group:not([hidden]) input[name="' + k + '"]').forEach(function (b) {
        b.checked = vals.indexOf(b.value) !== -1;
        // Gruppo con filtri scelti: aperto
        if (b.checked) b.closest('details').open = true;
      });
    });
  }

  /* ------------------------------------------------------------------------
     Eventi
     ------------------------------------------------------------------------ */

  form.addEventListener('change', function () { render(true); });

  // Schede: clic, frecce sinistra/destra, Home/End (pattern ARIA "tabs" con
  // attivazione automatica: la scheda col focus è quella mostrata)
  tabs.forEach(function (t, i) {
    t.addEventListener('click', function () {
      if (t.getAttribute('data-catalog') === catalog) return;
      showCatalog(t.getAttribute('data-catalog'));
      render(true);
    });
    t.addEventListener('keydown', function (e) {
      var j = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1
        : e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1 : null;
      if (j === null) return;
      e.preventDefault();
      var next = tabs[(j + tabs.length) % tabs.length];
      next.focus();
      next.click();
    });
  });

  searchForm.addEventListener('submit', function (e) {
    e.preventDefault();
    query = searchInput.value.trim();
    render(true);
    // Porta ai risultati (utile su mobile)
    document.querySelector('.fx-results').scrollIntoView({ block: 'start' });
  });

  var typing = null;
  searchInput.addEventListener('input', function () {
    clearTimeout(typing);
    typing = setTimeout(function () {
      query = searchInput.value.trim();
      render(true);
    }, 300);
  });

  Array.prototype.forEach.call(clearBtns, function (btn) {
    btn.addEventListener('click', function () {
      boxes().forEach(function (b) { b.checked = false; });
      query = '';
      searchInput.value = '';
      render(true);
      countEl.setAttribute('tabindex', '-1');
      if (!panel.classList.contains('is-open')) countEl.focus();
    });
  });

  /* ------------------------------------------------------------------------
     Pannello filtri su mobile
     ------------------------------------------------------------------------ */

  function focusables() {
    return Array.prototype.slice.call(panel.querySelectorAll('button, summary, input, a[href]'))
      .filter(function (n) { return n.offsetParent !== null || n.tagName === 'INPUT'; });
  }

  function openPanel() {
    panel.classList.add('is-open');
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-modal', 'true');
    // 02/12/2026 (retest AccessiWay n. 39 e 48): il bottone dichiara che apre
    // una finestra (aria-haspopup="dialog" nell HTML, niente aria-expanded);
    // a finestra aperta l header si nasconde e non la copre più
    document.documentElement.classList.add('has-menu-open', 'has-filters-open');
    setTimeout(function () { closeBtn.focus(); }, 50);
  }

  function closePanel() {
    if (!panel.classList.contains('is-open')) return;
    panel.classList.remove('is-open');
    panel.removeAttribute('role');
    panel.removeAttribute('aria-modal');
    document.documentElement.classList.remove('has-menu-open', 'has-filters-open');
    openBtn.focus();
  }

  openBtn.addEventListener('click', openPanel);
  closeBtn.addEventListener('click', closePanel);
  applyBtn.addEventListener('click', closePanel);

  panel.addEventListener('keydown', function (e) {
    if (!panel.classList.contains('is-open')) return;
    if (e.key === 'Escape') { closePanel(); return; }
    if (e.key !== 'Tab') return;
    var f = focusables().filter(function (n) { return n.tagName !== 'INPUT' || n.closest('details').open; });
    if (!f.length) return;
    if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
    else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
  });

  mobileMq.addEventListener('change', function (e) { if (!e.matches) closePanel(); });


  /* ------------------------------------------------------------------------
     Avvio
     ------------------------------------------------------------------------ */

  readUrl();
  render(false);
})();
