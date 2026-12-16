// ============================================================
// RASOA EVENTS — CHAT : SUPABASE (V3 — profils enrichis)
// Fichier : js/chat/chat-supabase.js
// ============================================================
(function () {
    'use strict';

    const CFG = window.RasoaChatConfig;
    const DEBUG = CFG?.DEBUG !== false;
    const log = (...a) => { if (DEBUG) console.log('[Chat·SB]', ...a); };

    // ============================================================
    // HELPER : client Supabase
    // ============================================================
    async function getClientAsync(maxMs = 5000) {
        const start = Date.now();
        while (Date.now() - start < maxMs) {
            if (window.supabaseClient && window.supabaseClient.auth) {
                return window.supabaseClient;
            }
            await new Promise(r => setTimeout(r, 100));
        }
        throw new Error('Supabase client non initialisé (timeout)');
    }

    // ============================================================
    // PROFILS — récupération pour avatars
    // ============================================================

    /**
     * Récupère un profil par user_id
     * @returns {Promise<{id, full_name, avatar_url, role}|null>}
     */
    async function fetchProfile(userId) {
        if (!userId) return null;
        try {
            const client = await getClientAsync();
            const { data, error } = await client
                .from('profiles')
                .select('id, full_name, avatar_url, role')
                .eq('id', userId)
                .maybeSingle();

            if (error) {
                log('fetchProfile error:', error.message);
                return null;
            }
            return data || null;
        } catch (e) {
            log('fetchProfile exception:', e.message);
            return null;
        }
    }

    /**
     * Récupère plusieurs profils en une requête
     * @param {string[]} userIds
     * @returns {Promise<Object[]>}
     */
    async function fetchProfilesByIds(userIds) {
        if (!Array.isArray(userIds) || userIds.length === 0) return [];
        const unique = [...new Set(userIds.filter(Boolean))];
        if (unique.length === 0) return [];

        try {
            const client = await getClientAsync();
            const { data, error } = await client
                .from('profiles')
                .select('id, full_name, avatar_url, role')
                .in('id', unique);

            if (error) {
                log('fetchProfilesByIds error:', error.message);
                return [];
            }
            return data || [];
        } catch (e) {
            log('fetchProfilesByIds exception:', e.message);
            return [];
        }
    }

    /**
     * Récupère TOUS les profils (pour cache initial)
     */
    async function fetchAllProfiles() {
        try {
            const client = await getClientAsync();
            const { data, error } = await client
                .from('profiles')
                .select('id, full_name, avatar_url, role');

            if (error) {
                log('fetchAllProfiles error:', error.message);
                return [];
            }
            log('✅ Profils chargés:', (data || []).length);
            return data || [];
        } catch (e) {
            log('fetchAllProfiles exception:', e.message);
            return [];
        }
    }

    /**
     * Remplit le cache des profils dans Chat.state
     */
    async function loadProfilesCache() {
        const profiles = await fetchAllProfiles();
        const map = new Map();
        profiles.forEach(p => {
            map.set(p.id, {
                full_name: p.full_name || 'Utilisateur',
                avatar_url: p.avatar_url || null,
                role: p.role || 'EMPLOYE'
            });
        });
        window.Chat.state.profiles = map;
        log('✅ Cache profils initialisé:', map.size);
        return map;
    }

    // ============================================================
    // CHANNELS
    // ============================================================
    async function fetchChannels() {
        log('fetchChannels()');
        const client = await getClientAsync();
        const { data, error } = await client
            .from('chat_channels')
            .select('*')
            .is('archived_at', null)
            .order('ordre', { ascending: true });
        if (error) throw error;
        return data || [];
    }

    async function fetchChannel(channelId) {
        const client = await getClientAsync();
        const { data, error } = await client
            .from('chat_channels')
            .select('*')
            .eq('id', channelId)
            .maybeSingle();
        if (error) throw error;
        return data;
    }

    // ============================================================
    // MESSAGES
    // ============================================================
    async function fetchMessages(channelId, limit = 50) {
        log('fetchMessages()', channelId);
        const client = await getClientAsync();
        const { data, error } = await client
            .from('chat_messages')
            .select(`
                *,
                attachments:chat_attachments(*),
                reactions:chat_reactions(id, user_id, user_nom, emoji)
            `)
            .eq('channel_id', channelId)
            .is('deleted_at', null)
            .order('created_at', { ascending: false })
            .limit(limit);
        if (error) throw error;
        return (data || []).reverse();
    }

    async function insertMessage(payload) {
        log('insertMessage()', payload);
        const client = await getClientAsync();
        const { data, error } = await client
            .from('chat_messages')
            .insert(payload)
            .select()
            .single();
        if (error) throw error;
        return data;
    }

    async function updateMessage(id, patch) {
        const client = await getClientAsync();
        const { data, error } = await client
            .from('chat_messages')
            .update(patch)
            .eq('id', id)
            .select()
            .single();
        if (error) throw error;
        return data;
    }

    async function softDeleteMessage(id) {
        return updateMessage(id, { deleted_at: new Date().toISOString() });
    }

    // ============================================================
    // MEMBERS
    // ============================================================
    async function fetchMembers(channelId) {
        const client = await getClientAsync();
        const { data, error } = await client
            .from('chat_members')
            .select('*')
            .eq('channel_id', channelId);
        if (error) throw error;
        return data || [];
    }

    // ============================================================
    // REACTIONS
    // ============================================================
    async function addReaction(messageId, userId, userNom, emoji) {
        const client = await getClientAsync();
        const { data, error } = await client
            .from('chat_reactions')
            .upsert({
                message_id: messageId,
                user_id: userId,
                user_nom: userNom,
                emoji
            }, { onConflict: 'message_id,user_id,emoji' })
            .select()
            .single();
        if (error) throw error;
        return data;
    }

    async function removeReaction(messageId, userId, emoji) {
        const client = await getClientAsync();
        const { error } = await client
            .from('chat_reactions')
            .delete()
            .eq('message_id', messageId)
            .eq('user_id', userId)
            .eq('emoji', emoji);
        if (error) throw error;
    }

    // ============================================================
    // PRESENCE
    // ============================================================
    async function upsertPresence(payload) {
        try {
            const client = await getClientAsync();
            const { error } = await client
                .from('chat_presence')
                .upsert(payload, { onConflict: 'user_id' });
            if (error) console.warn('presence error', error);
        } catch (e) {
            console.warn('upsertPresence:', e.message);
        }
    }

    async function fetchPresences() {
        const client = await getClientAsync();
        const { data, error } = await client
            .from('chat_presence')
            .select('*');
        if (error) throw error;
        return data || [];
    }

    // ============================================================
    // APPELS
    // ============================================================
    async function createCall(payload) {
        const client = await getClientAsync();
        const { data, error } = await client
            .from('chat_calls')
            .insert(payload)
            .select()
            .single();
        if (error) throw error;
        return data;
    }

    async function updateCall(id, patch) {
        const client = await getClientAsync();
        const { data, error } = await client
            .from('chat_calls')
            .update(patch)
            .eq('id', id)
            .select()
            .single();
        if (error) throw error;
        return data;
    }

    // ============================================================
    // EXPOSITION
    // ============================================================
    window.ChatSB = {
        fetchProfile,
        fetchProfilesByIds,
        fetchAllProfiles,
        loadProfilesCache,
        fetchChannels,
        fetchChannel,
        fetchMessages,
        insertMessage,
        updateMessage,
        softDeleteMessage,
        fetchMembers,
        addReaction,
        removeReaction,
        upsertPresence,
        fetchPresences,
        createCall,
        updateCall
    };

    log('chat-supabase.js chargé (v3.0 — profils enrichis) ✅');
})();