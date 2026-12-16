/* ============================================================
   RASOA EVENTS — Recherche floue & commandes avancées
   Fichier : js/search-advanced.js
   Version : 1.0
   ============================================================ */
(function () {
  'use strict';

  // ============================================================
  // RECHERCHE FLOUE (fuzzy match)
  // ============================================================
  function fuzzyMatch(query, text) {
    if (!query) return true;
    if (!text) return false;

    const q = query.toLowerCase();
    const t = text.toLowerCase();

    // Match exact d'abord
    if (t.indexOf(q) !== -1) return true;

    // Match flou : les lettres de q doivent apparaître dans l'ordre
    let qi = 0;
    for (let i = 0; i < t.length && qi < q.length; i++) {
      if (t[i] === q[qi]) qi++;
    }
    return qi === q.length;
  }

  // ============================================================
  // PARSER LES OPÉRATEURS
  // Ex: "montant:>100000", "nom:rakoto", "statut:payee"
  // ============================================================
  function parseAdvancedQuery(query) {
    const parts = query.split(/\s+/);
    const filters = {};
    const textParts = [];

    parts.forEach(part => {
      const match = part.match(/^(\w+):(.+)$/);
      if (match) {
        const [, key, value] = match;
        filters[key.toLowerCase()] = value;
      } else {
        textParts.push(part);
      }
    });

    return {
      filters,
      text: textParts.join(' ').toLowerCase()
    };
  }

  // ============================================================
  // TEST D'UN FILTRE
  // ============================================================
  function testFilter(value, filterValue) {
    if (!filterValue) return true;
    if (value == null) return false;

    const strVal = String(value).toLowerCase();
    const strFilter = String(filterValue).toLowerCase();

    // Opérateurs : >, <, >=, <=
    if (strFilter.startsWith('>=')) {
      return parseFloat(value) >= parseFloat(strFilter.substring(2));
    }
    if (strFilter.startsWith('<=')) {
      return parseFloat(value) <= parseFloat(strFilter.substring(2));
    }
    if (strFilter.startsWith('>')) {
      return parseFloat(value) > parseFloat(strFilter.substring(1));
    }
    if (strFilter.startsWith('<')) {
      return parseFloat(value) < parseFloat(strFilter.substring(1));
    }
    if (strFilter.startsWith('!')) {
      return strVal.indexOf(strFilter.substring(1)) === -1;
    }

    // Match normal (fuzzy)
    return fuzzyMatch(strFilter, strVal);
  }

  // ============================================================
  // FILTRER UN TABLEAU
  // ============================================================
  function filterArray(arr, query, fields) {
    if (!query || !query.trim()) return arr;

    const { filters, text } = parseAdvancedQuery(query.trim());
    fields = fields || Object.keys(arr[0] || {});

    return arr.filter(item => {
      // Test des filtres
      for (const [key, value] of Object.entries(filters)) {
        const fieldValue = item[key] !== undefined ? item[key] : item[key + '_nom'];
        if (!testFilter(fieldValue, value)) return false;
      }

      // Test du texte
      if (text) {
        const haystack = fields.map(f => item[f] || '').join(' ').toLowerCase();
        if (!fuzzyMatch(text, haystack)) return false;
      }

      return true;
    });
  }

  // ============================================================
  // RECHERCHE PAR ID
  // Ex: "FAC-00012", "DEV-00005"
  // ============================================================
  function findByReference(query) {
    const match = query.match(/^(FAC|DEV|CLI|CMD)-?(\d+)$/i);
    if (!match) return null;

    return {
      type: match[1].toUpperCase(),
      id: parseInt(match[2])
    };
  }

  // ============================================================
  // CLIC DROIT → MENU CONTEXTUEL
  // ============================================================
  function createContextMenu(items, x, y) {
    let menu = document.getElementById('rasoaContextMenu');
    if (menu) menu.remove();

    menu = document.createElement('div');
    menu.id = 'rasoaContextMenu';
    menu.className = 'context-menu';

    items.forEach((item, idx) => {
      if (item.divider) {
        const div = document.createElement('div');
        div.className = 'context-menu__divider';
        menu.appendChild(div);
        return;
      }

      const btn = document.createElement('button');
      btn.className = 'context-menu__item';
      if (item.danger) btn.classList.add('context-menu__item--danger');
      btn.innerHTML = `<i class="bi ${item.icon || 'bi-dot'}"></i><span>${item.label}</span>`;

      btn.addEventListener('click', () => {
        closeContextMenu();
        if (typeof item.onClick === 'function') item.onClick();
      });

      menu.appendChild(btn);
    });

    document.body.appendChild(menu);

    // Position
    const rect = menu.getBoundingClientRect();
    const maxX = window.innerWidth - rect.width - 10;
    const maxY = window.innerHeight - rect.height - 10;
    menu.style.left = Math.min(x, maxX) + 'px';
    menu.style.top = Math.min(y, maxY) + 'px';

    requestAnimationFrame(() => menu.classList.add('open'));

    return menu;
  }

  function closeContextMenu() {
    const menu = document.getElementById('rasoaContextMenu');
    if (menu) {
      menu.classList.remove('open');
      setTimeout(() => menu.remove(), 150);
    }
  }

  // ============================================================
  // ATTACHER LE MENU CONTEXTUEL AUX LIGNES DE TABLEAU
  // ============================================================
  function attachContextMenuToRows(containerSelector, optionsFn) {
    const container = document.querySelector(containerSelector);
    if (!container) return;

    container.addEventListener('contextmenu', (e) => {
      const row = e.target.closest('tr, .card-item');
      if (!row) return;
      e.preventDefault();

      const items = optionsFn(row);
      if (items && items.length > 0) {
        createContextMenu(items, e.clientX, e.clientY);
      }
    });
  }

  // Fermer au clic ailleurs
  document.addEventListener('click', (e) => {
    const menu = document.getElementById('rasoaContextMenu');
    if (menu && !menu.contains(e.target)) {
      closeContextMenu();
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeContextMenu();
  });

  // ============================================================
  // RIpple universel
  // ============================================================
  function attachRipple() {
    document.querySelectorAll('.btn-esm, .btn-ghost, .btn-pdf, .btn-card-details, .hero-btn, .hub-icon-btn').forEach(btn => {
      if (btn.dataset.ripple === '1') return;
      btn.dataset.ripple = '1';
      btn.classList.add('ripple-host');

      btn.addEventListener('click', (e) => {
        const rect = btn.getBoundingClientRect();
        const size = Math.max(rect.width, rect.height);
        const ripple = document.createElement('span');
        ripple.className = 'ripple';
        ripple.style.width = ripple.style.height = size + 'px';
        ripple.style.left = (e.clientX - rect.left - size / 2) + 'px';
        ripple.style.top = (e.clientY - rect.top - size / 2) + 'px';
        btn.appendChild(ripple);
        setTimeout(() => ripple.remove(), 700);
      });
    });
  }

  // ============================================================
  // INIT
  // ============================================================
  function init() {
    // Attacher le ripple à tous les boutons (délégation)
    document.body.addEventListener('click', (e) => {
      const btn = e.target.closest('.btn-esm, .btn-ghost, .btn-pdf, .btn-card-details, .hero-btn, .hub-icon-btn');
      if (!btn || btn.dataset.rippleHandled === '1') return;
      // Ripple déjà géré par attachRipple
    });

    setTimeout(attachRipple, 500);
    setTimeout(attachRipple, 2000); // Réessayer après chargement dynamique

    console.log('[search-advanced] Chargé');
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  // ============================================================
  // EXPOSITION
  // ============================================================
  window.SearchAdvanced = {
    fuzzyMatch,
    filterArray,
    parseAdvancedQuery,
    findByReference,
    createContextMenu,
    closeContextMenu,
    attachContextMenuToRows,
    attachRipple
  };

  console.log('📦 search-advanced.js chargé');
})();
