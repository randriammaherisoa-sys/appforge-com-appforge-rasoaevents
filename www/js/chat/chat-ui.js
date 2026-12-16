// ============================================================
// RASOA EVENTS — CHAT : UI (rendu) V12
// Fichier : js/chat/chat-ui.js
// Version : 12.0 — Fix bugs visuels + init propre
//  - Suppression des marques vertes derrière les bulles
//  - Barre "Répondre à" cachée par défaut
//  - Placeholder sur une seule ligne
//  - Pas de focus automatique
// ============================================================
(function () {
    'use strict';

    const CFG = window.RasoaChatConfig;
    const DEBUG = CFG?.DEBUG !== false;
    const log = (...a) => { if (DEBUG) console.log('[Chat·UI]', ...a); };
    const $ = (id) => document.getElementById(id);

    function esc(s) {
        if (s == null) return '';
        return String(s).replace(/[&<>"']/g, m => ({
            '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
        })[m]);
    }

    // ============================================================
    // 🎯 FIXES CRITIQUES — Injection CSS + Init propre
    // ============================================================
    function applyCriticalFixes() {
        // -------- 1. Injection CSS : corrections visuelles --------
        if (!document.getElementById('chat-ui-critical-fixes')) {
            const fixCSS = document.createElement('style');
            fixCSS.id = 'chat-ui-critical-fixes';
            fixCSS.textContent = `
                /* ========== FIX 1 : Tails/queues vertes intruses ========== */
                html body .chat-message-content::before,
                html body .chat-message-content::after,
                html body .chat-message.mine .chat-message-content::before,
                html body .chat-message.mine .chat-message-content::after,
                html body .chat-message:not(.mine) .chat-message-content::before,
                html body .chat-message:not(.mine) .chat-message-content::after {
                    content: none !important;
                    display: none !important;
                    background: transparent !important;
                    background-image: none !important;
                    border: none !important;
                    clip-path: none !important;
                    width: 0 !important;
                    height: 0 !important;
                }

                /* ========== FIX 2 : Barre "Répondre à" cachée par défaut ========== */
                html body .chat-reply-bar:not([data-active="true"]) {
                    display: none !important;
                    visibility: hidden !important;
                    height: 0 !important;
                    overflow: hidden !important;
                    margin: 0 !important;
                    padding: 0 !important;
                }

                /* ========== FIX 3 : Placeholder sur 1 ligne ========== */
                html body .chat-input {
                    min-height: 48px !important;
                    height: 48px !important;
                    padding: 13px 20px !important;
                    line-height: 22px !important;
                    box-sizing: border-box !important;
                }
                html body .chat-input::placeholder {
                    white-space: nowrap !important;
                    overflow: hidden !important;
                    text-overflow: ellipsis !important;
                    line-height: 22px !important;
                    font-size: 15px !important;
                    color: var(--wa-text-faint, #667781) !important;
                    -webkit-text-fill-color: var(--wa-text-faint, #667781) !important;
                }

                /* ========== FIX 4 : Ticks WhatsApp bleu correct ========== */
                html body .chat-message.mine .wa-tick {
                    color: rgba(233, 237, 239, 0.6) !important;
                    font-size: 13px !important;
                    letter-spacing: -2px !important;
                }
                html body .chat-message.mine .wa-tick.read {
                    color: #53bdeb !important;
                }

                /* ========== FIX 5 : Position du wa-meta correcte ========== */
                html body .chat-message.mine .chat-message-content {
                    position: relative !important;
                }
                html body .chat-message.mine .chat-message-content .wa-meta {
                    position: absolute !important;
                    bottom: 4px !important;
                    right: 8px !important;
                    display: inline-flex !important;
                    align-items: center !important;
                    gap: 2px !important;
                    font-size: 11px !important;
                    line-height: 1 !important;
                    white-space: nowrap !important;
                    pointer-events: none !important;
                }
            `;
            document.head.appendChild(fixCSS);
        }

        // -------- 2. Cacher la barre de réponse --------
        const replyBar = $('chatReplyBar');
        if (replyBar && replyBar.getAttribute('data-active') !== 'true') {
            replyBar.hidden = true;
        }

        // -------- 3. Retirer le focus automatique du input --------
        const input = $('chatInput');
        if (input && document.activeElement === input) {
            input.blur();
        }
    }

    // ============================================================
    // 🔥 HELPER : avatar
    // ============================================================
    function getAvatarForUser(userId, fallbackAvatar) {
        if (fallbackAvatar) return fallbackAvatar;
        const presence = Chat.state.presence?.get(userId);
        if (presence?.user_avatar) return presence.user_avatar;
        const profile = Chat.state.profiles?.get(userId);
        if (profile?.avatar_url) return profile.avatar_url;
        return null;
    }

    function getNameForUser(userId, fallbackName) {
        if (fallbackName) return fallbackName;
        const presence = Chat.state.presence?.get(userId);
        if (presence?.user_nom) return presence.user_nom;
        const profile = Chat.state.profiles?.get(userId);
        if (profile?.full_name) return profile.full_name;
        return 'Utilisateur';
    }

    // ============================================================
    // 🔥 SKELETONS
    // ============================================================
    function renderMessagesSkeleton() {
        const container = $('chatMessages');
        if (!container) return;
        container.innerHTML = `
            <div class="chat-skeleton">
                <div class="chat-skeleton-item">
                    <div class="chat-skeleton-avatar"></div>
                    <div class="chat-skeleton-bubble medium"></div>
                </div>
                <div class="chat-skeleton-item right">
                    <div class="chat-skeleton-avatar"></div>
                    <div class="chat-skeleton-bubble large"></div>
                </div>
                <div class="chat-skeleton-item">
                    <div class="chat-skeleton-avatar"></div>
                    <div class="chat-skeleton-bubble small"></div>
                </div>
                <div class="chat-skeleton-item right">
                    <div class="chat-skeleton-avatar"></div>
                    <div class="chat-skeleton-bubble medium"></div>
                </div>
            </div>
        `;
    }

    function renderSidebarSkeleton() {
        const publics = $('chatChannelsPublic');
        const privates = $('chatChannelsPrivate');
        const dms = $('chatChannelsDm');
        const skeletonHTML = `
            <div class="chat-sidebar-skeleton">
                <div class="chat-sidebar-skeleton-item">
                    <div class="chat-sidebar-skeleton-icon"></div>
                    <div class="chat-sidebar-skeleton-body">
                        <div class="chat-sidebar-skeleton-line long"></div>
                        <div class="chat-sidebar-skeleton-line short"></div>
                    </div>
                </div>
                <div class="chat-sidebar-skeleton-item">
                    <div class="chat-sidebar-skeleton-icon"></div>
                    <div class="chat-sidebar-skeleton-body">
                        <div class="chat-sidebar-skeleton-line long"></div>
                        <div class="chat-sidebar-skeleton-line short"></div>
                    </div>
                </div>
            </div>
        `;
        if (publics) publics.innerHTML = skeletonHTML;
        if (privates) privates.innerHTML = '';
        if (dms) dms.innerHTML = '';
    }

    function renderHeaderSkeleton() {
        const titleEl = $('chatHeaderTitle');
        const subEl = $('chatHeaderSub');
        const avatarEl = $('chatHeaderAvatar');
        if (titleEl) titleEl.textContent = 'Chargement…';
        if (subEl) subEl.textContent = '';
        if (avatarEl) {
            avatarEl.style.backgroundImage = '';
            avatarEl.innerHTML = '<i class="bi bi-hash"></i>';
        }
    }

    // ============================================================
    // SIDEBAR
    // ============================================================
    function renderSidebar() {
        const state = Chat.state;
        const channels = state.channels || [];
        const publics = channels.filter(c => c.type === 'public');
        const privates = channels.filter(c => c.type === 'private');
        const dms = channels.filter(c => c.type === 'dm');

        renderChannelList('chatChannelsPublic', publics);
        renderChannelList('chatChannelsPrivate', privates);
        renderChannelList('chatChannelsDm', dms);
    }

    function renderChannelList(containerId, list) {
        const el = $(containerId);
        if (!el) return;

        if (!list || list.length === 0) {
            el.innerHTML = '<div style="padding:8px 16px;font-size:12px;color:var(--wa-text-mid);font-style:italic;">Aucun</div>';
            return;
        }

        el.innerHTML = list.map(ch => {
            const isActive = ch.id === Chat.state.currentChannelId;
            const unread = Chat.state.unreadCounts.get(ch.id) || 0;

            let iconHtml = '';
            if (ch.type === 'dm') {
                const dmUserId = ch.other_user_id || ch.user_id || null;
                const avatarUrl = dmUserId ? getAvatarForUser(dmUserId) : null;
                const initials = (ch.nom || 'U').charAt(0).toUpperCase();

                if (avatarUrl) {
                    iconHtml = `<div class="chat-channel-icon" style="background-image:url('${esc(avatarUrl)}');background-size:cover;background-position:center;"></div>`;
                } else {
                    iconHtml = `<div class="chat-channel-icon">${esc(initials)}</div>`;
                }
            } else if (ch.type === 'private') {
                iconHtml = `<div class="chat-channel-icon hash"><i class="bi bi-lock-fill"></i></div>`;
            } else {
                iconHtml = `<div class="chat-channel-icon hash"><i class="bi bi-hash"></i></div>`;
            }

            const msgs = Chat.state.messages.get(ch.id) || [];
            const lastMsg = msgs[msgs.length - 1];
            let preview = ch.description || 'Nouveau salon';
            if (lastMsg) {
                const sender = lastMsg.user_id === Chat.state.currentUser?.id ? 'Vous : ' : '';
                const hasAttachments = lastMsg.attachments && lastMsg.attachments.length > 0;
                if (hasAttachments && (!lastMsg.content || lastMsg.content === '📎 Fichier partagé')) {
                    preview = sender + '📎 Média';
                } else {
                    preview = sender + (lastMsg.content || '').substring(0, 60);
                }
            }

            let timeStr = '';
            if (lastMsg?.created_at) {
                const d = new Date(lastMsg.created_at);
                const now = new Date();
                const diff = now - d;
                if (diff < 86400000) {
                    timeStr = d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
                } else if (diff < 604800000) {
                    timeStr = d.toLocaleDateString('fr-FR', { weekday: 'short' });
                } else {
                    timeStr = d.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' });
                }
            }

            return `
                <div class="chat-channel${isActive ? ' active' : ''}" data-channel-id="${ch.id}" onclick="Chat.openChannel('${ch.id}')">
                    ${iconHtml}
                    <div class="chat-channel-body">
                        <div class="chat-channel-name">${esc(ch.nom)}</div>
                        <div class="chat-channel-preview">${esc(preview)}</div>
                    </div>
                    <div class="chat-channel-meta">
                        ${timeStr ? `<span class="chat-channel-time">${timeStr}</span>` : ''}
                        ${unread > 0 ? `<span class="chat-channel-badge">${unread > 99 ? '99+' : unread}</span>` : ''}
                    </div>
                </div>
            `;
        }).join('');
    }

    // ============================================================
    // HEADER
    // ============================================================
    function updateHeader() {
        const ch = Chat.currentChannel;
        if (!ch) return;

        const titleEl = $('chatHeaderTitle');
        const subEl = $('chatHeaderSub');
        const avatarEl = $('chatHeaderAvatar');

        if (titleEl) titleEl.textContent = ch.nom;
        if (subEl) subEl.textContent = ch.description || 'en ligne';

        if (avatarEl) {
            if (ch.type === 'dm') {
                const dmUserId = ch.other_user_id || ch.user_id || null;
                const avatarUrl = dmUserId ? getAvatarForUser(dmUserId) : null;
                const initials = (ch.nom || 'U').charAt(0).toUpperCase();

                if (avatarUrl) {
                    avatarEl.style.backgroundImage = `url('${avatarUrl}')`;
                    avatarEl.style.backgroundSize = 'cover';
                    avatarEl.style.backgroundPosition = 'center';
                    avatarEl.innerHTML = '';
                } else {
                    avatarEl.style.backgroundImage = '';
                    avatarEl.textContent = initials;
                }
            } else if (ch.type === 'private') {
                avatarEl.style.backgroundImage = '';
                avatarEl.innerHTML = '<i class="bi bi-lock-fill"></i>';
            } else {
                avatarEl.style.backgroundImage = '';
                avatarEl.innerHTML = '<i class="bi bi-hash"></i>';
            }
        }
    }

    // ============================================================
    // MESSAGES
    // ============================================================
    function renderMessages(channelId) {
        const container = $('chatMessages');
        if (!container) return;

        const messages = Chat.state.messages.get(channelId) || [];
        container.innerHTML = '';

        if (messages.length === 0) {
            container.innerHTML = `
                <div class="chat-empty" id="chatEmpty">
                    <div class="chat-empty-icon"><i class="bi bi-chat-dots-fill"></i></div>
                    <h3>Aucun message</h3>
                    <p>Soyez le premier à écrire dans ce salon</p>
                </div>
            `;
            applyCriticalFixes();
            return;
        }

        let html = '';
        let lastDate = null;
        let lastUser = null;
        let lastTime = null;
        const currentUserId = Chat.state.currentUser?.id;

        messages.forEach((msg) => {
            const msgDate = new Date(msg.created_at);
            const dateKey = msgDate.toDateString();
            if (dateKey !== lastDate) {
                html += renderDateSeparator(msgDate);
                lastDate = dateKey;
                lastUser = null;
                lastTime = null;
            }
            const grouped = lastUser === msg.user_id && lastTime && (msgDate - lastTime < 5 * 60 * 1000);
            const isMine = msg.user_id === currentUserId;
            html += renderMessage(msg, grouped, isMine);
            lastUser = msg.user_id;
            lastTime = msgDate;
        });

        container.innerHTML = html;

        // ✅ Appliquer les fixes après le rendu
        applyCriticalFixes();

        // ✅ Scroll en bas garanti
        forceScrollBottom(container);
    }

    function forceScrollBottom(container) {
        if (!container) return;

        container.scrollTop = container.scrollHeight;

        const delays = [0, 30, 80, 150, 300, 500, 800, 1200];
        delays.forEach(ms => {
            setTimeout(() => {
                container.scrollTop = container.scrollHeight;
            }, ms);
        });

        if (container._chatScrollObserver) {
            container._chatScrollObserver.disconnect();
        }

        const observer = new MutationObserver(() => {
            const isNearBottom = (container.scrollHeight - container.scrollTop - container.clientHeight) < 200;
            if (isNearBottom) {
                container.scrollTop = container.scrollHeight;
            }
        });

        observer.observe(container, {
            childList: true,
            subtree: true,
            attributes: true,
            attributeFilter: ['src', 'style', 'class']
        });

        container._chatScrollObserver = observer;

        setTimeout(() => {
            if (container._chatScrollObserver) {
                container._chatScrollObserver.disconnect();
                container._chatScrollObserver = null;
            }
        }, 3000);
    }

    function renderDateSeparator(date) {
        const today = new Date();
        const yesterday = new Date(today);
        yesterday.setDate(yesterday.getDate() - 1);

        let label;
        if (date.toDateString() === today.toDateString()) label = "Aujourd'hui";
        else if (date.toDateString() === yesterday.toDateString()) label = 'Hier';
        else label = date.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });

        label = label.charAt(0).toUpperCase() + label.slice(1);

        return `<div class="chat-date-separator"><span>${esc(label)}</span></div>`;
    }

    function renderMessage(msg, grouped, isMine) {
        if (msg.type === 'system') {
            return `<div class="chat-message system" data-msg-id="${msg.id}">
                <div class="chat-message-body">
                    <div class="chat-message-content">${esc(msg.content)}</div>
                </div>
            </div>`;
        }

        const avatarUrl = getAvatarForUser(msg.user_id, msg.user_avatar);
        const userName = getNameForUser(msg.user_id, msg.user_nom);
        const initials = (userName || 'U').charAt(0).toUpperCase();

        const time = new Date(msg.created_at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
        const edited = msg.edited_at ? '<span class="chat-message-edited">(modifié)</span>' : '';
        const reactionsHtml = renderReactions(msg);
        const attachmentsHtml = renderAttachments(msg.attachments);

        // Avatar
        let avatarStyle = '';
        let avatarContent = initials;

        if (avatarUrl) {
            avatarStyle = `background-image:url('${esc(avatarUrl)}') !important;background-size:cover !important;background-position:center !important;background-repeat:no-repeat !important;`;
            avatarContent = '';
        }

        const isRead = msg.read_at != null;
        const ticksHtml = isMine
            ? `<span class="wa-tick${isRead ? ' read' : ''}">✓✓</span>`
            : '';

        const inlineMeta = isMine
            ? `<span class="wa-meta">${time}${ticksHtml}</span>`
            : '';

        const showHeader = !isMine && !grouped;

        const hasAttachments = msg.attachments && msg.attachments.length > 0;
        const contentText = (msg.content || '').trim();
        const genericTexts = ['📎 Fichier partagé', '📎 Fichier joint', 'Fichier partagé', 'Fichier joint', '📎', ''];
        const isGenericText = genericTexts.includes(contentText);
        const hideBubble = hasAttachments && isGenericText;

        let contentHtml = '';
        if (!hideBubble) {
            if (contentText) {
                contentHtml = `<div class="chat-message-content">${renderMarkdown(msg.content)}${inlineMeta}</div>`;
            } else if (isMine) {
                contentHtml = `<div class="chat-message-content">${inlineMeta}</div>`;
            } else {
                contentHtml = `<div class="chat-message-content"></div>`;
            }
        }

        const standaloneMeta = (hideBubble && isMine)
            ? `<span class="wa-meta-standalone">${time}${ticksHtml}</span>`
            : '';

        return `
            <div class="chat-message${grouped ? ' grouped' : ''}${isMine ? ' mine' : ''}${hideBubble ? ' media-only' : ''}" data-msg-id="${msg.id}">
                <div class="chat-message-avatar" style="${avatarStyle}">${avatarContent}</div>
                <div class="chat-message-body">
                    ${showHeader ? `
                        <div class="chat-message-header">
                            <span class="chat-message-author">${esc(userName)}</span>
                        </div>
                    ` : ''}
                    ${contentHtml}
                    ${attachmentsHtml}
                    ${standaloneMeta}
                    ${reactionsHtml}
                    ${!isMine ? `<span class="chat-message-time">${time}${edited ? ' ' + edited : ''}</span>` : ''}
                </div>
                <div class="chat-message-actions">
                    <button class="chat-message-action" title="Réagir" onclick="Chat.openEmojiPicker('${msg.id}')"><i class="bi bi-emoji-smile"></i></button>
                    <button class="chat-message-action" title="Répondre" onclick="Chat.replyTo('${msg.id}')"><i class="bi bi-reply-fill"></i></button>
                    ${isMine ? `
                        <button class="chat-message-action" title="Modifier" onclick="Chat.editMessage('${msg.id}')"><i class="bi bi-pencil-fill"></i></button>
                        <button class="chat-message-action" title="Supprimer" onclick="Chat.deleteMessage('${msg.id}')"><i class="bi bi-trash-fill"></i></button>
                    ` : ''}
                </div>
            </div>
        `;
    }

    function renderAttachments(attachments) {
        if (!attachments || attachments.length === 0) return '';
        if (window.ChatFiles?.renderMessageAttachments) {
            return window.ChatFiles.renderMessageAttachments(attachments);
        }
        return '';
    }

    function renderReactions(msg) {
        const reactions = msg.reactions || [];
        if (reactions.length === 0) return '';

        const groupedReactions = {};
        reactions.forEach(r => {
            if (!groupedReactions[r.emoji]) groupedReactions[r.emoji] = { count: 0, mine: false, users: [] };
            groupedReactions[r.emoji].count++;
            groupedReactions[r.emoji].users.push(r.user_nom);
            if (r.user_id === Chat.state.currentUser?.id) groupedReactions[r.emoji].mine = true;
        });

        const html = Object.entries(groupedReactions).map(([emoji, info]) => `
            <div class="chat-reaction${info.mine ? ' mine' : ''}" onclick="Chat.react('${msg.id}', '${emoji}')" title="${esc(info.users.join(', '))}">
                <span>${emoji}</span>
                <span class="chat-reaction-count">${info.count}</span>
            </div>
        `).join('');

        return `<div class="chat-message-reactions">${html}</div>`;
    }

    function renderMarkdown(text) {
        if (!text) return '';
        if (typeof marked === 'undefined') return esc(text);

        try {
            const raw = marked.parse(text, { breaks: true, gfm: true });
            const clean = typeof DOMPurify !== 'undefined'
                ? DOMPurify.sanitize(raw, { ALLOWED_TAGS: CFG.MARKDOWN_ALLOWED_TAGS.concat(['span']) })
                : raw;

            return clean.replace(/@([A-Za-z0-9À-ÿ_-]+)/g, '<span class="chat-mention">@$1</span>');
        } catch (e) {
            return esc(text);
        }
    }

    function scrollToBottom(smooth = true) {
        const el = $('chatMessages');
        if (!el) return;
        el.scrollTo({ top: el.scrollHeight, behavior: smooth ? 'smooth' : 'auto' });
    }

    // ============================================================
    // INIT — Appliquer les fixes au chargement
    // ============================================================
    function init() {
        // Appliquer les fixes dès que possible
        applyCriticalFixes();

        // Réessayer après un court délai (pour les éléments injectés)
        setTimeout(applyCriticalFixes, 200);
        setTimeout(applyCriticalFixes, 800);
        setTimeout(applyCriticalFixes, 2000);

        // Observer les changements du DOM pour ré-appliquer
        if (!window.__chatUIFixesObserver) {
            window.__chatUIFixesObserver = true;
            const observer = new MutationObserver(() => {
                const replyBar = document.getElementById('chatReplyBar');
                if (replyBar && replyBar.getAttribute('data-active') !== 'true') {
                    replyBar.hidden = true;
                }
            });
            observer.observe(document.body, { childList: true, subtree: true });
        }
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }

    // ============================================================
    // EXPOSITION
    // ============================================================
    window.ChatUI = {
        renderSidebar,
        renderMessages,
        renderMessage,
        updateHeader,
        scrollToBottom,
        esc,
        getAvatarForUser,
        getNameForUser,
        renderMessagesSkeleton,
        renderSidebarSkeleton,
        renderHeaderSkeleton,
        applyCriticalFixes
    };

    log('chat-ui.js chargé (v12.0 — fixes critiques)');
})();
