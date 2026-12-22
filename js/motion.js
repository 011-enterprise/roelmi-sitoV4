/* ==========================================================================
   Motion — stato delle animazioni continue
   Due tipi di bottone [data-motion-toggle] (22/12/2026, AccessiWay 2.4.6):
   - nel FOOTER: "Stop all animations", ferma tutto il sito (classe
     .motion-paused su <html>). La scelta resta salvata per le altre pagine
   - in una SEZIONE: "Stop animation", ferma SOLO quella sezione (classe
     .motion-paused sulla <section>); vale per la pagina aperta. Il nome per
     lo screen reader dice quale: "Stop animation: Our lines" (titolo della
     sezione, oppure data-motion-name sul bottone)
   - Con tutto il sito fermo i bottoni delle sezioni non si vedono (css/
     base.css): si riparte dal footer, così un bottone fa sempre quello che dice
   - Con prefers-reduced-motion si parte in pausa (l'utente può riattivare)

   CSS: ".motion-paused .cosa" vale già per tutti e due i casi; se la regola
   riguarda la sezione stessa serve anche ".sezione.motion-paused".

   API per gli altri script:
     RoelmiMotion.isPaused(el)        → fermo tutto il sito o la sezione di el
     RoelmiMotion.onChange(fn)        → fn(paused) a ogni cambio (sito o sezione):
                                        chi sta in una sezione richiama isPaused(el)
     RoelmiMotion.reducedMotion       → preferenza di sistema
   ========================================================================== */

(function () {
  'use strict';

  var root = document.documentElement;
  var STORAGE_KEY = 'roelmi-motion-paused-all';
  var reduceMq = window.matchMedia('(prefers-reduced-motion: reduce)');
  var listeners = [];

  function readStored() {
    try {
      var v = window.localStorage.getItem(STORAGE_KEY);
      return v === null ? null : v === '1';
    } catch (e) {
      return null;
    }
  }

  function store(paused) {
    try {
      window.localStorage.setItem(STORAGE_KEY, paused ? '1' : '0');
    } catch (e) { /* storage non disponibile: nessun problema */ }
  }

  var stored = readStored();
  var paused = stored !== null ? stored : reduceMq.matches;

  // Sezione che il bottone comanda; null = tutto il sito (footer)
  function scopeOf(btn) {
    return btn.closest('footer') ? null : btn.closest('section');
  }

  function scopeName(btn, scope) {
    var title = document.getElementById(scope.getAttribute('aria-labelledby') || '');
    var name = btn.getAttribute('data-motion-name') || scope.getAttribute('aria-label') || (title ? title.textContent : '');
    return name.replace(/\s+/g, ' ').trim();
  }

  function syncButtons() {
    var buttons = document.querySelectorAll('[data-motion-toggle]');
    Array.prototype.forEach.call(buttons, function (btn) {
      // Niente aria-pressed (10/12/2026): il nome cambia già con lo stato
      btn.removeAttribute('aria-pressed');
      var label = btn.querySelector('[data-motion-label]');
      if (!label) return;
      var scope = scopeOf(btn);
      if (!scope) {
        label.textContent = paused ? 'Play all animations' : 'Stop all animations';
        return;
      }
      label.textContent = isPaused(scope) ? 'Play animation' : 'Stop animation';
      if (!btn.querySelector('.motion-scope')) {
        var name = scopeName(btn, scope);
        if (!name) return;
        var extra = document.createElement('span');
        extra.className = 'sr-only motion-scope';
        extra.textContent = ': ' + name;
        label.insertAdjacentElement('afterend', extra);
      }
    });
  }

  function isPaused(el) {
    return paused || !!(el && el.closest && el.closest('.motion-paused'));
  }

  function notify() {
    syncButtons();
    listeners.forEach(function (fn) { fn(paused); });
  }

  function apply() {
    root.classList.toggle('motion-paused', paused);
    // "Play all animations": ripartono anche le sezioni fermate da sole
    if (!paused) {
      Array.prototype.forEach.call(document.querySelectorAll('section.motion-paused'), function (s) {
        s.classList.remove('motion-paused');
      });
    }
    notify();
  }

  function setPaused(value, persist) {
    if (value === paused) return;
    paused = value;
    if (persist) store(paused);
    apply();
  }

  window.RoelmiMotion = {
    reducedMotion: reduceMq.matches,
    isPaused: isPaused,
    onChange: function (fn) { listeners.push(fn); },
    setPaused: function (v) { setPaused(!!v, true); }
  };

  // Se la preferenza di sistema cambia e l'utente non ha scelto, la seguiamo
  reduceMq.addEventListener('change', function (e) {
    window.RoelmiMotion.reducedMotion = e.matches;
    if (readStored() === null) setPaused(e.matches, false);
  });

  document.addEventListener('click', function (e) {
    var btn = e.target.closest('[data-motion-toggle]');
    if (!btn) return;
    var scope = scopeOf(btn);
    if (!scope) { setPaused(!paused, true); return; }
    scope.classList.toggle('motion-paused');
    notify();
  });

  root.classList.toggle('motion-paused', paused);
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', syncButtons);
  } else {
    syncButtons();
  }
})();
