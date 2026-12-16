// ============================================================
// RASOA EVENTS — CHAT : CORE (API publique)
// Fichier : js/chat/chat-core.js
// ============================================================
(function () {
    'use strict';

    const CFG = window.RasoaChatConfig;
    const DEBUG = CFG?.DEBUG !== false;

    // ============================================================
    // ÉTAT GLOBAL
    // ============================================================
    const State = {
        initialized: false,
        currentUser: null,
        currentRole: null,
        channels: [],
        currentChannelId: null,
        messages: new Map(), // channelId -> [messages]
        members: [],
        presence: new Map(), // userId -> {status, last_seen}
        typing: new Map(), // channelId -> Set(userId)
        attachments: new Map(), // messageId -> [attachments]
        unreadCounts: new Map(), // channelId -> count
        replyingTo: null,
        editingMessage: null,
        subscriptions: new Map(), // channelName -> subscription
        call: null // état appel en cours
    };

    // ============================================================
    // HELPERS
    // ============================================================
    function log(...args) { if (DEBUG) console.log('[Chat]', ...args); }
    function warn(...args) { console.warn('[Chat]', ...args); }
    function error(...args) { console.error('[Chat]', ...args); }

    function toast(msg, type = 'info') {
        if (typeof window.showToast === 'function') return window.showToast(msg, type);
        log(msg);
    }

    // ============================================================
    // API PUBLIQUE
    // ============================================================
    const Chat = {
        // ---------- État exposé ----------
        get state() { return State; },
        get channels() { return State.channels; },
        get currentChannelId() { return State.currentChannelId; },
        get currentChannel() {
            return State.channels.find(c => c.id === State.currentChannelId) || null;
        },

        // ---------- Méthodes remplacer par les autres modules ----------
        // (chargées dynamiquement dans chat-init.js)

        init: async function () {
            throw new Error('Chat.init() — sera défini par chat-init.js');
        },

        openChannel: async function (channelId) {
            throw new Error('Chat.openChannel() — sera défini par chat-ui.js');
        },

        sendMessage: async function (content) {
            throw new Error('Chat.sendMessage() — sera défini par chat-messages.js');
        },

        react: async function (messageId, emoji) {
            throw new Error('Chat.react() — sera défini par chat-messages.js');
        },

        editMessage: async function (id, content) {
            throw new Error('Chat.editMessage() — sera défini par chat-messages.js');
        },

        deleteMessage: async function (id) {
            throw new Error('Chat.deleteMessage() — sera défini par chat-messages.js');
        },

        // ---------- Helpers exposés ----------
        log, warn, error, toast,
        State
    };

    window.Chat = Chat;

    if (DEBUG) console.log('💬 chat-core.js chargé (API exposée)');
})();
