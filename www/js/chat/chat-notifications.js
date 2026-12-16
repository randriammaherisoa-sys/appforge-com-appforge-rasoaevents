// ============================================================
// RASOA EVENTS — CHAT : NOTIFICATIONS
// Fichier : js/chat/chat-notifications.js
// Version : 1.0 — Notifications temps réel (mentions, DM, messages)
// ============================================================
(function () {
    'use strict';

    const CFG = window.RasoaChatConfig;
    const DEBUG = CFG?.DEBUG !== false;
    const log = (...a) => { if (DEBUG) console.log('[Chat·Notify]', ...a); };
    const warn = (...a) => console.warn('[Chat·Notify]', ...a);

    // ============================================================
    // ÉTAT
    // ============================================================
    const State = {
        initialized: false,
        audioCtx: null,
        lastNotifyTime: 0,
        soundEnabled: true,
        browserEnabled: false
    };

    const MIN_INTERVAL_MS = 1500; // évite le spam de notifications

    // ============================================================
    // HELPERS
    // ============================================================
    function canNotify() {
        const now = Date.now();
        if (now - State.lastNotifyTime < MIN_INTERVAL_MS) return false;
        State.lastNotifyTime = now;
        return true;
    }

    function getCurrentUserId() {
        return Chat.state?.currentUser?.id || null;
    }

    function isMyMessage(msg) {
        return msg?.user_id === getCurrentUserId();
    }

    function isCurrentlyViewingChannel(channelId) {
        return Chat.state?.currentChannelId === channelId;
    }

    function isPageVisible() {
        return !document.hidden && document.visibilityState === 'visible';
    }

    function shouldNotify(msg) {
        if (!msg) return false;
        if (isMyMessage(msg)) return false;

        // Notifier seulement si :
        // - mention OU
        // - message dans un autre salon OU
        // - page non visible
        const mentioned = Array.isArray(msg.mentions) && msg.mentions.includes(getCurrentUserId());
        const otherChannel = !isCurrentlyViewingChannel(msg.channel_id);
        const hidden = !isPageVisible();

        return mentioned || otherChannel || hidden;
    }

    // ============================================================
    // SON DE NOTIFICATION (Web Audio API)
    // ============================================================
    function ensureAudioContext() {
        if (State.audioCtx) return State.audioCtx;
        try {
            const AC = window.AudioContext || window.webkitAudioContext;
            if (!AC) return null;
            State.audioCtx = new AC();
            return State.audioCtx;
        } catch (e) {
            warn('AudioContext indisponible:', e);
            return null;
        }
    }

    function playNotificationSound() {
        if (!State.soundEnabled) return;
        const ctx = ensureAudioContext();
        if (!ctx) return;

        // Reprise si suspendu (iOS)
        if (ctx.state === 'suspended') {
            ctx.resume().catch(() => {});
        }

        try {
            const now = ctx.currentTime;
            // Deux notes courtes (ding-dong)
            const osc1 = ctx.createOscillator();
            const osc2 = ctx.createOscillator();
            const gain = ctx.createGain();

            osc1.type = 'sine';
            osc2.type = 'sine';

            osc1.frequency.setValueAtTime(880, now);         // A5
            osc1.frequency.setValueAtTime(1046.5, now + 0.08); // C6
            osc2.frequency.setValueAtTime(1318.5, now + 0.16); // E6

            gain.gain.setValueAtTime(0.0001, now);
            gain.gain.exponentialRampToValueAtTime(0.09, now + 0.02);
            gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.45);

            osc1.connect(gain);
            osc2.connect(gain);
            gain.connect(ctx.destination);

            osc1.start(now);
            osc2.start(now + 0.08);
            osc1.stop(now + 0.3);
            osc2.stop(now + 0.45);
        } catch (e) {
            warn('playNotificationSound:', e);
        }
    }

    // ============================================================
    // NOTIFICATION NAVIGATEUR (Notification API)
    // ============================================================
    async function requestBrowserPermission() {
        if (!('Notification' in window)) {
            log('Notification API indisponible');
            return false;
        }
        if (Notification.permission === 'granted') {
            State.browserEnabled = true;
            return true;
        }
        if (Notification.permission === 'denied') {
            log('Notifications refusées');
            return false;
        }
        try {
            const permission = await Notification.requestPermission();
            State.browserEnabled = permission === 'granted';
            return State.browserEnabled;
        } catch (e) {
            warn('requestBrowserPermission:', e);
            return false;
        }
    }

    function showBrowserNotification(title, body, tag) {
        if (!State.browserEnabled) return;
        if (!('Notification' in window)) return;
        if (Notification.permission !== 'granted') return;
        if (isPageVisible()) return; // pas besoin si on voit la page

        try {
            const notif = new Notification(title, {
                body: body || '',
                icon: 'https://i.ibb.co/XfGpMHCb/logo3.png',
                badge: 'https://i.ibb.co/XfGpMHCb/logo3.png',
                tag: tag || 'rasoa-chat',
                renotify: true,
                silent: true
            });

            notif.onclick = () => {
                window.focus();
                notif.close();
                // Naviguer vers le salon
                if (tag && tag.startsWith('channel-')) {
                    const channelId = tag.replace('channel-', '');
                    if (typeof Chat?.openChannel === 'function') {
                        Chat.openChannel(channelId);
                    } else {
                        window.location.href = `./chat.html#channel-${channelId}`;
                    }
                }
            };
        } catch (e) {
            warn('showBrowserNotification:', e);
        }
    }

    // ============================================================
    // NOTIFICATION PRINCIPALE
    // ============================================================
    function notifyNewMessage(msg) {
        if (!msg) return;
        if (!shouldNotify(msg)) return;
        if (!canNotify()) return;

        const isMention = Array.isArray(msg.mentions) && msg.mentions.includes(getCurrentUserId());
        const sender = msg.user_nom || 'Quelqu\'un';
        const preview = (msg.content || '').substring(0, 80) + ((msg.content || '').length > 80 ? '…' : '');

        // Son
        playNotificationSound();

        // Notification navigateur
        const title = isMention
            ? `💬 ${sender} vous a mentionné`
            : `💬 Nouveau message de ${sender}`;

        showBrowserNotification(
            title,
            preview,
            `channel-${msg.channel_id}`
        );

        // Toast in-app (seulement si page visible)
        if (isPageVisible() && typeof window.showToast === 'function') {
            // Toast optionnel — à activer si souhaité
            // window.showToast(title, 'info');
        }

        log('🔔 Notification envoyée:', title);
    }

    // ============================================================
    // HOOK SUR LES NOUVEAUX MESSAGES
    // ============================================================
    function patchRealtime() {
        // On monkey-patch la fonction handleNewMessage du module realtime
        if (window.ChatRealtime?.__patchedNotify) return;

        const originalHandle = window.ChatRealtime?.subscribeToChannel;
        if (typeof originalHandle !== 'function') {
            warn('ChatRealtime non disponible — réessai dans 500ms');
            setTimeout(patchRealtime, 500);
            return;
        }

        // Patch par wrapping sur le handler réel
        // (les handlers sont dans la closure du realtime,
        // on ne peut pas les remplacer. On utilise un MutationObserver
        // sur le DOM pour détecter les nouveaux messages.)
        setupDomObserver();
        window.ChatRealtime.__patchedNotify = true;
        log('✅ Patch notification activé');
    }

    // ============================================================
    // OBSERVER LE DOM pour détecter les nouveaux messages
    // (fallback robuste si monkey-patch impossible)
    // ============================================================
    let domObserver = null;
    const seenMessageIds = new Set();

    function setupDomObserver() {
        if (domObserver) return;

        const container = document.getElementById('chatMessages');
        if (!container) {
            setTimeout(setupDomObserver, 500);
            return;
        }

        // Enregistrer les messages déjà présents
        container.querySelectorAll('[data-msg-id]').forEach(el => {
            seenMessageIds.add(el.dataset.msgId);
        });

        domObserver = new MutationObserver((mutations) => {
            mutations.forEach(m => {
                m.addedNodes.forEach(node => {
                    if (node.nodeType !== 1) return;
                    if (node.matches?.('[data-msg-id]')) handleDomMessage(node);
                    node.querySelectorAll?.('[data-msg-id]').forEach(handleDomMessage);
                });
            });
        });

        domObserver.observe(container, { childList: true, subtree: true });
        log('👁️ DOM observer actif');
    }

    function handleDomMessage(el) {
        const msgId = el.dataset.msgId;
        if (!msgId || seenMessageIds.has(msgId)) return;
        seenMessageIds.add(msgId);

        // Ignorer les messages temporaires
        if (msgId.startsWith('temp-')) return;

        const channelId = Chat.state?.currentChannelId;
        const msgs = Chat.state?.messages?.get(channelId) || [];
        const msg = msgs.find(m => m.id === msgId);
        if (msg) notifyNewMessage(msg);
    }

    // ============================================================
    // INIT
    // ============================================================
    async function init() {
        if (State.initialized) return;
        State.initialized = true;

        log('Initialisation...');

        // Charger la préférence son
        try {
            const prefs = JSON.parse(localStorage.getItem('rasoa:prefs') || '{}');
            State.soundEnabled = prefs.chatSound !== false;
        } catch (e) {}

        // Demander la permission navigateur (différée de 3s)
        setTimeout(() => {
            requestBrowserPermission().then(granted => {
                log('Permission navigateur:', granted ? 'accordée' : 'refusée');
            });
        }, 3000);

        // Patcher le realtime
        patchRealtime();

        log('✅ Prêt');
    }

    // ============================================================
    // API PUBLIQUE
    // ============================================================
    window.ChatNotify = {
        init,
        notifyNewMessage,
        playNotificationSound,
        requestBrowserPermission,
        setSoundEnabled: (enabled) => {
            State.soundEnabled = !!enabled;
            try {
                const prefs = JSON.parse(localStorage.getItem('rasoa:prefs') || '{}');
                prefs.chatSound = State.soundEnabled;
                localStorage.setItem('rasoa:prefs', JSON.stringify(prefs));
            } catch (e) {}
        },
        isSoundEnabled: () => State.soundEnabled,
        testSound: () => playNotificationSound()
    };

    // Auto-init quand le DOM est prêt
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => setTimeout(init, 1500));
    } else {
        setTimeout(init, 1500);
    }

    log('chat-notifications.js chargé ✅');
})();