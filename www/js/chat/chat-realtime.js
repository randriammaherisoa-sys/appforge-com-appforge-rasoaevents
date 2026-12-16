// ============================================================
// RASOA EVENTS — CHAT : REALTIME (Supabase)
// Fichier : js/chat/chat-realtime.js
// ============================================================
(function () {
    'use strict';

    const CFG = window.RasoaChatConfig;
    const DEBUG = CFG?.DEBUG !== false;
    const log = (...a) => { if (DEBUG) console.log('[Chat·RT]', ...a); };
    const $ = (id) => document.getElementById(id);

    // ============================================================
    // SUBSCRIPTIONS ACTIVES
    // ============================================================
    const subs = {
        messages: null,
        reactions: null,
        typing: null
    };

    // ============================================================
    // SUBSCRIBE AU SALON ACTUEL
    // ============================================================
    function subscribeToChannel(channelId) {
        const sb = window.supabaseClient;
        if (!sb) return;

        unsubscribeAll();

        log('Abonnement au salon:', channelId);

        // ---------- Messages ----------
        subs.messages = sb
            .channel(CFG.REALTIME.messagesChannel(channelId))
            .on('postgres_changes', {
                event: 'INSERT',
                schema: 'public',
                table: 'chat_messages',
                filter: `channel_id=eq.${channelId}`
            }, handleNewMessage)
            .on('postgres_changes', {
                event: 'UPDATE',
                schema: 'public',
                table: 'chat_messages',
                filter: `channel_id=eq.${channelId}`
            }, handleUpdatedMessage)
            .on('postgres_changes', {
                event: 'DELETE',
                schema: 'public',
                table: 'chat_messages',
                filter: `channel_id=eq.${channelId}`
            }, handleDeletedMessage)
            .subscribe((status) => {
                log('Messages subscription:', status);
            });

        // ---------- Réactions ----------
        subs.reactions = sb
            .channel(CFG.REALTIME.reactionsChannel(channelId))
            .on('postgres_changes', {
                event: '*',
                schema: 'public',
                table: 'chat_reactions'
            }, handleReactionChange)
            .subscribe();

        // ---------- Typing (broadcast) ----------
        subs.typing = sb
            .channel(CFG.REALTIME.typingChannel(channelId))
            .on('broadcast', { event: 'typing' }, handleTypingBroadcast)
            .on('broadcast', { event: 'stop_typing' }, handleStopTypingBroadcast)
            .subscribe();
    }

    function unsubscribeAll() {
        const sb = window.supabaseClient;
        if (!sb) return;

        Object.keys(subs).forEach(key => {
            if (subs[key]) {
                try { sb.removeChannel(subs[key]); } catch (e) {}
                subs[key] = null;
            }
        });

        log('Désabonné de tous les canaux');
    }

    // ============================================================
    // HANDLERS — MESSAGES
    // ============================================================
    function handleNewMessage(payload) {
        const msg = payload.new;
        if (!msg) return;

        const channelId = msg.channel_id;
        const state = Chat.state;

        // Ignorer si c'est notre propre message (déjà affiché en optimistic)
        if (msg.user_id === state.currentUser?.id) {
            log('Ignoré (message propre)');
            return;
        }

        log('📥 Nouveau message reçu:', msg.id);

        const msgs = state.messages.get(channelId) || [];

        // Éviter les doublons
        if (msgs.find(m => m.id === msg.id)) return;

        // Ajouter (sans reactions/attachments pour l'instant)
        msgs.push({ ...msg, reactions: [], attachments: [] });
        state.messages.set(channelId, msgs);

        // Re-render si on est dans ce salon
        if (state.currentChannelId === channelId) {
            window.ChatUI.renderMessages(channelId);

            // Auto-scroll si on est proche du bas
            const el = $('chatMessages');
            if (el) {
                const distFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
                if (distFromBottom < 200) {
                    window.ChatUI.scrollToBottom();
                }
            }

            // Marquer comme lu
            markAsRead(channelId);
        } else {
            // Incrémenter badge non-lu
            const cur = state.unreadCounts.get(channelId) || 0;
            state.unreadCounts.set(channelId, cur + 1);
            window.ChatUI.renderSidebar();
        }

        // Notification navigateur
        if (document.hidden && typeof window.ChatNotify?.notifyNewMessage === 'function') {
            window.ChatNotify.notifyNewMessage(msg);
        }
    }

    function handleUpdatedMessage(payload) {
        const msg = payload.new;
        if (!msg) return;

        const channelId = msg.channel_id;
        const msgs = Chat.state.messages.get(channelId) || [];
        const idx = msgs.findIndex(m => m.id === msg.id);
        if (idx === -1) return;

        // Soft delete ?
        if (msg.deleted_at) {
            msgs.splice(idx, 1);
        } else {
            msgs[idx] = { ...msgs[idx], ...msg };
        }

        Chat.state.messages.set(channelId, msgs);

        if (Chat.state.currentChannelId === channelId) {
            window.ChatUI.renderMessages(channelId);
        }
    }

    function handleDeletedMessage(payload) {
        const msg = payload.old;
        if (!msg) return;

        const channelId = msg.channel_id;
        const msgs = Chat.state.messages.get(channelId) || [];
        Chat.state.messages.set(channelId, msgs.filter(m => m.id !== msg.id));

        if (Chat.state.currentChannelId === channelId) {
            window.ChatUI.renderMessages(channelId);
        }
    }

    // ============================================================
    // HANDLERS — RÉACTIONS
    // ============================================================
    function handleReactionChange(payload) {
        const reaction = payload.new || payload.old;
        if (!reaction) return;

        const msgId = reaction.message_id;
        const channelId = Chat.state.currentChannelId;
        const msgs = Chat.state.messages.get(channelId) || [];
        const msg = msgs.find(m => m.id === msgId);
        if (!msg) return;

        msg.reactions = msg.reactions || [];

        if (payload.eventType === 'INSERT') {
            if (!msg.reactions.find(r => r.id === reaction.id)) {
                msg.reactions.push(reaction);
            }
        } else if (payload.eventType === 'DELETE') {
            msg.reactions = msg.reactions.filter(r => r.id !== reaction.id);
        }

        window.ChatUI.renderMessages(channelId);
    }

    // ============================================================
    // HANDLERS — TYPING
    // ============================================================
    let typingTimeouts = new Map(); // userId -> timeout

    function handleTypingBroadcast(payload) {
        const { userId, userName } = payload.payload || {};
        if (!userId || userId === Chat.state.currentUser?.id) return;

        // Afficher l'indicateur
        const el = $('chatTyping');
        const txt = $('chatTypingText');
        if (!el || !txt) return;

        el.hidden = false;
        txt.textContent = `${userName} est en train d'écrire…`;

        // Timeout : cacher après 3s
        if (typingTimeouts.has(userId)) {
            clearTimeout(typingTimeouts.get(userId));
        }
        typingTimeouts.set(userId, setTimeout(() => {
            el.hidden = true;
            typingTimeouts.delete(userId);
        }, CFG.TYPING_TIMEOUT_MS));
    }

    function handleStopTypingBroadcast(payload) {
        const { userId } = payload.payload || {};
        if (!userId) return;

        if (typingTimeouts.has(userId)) {
            clearTimeout(typingTimeouts.get(userId));
            typingTimeouts.delete(userId);
        }

        if (typingTimeouts.size === 0) {
            const el = $('chatTyping');
            if (el) el.hidden = true;
        }
    }

    // ============================================================
    // ÉMETTRE "EN TRAIN D'ÉCRIRE"
    // ============================================================
    let lastTypingSent = 0;
    function broadcastTyping() {
        const sb = window.supabaseClient;
        if (!sb || !subs.typing) return;

        const now = Date.now();
        if (now - lastTypingSent < 2000) return; // throttle 2s
        lastTypingSent = now;

        const user = Chat.state.currentUser;
        if (!user) return;

        const userName = user.user_metadata?.full_name || user.email?.split('@')[0] || 'Anonyme';

        subs.typing.send({
            type: 'broadcast',
            event: 'typing',
            payload: { userId: user.id, userName }
        }).catch(() => {});
    }

    function broadcastStopTyping() {
        const sb = window.supabaseClient;
        if (!sb || !subs.typing) return;

        const user = Chat.state.currentUser;
        if (!user) return;

        subs.typing.send({
            type: 'broadcast',
            event: 'stop_typing',
            payload: { userId: user.id }
        }).catch(() => {});
    }

    // ============================================================
    // MARQUER COMME LU
    // ============================================================
    async function markAsRead(channelId) {
        const state = Chat.state;
        const user = state.currentUser;
        if (!user) return;

        state.unreadCounts.set(channelId, 0);
        window.ChatUI.renderSidebar();

        try {
            await window.supabaseClient
                .from('chat_members')
                .update({ last_read_at: new Date().toISOString() })
                .eq('channel_id', channelId)
                .eq('user_id', user.id);
        } catch (e) {
            // Silent
        }
    }

    // ============================================================
    // EXPOSITION
    // ============================================================
    window.ChatRealtime = {
        subscribeToChannel,
        unsubscribeAll,
        broadcastTyping,
        broadcastStopTyping,
        markAsRead
    };

    log('chat-realtime.js chargé ✅');
})();
