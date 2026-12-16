// ============================================================
// RASOA EVENTS — Injection automatique des assets
// Fichier : js/inject-assets.js
// Version : 1.0
// Rôle : ajouter CSS + JS communs sans toucher aux HTML
// ============================================================
(function () {
  'use strict';

  // ============================================================
  // CONFIG
  // ============================================================
  const CONFIG = {
    // Pages où on NE veut PAS injecter (accès publics)
    skipOnPages: ['login', 'client-acces', 'fournisseur-acces', '404'],

    // CSS à injecter (dans l'ordre d'ajout)
    cssAssets: [
      './css/sidebar-new.css'
      // './css/offline.css'   ← à décommenter quand offline.css sera créé
    ],

    // JS à injecter (dans l'ordre)
    // ⚠️ Les fichiers core (supabase, prefs, utils, etc.) restent dans le HTML
    // Ici on met uniquement les modules OPTIONNELS / NOUVEAUX
    jsAssets: [
      // './js/offline-db.js',    ← à décommenter plus tard
      // './js/offline-sync.js',
      // './js/offline-ui.js'
    ],

    DEBUG: true
  };

  // ============================================================
  // HELPERS
  // ============================================================
  function log(...args) {
    if (CONFIG.DEBUG) console.log('[inject-assets]', ...args);
  }

  function warn(...args) {
    console.warn('[inject-assets]', ...args);
  }

  function getCurrentPage() {
    const path = window.location.pathname;
    const filename = path.substring(path.lastIndexOf('/') + 1);
    return filename.replace('.html', '') || 'index';
  }

  function shouldSkip() {
    const currentPage = getCurrentPage();
    return CONFIG.skipOnPages.includes(currentPage);
  }

  function cssAlreadyLoaded(href) {
    // Normalise : enlève ./ pour comparer
    const normalized = href.replace(/^\.\//, '');
    return !!document.querySelector(`link[href*="${normalized}"]`);
  }

  function jsAlreadyLoaded(src) {
    const normalized = src.replace(/^\.\//, '');
    return !!document.querySelector(`script[src*="${normalized}"]`);
  }

  // ============================================================
  // INJECTION CSS (synchrone, dans le <head>)
  // ============================================================
  function injectCSS() {
    let injected = 0;
    CONFIG.cssAssets.forEach((href) => {
      if (cssAlreadyLoaded(href)) {
        log('CSS déjà chargé :', href);
        return;
      }

      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = href;
      link.dataset.injected = 'true';
      // On insère à la fin du <head> pour que ça override
      document.head.appendChild(link);
      injected++;
      log('CSS injecté :', href);
    });
    return injected;
  }

  // ============================================================
  // INJECTION JS (séquentielle, dans le <body>)
  // ============================================================
  function injectJS(callback) {
    const scripts = CONFIG.jsAssets.filter((src) => !jsAlreadyLoaded(src));

    if (scripts.length === 0) {
      log('Aucun JS à injecter');
      if (callback) callback();
      return;
    }

    let loaded = 0;
    const total = scripts.length;

    scripts.forEach((src) => {
      const script = document.createElement('script');
      script.src = src;
      script.dataset.injected = 'true';

      script.onload = () => {
        log('JS chargé :', src);
        loaded++;
        if (loaded === total && callback) callback();
      };

      script.onerror = () => {
        warn('Échec chargement JS :', src);
        loaded++;
        if (loaded === total && callback) callback();
      };

      document.body.appendChild(script);
    });
  }

  // ============================================================
  // INIT
  // ============================================================
  function init() {
    if (shouldSkip()) {
      log('Skip sur cette page :', getCurrentPage());
      return;
    }

    log('Injection en cours sur', getCurrentPage());
    injectCSS();
    injectJS(() => {
      log('Injection terminée');
    });
  }

  // Lance dès que possible
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  // Expose pour debug manuel
  window.InjectAssets = {
    reload: init,
    config: CONFIG
  };

  console.log('📦 inject-assets.js chargé');
})();
