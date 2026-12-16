// ============================================================
// RASOA EVENTS — CHAT : SHORTCUTS (raccourcis clavier)
// Fichier : js/chat/chat-shortcuts.js
// Version : 1.0
// ============================================================
(function () {
    'use strict';

    const CFG = window.RasoaChatConfig;
    const DEBUG = CFG?.DEBUG !== false;
    const log = (...a) => { if (DEBUG) console.log('[Chat·Keys]', ...a); };

    const State = {
        initialized: false,
        lastGPress: 0,
        gSequence: false,
        sequenceTimeout: null
    };

    // ============================================================
    // HELPERS
    // ============================================================
    function isTypingInInput(e) {
        const target = e.target;
        if (!target) return false;
        const tag = target.tagName;
        return tag === 'INPUT' || tag === 'TEXTAREA' || target.isContentEditable;
    }

    function getChannelList() {
        return (Chat.state?.channels || []).filter(ch => {
            if (!ch.roles_autorises || ch.roles_autorises.length === 0) return true;
            return ch.roles_autorises.includes(Chat.state?.currentRole);
        });
    }

    function getCurrentChannelIndex() {
        const list = getChannelList();
        return list.findIndex(c => c.id === Chat.state?.currentChannelId);
    }

    function focusChatInput() {
        const input = document.getElementById('chatInput');
        if (input) {
            input.focus();
            // Positionner le curseur à la fin
            const len = input.value.length;
            input.setSelectionRange?.(len, len);
        }
    }

    function openSearch() {
        const search = document.getElementById('chatSearch');
        if (search) {
            search.focus();
            search.select?.();
        }
    }

    function closeAllOverlays() {
        // Fermer reply bar
        if (typeof Chat?.clearReply === 'function') Chat.clearReply();

        // Fermer emoji picker
        const picker = document.getElementById('chatEmojiPicker');
        if (picker) picker.hidden = true;

        // Fermer sidebar mobile
        const layout = document.getElementById('chatLayout');
        if (layout) layout.classList.remove('sidebar-open');

        // Fermer menus
        const menu = document.getElementById('userDropdown');
        if (menu && menu.open) menu.close();
    }

    function navigateToChannel(index) {
        const list = getChannelList();
        if (index < 0 || index >= list.length) return;
        const ch = list[index];
        if (ch && typeof Chat?.openChannel === 'function') {
            Chat.openChannel(ch.id);
            log('Navigation →', ch.nom);
        }
    }

    function nextChannel() {
        const list = getChannelList();
        if (list.length === 0) return;
        const cur = getCurrentChannelIndex();
        const next = (cur + 1) % list.length;
        navigateToChannel(next);
    }

    function prevChannel() {
        const list = getChannelList();
        if (list.length === 0) return;
        const cur = getCurrentChannelIndex();
        const prev = (cur - 1 + list.length) % list.length;
        navigateToChannel(prev);
    }

    // ============================================================
    // GESTION DES TOUCHES
    // ============================================================
    function handleKeydown(e) {
        // ESC → toujours actif, même dans un input
        if (e.key === 'Escape') {
            closeAllOverlays();
            const input = document.getElementById('chatInput');
            if (input) input.blur();
            return;
        }

        // Alt + ↑/↓ → navigation salon (actif même dans un input)
        if (e.altKey && e.key === 'ArrowUp') {
            e.preventDefault();
            prevChannel();
            return;
        }
        if (e.altKey && e.key === 'ArrowDown') {
            e.preventDefault();
            nextChannel();
            return;
        }

        // Shift + Enter → nouvelle ligne (ne pas intercepter, géré par le composer)
        // Enter → envoyer (géré par chat-init.js)

        // Les touches ci-dessous sont désactivées dans les inputs
        if (isTypingInInput(e)) return;

        // Ctrl/Cmd + K → recherche globale
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
            e.preventDefault();
            if (typeof window.openCmdPalette === 'function') {
                window.openCmdPalette();
            }
            return;
        }

        // / → focus dans le champ de recherche des salons
        if (e.key === '/') {
            e.preventDefault();
            openSearch();
            return;
        }

        // C → focus dans le composer
        if (e.key.toLowerCase() === 'c') {
            e.preventDefault();
            focusChatInput();
            return;
        }

        // N → nouveau DM
        if (e.key.toLowerCase() === 'n') {
            e.preventDefault();
            if (typeof window.ChatDM?.openNewDmModal === 'function') {
                window.ChatDM.openNewDmModal();
            }
            return;
        }

        // G puis G → remonter tout en haut (raccourci GitHub)
        if (e.key.toLowerCase() === 'g') {
            const now = Date.now();
            if (now - State.lastGPress < 600) {
                e.preventDefault();
                scrollToTop();
                State.lastGPress = 0;
            } else {
                State.lastGPress = now;
            }
            return;
        }

        // G puis B → aller en bas
        if (e.key.toLowerCase() === 'b' && Date.now() - State.lastGPress < 600) {
            e.preventDefault();
            scrollToBottom();
            State.lastGPress = 0;
            return;
        }

        // ↑ → éditer le dernier message envoyé
        if (e.key === 'ArrowUp') {
            const edited = editLastMessage();
            if (edited) e.preventDefault();
            return;
        }
    }

    function scrollToTop() {
        const el = document.getElementById('chatMessages');
        if (el) el.scrollTo({ top: 0, behavior: 'smooth' });
    }

    function scrollToBottom() {
        if (typeof window.ChatUI?.scrollToBottom === 'function') {
            window.ChatUI.scrollToBottom(true);
        } else {
            const el = document.getElementById('chatMessages');
            if (el) el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
        }
    }

    function editLastMessage() {
        const userId = Chat.state?.currentUser?.id;
        const channelId = Chat.state?.currentChannelId;
        if (!userId || !channelId) return false;

        const msgs = Chat.state.messages.get(channelId) || [];
        // Trouver le dernier message de l'utilisateur dans les 5 dernières minutes
        const fiveMinAgo = Date.now() - 5 * 60 * 1000;
        for (let i = msgs.length - 1; i >= 0; i--) {
            const m = msgs[i];
            if (m.user_id !== userId) continue;
            if (new Date(m.created_at).getTime() < fiveMinAgo) break;
            if (typeof window.Chat?.editMessage === 'function') {
                window.Chat.editMessage(m.id);
                return true;
            }
            break;
        }
        return false;
    }

    // ============================================================
    // AIDE / TOUCHE ?  (affiche les raccourcis)
    // ============================================================
    function showShortcutsHelp() {
        if (typeof window.showToast === 'function') {
            window.showToast(
                '⌨️ Alt+↑↓ : salon · C : écrire · / : chercher · N : DM · Ctrl+K : palette',
                'info'
            );
        }
        log('Raccourcis: Alt+↑↓ · C · / · N · Ctrl+K · Esc');
    }

    // ============================================================
    // INIT
    // ============================================================
    function init() {
        if (State.initialized) return;
        State.initialized = true;

        // Écouter au niveau du document (toujours actif)
        document.addEventListener('keydown', handleKeydown, true);

        // Afficher l'aide la première fois
        if (!localStorage.getItem('rasoa:chat:shortcuts-shown')) {
            setTimeout(() => {
                if (typeof window.showToast === 'function' && document.body.dataset.page === 'chat') {
                    window.showToast(
                        '💡 Astuce : Alt+↑↓ pour changer de salon · C pour écrire · Ctrl+K palette',
                        'info'
                    );
                    localStorage.setItem('rasoa:chat:shortcuts-shown', '1');
                }
            }, 3000);
        }

        log('✅ Raccourcis activés');
    }

    // ============================================================
    // API PUBLIQUE
    // ============================================================
    window.ChatShortcuts = {
        init,
        showHelp: showShortcutsHelp,
        nextChannel,
        prevChannel,
        focusInput: focusChatInput,
        openSearch
    };

    // Auto-init
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }

    log('chat-shortcuts.js chargé ✅');
})();