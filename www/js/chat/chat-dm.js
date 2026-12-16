// ============================================================
// RASOA EVENTS — CHAT : DMs + Recherche utilisateurs
// Fichier : js/chat/chat-dm.js
// Version : 3.0 — Fix profiles.email + RPC robuste
// ============================================================
(function () {
    'use strict';

    const CFG = window.RasoaChatConfig;
    const DEBUG = CFG?.DEBUG !== false;
    const log = (...a) => { if (DEBUG) console.log('[Chat·DM]', ...a); };
    const $ = (id) => document.getElementById(id);

    // ============================================================
    // CHARGER TOUS LES UTILISATEURS
    // ============================================================
    async function fetchAllUsers() {
        const sb = window.supabaseClient;
        if (!sb) return [];

        try {
            const { data, error } = await sb
                .from('profiles')
                .select('id, full_name, role, avatar_url')
                .neq('id', Chat.state.currentUser?.id || '00000000-0000-0000-0000-000000000000');

            if (error) throw error;

            return (data || []).map(u => ({
                id: u.id,
                full_name: u.full_name || 'Utilisateur',
                role: u.role || 'EMPLOYE',
                avatar_url: u.avatar_url
            }));
        } catch (e) {
            console.warn('[Chat·DM] Impossible de charger les users:', e);
            return [];
        }
    }

    // ============================================================
    // OUVRIR LA MODALE
    // ============================================================
    async function openNewDmModal() {
        log('Ouverture modale nouveau DM');

        const modal = $('chatNewDmModal');
        const list = $('chatDmList');
        const search = $('chatDmSearchInput');
        if (!modal || !list) return;

        if (search) search.value = '';
        list.innerHTML = '<div style="padding:20px;text-align:center;color:var(--text-dim);font-size:12px;">Chargement…</div>';

        if (typeof openModal === 'function') openModal('chatNewDmModal');
        else modal.classList.add('open', 'active');

        const users = await fetchAllUsers();
        log('Utilisateurs chargés:', users.length);

        Chat.state.allUsers = users;
        renderDmList(users);

        if (search && !search.dataset.bound) {
            search.dataset.bound = '1';
            search.addEventListener('input', (e) => {
                const q = e.target.value.toLowerCase().trim();
                const filtered = (Chat.state.allUsers || []).filter(u =>
                    (u.full_name || '').toLowerCase().includes(q)
                );
                renderDmList(filtered);
            });
        }

        setTimeout(() => search?.focus(), 150);
    }

    function renderDmList(users) {
        const list = $('chatDmList');
        if (!list) return;

        if (!users || users.length === 0) {
            list.innerHTML = '<div style="padding:20px;text-align:center;color:var(--text-dim);font-size:12px;">Aucun utilisateur trouvé</div>';
            return;
        }

        list.innerHTML = users.map(u => {
            const initials = (u.full_name || 'U').charAt(0).toUpperCase();
            const avatarStyle = u.avatar_url ? `background-image:url('${u.avatar_url}');background-size:cover;` : '';
            const roleLabel = u.role || 'EMPLOYE';

            return `
                <div class="chat-dm-item" onclick="ChatDM.startDmWith('${u.id}')">
                    <div class="chat-dm-item-avatar" style="${avatarStyle}">
                        ${u.avatar_url ? '' : initials}
                    </div>
                    <div class="chat-dm-item-info">
                        <div class="chat-dm-item-name">${escapeHtml(u.full_name)}</div>
                        <div class="chat-dm-item-role">${escapeHtml(roleLabel)}</div>
                    </div>
                </div>
            `;
        }).join('');
    }

    // ============================================================
    // DÉMARRER UN DM
    // ============================================================
    async function startDmWith(otherUserId) {
        log('startDmWith()', otherUserId);

        const sb = window.supabaseClient;
        if (!sb) { Chat.toast('Erreur client', 'error'); return; }

        try {
            // ✅ Appel RPC — la fonction SQL a été corrigée
            const { data, error } = await sb.rpc('chat_create_dm', {
                p_other_user_id: otherUserId
            });

            if (error) {
                console.error('[Chat·DM] RPC error:', error);
                throw new Error(error.message || 'Erreur serveur');
            }

            const channelId = data;
            if (!channelId) throw new Error('Pas de salon retourné');

            log('DM channel ID:', channelId);

            if (typeof closeModal === 'function') closeModal('chatNewDmModal');

            // Recharger les salons pour inclure le nouveau DM
            const channels = await window.ChatSB.fetchChannels();
            Chat.state.channels = channels.filter(ch => {
                if (!ch.roles_autorises || ch.roles_autorises.length === 0) return true;
                return ch.roles_autorises.includes(Chat.state.currentRole);
            });

            // Ouvrir le DM
            if (typeof Chat.openChannel === 'function') {
                await Chat.openChannel(channelId);
            }

            Chat.toast('✅ Conversation ouverte', 'success');
        } catch (e) {
            console.error('[Chat·DM] Erreur:', e);
            Chat.toast('❌ ' + (e.message || 'Impossible d\'ouvrir'), 'error');
        }
    }

    function escapeHtml(s) {
        if (s == null) return '';
        return String(s).replace(/[&<>"']/g, m => ({
            '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
        })[m]);
    }

    window.ChatDM = {
        openNewDmModal,
        startDmWith,
        fetchAllUsers,
        renderDmList
    };

    log('chat-dm.js chargé (v3.0) ✅');
})();
