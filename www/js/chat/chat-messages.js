// ============================================================
// RASOA EVENTS — CHAT : MESSAGES
// Fichier : js/chat/chat-messages.js
// Version : 8.0 — Composer hauteur fixe, sans scrollbar
// ============================================================
(function () {
    'use strict';

    const CFG = window.RasoaChatConfig;
    const DEBUG = CFG?.DEBUG !== false;
    const log = (...a) => { if (DEBUG) console.log('[Chat·Msg]', ...a); };
    const $ = (id) => document.getElementById(id);

    // ============================================================
    // ENVOYER UN MESSAGE
    // ============================================================
    async function sendMessage(content) {
        const state = Chat.state;
        const channelId = state.currentChannelId;

        if (!channelId) {
            Chat.toast('Aucun salon sélectionné', 'warning');
            return;
        }

        const text = (content || '').trim();
        const pendingFiles = window.ChatFiles?.getPendingFiles() || [];

        log('sendMessage — text:', !!text, '| files:', pendingFiles.length);

        if (!text && pendingFiles.length === 0) {
            log('Rien à envoyer');
            return;
        }

        if (text.length > CFG.MAX_MESSAGE_LENGTH) {
            Chat.toast(`Message trop long (max ${CFG.MAX_MESSAGE_LENGTH})`, 'error');
            return;
        }

        const user = state.currentUser;
        if (!user) { Chat.toast('Non connecté', 'error'); return; }

        // Récupérer le nom et l'avatar depuis le cache profils
        const profile = state.profiles?.get(user.id);
        const userName = profile?.full_name
            || user.user_metadata?.full_name
            || user.email?.split('@')[0]
            || 'Anonyme';

        const userAvatar = profile?.avatar_url
            || state.presence?.get(user.id)?.user_avatar
            || localStorage.getItem('rasoa_avatar')
            || null;

        log('Avatar utilisateur:', userAvatar ? 'oui' : 'non');

        const replyToId = state.replyingTo?.id || null;
        const filesToUpload = [...pendingFiles];

        // -------- OPTIMISTIC UI --------
        const tempId = 'temp-' + Date.now();
        const tempMsg = {
            id: tempId,
            channel_id: channelId,
            user_id: user.id,
            user_nom: userName,
            user_avatar: userAvatar,
            content: text,
            type: filesToUpload.length > 0 && !text ? 'file' : 'text',
            reply_to: replyToId,
            mentions: extractMentions(text),
            created_at: new Date().toISOString(),
            reactions: [],
            attachments: filesToUpload.map(f => ({
                file_name: f.name,
                file_size: f.size,
                file_type: f.type,
                url: null,
                _pending: true
            })),
            _pending: true
        };

        const channelMsgs = state.messages.get(channelId) || [];
        channelMsgs.push(tempMsg);
        state.messages.set(channelId, channelMsgs);

        window.ChatUI.renderMessages(channelId);
        window.ChatUI.scrollToBottom();

        // Reset UI
        clearReply();
        const input = $('chatInput');
        if (input) {
            input.value = '';
            resetInputHeight();
            updateSendButton();
        }
        if (window.ChatFiles?.clearPendingFiles) {
            window.ChatFiles.clearPendingFiles();
        }

        // ═══════════════════════════════════════════════════════
        // UPLOAD FICHIERS
        // ═══════════════════════════════════════════════════════
        let uploadedAttachments = [];
        if (filesToUpload.length > 0) {
            log('Upload de', filesToUpload.length, 'fichier(s)…');
            try {
                for (const file of filesToUpload) {
                    const result = await window.ChatFiles.uploadFile(file);
                    uploadedAttachments.push(result);
                }
                log('✅ Uploaded:', uploadedAttachments.length);
            } catch (e) {
                console.error('Erreur upload fichiers:', e);
                Chat.toast('❌ Erreur upload fichiers', 'error');
            }
        }

        // ═══════════════════════════════════════════════════════
        // ENVOYER LE MESSAGE
        // ═══════════════════════════════════════════════════════
        try {
            if (!window.supabaseClient) throw new Error('Supabase client non disponible');

            const payload = {
                channel_id: channelId,
                user_id: user.id,
                user_nom: userName,
                user_avatar: userAvatar,
                content: text || (uploadedAttachments.length > 0 ? '📎 Fichier partagé' : ''),
                type: uploadedAttachments.length > 0 && !text ? 'file' : 'text',
                reply_to: replyToId,
                mentions: tempMsg.mentions
            };

            const inserted = await window.ChatSB.insertMessage(payload);

            let dbAttachments = [];
            if (uploadedAttachments.length > 0) {
                try {
                    const rows = uploadedAttachments.map(a => ({
                        message_id: inserted.id,
                        file_name: a.file_name,
                        file_size: a.file_size,
                        file_type: a.file_type,
                        storage_path: a.storage_path,
                        url: a.url
                    }));
                    const { data, error } = await window.supabaseClient
                        .from('chat_attachments')
                        .insert(rows)
                        .select();
                    if (error) throw error;
                    dbAttachments = data || [];
                    log('✅ Attachments DB:', dbAttachments.length);
                } catch (e) {
                    console.error('Erreur insert attachments:', e);
                }
            }

            const msgs = state.messages.get(channelId) || [];
            const idx = msgs.findIndex(m => m.id === tempId);
            if (idx !== -1) {
                msgs[idx] = {
                    ...inserted,
                    reactions: [],
                    attachments: dbAttachments
                };
                state.messages.set(channelId, msgs);
                window.ChatUI.renderMessages(channelId);
            }

            log('✅ Message envoyé:', inserted.id);

            if (tempMsg.mentions.length > 0) {
                await insertMentions(inserted.id, tempMsg.mentions);
            }

        } catch (err) {
            console.error('❌ Erreur envoi message:', err);
            Chat.toast('Erreur d\'envoi : ' + err.message, 'error');

            const msgs = state.messages.get(channelId) || [];
            const filtered = msgs.filter(m => m.id !== tempId);
            state.messages.set(channelId, filtered);
            window.ChatUI.renderMessages(channelId);
        }
    }

    // ============================================================
    // EXTRAIRE LES @mentions
    // ============================================================
    function extractMentions(text) {
        const mentions = [];
        const regex = /@([A-Za-z0-9À-ÿ_-]+)/g;
        let match;
        while ((match = regex.exec(text)) !== null) {
            const name = match[1];
            Chat.state.presence.forEach((info, userId) => {
                if (info.user_nom === name) mentions.push(userId);
            });
        }
        return [...new Set(mentions)];
    }

    async function insertMentions(messageId, userIds) {
        if (!userIds || userIds.length === 0) return;
        try {
            const rows = userIds.map(uid => ({ message_id: messageId, user_id: uid }));
            await window.supabaseClient.from('chat_mentions').insert(rows);
            log('✅ Mentions insérées:', userIds.length);
        } catch (e) {
            console.warn('Erreur insert mentions:', e);
        }
    }

    // ============================================================
    // RÉAGIR
    // ============================================================
    async function react(messageId, emoji) {
        const state = Chat.state;
        const user = state.currentUser;
        if (!user) return;
        const channelId = state.currentChannelId;
        const msgs = state.messages.get(channelId) || [];
        const msg = msgs.find(m => m.id === messageId);
        if (!msg) return;

        const reactions = msg.reactions || [];
        const existing = reactions.find(r => r.user_id === user.id && r.emoji === emoji);

        try {
            if (existing) {
                await window.ChatSB.removeReaction(messageId, user.id, emoji);
                msg.reactions = reactions.filter(r => !(r.user_id === user.id && r.emoji === emoji));
            } else {
                const profile = state.profiles?.get(user.id);
                const userNom = profile?.full_name
                    || user.user_metadata?.full_name
                    || user.email?.split('@')[0]
                    || 'Anonyme';
                const newR = await window.ChatSB.addReaction(messageId, user.id, userNom, emoji);
                msg.reactions = [...reactions, newR];
            }
            window.ChatUI.renderMessages(channelId);
        } catch (e) {
            console.error('Erreur réaction:', e);
        }
    }

    // ============================================================
    // MODIFIER / SUPPRIMER / RÉPONDRE
    // ============================================================
    async function editMessage(messageId) {
        const state = Chat.state;
        const channelId = state.currentChannelId;
        const msgs = state.messages.get(channelId) || [];
        const msg = msgs.find(m => m.id === messageId);
        if (!msg) return;

        const ageMin = (Date.now() - new Date(msg.created_at).getTime()) / 60000;
        if (ageMin > CFG.EDIT_WINDOW_MINUTES && state.currentRole !== 'ADMIN') {
            Chat.toast(`Modification possible pendant ${CFG.EDIT_WINDOW_MINUTES} min`, 'warning');
            return;
        }

        const newText = prompt('Modifier le message :', msg.content);
        if (newText === null) return;
        const trimmed = newText.trim();
        if (!trimmed || trimmed === msg.content) return;

        try {
            const updated = await window.ChatSB.updateMessage(messageId, {
                content: trimmed,
                edited_at: new Date().toISOString()
            });
            msg.content = updated.content;
            msg.edited_at = updated.edited_at;
            window.ChatUI.renderMessages(channelId);
            Chat.toast('✅ Message modifié', 'success');
        } catch (e) {
            console.error('Erreur édition:', e);
            Chat.toast('Erreur modification', 'error');
        }
    }

    async function deleteMessage(messageId) {
        if (!confirm('Supprimer ce message ?')) return;
        const state = Chat.state;
        const channelId = state.currentChannelId;
        try {
            await window.ChatSB.softDeleteMessage(messageId);
            const msgs = state.messages.get(channelId) || [];
            state.messages.set(channelId, msgs.filter(m => m.id !== messageId));
            window.ChatUI.renderMessages(channelId);
            Chat.toast('🗑️ Message supprimé', 'info');
        } catch (e) {
            console.error('Erreur suppression:', e);
        }
    }

    function replyTo(messageId) {
        const state = Chat.state;
        const channelId = state.currentChannelId;
        const msgs = state.messages.get(channelId) || [];
        const msg = msgs.find(m => m.id === messageId);
        if (!msg) return;

        state.replyingTo = msg;
        const bar = $('chatReplyBar');
        const nameEl = $('chatReplyName');
        const previewEl = $('chatReplyPreview');

        if (bar) {
            bar.hidden = false;
            bar.setAttribute('data-active', 'true');
        }
        if (nameEl) nameEl.textContent = window.ChatUI.getNameForUser(msg.user_id, msg.user_nom);
        if (previewEl) previewEl.textContent = (msg.content || '').substring(0, 80);

        const input = $('chatInput');
        if (input) input.focus();
    }

    function clearReply() {
        Chat.state.replyingTo = null;
        const bar = $('chatReplyBar');
        if (bar) {
            bar.hidden = true;
            bar.removeAttribute('data-active');
        }
    }

    // ============================================================
    // INPUT HELPERS
    // ============================================================

    /**
     * Reset la hauteur de l'input à sa valeur par défaut
     * ✅ FIX : force la hauteur fixe 48px sans dépassement
     */
    function resetInputHeight() {
        const input = $('chatInput');
        if (!input) return;
        // Reset propre avec les valeurs du CSS
        input.style.removeProperty('height');
        input.style.removeProperty('min-height');
        input.style.removeProperty('max-height');
        input.style.removeProperty('overflow-y');
        // Force la hauteur fixe
        input.style.setProperty('height', '48px', 'important');
        input.style.setProperty('min-height', '48px', 'important');
        input.style.setProperty('max-height', '48px', 'important');
        input.style.setProperty('overflow-y', 'hidden', 'important');
    }

    /**
     * ✅ FIX : Ne fait PLUS de resize auto
     * L'input garde une hauteur fixe de 48px (comme WhatsApp)
     * Pas de scrollbar, pas de dépassement
     */
    function autoResizeInput() {
        const input = $('chatInput');
        if (!input) return;

        // Hauteur fixe — pas de resize
        input.style.setProperty('height', '48px', 'important');
        input.style.setProperty('min-height', '48px', 'important');
        input.style.setProperty('max-height', '48px', 'important');
        input.style.setProperty('overflow-y', 'hidden', 'important');
        input.style.setProperty('overflow-x', 'hidden', 'important');
        input.style.setProperty('scrollbar-width', 'none', 'important');
        input.style.setProperty('-ms-overflow-style', 'none', 'important');
    }

    function updateSendButton() {
        const input = $('chatInput');
        const btn = $('chatSendBtn');
        if (!input || !btn) return;
        const hasText = input.value.trim().length > 0;
        const hasFiles = (window.ChatFiles?.getPendingFiles() || []).length > 0;
        btn.disabled = !hasText && !hasFiles;
    }

    // ============================================================
    // INIT — Forcer le style de l'input au chargement
    // ============================================================
    function init() {
        // Forcer la hauteur fixe dès que possible
        setTimeout(() => {
            resetInputHeight();
        }, 100);
        setTimeout(() => {
            resetInputHeight();
        }, 500);
        setTimeout(() => {
            resetInputHeight();
        }, 1500);

        // Observer les changements d'attribut style sur l'input
        const input = $('chatInput');
        if (input && !input.dataset.styleLocked) {
            input.dataset.styleLocked = '1';
            const observer = new MutationObserver(() => {
                // Si un style inline est ajouté, on le neutralise
                if (input.style.height && input.style.height !== '48px') {
                    input.style.setProperty('height', '48px', 'important');
                    input.style.setProperty('min-height', '48px', 'important');
                    input.style.setProperty('max-height', '48px', 'important');
                    input.style.setProperty('overflow-y', 'hidden', 'important');
                }
            });
            observer.observe(input, { attributes: true, attributeFilter: ['style'] });
        }
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }

    window.ChatMessages = {
        sendMessage,
        react,
        editMessage,
        deleteMessage,
        replyTo,
        clearReply,
        autoResizeInput,
        resetInputHeight,
        updateSendButton,
        extractMentions
    };

    log('chat-messages.js chargé (v8.0 — input fixe, sans scrollbar) ✅');
        log('chat-messages.js chargé (v8.0 — input fixe, sans scrollbar) ✅');

    // ============================================================
    // 🔥 FORCE COMPOSER STYLES — En JS (spécificité maximale)
    // ============================================================
    function forceComposerStyles() {
        const composer = document.querySelector('.chat-composer');
        const inputRow = document.querySelector('.chat-input-row');
        const input = document.querySelector('.chat-input');
        const attachBtn = document.querySelector('.chat-input-btn');
        const sendBtn = document.querySelector('.chat-send-btn');
        const replyBar = document.querySelector('.chat-reply-bar');
        const attachPreview = document.querySelector('.chat-attachments-preview');

        if (composer) {
            composer.style.setProperty('padding', '8px 16px 8px 16px', 'important');
            composer.style.setProperty('padding-bottom', 'calc(8px + env(safe-area-inset-bottom, 0px))', 'important');
            composer.style.setProperty('gap', '0', 'important');
            composer.style.setProperty('min-height', '0', 'important');
            composer.style.setProperty('height', 'auto', 'important');
            composer.style.setProperty('max-height', 'none', 'important');
            composer.style.setProperty('justify-content', 'flex-end', 'important');
        }

        if (replyBar && replyBar.hidden) {
            replyBar.style.setProperty('display', 'none', 'important');
            replyBar.style.setProperty('height', '0', 'important');
            replyBar.style.setProperty('margin', '0', 'important');
            replyBar.style.setProperty('padding', '0', 'important');
        }

        if (attachPreview && (!attachPreview.children.length || attachPreview.hidden)) {
            attachPreview.style.setProperty('display', 'none', 'important');
            attachPreview.style.setProperty('height', '0', 'important');
            attachPreview.style.setProperty('margin', '0', 'important');
            attachPreview.style.setProperty('padding', '0', 'important');
        }

        if (inputRow) {
            inputRow.style.setProperty('display', 'flex', 'important');
            inputRow.style.setProperty('align-items', 'center', 'important');
            inputRow.style.setProperty('gap', '10px', 'important');
            inputRow.style.setProperty('min-height', '0', 'important');
            inputRow.style.setProperty('height', 'auto', 'important');
            inputRow.style.setProperty('margin', '0', 'important');
            inputRow.style.setProperty('padding', '0', 'important');
        }

        if (input) {
            input.style.setProperty('height', '44px', 'important');
            input.style.setProperty('min-height', '44px', 'important');
            input.style.setProperty('max-height', '120px', 'important');
            input.style.setProperty('padding', '11px 18px', 'important');
            input.style.setProperty('line-height', '22px', 'important');
            input.style.setProperty('font-size', '15px', 'important');
            input.style.setProperty('box-sizing', 'border-box', 'important');
        }

        if (attachBtn) {
            attachBtn.style.setProperty('width', '44px', 'important');
            attachBtn.style.setProperty('height', '44px', 'important');
            attachBtn.style.setProperty('min-width', '44px', 'important');
            attachBtn.style.setProperty('min-height', '44px', 'important');
            attachBtn.style.setProperty('flex', '0 0 44px', 'important');
        }

        if (sendBtn) {
            sendBtn.style.setProperty('width', '44px', 'important');
            sendBtn.style.setProperty('height', '44px', 'important');
            sendBtn.style.setProperty('min-width', '44px', 'important');
            sendBtn.style.setProperty('min-height', '44px', 'important');
            sendBtn.style.setProperty('flex', '0 0 44px', 'important');
        }
    }

    // Appliquer au chargement
    setTimeout(forceComposerStyles, 100);
    setTimeout(forceComposerStyles, 500);
    setTimeout(forceComposerStyles, 1500);

    // Observer les changements
    const composer = document.querySelector('.chat-composer');
    if (composer && !composer.dataset.styleForced) {
        composer.dataset.styleForced = '1';
        const observer = new MutationObserver(() => forceComposerStyles());
        observer.observe(composer, { attributes: true, attributeFilter: ['style', 'class'] });
    }

    // Ré-appliquer quand on clique sur "Répondre" ou envoie un fichier
    document.addEventListener('click', (e) => {
        if (e.target.closest('[onclick*="replyTo"]') ||
            e.target.closest('[onclick*="Chat.replyTo"]')) {
            setTimeout(forceComposerStyles, 50);
        }
    });

})();
})();
