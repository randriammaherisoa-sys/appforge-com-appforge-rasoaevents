// ============================================================
// RASOA EVENTS — Injection automatique des assets
// Fichier : js/inject-assets.js
// Version : 3.2 — Restauration chat-whatsapp + disable critical-fixes
// ============================================================
(function () {
  'use strict';

  const CONFIG = {
    skipOnPages: ['login', 'client-acces', 'fournisseur-acces', '404'],

    cssAssets: [
      './css/assistant-fix.css',
      './css/mobile-hotfix.css',
      './css/form-compact.css',
      './css/search-ux.css',
      './css/chat-whatsapp.css',
      './css/chat-whatsapp-fix.css'
      // './css/critical-fixes.css'  ← DÉSACTIVÉ pour tests
    ],

    jsAssets: [
      './js/badges.js',
      './js/search-advanced.js',
      './js/ux-innovations.js',
      './js/form-enhancer.js'
    ],

    DEBUG: true
  };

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
    return CONFIG.skipOnPages.includes(getCurrentPage());
  }

  function cssAlreadyLoaded(href) {
    const normalized = href.replace(/^\.\//, '');
    return !!document.querySelector(`link[href*="${normalized}"]`);
  }

  function jsAlreadyLoaded(src) {
    const normalized = src.replace(/^\.\//, '');
    return !!document.querySelector(`script[src*="${normalized}"]`);
  }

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
      document.head.appendChild(link);
      injected++;
      log('CSS injecté :', href);
    });
    return injected;
  }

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

  function registerServiceWorker() {
    if (!('serviceWorker' in navigator)) return;
    if (location.protocol !== 'https:' && location.hostname !== 'localhost') return;

    fetch('/sw.js', { method: 'HEAD' })
      .then(res => {
        if (!res.ok) { log('sw.js absent'); return; }
        window.addEventListener('load', () => {
          navigator.serviceWorker.register('/sw.js')
            .then(reg => log('SW enregistré:', reg.scope))
            .catch(err => warn('SW échec:', err));
        });
      })
      .catch(() => {});
  }

  function installBackButtonHandler() {
    if (window.__backButtonHandler) return;
    window.__backButtonHandler = true;

    function pushModalState() {
      try { history.pushState({ modal: true }, '', ''); } catch (e) {}
    }
    window.__pushModalHistory = pushModalState;

    window.addEventListener('popstate', (e) => {
      const anyOpen = document.querySelector('.modal-ultra[style*="display: flex"]')
                   || document.getElementById('confirmModal')?.classList.contains('open');

      if (anyOpen) {
        document.querySelectorAll('.modal-ultra').forEach(m => {
          m.classList.remove('active');
          m.style.display = 'none';
        });
        document.getElementById('confirmModal')?.classList.remove('open');
        document.body.classList.remove('modal-open');
        document.body.style.overflow = '';
      }
    });
  }

  function fixStuckLoadingStates() {
    const loadingTexts = ['Chargement...', 'Chargement des ', 'Chargement du ', 'Loading...'];

    function isStuck(el) {
      if (!el) return false;
      const txt = (el.textContent || '').trim();
      return loadingTexts.some(t => txt.startsWith(t));
    }

    window.addEventListener('load', () => {
      setTimeout(() => {
        const planSub = document.getElementById('planHeroSub');
        if (isStuck(planSub)) {
          planSub.textContent = 'Aucune tâche planifiée';
          planSub.classList.add('is-loaded');
        }
        document.querySelectorAll('[id$="Sub"], [id$="Status"]').forEach(el => {
          if (isStuck(el) && el.id !== 'planHeroSub') {
            el.textContent = 'Prêt';
            el.classList.add('is-loaded');
          }
        });
      }, 2000);
    });
  }

  function init() {
    if (shouldSkip()) {
      log('Skip sur cette page :', getCurrentPage());
      return;
    }

    log('Injection en cours sur', getCurrentPage());
    injectCSS();
    injectJS(() => log('Injection terminée'));

    registerServiceWorker();
    installBackButtonHandler();
    fixStuckLoadingStates();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  window.InjectAssets = {
    reload: init,
    config: CONFIG
  };

  console.log('📦 inject-assets.js chargé (v3.2 — chat-whatsapp restauré)');
})();