// ============================================================
// RASOA EVENTS — CHAT : CONFIGURATION
// Fichier : js/chat/chat-config.js
// ============================================================
(function () {
    'use strict';

    const CHAT_CONFIG = {
        // ---------- Général ----------
        APP_NAME: 'Rasoa Chat',
        VERSION: '1.0',

        // ---------- Salons par défaut ----------
        DEFAULT_CHANNELS: [
            { slug: 'general',   nom: 'Général',   description: 'Discussions générales',          type: 'public',  roles: ['ADMIN','MANAGER','EMPLOYE'], icon: 'bi-hash',               ordre: 1 },
            { slug: 'cuisine',   nom: 'Cuisine',   description: 'Équipe cuisine & pâtisserie',    type: 'public',  roles: ['ADMIN','MANAGER','EMPLOYE'], icon: 'bi-cup-hot',            ordre: 2 },
            { slug: 'planning',  nom: 'Planning',  description: 'Organisation & planning',        type: 'public',  roles: ['ADMIN','MANAGER','EMPLOYE'], icon: 'bi-calendar3',          ordre: 3 },
            { slug: 'urgences',  nom: 'Urgences',  description: 'Alertes et urgences',            type: 'public',  roles: ['ADMIN','MANAGER','EMPLOYE'], icon: 'bi-exclamation-triangle', ordre: 4 },
            { slug: 'direction', nom: 'Direction', description: 'Espace direction',               type: 'private', roles: ['ADMIN','MANAGER'],           icon: 'bi-shield-lock',        ordre: 5 }
        ],

        // ---------- Limites ----------
        MAX_MESSAGE_LENGTH: 4000,
        MAX_FILE_SIZE: 25 * 1024 * 1024, // 25 Mo
        EDIT_WINDOW_MINUTES: 15,
        MESSAGES_PER_PAGE: 50,
        TYPING_TIMEOUT_MS: 3000,
        PRESENCE_HEARTBEAT_MS: 30000,

        // ---------- Fichiers autorisés ----------
        ALLOWED_FILE_TYPES: [
            'image/*',
            'application/pdf',
            'application/msword',
            'application/vnd.openxmlformats-officedocument.*',
            'application/vnd.ms-excel',
            'application/zip',
            'text/plain',
            'audio/*',
            'video/*'
        ],

        // ---------- Emoji Mart ----------
        EMOJI_MART_OPTIONS: {
            locale: 'fr',
            theme: 'dark',
            previewPosition: 'none',
            skinTonePosition: 'preview',
            perLine: 9,
            categories: ['frequent', 'people', 'nature', 'foods', 'activity', 'places', 'objects', 'symbols', 'flags'],
            set: 'native'
        },

        // ---------- Bucket Storage ----------
        STORAGE_BUCKET: 'chat-files',

        // ---------- Realtime ----------
        REALTIME: {
            messagesChannel: (id) => `chat:messages:${id}`,
            reactionsChannel: (id) => `chat:reactions:${id}`,
            typingChannel: (id) => `chat:typing:${id}`,
            presenceChannel: 'chat:presence',
            sidebarChannel: 'chat:sidebar'
        },

        // ---------- Debug ----------
        DEBUG: true,

        // ---------- Sécurité ----------
        MARKDOWN_ALLOWED_TAGS: ['b','i','em','strong','a','code','pre','br','p','ul','ol','li','blockquote']
    };

    // Exposer globalement
    window.RasoaChatConfig = CHAT_CONFIG;

    // Log
    if (CHAT_CONFIG.DEBUG) {
        console.log('💬 chat-config.js chargé', CHAT_CONFIG.VERSION);
    }
})();
