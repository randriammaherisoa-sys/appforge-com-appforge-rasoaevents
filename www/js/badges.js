// ============================================================
// RASOA EVENTS — Système de badges centralisé
// Fichier : js/badges.js
// Version : 2.0
// ============================================================
(function () {
  'use strict';

  // ============================================================
  // CONFIG
  // ============================================================
  const CONFIG = {
    REFRESH_INTERVAL: 60_000,
    INITIAL_DELAY: 300,
    DEBUG: true
  };

  // ============================================================
  // ÉTAT
  // ============================================================
  const state = {
    counts: {
      clients: 0,
      commandes: 0,
      devis: 0,
      factures: 0,
      recettes: 0,
      planning: 0,
      fournisseurs: 0,
      notifications: 0
    },
    timer: null,
    lastFetch: null,
    loading: false,
    initialized: false
  };

  // ============================================================
  // HELPERS
  // ============================================================
  function log(...args) {
    if (CONFIG.DEBUG) console.log('[badges]', ...args);
  }
  function warn(...args) {
    console.warn('[badges]', ...args);
  }

  async function waitForSupabase(maxMs = 5000) {
    const start = Date.now();
    while (!window.supabaseClient && Date.now() - start < maxMs) {
      await new Promise(r => setTimeout(r, 100));
    }
    return !!window.supabaseClient;
  }

  async function waitForSession() {
    if (window.SupabaseReady?.session) {
      try { return await window.SupabaseReady.session(); } catch (e) {}
    }
    if (!window.supabaseClient) return null;
    for (let i = 0; i < 30; i++) {
      try {
        const { data: { session } } = await window.supabaseClient.auth.getSession();
        if (session) return session;
      } catch (e) {}
      await new Promise(r => setTimeout(r, 100));
    }
    return null;
  }

  async function countTable(table, filter) {
    if (!window.supabaseClient) return 0;
    try {
      let q = window.supabaseClient.from(table).select('*', { count: 'exact', head: true });
      if (filter) q = filter(q);
      const { count, error } = await q;
      if (error) {
        if (error.code === '42P01') return 0;
        warn(`count ${table}:`, error.message);
        return 0;
      }
      return count ?? 0;
    } catch (e) {
      warn(`count ${table}:`, e.message);
      return 0;
    }
  }

  // ============================================================
  // CHARGEMENT DES COMPTEURS
  // ============================================================
  async function fetchCounts() {
    if (state.loading) {
      log('Chargement déjà en cours, skip');
      return state.counts;
    }

    if (!window.supabaseClient) {
      warn('supabaseClient non disponible');
      return state.counts;
    }

    const session = await waitForSession();
    if (!session) {
      log('Pas de session — skip fetch');
      return state.counts;
    }

    state.loading = true;
    log('Fetch des compteurs...');

    try {
      const results = await Promise.all([
        countTable('clients'),
        countTable('commandes', q => q.in('statut', ['EN_COURS', 'PLANIFIE'])),
        countTable('devis', q => q.in('statut', ['ENVOYE', 'BROUILLON'])),
        countTable('factures', q => q.neq('statut', 'PAYEE')),
        countTable('recettes'),
        countTable('taches', q => q.neq('statut', 'TERMINE')),
        countTable('fournisseurs'),
        countTable('notifications', q => q.eq('lu', false).eq('user_id', session.user.id))
      ]);

      state.counts = {
        clients:       results[0],
        commandes:     results[1],
        devis:         results[2],
        factures:      results[3],
        recettes:      results[4],
        planning:      results[5],
        fournisseurs:  results[6],
        notifications: results[7]
      };
      state.lastFetch = new Date();

      log('Compteurs chargés:', state.counts);
      return state.counts;

    } catch (e) {
      warn('Erreur fetchCounts:', e);
      return state.counts;
    } finally {
      state.loading = false;
    }
  }

  // ============================================================
  // MISE À JOUR DES BADGES
  // ============================================================
  function updateAllBadges() {
    const c = state.counts;
    log('Mise à jour des badges...');

    // Sidebar
    setBadge('clientsBadge',      c.clients);
    setBadge('commandesBadge',    c.commandes);
    setBadge('devisBadge',        c.devis);
    setBadge('facturesBadge',     c.factures);
    setBadge('recettesBadge',     c.recettes);
    setBadge('fournisseursBadge', c.fournisseurs);
    setBadge('employesBadge',     0);

    // Hub
    setHubBadge('clients',      c.clients);
    setHubBadge('commandes',    c.commandes);
    setHubBadge('devis',        c.devis);
    setHubBadge('factures',     c.factures);
    setHubBadge('recettes',     c.recettes);
    setHubBadge('planning',     c.planning);
    setHubBadge('fournisseurs', c.fournisseurs);

    // Notifications (topbar + hub)
    setNotificationsBadge(c.notifications);

    log('✅ Badges mis à jour');
  }

  function setBadge(id, value) {
    const el = document.getElementById(id);
    if (!el) return;

    if (value > 0) {
      el.textContent = value > 99 ? '99+' : String(value);
      el.style.display = '';
      el.hidden = false;
    } else {
      el.textContent = '0';
      el.style.display = 'none';
      el.hidden = true;
    }
  }

  function setHubBadge(statKey, value) {
    const el = document.querySelector(`.hub-badge-count[data-stat="${statKey}"]`);
    if (!el) return;

    if (value > 0) {
      el.textContent = value > 99 ? '99+' : String(value);
      el.hidden = false;
    } else {
      el.hidden = true;
    }
  }

  function setNotificationsBadge(value) {
    document.querySelectorAll('#notifCount, .notif-count, .mobile-notif-count').forEach(el => {
      if (value > 0) {
        el.textContent = value > 99 ? '99+' : String(value);
        el.style.display = '';
      } else {
        el.style.display = 'none';
      }
    });

    const hubBadge = document.getElementById('notifBadge');
    if (hubBadge) {
      if (value > 0) {
        hubBadge.textContent = value > 9 ? '9+' : String(value);
        hubBadge.hidden = false;
      } else {
        hubBadge.hidden = true;
      }
    }
  }

  // ============================================================
  // REFRESH
  // ============================================================
  async function refresh() {
    log('Refresh déclenché');
    await fetchCounts();
    updateAllBadges();
    return state.counts;
  }

  function startAutoRefresh() {
    if (state.timer) clearInterval(state.timer);
    state.timer = setInterval(() => {
      refresh().catch(e => warn('auto refresh:', e));
    }, CONFIG.REFRESH_INTERVAL);
    log(`Auto-refresh démarré (${CONFIG.REFRESH_INTERVAL / 1000}s)`);
  }

  function stopAutoRefresh() {
    if (state.timer) {
      clearInterval(state.timer);
      state.timer = null;
      log('Auto-refresh arrêté');
    }
  }

  // ============================================================
  // OBSERVER LE DOM
  // ============================================================
  function watchNewBadges() {
    if (window.__badgesObserverInstalled) return;
    window.__badgesObserverInstalled = true;

    const observer = new MutationObserver((mutations) => {
      let needsUpdate = false;
      mutations.forEach(m => {
        m.addedNodes.forEach(node => {
          if (node.nodeType !== 1) return;
          if (node.id && node.id.endsWith('Badge')) needsUpdate = true;
          if (node.querySelector && node.querySelector('[id$="Badge"], .hub-badge-count, #notifCount')) {
            needsUpdate = true;
          }
        });
      });
      if (needsUpdate) {
        log('Nouveaux badges détectés → mise à jour');
        updateAllBadges();
      }
    });

    observer.observe(document.body, { childList: true, subtree: true });
    log('Observation DOM activée');
  }

  // ============================================================
  // AUTH LISTENER
  // ============================================================
  function attachAuthListener() {
    if (window.__badgesAuthListening) return;
    if (!window.supabaseClient?.auth) return;
    window.__badgesAuthListening = true;

    window.supabaseClient.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_IN' && session?.user) {
        log('Auth: SIGNED_IN → refresh badges');
        setTimeout(() => refresh(), 500);
      }
      if (event === 'SIGNED_OUT') {
        log('Auth: SIGNED_OUT → reset badges');
        Object.keys(state.counts).forEach(k => state.counts[k] = 0);
        updateAllBadges();
      }
    });
  }

  // ============================================================
  // INIT
  // ============================================================
  async function init() {
    if (state.initialized) {
      log('Déjà initialisé');
      return true;
    }

    log('Initialisation...');

    const hasClient = await waitForSupabase(5000);
    if (!hasClient) {
      warn('Supabase non disponible — badges désactivés');
      return false;
    }

    await refresh();
    watchNewBadges();
    startAutoRefresh();
    attachAuthListener();

    state.initialized = true;
    log('✅ Prêt');
    return true;
  }

  async function reinit() {
    state.initialized = false;
    if (state.timer) clearInterval(state.timer);
    return init();
  }

  // ============================================================
  // API PUBLIQUE
  // ============================================================
  const Badges = {
    init,
    reinit,
    refresh,
    fetchCounts,
    updateAllBadges,
    startAutoRefresh,
    stopAutoRefresh,

    get: () => ({ ...state.counts }),
    getLastFetch: () => state.lastFetch,
    isLoading: () => state.loading,

    set: (key, value) => {
      if (key in state.counts) {
        state.counts[key] = value;
        updateAllBadges();
      }
    },
    increment: (key) => {
      if (key in state.counts) {
        state.counts[key]++;
        updateAllBadges();
      }
    },
    decrement: (key) => {
      if (key in state.counts) {
        state.counts[key] = Math.max(0, state.counts[key] - 1);
        updateAllBadges();
      }
    },
    stats: () => ({
      counts: { ...state.counts },
      lastFetch: state.lastFetch,
      loading: state.loading,
      autoRefreshActive: !!state.timer,
      initialized: state.initialized
    })
  };

  window.Badges = Badges;

  function boot() {
    setTimeout(() => {
      Badges.init().catch(e => warn('init:', e));
    }, CONFIG.INITIAL_DELAY);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }

  window.addEventListener('pageshow', () => {
    if (state.initialized) {
      log('pageshow → refresh badges');
      refresh().catch(() => {});
    }
  });

  console.log('📦 badges.js chargé (v2.0)');
})();
