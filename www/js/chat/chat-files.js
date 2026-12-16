// ============================================================
// RASOA EVENTS — CHAT : FILES (upload + affichage)
// Fichier : js/chat/chat-files.js
// Version : 5.0 — Images cliquables + download réel
// ============================================================
(function () {
    'use strict';

    const CFG = window.RasoaChatConfig;
    const DEBUG = CFG?.DEBUG !== false;
    const log = (...a) => { if (DEBUG) console.log('[Chat·Files]', ...a); };
    const warn = (...a) => console.warn('[Chat·Files]', ...a);
    const $ = (id) => document.getElementById(id);

    const BUCKET = 'chat-files';
    const MAX_SIZE = 25 * 1024 * 1024;

    let pendingFiles = [];

    // ============================================================
    // HELPERS
    // ============================================================
    function formatSize(bytes) {
        if (!bytes) return '0 o';
        if (bytes < 1024) return bytes + ' o';
        if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' Ko';
        return (bytes / (1024 * 1024)).toFixed(1) + ' Mo';
    }

    function fileIcon(mime) {
        if (!mime) return 'bi-file-earmark';
        if (mime.startsWith('image/')) return 'bi-file-earmark-image';
        if (mime.startsWith('video/')) return 'bi-file-earmark-play';
        if (mime.startsWith('audio/')) return 'bi-file-earmark-music';
        if (mime === 'application/pdf') return 'bi-file-earmark-pdf';
        if (mime.includes('word')) return 'bi-file-earmark-word';
        if (mime.includes('excel') || mime.includes('spreadsheet')) return 'bi-file-earmark-excel';
        if (mime.includes('zip')) return 'bi-file-earmark-zip';
        return 'bi-file-earmark';
    }

    function escapeHtml(s) {
        if (s == null) return '';
        return String(s).replace(/[&<>"']/g, m => ({
            '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
        })[m]);
    }

    function escapeAttr(s) {
        if (s == null) return '';
        return String(s).replace(/[&<>"']/g, m => ({
            '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
        })[m]);
    }

    // ============================================================
    // OUVRIR LE SÉLECTEUR
    // ============================================================
    function openFilePicker() {
        const input = $('chatFileInput');
        if (!input) { warn('chatFileInput introuvable'); return; }
        input.value = '';
        input.click();
    }

    // ============================================================
    // AJOUTER DES FICHIERS
    // ============================================================
    function handleFilesSelected(files) {
        if (!files || files.length === 0) return;

        log('Fichiers sélectionnés:', files.length);

        Array.from(files).forEach(file => {
            if (file.size > MAX_SIZE) {
                Chat.toast(`❌ ${file.name} trop gros (max 25 Mo)`, 'error');
                return;
            }
            pendingFiles.push(file);
        });

        renderAttachmentsPreview();
    }

    // ============================================================
    // APERÇU DES PIÈCES JOINTES (avant envoi)
    // ============================================================
    function renderAttachmentsPreview() {
        const container = $('chatAttachmentsPreview');
        if (!container) return;

        if (pendingFiles.length === 0) {
            container.hidden = true;
            container.innerHTML = '';
            updateSendButtonState();
            return;
        }

        container.hidden = false;
        container.innerHTML = pendingFiles.map((file, idx) => {
            const icon = fileIcon(file.type);
            const isImage = file.type && file.type.startsWith('image/');
            let preview = '';

            if (isImage) {
                const url = URL.createObjectURL(file);
                preview = `<img src="${url}" alt="${escapeAttr(file.name)}" class="chat-attach-thumb">`;
            } else {
                preview = `<i class="bi ${icon}"></i>`;
            }

            return `
                <div class="chat-attach-item" data-idx="${idx}">
                    <div class="chat-attach-preview">
                        ${preview}
                    </div>
                    <div class="chat-attach-info">
                        <span class="chat-attach-name" title="${escapeAttr(file.name)}">${escapeHtml(file.name)}</span>
                        <span class="chat-attach-size">${formatSize(file.size)}</span>
                    </div>
                    <button type="button" class="chat-attach-remove" onclick="event.stopPropagation();ChatFiles.removeFile(${idx})" title="Retirer">
                        <i class="bi bi-x-lg"></i>
                    </button>
                </div>
            `;
        }).join('');

        updateSendButtonState();
    }

    function updateSendButtonState() {
        const sendBtn = $('chatSendBtn');
        const input = $('chatInput');
        if (!sendBtn) return;
        const hasText = input && input.value.trim().length > 0;
        const hasFiles = pendingFiles.length > 0;
        sendBtn.disabled = !hasText && !hasFiles;
    }

    function removeFile(idx) {
        if (idx < 0 || idx >= pendingFiles.length) return;
        pendingFiles.splice(idx, 1);
        renderAttachmentsPreview();
    }

    function clearPendingFiles() {
        pendingFiles = [];
        renderAttachmentsPreview();
        const container = $('chatAttachmentsPreview');
        if (container) {
            container.hidden = true;
            container.innerHTML = '';
        }
        const input = $('chatFileInput');
        if (input) input.value = '';
        updateSendButtonState();
    }

    function getPendingFiles() {
        return pendingFiles;
    }

    // ============================================================
    // UPLOAD
    // ============================================================
    async function uploadFile(file) {
        const sb = window.supabaseClient;
        if (!sb) throw new Error('Supabase non disponible');

        const user = window.currentUser;
        if (!user) throw new Error('Non connecté');

        const ext = file.name.split('.').pop() || 'bin';
        const timestamp = Date.now();
        const random = Math.random().toString(36).substring(2, 10);
        const safeName = file.name
            .replace(/\.[^/.]+$/, '')
            .replace(/[^a-zA-Z0-9_-]/g, '_')
            .substring(0, 40);
        const path = `${user.id}/${timestamp}_${random}_${safeName}.${ext}`;

        log('Upload:', path);

        const { data, error } = await sb.storage
            .from(BUCKET)
            .upload(path, file, {
                cacheControl: '3600',
                upsert: false,
                contentType: file.type
            });

        if (error) throw error;

        const { data: publicData } = sb.storage.from(BUCKET).getPublicUrl(path);

        return {
            storage_path: path,
            file_name: file.name,
            file_size: file.size,
            file_type: file.type,
            url: publicData?.publicUrl || null,
            uploaded_at: new Date().toISOString()
        };
    }

    async function uploadAllPending() {
        if (pendingFiles.length === 0) return [];
        const uploaded = [];
        for (const file of pendingFiles) {
            try {
                const result = await uploadFile(file);
                uploaded.push(result);
            } catch (e) {
                warn('Upload échec:', file.name, e);
                Chat.toast(`❌ Échec upload ${file.name}`, 'error');
            }
        }
        return uploaded;
    }

        // ============================================================
    // 🔥 RENDU DES PIÈCES JOINTES D'UN MESSAGE — CLIQUABLES
    // ============================================================
    function renderMessageAttachments(attachments) {
        if (!attachments || attachments.length === 0) return '';

        const items = attachments.map(a => {
            const isImage = a.file_type && a.file_type.startsWith('image/');
            const icon = fileIcon(a.file_type);
            const url = a.url || '';
            const fileName = a.file_name || 'fichier';

            if (isImage && url) {
                return `
                    <div class="chat-attachment-image"
                         onclick="ChatFiles.openImage('${escapeAttr(url)}')"
                         title="Cliquez pour agrandir">
                        <img src="${escapeAttr(url)}"
                             alt="${escapeAttr(fileName)}"
                             loading="lazy">
                    </div>
                `;
            }

            return `
                <div class="chat-attachment"
                     onclick="ChatFiles.download('${escapeAttr(url)}', '${escapeAttr(fileName)}')"
                     title="Cliquez pour télécharger">
                    <div class="chat-attachment-icon">
                        <i class="bi ${icon}"></i>
                    </div>
                    <div class="chat-attachment-info">
                        <div class="chat-attachment-name" title="${escapeAttr(fileName)}">${escapeHtml(fileName)}</div>
                        <div class="chat-attachment-size">${formatSize(a.file_size || 0)}</div>
                    </div>
                    <button type="button" class="chat-attachment-download" title="Télécharger">
                        <i class="bi bi-download"></i>
                    </button>
                </div>
            `;
        }).join('');

        return `<div class="chat-message-attachments">${items}</div>`;
    }

    // ============================================================
    // 🔥 OUVRIR IMAGE — visionneuse plein écran
    // ============================================================
    function openImage(url) {
        if (!url) { Chat.toast('❌ Image indisponible', 'error'); return; }

        // Créer une modale légère
        const viewer = document.createElement('div');
        viewer.className = 'chat-image-viewer';
        viewer.style.cssText = `
            position: fixed;
            inset: 0;
            z-index: 999999;
            background: rgba(0, 0, 0, 0.95);
            display: flex;
            align-items: center;
            justify-content: center;
            cursor: zoom-out;
            animation: chatImgIn 0.25s ease;
            padding: 20px;
        `;

        const img = document.createElement('img');
        img.src = url;
        img.style.cssText = `
            max-width: 100%;
            max-height: 100%;
            object-fit: contain;
            border-radius: 8px;
            box-shadow: 0 20px 60px rgba(0, 0, 0, 0.8);
        `;

        const closeBtn = document.createElement('button');
        closeBtn.innerHTML = '<i class="bi bi-x-lg"></i>';
        closeBtn.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            width: 44px;
            height: 44px;
            border-radius: 50%;
            background: rgba(255, 255, 255, 0.15);
            border: none;
            color: #fff;
            font-size: 20px;
            cursor: pointer;
            display: flex;
            align-items: center;
            justify-content: center;
            backdrop-filter: blur(10px);
            z-index: 1000000;
        `;

        const downloadBtn = document.createElement('button');
        downloadBtn.innerHTML = '<i class="bi bi-download"></i>';
        downloadBtn.title = 'Télécharger';
        downloadBtn.style.cssText = `
            position: fixed;
            top: 20px;
            right: 74px;
            width: 44px;
            height: 44px;
            border-radius: 50%;
            background: rgba(255, 255, 255, 0.15);
            border: none;
            color: #fff;
            font-size: 20px;
            cursor: pointer;
            display: flex;
            align-items: center;
            justify-content: center;
            backdrop-filter: blur(10px);
            z-index: 1000000;
        `;

        function close() {
            viewer.style.opacity = '0';
            setTimeout(() => viewer.remove(), 200);
        }

        closeBtn.addEventListener('click', (e) => { e.stopPropagation(); close(); });
        downloadBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            download(url, 'image.jpg');
        });
        viewer.addEventListener('click', close);

        // ESC pour fermer
        function onEsc(e) {
            if (e.key === 'Escape') { close(); document.removeEventListener('keydown', onEsc); }
        }
        document.addEventListener('keydown', onEsc);

        // Animation CSS
        if (!document.getElementById('chatImgViewerStyles')) {
            const style = document.createElement('style');
            style.id = 'chatImgViewerStyles';
            style.textContent = '@keyframes chatImgIn { from { opacity: 0; } to { opacity: 1; } }';
            document.head.appendChild(style);
        }

        viewer.appendChild(img);
        viewer.appendChild(closeBtn);
        viewer.appendChild(downloadBtn);
        document.body.appendChild(viewer);
    }

    // ============================================================
    // 🔥 TÉLÉCHARGER — force le download
    // ============================================================
    async function download(url, filename) {
        if (!url) { Chat.toast('❌ Fichier indisponible', 'error'); return; }

        try {
            // Essaie fetch + blob (force le download même cross-origin)
            const res = await fetch(url, { mode: 'cors' });
            if (!res.ok) throw new Error('Fetch failed');
            const blob = await res.blob();

            const blobUrl = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = blobUrl;
            a.download = filename || 'fichier';
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);

            setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
            log('✅ Téléchargé:', filename);
        } catch (e) {
            // Fallback : ouvre dans un nouvel onglet
            warn('Fetch download échoué, ouverture directe:', e);
            window.open(url, '_blank');
        }
    }

    // ============================================================
    // INIT
    // ============================================================
    function init() {
        const input = $('chatFileInput');
        const attachBtn = $('chatAttachBtn');

        if (attachBtn && !attachBtn.dataset.bound) {
            attachBtn.dataset.bound = '1';
            attachBtn.addEventListener('click', (e) => {
                e.preventDefault();
                e.stopPropagation();
                openFilePicker();
            });
        }

        if (input && !input.dataset.bound) {
            input.dataset.bound = '1';
            input.addEventListener('change', (e) => handleFilesSelected(e.target.files));
        }

        log('Init OK');
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }

    window.ChatFiles = {
        openFilePicker,
        handleFilesSelected,
        renderAttachmentsPreview,
        renderMessageAttachments,
        removeFile,
        clearPendingFiles,
        getPendingFiles,
        uploadFile,
        uploadAllPending,
        updateSendButtonState,
        openImage,
        download,
        formatSize,
        fileIcon,
        init
    };

    log('chat-files.js chargé (v5.0 — images cliquables)');
})();
