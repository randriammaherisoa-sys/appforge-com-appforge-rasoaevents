// ============================================================
// RASOA EVENTS — Modale Avatar
// Fichier : js/avatar-modal.js
// Version : 4.0 — Ajout étape Confirmation + bouton Retour
// ============================================================
(function () {
    'use strict';

    console.log('[avatar-modal] Démarrage v4.0');

    const MAX_SIZE = 2 * 1024 * 1024;
    const ALLOWED = /^image\/(jpeg|jpg|png|webp)$/i;
    const OUTPUT = 500;
    const QUALITY = 0.92;

    const S = {
        img: null, nw: 0, nh: 0,
        scale: 1, baseScale: 1,
        x: 0, y: 0, rot: 0,
        cs: 0, drag: false, lx: 0, ly: 0,
        pDist: 0, pScale: 1,
        handlersBound: false,
        isSaving: false,
        pendingDataUrl: null
    };

    const $ = id => document.getElementById(id);

    function toast(msg, type) {
        if (typeof showToast === 'function') return showToast(msg, type || 'info');
        console.log('[toast]', msg);
    }

    function log(...a) { console.log('[avatar-modal]', ...a); }
    function warn(...a) { console.warn('[avatar-modal]', ...a); }

    function resetState() {
        S.img = null; S.nw = 0; S.nh = 0;
        S.scale = 1; S.baseScale = 1;
        S.x = 0; S.y = 0; S.rot = 0;
        S.cs = 0; S.drag = false; S.lx = 0; S.ly = 0;
        S.pDist = 0; S.pScale = 1;
        S.isSaving = false;
        S.pendingDataUrl = null;
    }

    // ============================================================
    // CONTRÔLEUR UNIQUE DES ÉTAPES
    // ============================================================
    function showStep(step) {
        const s1 = $('avatarStep1');
        const s2 = $('avatarStep2');
        const s3 = $('avatarStep3');
        const up = $('avatarUploading');
        const f1 = $('avatarFooterStep1');
        const f2 = $('avatarFooterStep2');
        const f3 = $('avatarFooterStep3');
        const titleEl = $('avatarModalTitle');

        // Tout masquer d'abord
        [s1, s2, s3].forEach(el => {
            if (el) el.style.display = 'none';
        });
        if (up) {
            up.style.display = 'none';
            up.classList.remove('is-visible');
        }
        [f1, f2, f3].forEach(el => {
            if (el) {
                el.style.display = 'none';
                el.classList.remove('is-active');
            }
        });

        // Afficher l'étape demandée
        if (step === 'preview') {
            if (s1) s1.style.display = 'flex';
            if (f1) { f1.style.display = 'flex'; f1.classList.add('is-active'); }
            if (titleEl) titleEl.textContent = "Changer l'avatar";
        } else if (step === 'crop') {
            if (s2) s2.style.display = 'flex';
            if (f2) { f2.style.display = 'flex'; f2.classList.add('is-active'); }
            if (titleEl) titleEl.textContent = "Recadrer l'image";
        } else if (step === 'confirm') {
            if (s3) s3.style.display = 'flex';
            if (f3) { f3.style.display = 'flex'; f3.classList.add('is-active'); }
            if (titleEl) titleEl.textContent = "Confirmer l'avatar";
        } else if (step === 'uploading') {
            if (up) {
                up.style.display = 'flex';
                up.classList.add('is-visible');
            }
            if (titleEl) titleEl.textContent = "Enregistrement...";
        }
    }

    // ============================================================
    // OUVERTURE / FERMETURE
    // ============================================================
    function open() {
        log('Ouverture');
        resetState();

        const m = $('avatarModal');
        if (!m) return warn('avatarModal introuvable');

        m.classList.add('active', 'open');
        m.style.display = 'flex';
        document.body.classList.add('modal-open');

        updatePreview();
        showStep('preview');
        bindFileInput();

        log('Modale ouverte');
    }

    function close() {
        log('Fermeture');

        const m = $('avatarModal');
        if (m) {
            m.classList.remove('active', 'open');
            m.style.display = 'none';
        }
        document.body.classList.remove('modal-open');

        resetState();
        const inp = $('avatarFileInput');
        if (inp) inp.value = '';

        showStep('preview');
        updatePreview();
    }

    // ============================================================
    // PREVIEW
    // ============================================================
    function updatePreview() {
        const pImg = $('avatarPreviewImg');
        const pTxt = $('avatarPreviewText');
        const p = (typeof _myProfile !== 'undefined' && _myProfile) || {};

        if (p.avatar_url && pImg) {
            pImg.src = p.avatar_url;
            pImg.style.display = 'block';
            if (pTxt) pTxt.style.display = 'none';
        } else {
            const nom = p.full_name
                || (typeof currentUser !== 'undefined' && currentUser && currentUser.email
                    ? currentUser.email.split('@')[0] : 'U');
            if (pTxt) {
                pTxt.textContent = nom.charAt(0).toUpperCase();
                pTxt.style.display = 'block';
            }
            if (pImg) pImg.style.display = 'none';
        }
    }

    // ============================================================
    // FILE INPUT
    // ============================================================
    function bindFileInput() {
        const inp = $('avatarFileInput');
        if (!inp) return;
        if (inp.dataset.bound === '1') return;
        inp.dataset.bound = '1';
        inp.addEventListener('change', onFileSelected);
        log('File input bound');
    }

    function pick() {
        const inp = $('avatarFileInput');
        if (!inp) return warn('avatarFileInput introuvable');

        requestAnimationFrame(() => {
            try { inp.click(); }
            catch (e) { warn('Erreur ouverture picker:', e); }
        });
    }

    function onFileSelected(e) {
        const file = e.target.files && e.target.files[0];
        if (!file) return;

        log('Fichier:', file.name, file.size, 'bytes');

        if (file.size > MAX_SIZE) {
            toast('❌ Image trop lourde (max 2 Mo)', 'error');
            e.target.value = '';
            return;
        }
        if (!ALLOWED.test(file.type)) {
            toast('❌ Format non supporté (JPG, PNG, WEBP)', 'error');
            e.target.value = '';
            return;
        }

        const r = new FileReader();
        r.onload = ev => startCrop(ev.target.result);
        r.onerror = () => toast('❌ Erreur de lecture', 'error');
        r.readAsDataURL(file);
    }

    // ============================================================
    // CROP
    // ============================================================
    function startCrop(dataUrl) {
        const img = $('avatarCropImg');
        const zone = $('avatarCropZone');

        if (!img || !zone) {
            warn('Éléments de crop manquants');
            toast('❌ Structure de crop manquante', 'error');
            return;
        }

        showStep('crop');

        img.onload = () => {
            resetState();
            S.img = img;
            S.nw = img.naturalWidth;
            S.nh = img.naturalHeight;

            log('Image chargée:', S.nw, 'x', S.nh);

            requestAnimationFrame(() => {
                setTimeout(() => {
                    S.cs = zone.offsetWidth;
                    log('Container:', S.cs);
                    computeBaseScale();
                    applyTransform();
                    const z = $('avatarZoom');
                    if (z) {
                        z.min = 1;
                        z.max = 3;
                        z.value = 1;
                    }
                }, 50);
            });
        };
        img.onerror = () => {
            toast("❌ Impossible de charger l'image", 'error');
            showStep('preview');
        };
        img.src = dataUrl;

        if (!S.handlersBound) {
            S.handlersBound = true;
            bindCropInteractions();
        }
    }

    function computeBaseScale() {
        if (!S.cs || !S.nw || !S.nh) {
            S.baseScale = 1;
            S.scale = 1;
            return;
        }
        S.baseScale = Math.max(S.cs / S.nw, S.cs / S.nh);
        S.scale = S.baseScale;
    }

    function applyTransform() {
        const img = S.img;
        if (!img) return;
        img.style.width = S.nw + 'px';
        img.style.height = S.nh + 'px';
        img.style.maxWidth = 'none';
        img.style.maxHeight = 'none';
        img.style.transform =
            `translate(-50%, -50%) translate(${S.x}px, ${S.y}px) rotate(${S.rot}deg) scale(${S.scale})`;
    }

    // ============================================================
    // INTERACTIONS CROP
    // ============================================================
    function bindCropInteractions() {
        const zone = $('avatarCropZone');
        const zoom = $('avatarZoom');
        if (!zone) return;

        zone.addEventListener('mousedown', e => {
            if (!S.img) return;
            e.preventDefault();
            S.drag = true;
            S.lx = e.clientX;
            S.ly = e.clientY;
            zone.classList.add('dragging');
        });
        window.addEventListener('mousemove', e => {
            if (!S.drag || !S.img) return;
            S.x += e.clientX - S.lx;
            S.y += e.clientY - S.ly;
            S.lx = e.clientX;
            S.ly = e.clientY;
            applyTransform();
        });
        window.addEventListener('mouseup', () => {
            S.drag = false;
            if (zone) zone.classList.remove('dragging');
        });

        zone.addEventListener('touchstart', e => {
            if (!S.img) return;
            if (e.touches.length === 1) {
                S.drag = true;
                S.lx = e.touches[0].clientX;
                S.ly = e.touches[0].clientY;
                zone.classList.add('dragging');
            } else if (e.touches.length === 2) {
                S.drag = false;
                S.pDist = pinchDist(e.touches);
                S.pScale = S.scale;
            }
        }, { passive: true });

        zone.addEventListener('touchmove', e => {
            if (!S.img) return;
            if (e.touches.length === 1 && S.drag) {
                if (e.cancelable) e.preventDefault();
                S.x += e.touches[0].clientX - S.lx;
                S.y += e.touches[0].clientY - S.ly;
                S.lx = e.touches[0].clientX;
                S.ly = e.touches[0].clientY;
                applyTransform();
            } else if (e.touches.length === 2) {
                if (e.cancelable) e.preventDefault();
                const d = pinchDist(e.touches);
                const ratio = d / S.pDist;
                S.scale = clamp(S.pScale * ratio, S.baseScale, S.baseScale * 3);
                if (zoom) zoom.value = S.scale / S.baseScale;
                applyTransform();
            }
        }, { passive: false });

        zone.addEventListener('touchend', () => {
            S.drag = false;
            S.pDist = 0;
            if (zone) zone.classList.remove('dragging');
        }, { passive: true });

        if (zoom) {
            zoom.addEventListener('input', () => {
                const mult = parseFloat(zoom.value) || 1;
                S.scale = S.baseScale * mult;
                applyTransform();
            });
        }

        log('Interactions bound');
    }

    function pinchDist(t) {
        const dx = t[0].clientX - t[1].clientX;
        const dy = t[0].clientY - t[1].clientY;
        return Math.sqrt(dx * dx + dy * dy);
    }

    function clamp(v, min, max) { return Math.max(min, Math.min(max, v)); }

    // ============================================================
    // ROTATION + RESET
    // ============================================================
    function rotateLeft() {
        if (!S.img) return;
        S.rot = (S.rot - 90) % 360;
        applyTransform();
    }

    function rotateRight() {
        if (!S.img) return;
        S.rot = (S.rot + 90) % 360;
        applyTransform();
    }

    function resetCrop() {
        if (!S.img) return;
        S.x = 0;
        S.y = 0;
        S.rot = 0;
        S.scale = S.baseScale;
        const z = $('avatarZoom');
        if (z) z.value = 1;
        applyTransform();
    }

    // ============================================================
    // ÉTAPE CONFIRMATION : CROP → CONFIRM
    // ============================================================
    function goToConfirmStep() {
        log('goToConfirmStep()');

        if (!S.img) {
            toast('❌ Aucune image à prévisualiser', 'error');
            return;
        }

        // Génère l'aperçu du crop final
        const dataUrl = generateCroppedImage();
        S.pendingDataUrl = dataUrl;

        // Affiche dans la carte de confirmation
        const confirmImg = $('avatarConfirmImg');
        if (confirmImg) {
            confirmImg.src = dataUrl;
        }

        showStep('confirm');
        log('Étape confirmation affichée');
    }

    // ============================================================
    // RETOUR CROP : CONFIRM → CROP
    // ============================================================
    function backToCropStep() {
        log('backToCropStep()');

        if (!S.img) {
            showStep('preview');
            return;
        }

        // Réaffiche l'image crop telle qu'elle était
        applyTransform();
        showStep('crop');
    }

    // ============================================================
    // CROP → PREVIEW (Annuler le crop)
    // ============================================================
    function cancelCrop() {
        resetState();
        const inp = $('avatarFileInput');
        if (inp) inp.value = '';
        showStep('preview');
        updatePreview();
    }

    // ============================================================
    // SAUVEGARDE (depuis l'étape confirmation)
    // ============================================================
    async function save() {
        log('save() appelé');

        if (S.isSaving) {
            warn('Save déjà en cours');
            return;
        }
        if (!S.pendingDataUrl) {
            // Si pas de crop en attente, on refait un crop rapide
            if (!S.img) {
                toast('❌ Aucune image', 'error');
                return;
            }
            S.pendingDataUrl = generateCroppedImage();
        }
        if (typeof currentUser === 'undefined' || !currentUser) {
            toast('❌ Non connecté', 'error');
            return;
        }
        if (typeof supabaseClient === 'undefined' || !supabaseClient) {
            toast('❌ Erreur serveur', 'error');
            return;
        }

        S.isSaving = true;
        showStep('uploading');

        const safetyTimeout = setTimeout(() => {
            warn('Timeout sécurité');
            S.isSaving = false;
            showStep('confirm');
            toast('❌ Délai dépassé. Réessayez.', 'error');
        }, 15000);

        try {
            const dataUrl = S.pendingDataUrl;
            log('Upload en cours, taille:', dataUrl.length);

            const { error } = await supabaseClient
                .from('profiles')
                .upsert([{
                    id: currentUser.id,
                    avatar_url: dataUrl,
                    updated_at: new Date().toISOString()
                }])
                .select()
                .single();

            if (error) throw new Error(error.message || 'Erreur');

            log('Avatar sauvegardé');

            if (typeof _myProfile !== 'undefined') {
                _myProfile = Object.assign(_myProfile || {}, { avatar_url: dataUrl });
            }
            localStorage.setItem('rasoa_avatar', dataUrl);

            if (typeof renderAvatar === 'function') {
                try { renderAvatar(); } catch (e) { warn(e); }
            }
            if (typeof updateTopbar === 'function') {
                try { await updateTopbar(currentUser); } catch (e) { warn(e); }
            }

            toast('✅ Avatar mis à jour');
            if (typeof window.notify === 'function') {
                try {
                    window.notify('🖼️ Avatar modifié', 'Votre photo a été mise à jour', 'success');
                } catch (e) { /* ignore */ }
            }

            close();

        } catch (err) {
            console.error('[avatar-modal] save error:', err);
            toast('❌ Erreur : ' + (err.message || 'inconnue'), 'error');
            showStep('confirm');
        } finally {
            clearTimeout(safetyTimeout);
            S.isSaving = false;
        }
    }

    function generateCroppedImage() {
        const canvas = document.createElement('canvas');
        canvas.width = OUTPUT;
        canvas.height = OUTPUT;
        const ctx = canvas.getContext('2d');

        ctx.fillStyle = '#0a0a12';
        ctx.fillRect(0, 0, OUTPUT, OUTPUT);

        const ratio = OUTPUT / S.cs;

        ctx.translate(OUTPUT / 2, OUTPUT / 2);
        ctx.rotate((S.rot * Math.PI) / 180);
        ctx.translate(S.x * ratio, S.y * ratio);
        ctx.scale(S.scale * ratio, S.scale * ratio);
        ctx.drawImage(S.img, -S.nw / 2, -S.nh / 2);

        return canvas.toDataURL('image/jpeg', QUALITY);
    }

    // ============================================================
    // SUPPRESSION
    // ============================================================
    async function remove() {
        if (S.isSaving) return;

        if (typeof currentUser === 'undefined' || !currentUser) {
            toast('❌ Non connecté', 'error');
            return;
        }
        if (typeof supabaseClient === 'undefined' || !supabaseClient) {
            toast('❌ Supabase indisponible', 'error');
            return;
        }

        S.isSaving = true;
        showStep('uploading');

        const safetyTimeout = setTimeout(() => {
            warn('Timeout suppression');
            S.isSaving = false;
            showStep('preview');
            toast('❌ Délai dépassé.', 'error');
        }, 15000);

        try {
            const { error } = await supabaseClient
                .from('profiles')
                .upsert([{
                    id: currentUser.id,
                    avatar_url: null,
                    updated_at: new Date().toISOString()
                }])
                .select()
                .single();

            if (error) throw new Error(error.message || 'Erreur');

            if (typeof _myProfile !== 'undefined') {
                _myProfile = Object.assign(_myProfile || {}, { avatar_url: null });
            }
            localStorage.removeItem('rasoa_avatar');

            if (typeof renderAvatar === 'function') {
                try { renderAvatar(); } catch (e) { /* ignore */ }
            }
            if (typeof updateTopbar === 'function') {
                try { await updateTopbar(currentUser); } catch (e) { /* ignore */ }
            }

            toast('✅ Avatar supprimé');
            close();
        } catch (err) {
            console.error('[avatar-modal] remove error:', err);
            toast('❌ Erreur : ' + (err.message || 'inconnue'), 'error');
            showStep('preview');
        } finally {
            clearTimeout(safetyTimeout);
            S.isSaving = false;
        }
    }

    // ============================================================
    // INIT
    // ============================================================
    function init() {
        bindFileInput();
        log('Init terminé');
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }

    // ============================================================
    // EXPOSITION GLOBALE
    // ============================================================
    window.AvatarModal = {
        open, close, pick,
        onFile: onFileSelected,
        rotateLeft, rotateRight,
        reset: resetCrop,
        goToConfirm: goToConfirmStep,
        backToCrop: backToCropStep,
        cancelCrop,
        save, remove
    };

    window.openAvatarPicker = open;
    window.closeAvatarModal = close;
    window.handleAvatarFile = onFileSelected;
    window.rotateAvatarLeft = rotateLeft;
    window.rotateAvatarRight = rotateRight;
    window.resetAvatarCrop = resetCrop;
    window.goToConfirmStep = goToConfirmStep;
    window.backToCropStep = backToCropStep;
    window.cancelAvatarCrop = cancelCrop;
    window.saveCroppedAvatar = save;
    window.removeAvatar = remove;
    window.AvatarCrop = window.AvatarModal;

    log('avatar-modal.js chargé ✅');
})();
