/* ==========================================================================
   Pop-up evento (home)
   - Compare solo quando la hero è stata scrollata tutta (29/10/2026, prima
     dopo 3 secondi come in SITO 1); senza hero, dopo 3 secondi
   - Si chiude con × o Esc; ricompare a ogni caricamento della pagina
   - Chiuso, resta una linguetta sul bordo destro: un clic lo riapre
   - Non ruba il focus: lo screen reader lo sente da una riga di stato
   ========================================================================== */

(function () {
  'use strict';

  var popup = document.getElementById('sitePopup');
  var close = document.getElementById('sitePopupClose');
  var tab = document.getElementById('sitePopupTab');
  if (!popup || !close) return;

  var DELAY = 3000;

  // Riga di stato sempre presente: annuncia l'arrivo del pop-up
  var status = document.createElement('p');
  status.className = 'sr-only';
  status.setAttribute('role', 'status');
  document.body.appendChild(status);
  popup.removeAttribute('aria-live');

  // Mostra / nasconde con la dissolvenza del CSS (classe is-visible)
  function reveal(el) {
    el.hidden = false;
    requestAnimationFrame(function () {
      requestAnimationFrame(function () { el.classList.add('is-visible'); });
    });
    // Rete di sicurezza se i fotogrammi non arrivano
    setTimeout(function () { el.classList.add('is-visible'); }, 120);
  }

  function conceal(el) {
    el.classList.remove('is-visible');
    setTimeout(function () { if (!el.classList.contains('is-visible')) el.hidden = true; }, 450);
  }

  // Schermo basso (zoom 400%, telefono in orizzontale): il pop-up coprirebbe
  // quasi tutto, quindi compare solo la linguetta (retest AccessiWay n. 7)
  var shortScreen = window.matchMedia('(max-height: 479.98px)');

  function show() {
    // Banner dei cookie ancora aperto (js/consent.js): il pop-up aspetta la
    // scelta, così non si sovrappongono
    if (document.documentElement.classList.contains('consent-pending')) {
      document.addEventListener('roelmi:consent', show, { once: true });
      return;
    }
    if (shortScreen.matches && tab) {
      tab.setAttribute('aria-expanded', 'false');
      reveal(tab);
      return;
    }
    reveal(popup);
    status.textContent = 'Event: ' + popup.querySelector('.site-popup-title').textContent + '. Press Escape to close.';
  }

  function hide(returnFocus) {
    var hadFocus = popup.contains(document.activeElement);
    conceal(popup);
    status.textContent = '';
    if (tab) {
      tab.setAttribute('aria-expanded', 'false');
      reveal(tab);
    }
    // Se il focus era nel pop-up, va alla linguetta che lo riapre
    if (returnFocus && hadFocus) {
      if (tab) tab.focus({ preventScroll: true });
      else {
        var main = document.getElementById('main');
        if (main) main.focus({ preventScroll: true });
      }
    }
  }

  // Linguetta: riapre il pop-up e ci porta il focus
  if (tab) {
    tab.addEventListener('click', function () {
      conceal(tab);
      tab.setAttribute('aria-expanded', 'true');
      reveal(popup);
      popup.focus({ preventScroll: true });
    });
  }

  close.addEventListener('click', function () { hide(true); });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && !popup.hidden) hide(true);
  });

  // Una volta sola, quando il fondo della hero è uscito dallo schermo in alto
  // (vale anche se la pagina si apre già più in basso, es. da un link #sezione)
  var hero = document.getElementById('hero');
  if (!hero) {
    setTimeout(show, DELAY);
    return;
  }

  var shown = false;
  function checkHero() {
    if (shown || hero.getBoundingClientRect().bottom > 0) return;
    shown = true;
    window.removeEventListener('scroll', checkHero);
    window.addEventListener('scroll', park, { passive: true });
    show();
  }

  /* Tornando sulla hero (03/12/2026, Chiara: "da mobile, quando si torna su
     la seconda volta al video, lo Stop animation va in contrasto con il
     popup"): pop-up e linguetta si fanno da parte (dissolvenza, classe
     is-parked) finché la hero è sullo schermo, poi tornano. Su telefono,
     senza la barra del browser, i comandi della hero salgono (hero.css,
     100lvh − 100svh) e finivano sotto il pop-up o la linguetta.
     Non si nascondono se hanno il focus DA TASTIERA (si perderebbe):
     chiudendo con la × il focus passa alla linguetta, ma con il dito o il
     mouse il focus non è "visibile" e la linguetta si nasconde lo stesso
     (03/12/2026, Chiara: tornando sul video dopo aver chiuso il pop-up,
     Stop animation finiva sotto la linguetta) */
  function keyboardFocus(el) {
    var a = document.activeElement;
    if (!a || !el.contains(a)) return false;
    try { return a.matches(':focus-visible'); } catch (e) { return true; }
  }

  function park() {
    var onHero = hero.getBoundingClientRect().bottom > 0;
    [popup, tab].forEach(function (el) {
      if (!el) return;
      var keep = keyboardFocus(el);
      el.classList.toggle('is-parked', onHero && !keep);
    });
  }

  window.addEventListener('scroll', checkHero, { passive: true });
  checkHero();
})();
