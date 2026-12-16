// ============================================================
// RASOA EVENTS — CHAT WIDGET (bouton topbar + popup Messenger)
// Fichier : js/chat/chat-widget.js
// ============================================================
(function () {
    'use strict';

    const CFG = window.RasoaChatConfig;
    const DEBUG = CFG?.DEBUG !== false;
    const log = (...a) => { if (DEBUG) console.log('[Chat·Widget]', ...a); };
    const $ = (id) => document.getElementById(id);

    let widgetInitialized = false;

    // ============================================================
    // INIT
    // ============================================================
    function initWidget() {
        if (widgetInitialized) return;
        if (!window.supabaseClient) return;

        // Sur la page chat.html : ne pas afficher le widget
        if (document.body.dataset.page === 'chat') {
            const btn = $('chatTopbarBtn');
            if (btn) btn.style.display = 'none';
            return;
        }

        const btn = $('chatTopbarBtn');
        const popup = $('chatWidgetPopup');
        if (!btn || !popup) {
            log('Éléments widget absents — skip');
            return;
        }

        widgetInitialized = true;

        // Bind toggle
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            toggleWidget();
        });

        // Bouton "Fermer"
        const closeBtn = $('chatWidgetClose');
        if (closeBtn) {
            closeBtn.addEventListener('click', closeWidget);
        }

        // Bouton "Ouvrir le chat"
        const openBtn = $('chatWidgetOpen');
        if (openBtn) {
            openBtn.addEventListener('click', () => {
                window.location.href = './chat.html';
            });
        }

        // Clic en dehors → ferme
        document.addEventListener('click', (e) => {
            if (!popup.contains(e.target) && !btn.contains(e.target)) {
                closeWidget();
            }
        });

        // ESC → ferme
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && !popup.hidden) closeWidget();
        });

        // Charger les données initiales
        refreshWidget();

        // Rafraîchir toutes les 30 secondes
        setInterval(refreshWidget, 30000);

        log('Widget initialisé ✅');
    }

    // ============================================================
    // TOGGLE / OPEN / CLOSE
    // ============================================================
    function toggleWidget() {
        const popup = $('chatWidgetPopup');
        const btn = $('chatTopbarBtn');
        if (!popup || !btn) return;

        if (popup.hidden) {
            popup.hidden = false;
            btn.classList.add('active');
            refreshWidget();
        } else {
            closeWidget();
        }
    }

    function closeWidget() {
        const popup = $('chatWidgetPopup');
        const btn = $('chatTopbarBtn');
        if (popup) popup.hidden = true;
        if (btn) btn.classList.remove('active');
    }

    // ============================================================
    // REFRESH (charger les derniers messages)
    // ============================================================
    async function refreshWidget() {
        const sb = window.supabaseClient;
        if (!sb) return;

        const user = window.currentUser ||
                     JSON.parse(localStorage.getItem('supabase_session') || 'null');
        if (!user?.id) return;

        try {
            // Récupérer les 5 derniers messages non lus
            const { data, error } = await sb
                .from('chat_messages')
                .select(`
                    id, content, user_nom, user_avatar, created_at, channel_id,
                    channel:chat_channels(slug, nom, type)
                `)
                .is('deleted_at', null)
                .order('created_at', { ascending: false })
                .limit(10);

            if (error) throw error;

            renderWidgetList(data || []);
            updateWidgetBadge();

        } catch (e) {
            console.warn('[Chat·Widget] Erreur refresh:', e);
        }
    }

    // ============================================================
    // RENDER LIST
    // ============================================================
    function renderWidgetList(messages) {
        const list = $('chatWidgetList');
        if (!list) return;

        if (!messages || messages.length === 0) {
            list.innerHTML = `
                <div class="chat-widget-empty">
                    <i class="bi bi-inbox"></i>
                    <p>Aucun message</p>
                </div>
            `;
            return;
        }

        // Dédupliquer par channel (garder le dernier message par salon)
        const byChannel = new Map();
        messages.forEach(m => {
            if (!byChannel.has(m.channel_id)) {
                byChannel.set(m.channel_id, m);
            }
        });

        const items = Array.from(byChannel.values()).slice(0, 5);

        list.innerHTML = items.map(m => {
            const initials = (m.user_nom || 'U').charAt(0).toUpperCase();
            const time = formatRelativeTime(m.created_at);
            const channelName = m.channel?.nom || 'Salon';
            const preview = (m.content || '').substring(0, 60) + ((m.content || '').length > 60 ? '…' : '');

            return `
                <div class="chat-widget-item" onclick="ChatWidget.openChannelFromWidget('${m.channel_id}')">
                    <div class="chat-widget-item-avatar" style="${m.user_avatar ? `background-image:url('${m.user_avatar}');` : ''}">
                        ${m.user_avatar ? '' : initials}
                    </div>
                    <div class="chat-widget-item-body">
                        <div class="chat-widget-item-row">
                            <span class="chat-widget-item-title">${escapeHtml(m.user_nom || 'Anonyme')}</span>
                            <span class="chat-widget-item-time">${time}</span>
                        </div>
                        <div class="chat-widget-item-preview">
                            <strong style="color:var(--primary-light);font-weight:600;">#${escapeHtml(channelName)}</strong>
                            ${escapeHtml(preview)}
                        </div>
                    </div>
                </div>
            `;
        }).join('');
    }

    // ============================================================
    // BADGE (compteur non-lus)
    // ============================================================
    async function updateWidgetBadge() {
        const sb = window.supabaseClient;
        if (!sb) return;

        const user = window.currentUser ||
                     JSON.parse(localStorage.getItem('supabase_session') || 'null');
        if (!user?.id) return;

        try {
            const { count, error } = await sb
                .from('chat_mentions')
                .select('*', { count: 'exact', head: true })
                .eq('user_id', user.id)
                .is('read_at', null);

            if (error) return;

            const badge = $('chatTopbarBadge');
            if (!badge) return;

            if (count > 0) {
                badge.textContent = count > 9 ? '9+' : String(count);
                badge.hidden = false;
            } else {
                badge.hidden = true;
            }
        } catch (e) {
            // Silencieux
        }
    }

    // ============================================================
    // OUVRIR UN SALON DEPUIS LE WIDGET
    // ============================================================
    function openChannelFromWidget(channelId) {
        window.location.href = `./chat.html#channel-${channelId}`;
    }

    // ============================================================
    // HELPERS
    // ============================================================
    function formatRelativeTime(iso) {
        if (!iso) return '';
        const d = new Date(iso);
        const now = new Date();
        const diff = (now - d) / 1000;

        if (diff < 60) return 'maintenant';
        if (diff < 3600) return Math.floor(diff / 60) + ' min';
        if (diff < 86400) return Math.floor(diff / 3600) + ' h';
        if (diff < 604800) return Math.floor(diff / 86400) + ' j';
        return d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
    }

    function escapeHtml(s) {
        if (s == null) return '';
        return String(s).replace(/[&<>"']/g, m => ({
            '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
        })[m]);
    }

    // ============================================================
    // AUTO-INIT
    // ============================================================
    function tryInit() {
        if (window.supabaseClient && window.currentUser) {
            initWidget();
        } else {
            setTimeout(tryInit, 500);
        }
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => setTimeout(tryInit, 1000));
    } else {
        setTimeout(tryInit, 1000);
    }

    window.ChatWidget = {
        init: initWidget,
        toggle: toggleWidget,
        close: closeWidget,
        refresh: refreshWidget,
        openChannelFromWidget
    };

    log('chat-widget.js chargé ✅');
})();
