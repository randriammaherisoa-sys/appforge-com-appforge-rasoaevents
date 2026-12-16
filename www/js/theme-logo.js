// ============================================================
// RASOA EVENTS — Logos dynamiques selon le thème
// Fichier : js/theme-logo.js
// À charger dans le <head>, juste après prefs.js
// ============================================================
(function () {
  'use strict';

  const LOGO_DARK  = 'https://i.ibb.co/JRRhhBh9/logo1.png';  // mode sombre
  const LOGO_LIGHT = 'https://i.ibb.co/9R71BQt/logo2.png';   // mode clair

  function getCurrentTheme() {
    return document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
  }

  function getLogoSrc() {
    return getCurrentTheme() === 'light' ? LOGO_LIGHT : LOGO_DARK;
  }

  /**
   * Remplace tous les <img> qui utilisent le logo
   * Critères : attribut data-logo="auto" OU alt="Rasoa Events"
   * OU src contenant logo1.png / logo2.png
   */
  function applyThemeLogos() {
    const src = getLogoSrc();

    document.querySelectorAll('img').forEach(img => {
      const isAuto = img.hasAttribute('data-logo');
      const altRasoa = (img.getAttribute('alt') || '').toLowerCase().includes('rasoa');
      const srcIsLogo = /logo[12]\.png/i.test(img.getAttribute('src') || '');

      if (isAuto || altRasoa || srcIsLogo) {
        if (img.src !== src) {
          img.src = src;
        }
      }
    });
  }

  /**
   * Applique aussi aux favicons dynamiquement
   */
  function applyFavicon() {
    // On garde logo3 pour le favicon (carré, optimisé)
    // Pas de changement.
  }

  /**
   * Observe le changement de thème sur <html data-theme="...">
   */
  function watchThemeChanges() {
    const observer = new MutationObserver(mutations => {
      mutations.forEach(m => {
        if (m.type === 'attributes' && m.attributeName === 'data-theme') {
          applyThemeLogos();
        }
      });
    });
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme']
    });
  }

  /**
   * Observe l'ajout de nouvelles images (contenu dynamique)
   */
  function watchNewImages() {
    const observer = new MutationObserver(mutations => {
      let needsUpdate = false;
      mutations.forEach(m => {
        m.addedNodes.forEach(node => {
          if (node.nodeType === 1) {
            if (node.tagName === 'IMG') needsUpdate = true;
            else if (node.querySelector && node.querySelector('img')) needsUpdate = true;
          }
        });
      });
      if (needsUpdate) applyThemeLogos();
    });
    observer.observe(document.body, { childList: true, subtree: true });
  }

  function init() {
    applyThemeLogos();
    watchThemeChanges();
    watchNewImages();

    // Re-apply après chargement complet (au cas où)
    window.addEventListener('load', applyThemeLogos);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  // Exposer pour usage manuel si besoin
  window.ThemeLogo = {
    apply: applyThemeLogos,
    getSrc: getLogoSrc,
    getTheme: getCurrentTheme
  };

  console.log('[theme-logo] Logos dynamiques activés');
})();
