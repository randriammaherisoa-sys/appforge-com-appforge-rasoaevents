/* ============================================================
   RASOA EVENTS — NOTIFICATIONS GLOBALES
   Fichier : js/notifications.js
   Version : 1.7 — Badge géré par badges.js
   ============================================================ */
(function () {
  'use strict';

  const REFRESH_INTERVAL = 60_000;
  const SUPABASE_WAIT_MS = 100;
  const SUPABASE_MAX_TRIES = 300;

  let refreshTimer = null;
  let currentUserId = null;
  let currentClient = null;
  let initialized = false;

  // ============================================================
  // DÉTECTION DU CLIENT SUPABASE
  // ============================================================
  function isRealClient(obj) {
    return obj
        && typeof obj.from === 'function'
        && obj.auth
        && typeof obj.auth.getSession === 'function';
  }

  function getSupabaseClient() {
    const candidates = [
      window.supabaseClient,
      window.supabase,
      window.sb,
      window.client,
      window._supabase
    ];
    for (const c of candidates) {
      if (isRealClient(c)) return c;
    }
    try {
      for (const k of Object.keys(window)) {
        if (isRealClient(window[k])) return window[k];
      }
    } catch (e) { /* ignore */ }
    return null;
  }

  // ============================================================
  // ATTENDRE LA SESSION
  // ============================================================
  async function waitForSession() {
    if (window.SupabaseReady?.session) {
      try { return await window.SupabaseReady.session(); } catch (e) {}
    }
    const c = getSupabaseClient();
    if (!c) return null;
    for (let i = 0; i < 50; i++) {
      try {
        const { data: { session } } = await c.auth.getSession();
        if (session) return session;
      } catch (e) {}
      await new Promise(r => setTimeout(r, 100));
    }
    return null;
  }

  // ============================================================
  // NETTOYAGE
  // ============================================================
  function cleanupLegacyPanels() {
    document.querySelectorAll('.notif-panel:not(#notifPanel)').forEach(el => el.remove());
    document.querySelectorAll('#notifDot').forEach(el => {
      el.style.display = 'none';
      el.remove();
    });
  }

  // ============================================================
  // BADGE (fallback si badges.js absent)
  // ============================================================
  function setBadges(count) {
    // Si badges.js est présent, c'est lui qui gère
    if (window.Badges) {
      window.Badges.set('notifications', count);
      return;
    }

    document.querySelectorAll('#notifCount, .notif-count, .mobile-notif-count').forEach(el => {
      if (count > 0) {
        el.textContent = count > 99 ? '99+' : String(count);
        el.style.display = '';
      } else {
        el.style.display = 'none';
      }
    });

    const hubBadge = document.getElementById('notifBadge');
    if (hubBadge) {
      if (count > 0) {
        hubBadge.textContent = count > 9 ? '9+' : String(count);
        hubBadge.hidden = false;
      } else {
        hubBadge.hidden = true;
      }
    }
  }

  function decrementBadges() {
    if (window.Badges) {
      const cur = window.Badges.get().notifications || 0;
      window.Badges.set('notifications', Math.max(0, cur - 1));
      return;
    }

    document.querySelectorAll('#notifCount, .notif-count, .mobile-notif-count').forEach(el => {
      const cur = parseInt(el.textContent) || 0;
      const next = Math.max(0, cur - 1);
      if (next > 0) {
        el.textContent = next > 99 ? '99+' : String(next);
        el.style.display = '';
      } else {
        el.style.display = 'none';
      }
    });

    const hubBadge = document.getElementById('notifBadge');
    if (hubBadge) {
      const cur = parseInt(hubBadge.textContent) || 0;
      const next = Math.max(0, cur - 1);
      if (next > 0) {
        hubBadge.textContent = next > 9 ? '9+' : String(next);
        hubBadge.hidden = false;
      } else {
        hubBadge.hidden = true;
      }
    }
  }

  // ============================================================
  // SUPABASE — LECTURE
  // ============================================================
  async function fetchUnreadCount() {
    if (!currentClient || !currentUserId) return 0;
    try {
      const { count, error } = await currentClient
        .from('notifications')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', currentUserId)
        .eq('lu', false);

      if (error) {
        if (error.code === '42P01') return 0;
        console.warn('[notif] count:', error.message);
        return 0;
      }
      return count || 0;
    } catch (e) {
      return 0;
    }
  }

  async function fetchNotifications(limit = 20) {
    if (!currentClient || !currentUserId) return [];
    try {
      const { data, error } = await currentClient
        .from('notifications')
        .select('*')
        .eq('user_id', currentUserId)
        .order('created_at', { ascending: false })
        .limit(limit);

      if (error) return [];
      return data || [];
    } catch (e) {
      return [];
    }
  }

  // ============================================================
  // MARQUER COMME LU
  // ============================================================
  async function markAsRead(notifId) {
    if (!currentClient || !currentUserId) return;

    const item = document.querySelector(`.notif-item[data-id="${notifId}"]`);
    if (item && item.classList.contains('is-unread')) {
      item.classList.remove('is-unread');
      const dot = item.querySelector('.notif-item__dot');
      if (dot) dot.remove();
      decrementBadges();
    }

    try {
      await currentClient
        .from('notifications')
        .update({ lu: true })
        .eq('id', notifId)
        .eq('user_id', currentUserId);
    } catch (e) {
      console.warn('[notif] markAsRead:', e);
    }

    refresh();
  }

  async function markAllAsRead() {
    if (!currentClient || !currentUserId) return;

    document.querySelectorAll('.notif-item.is-unread').forEach(el => {
      el.classList.remove('is-unread');
      const dot = el.querySelector('.notif-item__dot');
      if (dot) dot.remove();
    });

    if (window.Badges) {
      window.Badges.set('notifications', 0);
    } else {
      document.querySelectorAll('#notifCount, .notif-count, .mobile-notif-count').forEach(el => {
        el.style.display = 'none';
      });
      const hubBadge = document.getElementById('notifBadge');
      if (hubBadge) hubBadge.hidden = true;
    }

    try {
      await currentClient
        .from('notifications')
        .update({ lu: true })
        .eq('user_id', currentUserId)
        .eq('lu', false);
    } catch (e) {
      console.warn('[notif] markAllAsRead:', e);
    }

    refresh();
  }

  // ============================================================
  // ⚡ FONCTION CENTRALE — CRÉER UNE NOTIFICATION
  // ============================================================
  async function notify(titre, message, type, lien, userId) {
    if (!titre) return null;

    const client = currentClient || getSupabaseClient();
    if (!client) {
      console.warn('[notify] client Supabase indisponible');
      return null;
    }

    let targetUserId = userId || currentUserId;
    if (!targetUserId) {
      try {
        const session = await waitForSession();
        targetUserId = session?.user?.id;
      } catch (e) { /* ignore */ }
    }
    if (!targetUserId) {
      console.warn('[notify] aucun user_id disponible');
      return null;
    }

    try {
      const { data, error } = await client
        .from('notifications')
        .insert({
          user_id: targetUserId,
          type: type || 'info',
          titre: titre,
          message: message || null,
          lien: lien || null,
          lu: false
        })
        .select()
        .single();

      if (error) {
        console.warn('[notify] insert error:', error.message);
        return null;
      }

      if (targetUserId === currentUserId) {
        await refresh();
      }

      console.log('[notify] ✅ Notification créée:', titre);
      return data;
    } catch (e) {
      console.warn('[notify] exception:', e);
      return null;
    }
  }

  // ============================================================
  // PANNEAU
  // ============================================================
  function ensurePanel() {
    let panel = document.getElementById('notifPanel');
    if (panel) return panel;

    panel = document.createElement('div');
    panel.id = 'notifPanel';
    panel.className = 'notif-panel';
    panel.innerHTML = `
      <div class="notif-panel__header">
        <h3>Notifications</h3>
        <div class="notif-panel__actions">
          <button type="button" id="notifMarkAll" title="Tout marquer comme lu">
            <i class="bi bi-check2-all"></i>
          </button>
          <button type="button" id="notifClosePanel" title="Fermer">
            <i class="bi bi-x-lg"></i>
          </button>
        </div>
      </div>
      <div class="notif-panel__list" id="notifList">
        <div class="notif-panel__empty">
          <i class="bi bi-bell-slash"></i>
          <p>Aucune notification</p>
        </div>
      </div>
    `;
    document.body.appendChild(panel);

    document.getElementById('notifClosePanel')?.addEventListener('click', closePanel);
    document.getElementById('notifMarkAll')?.addEventListener('click', markAllAsRead);

    return panel;
  }

  function openPanel() {
    const panel = ensurePanel();
    panel.classList.add('open');
    renderList();
  }

  function closePanel() {
    const panel = document.getElementById('notifPanel');
    if (panel) panel.classList.remove('open');
  }

  function togglePanel() {
    const panel = ensurePanel();
    if (panel.classList.contains('open')) closePanel();
    else openPanel();
  }

  // ============================================================
  // RENDU DE LA LISTE
  // ============================================================
  async function renderList() {
    const list = document.getElementById('notifList');
    if (!list) return;

    if (!currentClient || !currentUserId) {
      list.innerHTML = `
        <div class="notif-panel__empty">
          <i class="bi bi-hourglass-split"></i>
          <p>Chargement...</p>
        </div>
      `;

      const session = await waitForSession();
      if (session?.user) {
        currentClient = getSupabaseClient();
        currentUserId = session.user.id;
        setTimeout(() => renderList(), 100);
      }
      return;
    }

    list.innerHTML = '<div class="notif-panel__loading"><div class="spinner"></div></div>';

    const items = await fetchNotifications(30);

    if (!items.length) {
      list.innerHTML = `
        <div class="notif-panel__empty">
          <i class="bi bi-bell-slash"></i>
          <p>Aucune notification</p>
        </div>
      `;
      return;
    }

    list.innerHTML = items.map(n => {
      const icon = getNotifIcon(n.type);
      const unread = !n.lu;
      const date = formatRelativeDate(n.created_at);
      return `
        <div class="notif-item${unread ? ' is-unread' : ''}" data-id="${n.id}">
          <div class="notif-item__icon">
            <i class="bi ${icon}"></i>
          </div>
          <div class="notif-item__body">
            <div class="notif-item__title">${escapeHtml(n.titre || 'Notification')}</div>
            ${n.message ? `<div class="notif-item__msg">${escapeHtml(n.message)}</div>` : ''}
            <div class="notif-item__date">${date}</div>
          </div>
          ${unread ? '<span class="notif-item__dot"></span>' : ''}
        </div>
      `;
    }).join('');

    list.querySelectorAll('.notif-item').forEach(el => {
      el.addEventListener('click', () => {
        const id = el.dataset.id;
        if (id) markAsRead(id);
      });
    });
  }

  function getNotifIcon(type) {
    const map = {
      commande: 'bi-folder',
      devis:    'bi-file-earmark-richtext',
      facture:  'bi-receipt',
      client:   'bi-person',
      alerte:   'bi-exclamation-triangle',
      info:     'bi-info-circle',
      success:  'bi-check-circle',
      warning:  'bi-exclamation-circle'
    };
    return map[type] || 'bi-bell';
  }

  function formatRelativeDate(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    const now = new Date();
    const diff = (now - d) / 1000;

    if (diff < 60) return 'à l’instant';
    if (diff < 3600) return `il y a ${Math.floor(diff / 60)} min`;
    if (diff < 86400) return `il y a ${Math.floor(diff / 3600)} h`;
    if (diff < 604800) return `il y a ${Math.floor(diff / 86400)} j`;
    return d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
  }

  function escapeHtml(str) {
    if (str == null) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  // ============================================================
  // REFRESH
  // ============================================================
  async function refresh() {
    const count = await fetchUnreadCount();
    setBadges(count);
    return count;
  }

  function startAutoRefresh() {
    if (refreshTimer) clearInterval(refreshTimer);
    refreshTimer = setInterval(refresh, REFRESH_INTERVAL);
  }

  // ============================================================
  // DÉLÉGATION DE CLIC
  // ============================================================
  function installClickDelegate() {
    if (window.__notifDelegateInstalled) return;
    window.__notifDelegateInstalled = true;

    document.addEventListener('click', function (e) {
      if (e.target.closest('#notifBtn')) {
        e.preventDefault();
        e.stopPropagation();
        togglePanel();
        return;
      }
      if (e.target.closest('#notifToggle')) {
        e.preventDefault();
        e.stopPropagation();
        togglePanel();
        return;
      }
      const panel = document.getElementById('notifPanel');
      if (panel && panel.classList.contains('open')) {
        if (!panel.contains(e.target)) {
          closePanel();
        }
      }
    }, true);
  }

  // ============================================================
  // INIT
  // ============================================================
  async function init() {
    if (initialized) return;
    initialized = true;

    cleanupLegacyPanels();
    installClickDelegate();

    let tries = 0;
    while (!currentClient && tries < SUPABASE_MAX_TRIES) {
      currentClient = getSupabaseClient();
      if (currentClient) break;
      await new Promise(r => setTimeout(r, SUPABASE_WAIT_MS));
      tries++;
    }

    if (!currentClient) {
      console.warn('[notif] client Supabase introuvable (mode dégradé)');
      return;
    }

    console.log('[notif] client Supabase détecté');

    const session = await waitForSession();

    if (!session?.user) {
      console.log('[notif] pas de session — mode dégradé');
      return;
    }

    currentUserId = session.user.id;

    await refresh();
    startAutoRefresh();

    console.log('[notifications] module prêt — user:', currentUserId);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  const listenAuth = () => {
    const c = getSupabaseClient();
    if (c?.auth && !window.__notifAuthListening) {
      window.__notifAuthListening = true;
      c.auth.onAuthStateChange((event, session) => {
        if (event === 'SIGNED_IN' && session?.user) {
          currentUserId = session.user.id;
          currentClient = c;
          refresh();
        }
        if (event === 'SIGNED_OUT') {
          currentUserId = null;
          setBadges(0);
          closePanel();
        }
      });
    }
  };
  listenAuth();
  setTimeout(listenAuth, 2000);

  // ============================================================
  // API GLOBALE
  // ============================================================
  window.Notifications = {
    refresh,
    openPanel,
    closePanel,
    togglePanel,
    markAllAsRead,
    markAsRead,
    fetchUnreadCount,
    fetchNotifications,
    getClient: getSupabaseClient,
    notify
  };

  window.ensureNotifPanel = ensurePanel;
  window.toggleNotifPanel = togglePanel;
  window.notify = notify;

  console.log('📦 notifications.js chargé (v1.7 — badge via badges.js)');
})();
