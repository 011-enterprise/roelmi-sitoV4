/* ==========================================================================
   Hero — racconto a scroll in stile Until
   - Avanzamento p (0→1) calcolato dalla posizione della sezione
   - Video: sequenza di immagini su canvas che avanza con lo scroll
     (sezione 2) e si ingrandisce (data-zoom)
   - Frasi: una alla volta, parola per parola (opacità + sfocatura)
   - Stop animation / reduced-motion: niente zoom, scrub, sfocature;
     le frasi cambiano comunque con lo scroll (sono contenuto)
   ========================================================================== */

(function () {
  'use strict';

  var hero = document.getElementById('hero');
  if (!hero) return;

  var video = hero.querySelector('.hero-video');
  var cue = hero.querySelector('.hero-cue');
  var steps = Array.prototype.slice.call(hero.querySelectorAll('[data-step]'))
    .sort(function (a, b) { return a.getAttribute('data-step') - b.getAttribute('data-step'); });
  // Senza frasi (03/12/2026) la lunghezza dello scroll viene da
  // data-scroll-steps sulla sezione: il video la percorre tutta
  var N = steps.length || parseFloat(hero.getAttribute('data-scroll-steps')) || 4;
  var ZOOM = parseFloat(hero.getAttribute('data-zoom')) || 2.4;
  // Quale video (03/12/2026): verticale su tutti gli schermi in verticale
  // (telefoni e tablet) e sotto 768px; orizzontale leggero (1280×720) sui
  // telefoni girati in orizzontale (schermo basso, fino a 1366px di
  // larghezza); orizzontale pieno (1920×1080 o 2560×1440) sul resto. Le stesse condizioni sono nei preload di index.html
  var verticalMq = window.matchMedia('(max-width: 767.98px), (orientation: portrait) and (max-width: 1366px)');
  var lightMq = window.matchMedia('(orientation: landscape) and (max-height: 599.98px) and (max-width: 1366px)');

  hero.style.setProperty('--hero-steps', N);

  // Punto del video in cui parte ogni frase (0–1). Facoltativo: con
  // data-video-at su una frase il video resta più a lungo su quel momento;
  // senza, ogni frase prende la stessa parte di video (i / N), come prima
  var videoAt = [];
  for (var vi = 0; vi < N; vi++) {
    var v = steps[vi] ? parseFloat(steps[vi].getAttribute('data-video-at')) : NaN;
    videoAt.push(isFinite(v) ? v : vi / N);
  }
  videoAt.push(1);

  function clamp(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function easeInOut(v) { return v < 0.5 ? 2 * v * v : 1 - Math.pow(-2 * v + 2, 2) / 2; }
  function easeOut(v) { return 1 - Math.pow(1 - v, 3); }

  function motionOn() {
    return window.RoelmiMotion ? !window.RoelmiMotion.isPaused(hero) : true;
  }

  /* ------------------------------------------------------------------------
     1. Frasi divise in parole.
        Lo screen reader legge il testo intero (sr-only); le parole visibili
        sono aria-hidden, così nessuna frase viene letta "a pezzi".
     ------------------------------------------------------------------------ */

  var stepWords = steps.map(function (step) {
    var text = step.textContent.replace(/\s+/g, ' ').trim();
    step.textContent = '';

    var sr = document.createElement('span');
    sr.className = 'sr-only';
    sr.textContent = text + ' ';
    step.appendChild(sr);

    var vis = document.createElement('span');
    vis.setAttribute('aria-hidden', 'true');
    var words = text.split(' ').map(function (w, i, arr) {
      var span = document.createElement('span');
      span.className = 'story-word';
      span.textContent = w;
      vis.appendChild(span);
      if (i < arr.length - 1) vis.appendChild(document.createTextNode(' '));
      return span;
    });
    step.appendChild(vis);
    return words;
  });

  /* ------------------------------------------------------------------------
     2. Sequenza di immagini al posto del video (03/12/2026, prompt del capo
        di Chiara, dalla prova roelmi-v4-sequenza). Niente decoder video: il
        telefono non può "addormentarlo" dopo una pausa e lo scroll avanti e
        indietro disegna subito il fotogramma sul canvas.
        121 fotogrammi WebP (uno sì e uno no dei video finali da 10 s, 24 fps)
        per tipo di schermo: frames4k/x 2560×1440 (schermi che chiedono più
        di 2000 px), frames4k/d 1920×1080 (desktop), frames4k/l 1280×720
        (telefono girato), frames4k/m 1080×1920 (verticale, dal video
        verticale; 118 fotogrammi: tolti i primi 3, Chiara: "deve iniziare
        così"). Subito solo il fotogramma 1 (LCP), gli altri dopo il load,
        "a maglie larghe" (1 ogni 32, poi 16, 8, 4, 2, 1, al massimo 6 alla
        volta): lo scroll funziona da subito con il fotogramma caricato più
        vicino e poi si fa sempre più fluido
     ------------------------------------------------------------------------ */

  var canvas = video && video.tagName === 'CANVAS' ? video : null;   // lo zoom (data-zoom) agisce sul canvas
  var ctx = canvas ? canvas.getContext('2d') : null;
  var FRAMES = canvas ? (parseInt(canvas.dataset.frames, 10) || 121) : 0;
  // Ogni serie può avere il suo numero di fotogrammi (data-frames-mobile:
  // la serie verticale parte più avanti, 03/12/2026) e una versione per la
  // cache (data-v → ?v=, da cambiare quando si sostituiscono i file)
  var VQ = canvas && canvas.dataset.v ? '?v=' + canvas.dataset.v : '';
  var dir = null, imgs = [], loaded = null, queue = [], active = 0, gen = 0;
  var want = 0, drawn = -1, cw = 0, ch = 0;
  var MAX_PARALLEL = 6;

  function pad(n) { return ('000' + n).slice(-4); }

  function pickSet() {
    var d = canvas.dataset;
    var all = parseInt(d.frames, 10) || 121;
    if (verticalMq.matches) return { dir: d.dirMobile, frames: parseInt(d.framesMobile, 10) || all };
    if (lightMq.matches) return { dir: d.dirLight, frames: all };
    // serie 2560 solo se lo schermo ha davvero bisogno di più di 1920 pixel
    var need = (canvas.offsetWidth || window.innerWidth) * Math.min(window.devicePixelRatio || 1, 2);
    if (d.dirXl && need > 2000) return { dir: d.dirXl, frames: all };
    return { dir: d.dir, frames: all };
  }

  // I fotogrammi partono dopo il caricamento della pagina: prima testi,
  // immagini e font; subito solo il primo fotogramma (è quello che vede Google)
  var pageReady = document.readyState === 'complete';
  if (!pageReady) window.addEventListener('load', function () {
    var go = function () { pageReady = true; pump(); };
    if (window.requestIdleCallback) requestIdleCallback(go, { timeout: 1500 }); else setTimeout(go, 200);
  });

  function loadOrder(n) {
    var seen = new Uint8Array(n), out = [];
    [32, 16, 8, 4, 2, 1].forEach(function (step) {
      for (var i = 0; i < n; i += step) if (!seen[i]) { seen[i] = 1; out.push(i); }
    });
    if (!seen[n - 1]) out.push(n - 1);
    return out;
  }

  function loadSet() {
    if (!canvas) return;
    var set = pickSet();
    if (!set.dir || set.dir === dir) return;
    dir = set.dir;
    // punto della sequenza mantenuto in proporzione se cambia il numero
    if (FRAMES > 1 && set.frames !== FRAMES) want = Math.round(want / (FRAMES - 1) * (set.frames - 1));
    FRAMES = set.frames;
    // fondo del canvas = primo fotogramma della serie (già in preload)
    canvas.style.backgroundImage = 'url("' + dir + '/0001.webp' + VQ + '")';
    gen++;
    imgs = new Array(FRAMES);
    loaded = new Uint8Array(FRAMES);
    queue = loadOrder(FRAMES);
    active = 0;
    drawn = -1;
    pump();
  }

  function pump() {
    var g = gen;
    while (active < (pageReady ? MAX_PARALLEL : 1) && queue.length &&
           (pageReady || queue[0] === 0)) {
      (function (i) {
        active++;
        var img = new Image();
        img.decoding = 'async';
        img.onload = function () {
          if (g !== gen) return;
          active--;
          imgs[i] = img;
          loaded[i] = 1;
          // disegna se è più vicino al punto voluto di quello mostrato
          if (drawn < 0 || Math.abs(i - want) < Math.abs(drawn - want)) draw();
          pump();
        };
        img.onerror = function () { if (g !== gen) return; active--; pump(); };
        img.src = dir + '/' + pad(i + 1) + '.webp' + VQ;
      })(queue.shift());
    }
  }

  function nearest(i) {
    if (!loaded) return -1;
    if (loaded[i]) return i;
    for (var k = 1; k < FRAMES; k++) {
      if (i - k >= 0 && loaded[i - k]) return i - k;
      if (i + k < FRAMES && loaded[i + k]) return i + k;
    }
    return -1;
  }

  function fitCanvas() {
    // offsetWidth/Height: misure senza lo zoom (transform)
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var w = Math.round(canvas.offsetWidth * dpr);
    var h = Math.round(canvas.offsetHeight * dpr);
    if (w && h && (w !== cw || h !== ch)) {
      cw = canvas.width = w;
      ch = canvas.height = h;
      drawn = -1;
    }
  }

  function draw() {
    if (!ctx) return;
    var i = nearest(want);
    if (i < 0) return;
    fitCanvas();
    if (i === drawn) return;
    var img = imgs[i];
    var iw = img.naturalWidth, ih = img.naturalHeight;
    var sc = Math.max(cw / iw, ch / ih);          // come object-fit: cover
    var w = iw * sc, h = ih * sc;
    ctx.drawImage(img, (cw - w) / 2, (ch - h) / 2, w, h);
    drawn = i;
  }

  if (canvas) {
    loadSet();
    verticalMq.addEventListener('change', function () { loadSet(); draw(); });
    lightMq.addEventListener('change', function () { loadSet(); draw(); });
    window.addEventListener('resize', function () { loadSet(); draw(); });
    // Tornando sulla pagina: ridisegna (il canvas non si "addormenta",
    // ma il browser può averne liberato il contenuto)
    var redraw = function () { drawn = -1; draw(); };
    window.addEventListener('pageshow', redraw);
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'visible') redraw();
    });
  }

  /* ------------------------------------------------------------------------
     3. Entrata della prima frase al caricamento
     ------------------------------------------------------------------------ */

  var intro = motionOn() ? 0 : 1;
  var introStarted = false;

  function runIntro() {
    if (introStarted || intro >= 1) return;
    introStarted = true;
    var start = null;
    var DURATION = 1600;
    function tick(now) {
      if (start === null) start = now;
      intro = clamp((now - start) / DURATION);
      render();
      if (intro < 1) requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
    // Rete di sicurezza: se i fotogrammi non arrivano, la frase compare comunque
    setTimeout(function () { if (intro < 1) { intro = 1; render(); } }, DURATION + 600);
  }

  /* ------------------------------------------------------------------------
     4. Disegno in base allo scroll
     ------------------------------------------------------------------------ */

  function progress() {
    var total = hero.offsetHeight - window.innerHeight;
    if (total <= 0) return 0;
    return clamp(-hero.getBoundingClientRect().top / total);
  }

  function styleWords(words, reveal, exit, animated) {
    var n = words.length;
    for (var k = 0; k < n; k++) {
      var w = words[k].style;
      if (!animated) {
        w.opacity = '';
        w.filter = '';
        w.transform = '';
        continue;
      }
      // Le parole entrano in sequenza, da sinistra a destra
      var wp = easeOut(clamp((reveal * (n + 2) - k) / 2));
      var o = wp * (1 - exit);
      w.opacity = o.toFixed(3);
      var blur = (1 - wp) * 10 + exit * 8;
      w.filter = blur > 0.05 ? 'blur(' + blur.toFixed(2) + 'px)' : '';
      w.transform = 'translate3d(0,' + ((1 - wp) * 0.3 - exit * 0.15).toFixed(3) + 'em,0)';
    }
  }

  function render() {
    var animated = motionOn();
    var p = progress();
    var pos = p * N;
    var s = Math.min(N - 1, Math.floor(pos));
    var t = pos - s;

    steps.forEach(function (step, i) {
      var active = i === s;
      step.classList.toggle('is-active', active);
      if (!active) { step.style.opacity = ''; return; }
      var reveal = i === 0 ? intro : clamp(t / 0.3);
      var exit = i === N - 1 ? 0 : clamp((t - 0.78) / 0.22);
      styleWords(stepWords[i], reveal, exit, animated);
      step.style.opacity = animated ? '' : '1';
    });

    // Il cue sparisce al primo scroll, come Until
    if (cue) cue.classList.toggle('is-hidden', window.scrollY > 10);

    // Dopo il clic sul logo: arrivati in cima, la prima frase rientra da capo
    if (replayPending && window.scrollY <= 1) {
      replayPending = false;
      if (animated) {
        intro = 0;
        introStarted = false;
        runIntro();
      }
    }

    if (video) {
      var z = animated ? 1 + (ZOOM - 1) * easeInOut(p) : 1;
      video.style.transform = z > 1.0001 ? 'scale(' + z.toFixed(4) + ')' : '';
      var vp = videoAt[s] + (videoAt[s + 1] - videoAt[s]) * clamp(pos - s);
      if (animated) want = Math.round(clamp(vp) * (FRAMES - 1));
      draw();
    }
  }

  var replayPending = false;
  document.addEventListener('roelmi:home', function () {
    replayPending = true;
    // Già in cima: nessuno scroll in arrivo, si riparte subito
    if (window.scrollY <= 1) render();
  });

  /* ------------------------------------------------------------------------
     5. Stop animation: la hero senza frasi diventa alta uno schermo (hero.css)
        e torna lunga con Play. Si tiene ferma la posizione: chi è dentro la
        hero resta sulla hero (in cima), chi è più giù resta sulla stessa
        sezione. Si usano altezza e scroll di PRIMA del cambio (lastH,
        lastY), così non conta l'eventuale ancoraggio automatico del browser
     ------------------------------------------------------------------------ */

  var videoOnly = hero.classList.contains('hero--video-only');
  var lastH = hero.offsetHeight;
  var lastY = window.scrollY;

  function remember() {
    lastH = hero.offsetHeight;
    lastY = window.scrollY;
  }

  function keepPlace() {
    var newH = hero.offsetHeight;
    if (newH === lastH) return;
    var top = hero.getBoundingClientRect().top + window.scrollY;
    var end = top + lastH - window.innerHeight;   // fine dello scroll della hero, prima
    var y = lastY;
    if (lastY > end) y = lastY + (newH - lastH);  // più giù: stessa sezione
    else if (lastY > top) y = top;                // dentro la hero: in cima alla hero
    window.scrollTo({ top: Math.max(0, y), behavior: 'instant' });
    remember();
  }

  window.addEventListener('scroll', function () { render(); remember(); }, { passive: true });
  window.addEventListener('resize', function () { render(); remember(); });
  if (window.RoelmiMotion) {
    window.RoelmiMotion.onChange(function () {
      if (!motionOn()) intro = 1;
      if (videoOnly) keepPlace();
      render();
    });
  }

  render();
  hero.classList.add('is-ready');
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(runIntro);
    setTimeout(runIntro, 800);
  } else {
    runIntro();
  }
})();
