/* ============================================================
   RASOA EVENTS — Préférences utilisateur (sync Supabase)
   Fichier : js/prefs.js
   Version : 2.0 — Fix changement de thème + application double
   ============================================================ */
(function () {
  'use strict';

  const CACHE_KEY = 'rasoa:prefs';
  const DEFAULT_PREFS = {
    theme: 'dark',
    language: 'fr',
    timezone: 'Indian/Antananarivo',
    density: 'comfortable',
    sidebar_collapsed: false,
    notifications_enabled: true,
    extra: {}
  };

  let currentPrefs = { ...DEFAULT_PREFS };
  let currentUserId = null;
  let applying = false;

  function readCache() {
    try {
      const raw = localStorage.getItem(CACHE_KEY);
      return raw ? { ...DEFAULT_PREFS, ...JSON.parse(raw) } : { ...DEFAULT_PREFS };
    } catch { return { ...DEFAULT_PREFS }; }
  }

  function writeCache(prefs) {
    try { localStorage.setItem(CACHE_KEY, JSON.stringify(prefs)); } catch {}
  }

  // ============================================================
  // APPLICATION DES PRÉFÉRENCES
  // ✅ FIX : applique le thème sur <html> ET <body>
  // ============================================================
  function apply(prefs) {
    if (applying) return;
    applying = true;
    try {
      const root = document.documentElement;
      const body = document.body;

      // Résoudre "auto" en fonction du système
      const theme = prefs.theme === 'auto'
        ? (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
        : (prefs.theme || 'dark');

      // ✅ Appliquer sur HTML
      root.setAttribute('data-theme', theme);
      root.setAttribute('data-theme-pref', prefs.theme || 'dark');
      root.setAttribute('data-density', prefs.density || 'comfortable');
      root.setAttribute('data-sidebar', prefs.sidebar_collapsed ? 'collapsed' : 'expanded');
      root.setAttribute('lang', prefs.language || 'fr');
      root.setAttribute('data-notifications', prefs.notifications_enabled ? 'on' : 'off');

      // ✅ FIX : Appliquer AUSSI sur BODY (pour couvrir body[data-theme] dans les CSS)
      if (body) {
        body.setAttribute('data-theme', theme);
        body.setAttribute('data-theme-pref', prefs.theme || 'dark');
        body.setAttribute('data-density', prefs.density || 'comfortable');
      }

      // Masquer les notifications si désactivées
      if (!prefs.notifications_enabled) {
        document.querySelectorAll('#notifBadge, #notifCount, .mobile-notif-count').forEach(el => {
          el.style.display = 'none';
        });
      } else {
        document.querySelectorAll('#notifBadge, #notifCount, .mobile-notif-count').forEach(el => {
          el.style.display = '';
        });
      }

      // ✅ FIX : Forcer un reflow pour que le changement soit instantané
      void document.body.offsetHeight;
    } finally {
      applying = false;
    }
  }

  // ============================================================
  // ATTENDRE LA SESSION SUPABASE
  // ============================================================
  async function waitForSession() {
    if (window.SupabaseReady && typeof window.SupabaseReady.session === 'function') {
      try {
        const session = await window.SupabaseReady.session();
        return session;
      } catch (e) {
        console.warn('[prefs] SupabaseReady.session erreur:', e);
        return null;
      }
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

  // ============================================================
  // CHARGEMENT DEPUIS SUPABASE
  // ============================================================
  async function loadFromSupabase(userId) {
    if (!userId || !window.supabaseClient) return null;

    const session = await waitForSession();
    if (!session || !session.user) {
      console.log('[prefs] Pas de session Auth — skip Supabase');
      return null;
    }

    try {
      const { data, error } = await window.supabaseClient
        .from('user_preferences')
        .select('*')
        .eq('user_id', userId)
        .maybeSingle();

      if (error) {
        if (!error.message.includes('row-level security') && error.code !== 'PGRST116') {
          console.warn('[prefs] load error:', error.message);
        }
        return null;
      }

      if (!data) {
        const { data: inserted, error: insErr } = await window.supabaseClient
          .from('user_preferences')
          .insert({ user_id: userId, ...DEFAULT_PREFS })
          .select()
          .single();

        if (insErr) {
          console.log('[prefs] insertion initiale impossible (non-bloquant)');
          return null;
        }
        return inserted;
      }
      return data;
    } catch (e) {
      console.warn('[prefs] exception:', e.message);
      return null;
    }
  }

  // ============================================================
  // SAUVEGARDE
  // ============================================================
  let saveTimer = null;
  function saveToSupabase(patch) {
    if (!currentUserId || !window.supabaseClient) return;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(async () => {
      const session = await waitForSession();
      if (!session) return;

      try {
        const { error } = await window.supabaseClient
          .from('user_preferences')
          .update(patch)
          .eq('user_id', currentUserId);
        if (error) console.warn('[prefs] save error', error.message);
      } catch (e) {
        console.warn('[prefs] save exception:', e.message);
      }
    }, 400);
  }

  // ============================================================
  // API PUBLIQUE
  // ============================================================
  const Prefs = {
    get() { return { ...currentPrefs }; },

    async init(userId) {
      currentUserId = userId || null;
      currentPrefs = readCache();

      // ✅ FIX : appliquer IMMÉDIATEMENT depuis le cache
      apply(currentPrefs);

      if (userId) {
        const remote = await loadFromSupabase(userId);
        if (remote) {
          const { user_id, created_at, updated_at, ...rest } = remote;
          currentPrefs = { ...DEFAULT_PREFS, ...rest };
          writeCache(currentPrefs);
          apply(currentPrefs);
        }
      }
      return currentPrefs;
    },

    async set(key, value) {
      if (typeof key === 'object') {
        currentPrefs = { ...currentPrefs, ...key };
      } else {
        currentPrefs = { ...currentPrefs, [key]: value };
      }
      // ✅ FIX : appliquer + sauvegarder immédiatement
      apply(currentPrefs);
      writeCache(currentPrefs);
      saveToSupabase(typeof key === 'object' ? key : { [key]: value });
      return currentPrefs;
    },

    reset() { return Prefs.set({ ...DEFAULT_PREFS }); },

    async setTheme(theme) { return Prefs.set('theme', theme); },
    async setDensity(d)  { return Prefs.set('density', d); },
    async setLanguage(l) { return Prefs.set('language', l); },

    async toggleTheme() {
      const next = currentPrefs.theme === 'dark' ? 'light' : 'dark';
      // ✅ FIX : appliquer instantanément sans attendre Supabase
      currentPrefs.theme = next;
      apply(currentPrefs);
      writeCache(currentPrefs);
      saveToSupabase({ theme: next });
      return currentPrefs;
    },

    async toggleSidebar() {
      return Prefs.set('sidebar_collapsed', !currentPrefs.sidebar_collapsed);
    },

    async setNotifications(enabled) {
      return Prefs.set('notifications_enabled', !!enabled);
    }
  };

  window.Prefs = Prefs;

  // ============================================================
  // ✅ FIX : APPLICATION IMMÉDIATE (avant DOMContentLoaded)
  // Empêche le flash de thème au chargement
  // ============================================================
  try {
    const initial = readCache();
    const theme = initial.theme === 'auto'
      ? (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
      : initial.theme;
    document.documentElement.setAttribute('data-theme', theme);
    document.documentElement.setAttribute('data-theme-pref', initial.theme);
    document.documentElement.setAttribute('data-density', initial.density || 'comfortable');
  } catch (e) {}

  // ============================================================
  // AUTO-INIT APRÈS DOMContentLoaded
  // ============================================================
  document.addEventListener('DOMContentLoaded', async () => {
    try {
      // ✅ FIX : appliquer le body dès qu'il est disponible
      apply(readCache());

      let tries = 0;
      while (!window.supabaseClient && tries < 40) {
        await new Promise(r => setTimeout(r, 100));
        tries++;
      }

      if (!window.supabaseClient?.auth) {
        apply(readCache());
        return;
      }

      const session = await waitForSession();
      if (session?.user) {
        await Prefs.init(session.user.id);
      } else {
        apply(readCache());
      }
    } catch (e) {
      console.warn('[prefs] auto-init', e);
      apply(readCache());
    }
  });

  // ============================================================
  // ÉCOUTER LES CHANGEMENTS D'AUTH
  // ============================================================
  function attachAuthListener() {
    if (!window.supabaseClient?.auth) return;
    if (window.__prefsAuthListening) return;
    window.__prefsAuthListening = true;

    window.supabaseClient.auth.onAuthStateChange(async (event, session) => {
      if (event === 'SIGNED_IN' && session?.user) {
        await Prefs.init(session.user.id);
      }
      if (event === 'SIGNED_OUT') {
        currentUserId = null;
        apply(readCache());
      }
    });
  }

  attachAuthListener();
  setTimeout(attachAuthListener, 2000);

  console.log('📦 prefs.js chargé (v2.0 — Fix thème + application double)');
})();
