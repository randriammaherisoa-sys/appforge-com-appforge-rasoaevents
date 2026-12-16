// ============================================================
// RASOA EVENTS — CHAT : PRESENCE (online/offline)
// Fichier : js/chat/chat-presence.js
// Version : 2.0 — Utilise les avatars profils
// ============================================================
(function () {
    'use strict';

    const CFG = window.RasoaChatConfig;
    const DEBUG = CFG?.DEBUG !== false;
    const log = (...a) => { if (DEBUG) console.log('[Chat·P]', ...a); };

    let heartbeatTimer = null;

    // ============================================================
    // DÉMARRER LA PRÉSENCE
    // ============================================================
    async function startPresence() {
        const user = Chat.state.currentUser;
        if (!user) return;

        // 🔥 Récupérer le profil réel (nom + avatar depuis Supabase)
        let userName = user.user_metadata?.full_name || user.email?.split('@')[0] || 'Anonyme';
        let avatar = null;

        try {
            const profile = await window.ChatSB.fetchProfile(user.id);
            if (profile) {
                if (profile.full_name) userName = profile.full_name;
                if (profile.avatar_url) avatar = profile.avatar_url;
            }
        } catch (e) {
            log('Erreur fetch profil pour présence:', e.message);
        }

        // Fallback localStorage si pas d'avatar dans Supabase
        if (!avatar) {
            avatar = localStorage.getItem('rasoa_avatar') || null;
        }

        log('Ma présence:', userName, '| avatar:', avatar ? 'oui' : 'non');

        // Enregistrer ma présence
        await window.ChatSB.upsertPresence({
            user_id: user.id,
            user_nom: userName,
            user_avatar: avatar,
            status: 'online',
            last_seen: new Date().toISOString()
        });

        // Charger toutes les présences
        await loadPresences();

        // Heartbeat toutes les 30s
        heartbeatTimer = setInterval(() => {
            window.ChatSB.upsertPresence({
                user_id: user.id,
                status: 'online',
                last_seen: new Date().toISOString()
            }).catch(() => {});
        }, CFG.PRESENCE_HEARTBEAT_MS);

        // Marquer "offline" à la fermeture
        window.addEventListener('beforeunload', stopPresence);
        document.addEventListener('visibilitychange', onVisibilityChange);

        log('✅ Présence démarrée');
    }

    async function stopPresence() {
        if (heartbeatTimer) {
            clearInterval(heartbeatTimer);
            heartbeatTimer = null;
        }

        const user = Chat.state.currentUser;
        if (!user) return;

        try {
            await window.ChatSB.upsertPresence({
                user_id: user.id,
                status: 'offline',
                last_seen: new Date().toISOString()
            });
        } catch (e) {}
    }

    function onVisibilityChange() {
        const user = Chat.state.currentUser;
        if (!user) return;

        const status = document.hidden ? 'away' : 'online';
        window.ChatSB.upsertPresence({
            user_id: user.id,
            status,
            last_seen: new Date().toISOString()
        }).catch(() => {});
    }

    // ============================================================
    // CHARGER TOUTES LES PRÉSENCES
    // ============================================================
    async function loadPresences() {
        try {
            const list = await window.ChatSB.fetchPresences();
            const map = new Map();

            // 🔥 Récupérer les profils manquants en batch
            const userIdsNeedingProfile = list
                .filter(p => !p.user_avatar && p.user_id)
                .map(p => p.user_id);

            let profileMap = new Map();
            if (userIdsNeedingProfile.length > 0) {
                const profiles = await window.ChatSB.fetchProfilesByIds(userIdsNeedingProfile);
                profiles.forEach(pr => {
                    profileMap.set(pr.id, {
                        full_name: pr.full_name,
                        avatar_url: pr.avatar_url
                    });
                });
            }

            list.forEach(p => {
                // Considérer offline si last_seen > 2 min
                const age = Date.now() - new Date(p.last_seen).getTime();
                const status = age > 120000 ? 'offline' : (p.status || 'online');

                // 🔥 Avatar : présence > profil > null
                const profile = profileMap.get(p.user_id);
                const avatar = p.user_avatar || (profile && profile.avatar_url) || null;
                const name = p.user_nom || (profile && profile.full_name) || 'Utilisateur';

                map.set(p.user_id, {
                    user_nom: name,
                    user_avatar: avatar,
                    status,
                    last_seen: p.last_seen
                });
            });

            Chat.state.presence = map;
            log('Présences chargées:', map.size);
        } catch (e) {
            console.warn('Erreur loadPresences:', e);
        }
    }

    // ============================================================
    // SUBSCRIBE REALTIME AUX CHANGEMENTS DE PRÉSENCE
    // ============================================================
    function subscribePresence() {
        const sb = window.supabaseClient;
        if (!sb) return;

        sb.channel('chat:presence:realtime')
            .on('postgres_changes', {
                event: '*',
                schema: 'public',
                table: 'chat_presence'
            }, async (payload) => {
                const p = payload.new;
                if (!p) return;

                const age = Date.now() - new Date(p.last_seen).getTime();
                const status = age > 120000 ? 'offline' : (p.status || 'online');

                // 🔥 Si l'utilisateur n'a pas d'avatar dans la présence,
                // on va le chercher depuis le cache des profils
                let avatar = p.user_avatar;
                if (!avatar && window.Chat.state.profiles) {
                    const cached = window.Chat.state.profiles.get(p.user_id);
                    if (cached && cached.avatar_url) avatar = cached.avatar_url;
                }

                let name = p.user_nom;
                if (!name && window.Chat.state.profiles) {
                    const cached = window.Chat.state.profiles.get(p.user_id);
                    if (cached && cached.full_name) name = cached.full_name;
                }

                Chat.state.presence.set(p.user_id, {
                    user_nom: name || 'Utilisateur',
                    user_avatar: avatar || null,
                    status,
                    last_seen: p.last_seen
                });
            })
            .subscribe();

        log('Subscription présence OK');
    }

    // ============================================================
    // EXPOSITION
    // ============================================================
    window.ChatPresence = {
        startPresence,
        stopPresence,
        loadPresences,
        subscribePresence
    };

    log('chat-presence.js chargé (v2.0 — avatars profils) ✅');
})();