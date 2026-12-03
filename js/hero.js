/* ==========================================================================
   Hero — racconto a scroll in stile Until
   - Avanzamento p (0→1) calcolato dalla posizione della sezione
   - Video: avanza con lo scroll (scrub) e si ingrandisce (data-zoom)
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
  // telefoni girati in orizzontale (schermo basso); orizzontale pieno
  // (1920×1080) sul resto. Le stesse condizioni sono nei preload di index.html
  var verticalMq = window.matchMedia('(max-width: 767.98px), (orientation: portrait) and (max-width: 1366px)');
  var lightMq = window.matchMedia('(orientation: landscape) and (max-height: 599.98px)');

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
    return window.RoelmiMotion ? !window.RoelmiMotion.isPaused() : true;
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
     2. Video: file giusto per lo schermo, scrub con lo scroll
     ------------------------------------------------------------------------ */

  var pendingSeek = null;

  function pickSource() {
    if (!video) return;
    var vertical = verticalMq.matches;
    var src = vertical ? video.dataset.srcMobile
      : (lightMq.matches && video.dataset.srcLight) || video.dataset.src;
    var poster = vertical ? video.dataset.posterMobile : video.dataset.poster;
    if (poster) video.poster = poster;
    if (src && currentSrc !== src) {
      currentSrc = src;
      fullyLoaded = !!blobUrls[src];
      video.src = blobUrls[src] || src;
      video.load();
      fetchWhole(src);
    }
  }

  /* Video intero in memoria (03/12/2026, Chiara: "carico la pagina, scrollo
     subito e nei primi secondi si blocca"). Dalla rete il browser scarica
     solo i pezzi che servono e ogni salto lontano aspetta il suo pezzo.
     Qui il file si scarica tutto in sottofondo (fetch) e, appena arrivato,
     il video passa alla copia in memoria (blob) allo stesso fotogramma: da
     lì ogni fotogramma è subito disponibile. Intanto si usa la rete con
     preload "metadata", per non scaricare il file due volte. Niente copia
     in memoria aprendo il file in locale (file://) o con il risparmio dati */
  var currentSrc = null;
  var blobUrls = {};
  var fullyLoaded = false;
  var conn = navigator.connection;
  var CAN_FETCH = !!(window.fetch && window.URL && URL.createObjectURL) &&
    location.protocol !== 'file:' && !(conn && conn.saveData);

  if (CAN_FETCH && video) video.preload = 'metadata';

  function fetchWhole(src) {
    if (!CAN_FETCH || blobUrls[src]) return;
    blobUrls[src] = null;
    fetch(src).then(function (res) {
      if (!res.ok) throw new Error(res.status);
      return res.blob();
    }).then(function (blob) {
      blobUrls[src] = URL.createObjectURL(blob);
      if (currentSrc !== src) return;
      var t = video.currentTime;
      video.addEventListener('loadeddata', function swapped() {
        video.removeEventListener('loadeddata', swapped);
        fullyLoaded = true;
        try { video.currentTime = t; } catch (e) { /* niente */ }
        render();
      });
      video.src = blobUrls[src];
      video.load();
    }).catch(function () {
      // Rete o server senza fetch: si resta con il video dalla rete
      delete blobUrls[src];
      if (video && video.preload !== 'auto') video.preload = 'auto';
    });
  }

  // Sblocco (03/12/2026, Chiara: "da mobile, se resto fermo un po', il video
  // non parte più"): dopo una pausa il telefono può sospendere il video e lo
  // spostamento in corso non finisce mai (niente evento 'seeked'), così ogni
  // scroll restava in attesa. Se uno spostamento dura più di 600 ms lo si
  // rilancia; se il video ha perso i dati lo si ricarica (revive)
  var seekStart = 0;
  var SEEK_STUCK = 600;

  function seek(t) {
    if (!video || !isFinite(video.duration)) return;
    var now = Date.now();
    // Dalla rete un salto lontano può durare: si aspetta di più prima di
    // considerarlo bloccato (rilanciarlo troppo presto lo farebbe ripartire)
    var limit = fullyLoaded ? SEEK_STUCK : 2500;
    if (video.seeking && now - seekStart < limit) { pendingSeek = t; return; }
    if (Math.abs(video.currentTime - t) > 0.03 || video.seeking) {
      pendingSeek = null;
      seekStart = now;
      try { video.currentTime = t; } catch (e) { /* non ancora pronto */ }
    }
  }

  var reviving = false;
  function revive() {
    if (!video || reviving) return;
    // HAVE_CURRENT_DATA (2): sotto, il fotogramma non si può più mostrare
    // (dalla rete con preload "metadata" readyState 1 è normale: non è perso)
    var lost = video.error || (fullyLoaded && video.readyState < 2) ||
      (video.seeking && Date.now() - seekStart > (fullyLoaded ? SEEK_STUCK : 2500));
    if (!lost) return;
    reviving = true;
    pendingSeek = null;
    shownT = null;
    video.load();
    video.addEventListener('loadeddata', function done() {
      video.removeEventListener('loadeddata', done);
      reviving = false;
      render();
    });
    // Rete di sicurezza: se i dati non arrivano, si potrà riprovare
    setTimeout(function () { reviving = false; }, 4000);
  }

  /* Inseguimento morbido (facoltativo, data-video-smooth sulla hero):
     lo scroll decide il punto d'arrivo, il video lo raggiunge con un po'
     d'inerzia (~0.5s) invece di saltare a ogni scatto della rotellina.
     Con Stop animation / reduced-motion il video non si muove comunque */
  var SMOOTH = hero.hasAttribute('data-video-smooth');
  var TAU = parseFloat(hero.getAttribute('data-video-smooth')) || 0.14;
  var shownT = null, targetT = 0, smoothRaf = 0, lastTs = 0;

  function smoothStep(ts) {
    var dt = lastTs ? Math.min(0.1, (ts - lastTs) / 1000) : 0.016;
    lastTs = ts;
    shownT += (targetT - shownT) * (1 - Math.exp(-dt / TAU));
    if (Math.abs(targetT - shownT) < 1 / 48) shownT = targetT;
    seek(shownT);
    if (shownT !== targetT) {
      smoothRaf = requestAnimationFrame(smoothStep);
    } else {
      smoothRaf = 0;
      lastTs = 0;
    }
  }

  function seekTo(t) {
    if (!SMOOTH || shownT === null) { shownT = t; targetT = t; seek(t); return; }
    targetT = t;
    if (!smoothRaf) smoothRaf = requestAnimationFrame(smoothStep);
  }

  if (video) {
    video.muted = true;
    video.pause();
    pickSource();
    verticalMq.addEventListener('change', pickSource);
    lightMq.addEventListener('change', pickSource);
    video.addEventListener('seeked', function () {
      if (pendingSeek === null) return;
      var t = pendingSeek;
      pendingSeek = null;
      seek(t);
    });
    video.addEventListener('loadedmetadata', render);
    // Tornando sulla pagina o toccandola dopo una pausa: video ancora vivo?
    window.addEventListener('pageshow', revive);
    window.addEventListener('focus', revive);
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'visible') revive();
    });
    window.addEventListener('touchstart', revive, { passive: true });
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
      if (animated && isFinite(video.duration)) seekTo(vp * Math.max(0, video.duration - 0.05));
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
    window.RoelmiMotion.onChange(function (paused) {
      if (paused) intro = 1;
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
