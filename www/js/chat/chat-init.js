// ============================================================
// RASOA EVENTS — CHAT : INITIALISATION
// Fichier : js/chat/chat-init.js
// Version : 11.0 — Skeletons + avatars
// ============================================================
(function () {
    'use strict';

    const CFG = window.RasoaChatConfig;
    const log = (...a) => { if (CFG?.DEBUG !== false) console.log('[Chat·Init]', ...a); };
    const $ = (id) => document.getElementById(id);

    // ============================================================
    // DÉMARRAGE
    // ============================================================
    document.addEventListener('DOMContentLoaded', async () => {
        log('🚀 Démarrage du chat…');

        // 🔥 SKELETONS IMMÉDIATS (avant tout chargement)
        setTimeout(() => {
            if (window.ChatUI) {
                if (typeof window.ChatUI.renderSidebarSkeleton === 'function') {
                    window.ChatUI.renderSidebarSkeleton();
                }
                if (typeof window.ChatUI.renderMessagesSkeleton === 'function') {
                    window.ChatUI.renderMessagesSkeleton();
                }
                if (typeof window.ChatUI.renderHeaderSkeleton === 'function') {
                    window.ChatUI.renderHeaderSkeleton();
                }
            }
        }, 30);

        try {
            const ok = await initPage('chat');
            if (!ok) return;

            const loader = $('loader');
            if (loader) loader.classList.add('hidden');
            const app = $('app');
            if (app) app.classList.add('active');

            await loadAllData();

            let role = window.currentRole;
            if (!role) {
                role = window.currentUser?.user_metadata?.role;
                if (!role) {
                    try {
                        const { data } = await window.supabaseClient
                            .from('profiles').select('role')
                            .eq('id', window.currentUser.id).maybeSingle();
                        role = data?.role;
                    } catch (e) {}
                }
            }
            Chat.state.currentRole = role || 'EMPLOYE';
            Chat.state.currentUser = window.currentUser;

            // 🔥 Charger TOUS les profils dans le cache
            try {
                if (window.ChatSB?.loadProfilesCache) {
                    await window.ChatSB.loadProfilesCache();
                    log('✅ Cache profils chargé');
                }
            } catch (e) {
                log('⚠️ Impossible de charger les profils:', e.message);
            }

            try { await window.supabaseClient.rpc('chat_auto_join'); } catch (e) {}

            const channels = await window.ChatSB.fetchChannels();
            Chat.state.channels = filterChannelsByRole(channels);

            exposeFullAPI();
            window.ChatUI.renderSidebar();
            updateMe();

            try {
                if (window.ChatPresence) {
                    await window.ChatPresence.startPresence();
                    if (window.ChatPresence.subscribePresence) window.ChatPresence.subscribePresence();
                }
            } catch (e) {}

            const hashChannel = getChannelFromHash();
            let firstChannel = hashChannel
                ? Chat.state.channels.find(c => c.id === hashChannel)
                : null;
            if (!firstChannel) {
                firstChannel = Chat.state.channels.find(c => c.type === 'public') || Chat.state.channels[0];
            }
            if (firstChannel) await openChannel(firstChannel.id);

            bindComposerUI();
            bindSidebarUI();
            addChatButtonToSidebar();

            Chat.state.initialized = true;
            log('✅ Chat prêt');

        } catch (err) {
            console.error('[Chat·Init] ❌', err);
            const loader = $('loader');
            if (loader) loader.classList.add('hidden');
        }
    });

    // ============================================================
    // AJOUTER LE BOUTON CHAT DANS LA SIDEBAR
    // ============================================================
    function addChatButtonToSidebar() {
        const sidebar = document.getElementById('sidebar');
        if (!sidebar) return;
        if (sidebar.querySelector('.sidebar-chat-btn')) return;

        const modulesPanel = sidebar.querySelector('.sidebar-modules-wrap');
        const optionsSection = sidebar.querySelector('.sidebar-options-section');

        const btn = document.createElement('a');
        btn.href = './chat.html';
        btn.className = 'sidebar-chat-btn' + (document.body.dataset.page === 'chat' ? ' is-active' : '');
        btn.id = 'sidebarChatBtn';
        btn.setAttribute('aria-label', 'Messagerie');
        btn.innerHTML = `
            <span class="sidebar-chat-glow"></span>
            <span class="sidebar-chat-icon">
                <i class="bi bi-chat-dots-fill"></i>
                <span class="sidebar-chat-badge" id="sidebarChatBadge" hidden>0</span>
            </span>
            <span class="sidebar-chat-label">
                <strong>Messagerie</strong>
                <small>Discutez en temps réel</small>
            </span>
            <span class="sidebar-chat-arrow"><i class="bi bi-arrow-right"></i></span>
        `;

        if (optionsSection) sidebar.insertBefore(btn, optionsSection);
        else if (modulesPanel) modulesPanel.parentNode.insertBefore(btn, modulesPanel.nextSibling);
        else sidebar.appendChild(btn);

        btn.addEventListener('click', function(e) {
            const r = btn.getBoundingClientRect();
            const ripple = document.createElement('span');
            ripple.className = 'sidebar-hub-ripple';
            const size = Math.max(r.width, r.height);
            ripple.style.width = ripple.style.height = size + 'px';
            ripple.style.left = (e.clientX - r.left - size / 2) + 'px';
            ripple.style.top  = (e.clientY - r.top  - size / 2) + 'px';
            btn.appendChild(ripple);
            setTimeout(() => ripple.remove(), 650);
        });

        refreshChatBadge();
    }

    // ============================================================
    // BADGE NON-LUS (mentions)
    // ============================================================
    async function refreshChatBadge() {
        const badge = document.getElementById('sidebarChatBadge');
        if (!badge || !window.supabaseClient) return;
        const user = window.currentUser;
        if (!user?.id) return;
        try {
            const { count } = await window.supabaseClient
                .from('chat_mentions').select('*', { count: 'exact', head: true })
                .eq('user_id', user.id).is('read_at', null);
            if (count > 0) {
                badge.textContent = count > 99 ? '99+' : String(count);
                badge.hidden = false;
            } else {
                badge.hidden = true;
            }
        } catch (e) {}
    }

    // ============================================================
    // HASH → CHANNEL
    // ============================================================
    function getChannelFromHash() {
        const match = window.location.hash.match(/^#channel-(.+)$/);
        return match ? match[1] : null;
    }

    // ============================================================
    // FILTRE PAR RÔLE
    // ============================================================
    function filterChannelsByRole(channels) {
        const role = Chat.state.currentRole;
        return channels.filter(ch => {
            if (!ch.roles_autorises || ch.roles_autorises.length === 0) return true;
            return ch.roles_autorises.includes(role);
        });
    }

    // ============================================================
    // MON PROFIL (sidebar "me")
    // ============================================================
    function updateMe() {
        const user = window.currentUser;
        if (!user) return;

        const profile = Chat.state.profiles?.get(user.id);
        const name = profile?.full_name
            || user.user_metadata?.full_name
            || user.email?.split('@')[0]
            || 'Utilisateur';

        const initials = name.charAt(0).toUpperCase();
        const avatarUrl = profile?.avatar_url || localStorage.getItem('rasoa_avatar');

        const nameEl = $('chatMeName');
        const avEl = $('chatMeAvatar');

        if (nameEl) nameEl.textContent = name;

        if (avEl) {
            if (avatarUrl) {
                avEl.style.backgroundImage = `url('${avatarUrl}')`;
                avEl.style.backgroundSize = 'cover';
                avEl.style.backgroundPosition = 'center';
                avEl.textContent = '';
            } else {
                avEl.style.backgroundImage = '';
                avEl.textContent = initials;
            }
        }
    }

    // ============================================================
    // OUVRIR UN SALON (avec skeleton)
    // ============================================================
    async function openChannel(channelId) {
        log('openChannel()', channelId);
        Chat.state.currentChannelId = channelId;
        window.ChatUI.renderSidebar();

        // 🔥 SKELETONS : header + messages
        window.ChatUI.renderHeaderSkeleton();
        window.ChatUI.renderMessagesSkeleton();

        try {
            const messages = await window.ChatSB.fetchMessages(channelId, CFG.MESSAGES_PER_PAGE);
            Chat.state.messages.set(channelId, messages);

            // Rafraîchir le header avec les vraies données
            window.ChatUI.updateHeader();
            // Rafraîchir les messages
            window.ChatUI.renderMessages(channelId);
            window.ChatUI.scrollToBottom(false);

            if (window.ChatRealtime) {
                window.ChatRealtime.markAsRead(channelId);
                window.ChatRealtime.subscribeToChannel(channelId);
            }

            // Fermer la sidebar mobile
            const layout = $('chatLayout');
            if (layout && layout.classList.contains('sidebar-open')) {
                layout.classList.remove('sidebar-open');
            }

        } catch (e) {
            console.error('Erreur chargement messages:', e);
            window.ChatUI.renderMessages(channelId);
        }
    }

    // ============================================================
    // BIND COMPOSER
    // ============================================================
    function bindComposerUI() {
        const input = $('chatInput');
        const sendBtn = $('chatSendBtn');
        const replyClose = $('chatReplyClose');

        if (input && !input.dataset.bound) {
            input.dataset.bound = '1';
            input.addEventListener('input', () => {
                if (window.ChatMessages?.autoResizeInput) window.ChatMessages.autoResizeInput();
                if (window.ChatMessages?.updateSendButton) window.ChatMessages.updateSendButton();
                if (window.ChatRealtime?.broadcastTyping) window.ChatRealtime.broadcastTyping();
            });
            input.addEventListener('keydown', (e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    if (sendBtn && !sendBtn.disabled) sendBtn.click();
                }
            });
        }

        if (sendBtn && !sendBtn.dataset.bound) {
            sendBtn.dataset.bound = '1';
            sendBtn.addEventListener('click', () => {
                const txt = input?.value || '';
                const hasFiles = (window.ChatFiles?.getPendingFiles() || []).length > 0;
                if (!txt.trim() && !hasFiles) return;
                window.ChatMessages.sendMessage(txt);
            });
        }

        if (replyClose && !replyClose.dataset.bound) {
            replyClose.dataset.bound = '1';
            replyClose.addEventListener('click', () => window.ChatMessages.clearReply());
        }

        const attachBtn = $('chatAttachBtn');
        const fileInput = $('chatFileInput');
        if (attachBtn && fileInput && !attachBtn.dataset.bound) {
            attachBtn.dataset.bound = '1';
            attachBtn.addEventListener('click', (e) => {
                e.preventDefault();
                e.stopPropagation();
                fileInput.click();
            });
        }

        if (fileInput && !fileInput.dataset.bound) {
            fileInput.dataset.bound = '1';
            fileInput.addEventListener('change', (e) => {
                if (window.ChatFiles?.handleFilesSelected) {
                    window.ChatFiles.handleFilesSelected(e.target.files);
                }
            });
        }

        const newDmBtn = $('chatNewDmBtn');
        if (newDmBtn && !newDmBtn.dataset.bound) {
            newDmBtn.dataset.bound = '1';
            newDmBtn.addEventListener('click', () => {
                if (window.ChatDM?.openNewDmModal) window.ChatDM.openNewDmModal();
            });
        }

        const callAudioBtn = $('chatCallAudioBtn');
        if (callAudioBtn && !callAudioBtn.dataset.bound) {
            callAudioBtn.dataset.bound = '1';
            callAudioBtn.addEventListener('click', () => {
                if (window.showToast) window.showToast('📞 Appels audio — bientôt disponible', 'info');
            });
        }

        const callVideoBtn = $('chatCallVideoBtn');
        if (callVideoBtn && !callVideoBtn.dataset.bound) {
            callVideoBtn.dataset.bound = '1';
            callVideoBtn.addEventListener('click', () => {
                if (window.showToast) window.showToast('📹 Appels vidéo — bientôt disponible', 'info');
            });
        }

        const searchInput = $('chatSearch');
        if (searchInput && !searchInput.dataset.bound) {
            searchInput.dataset.bound = '1';
            searchInput.addEventListener('input', (e) => {
                const q = e.target.value.toLowerCase().trim();
                document.querySelectorAll('.chat-channel').forEach(el => {
                    const name = (el.querySelector('.chat-channel-name')?.textContent || '').toLowerCase();
                    el.style.display = (!q || name.includes(q)) ? '' : 'none';
                });
            });
        }
    }

    // ============================================================
    // BIND SIDEBAR MOBILE
    // ============================================================
    function bindSidebarUI() {
        const convMenu = $('chatConvMenu');
        const layout = $('chatLayout');
        if (!convMenu || !layout) {
            log('bindSidebarUI — éléments absents, skip');
            return;
        }

        if (!convMenu.dataset.bound) {
            convMenu.dataset.bound = '1';
            convMenu.addEventListener('click', (e) => {
                e.stopPropagation();
                layout.classList.toggle('sidebar-open');
            });
        }

        if (!layout.dataset.clickBound) {
            layout.dataset.clickBound = '1';
            document.addEventListener('click', (e) => {
                if (!layout.classList.contains('sidebar-open')) return;
                if (e.target.closest('.chat-sidebar-module')) return;
                if (e.target.closest('#chatConvMenu')) return;
                layout.classList.remove('sidebar-open');
            }, true);
        }

        if (!document.documentElement.dataset.channelCloseBound) {
            document.documentElement.dataset.channelCloseBound = '1';
            document.addEventListener('click', (e) => {
                if (e.target.closest('.chat-channel')) {
                    setTimeout(() => layout.classList.remove('sidebar-open'), 200);
                }
            });
        }
    }

    // ============================================================
    // EMOJI PICKER (pour réactions uniquement)
    // ============================================================
    function openEmojiPicker(messageId) {
        if (!messageId) return;

        const picker = $('chatEmojiPicker');
        if (!picker) return;

        if (!picker.hidden) { picker.hidden = true; return; }
        picker.innerHTML = '';

        const PICKER_WIDTH = 320;
        const PICKER_HEIGHT = 380;
        const left = (window.innerWidth - PICKER_WIDTH) / 2;
        const top = Math.max(20, (window.innerHeight - PICKER_HEIGHT) / 2);

        picker.style.position = 'fixed';
        picker.style.left = left + 'px';
        picker.style.top = top + 'px';
        picker.style.right = 'auto';
        picker.style.bottom = 'auto';
        picker.style.zIndex = '99999';

        const emojiEl = document.createElement('em-emoji-picker');
        emojiEl.setAttribute('locale', 'fr');
        emojiEl.setAttribute('theme', document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark');
        emojiEl.setAttribute('preview-position', 'none');
        emojiEl.setAttribute('skin-tone-position', 'preview');
        emojiEl.setAttribute('per-line', '8');

        emojiEl.addEventListener('emoji-click', (e) => {
            const emoji = e.detail.unicode;
            if (window.ChatMessages?.react) window.ChatMessages.react(messageId, emoji);
            picker.hidden = true;
        });

        picker.appendChild(emojiEl);
        picker.hidden = false;

        setTimeout(() => {
            document.addEventListener('click', function onClickOutside(ev) {
                if (!picker.contains(ev.target)) {
                    picker.hidden = true;
                    document.removeEventListener('click', onClickOutside);
                }
            });
        }, 50);
    }

    // ============================================================
    // EXPOSER L'API COMPLÈTE
    // ============================================================
    function exposeFullAPI() {
        const Chat = window.Chat;
        Chat.openChannel = openChannel;
        Chat.sendMessage = (t) => window.ChatMessages?.sendMessage(t);
        Chat.react = (id, e) => window.ChatMessages?.react(id, e);
        Chat.editMessage = (id) => window.ChatMessages?.editMessage(id);
        Chat.deleteMessage = (id) => window.ChatMessages?.deleteMessage(id);
        Chat.replyTo = (id) => window.ChatMessages?.replyTo(id);
        Chat.openEmojiPicker = (mid) => openEmojiPicker(mid);
    }

    log('chat-init.js chargé (v11.0 — skeletons + avatars)');
})();
