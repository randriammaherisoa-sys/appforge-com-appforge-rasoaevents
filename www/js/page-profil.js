// ============================================================
// RASOA EVENTS — Page Profil
// Fichier : js/page-profil.js
// Version : 2.1 — Crop avatar délégué à avatar-crop.js
// ============================================================

let _myProfile = null;

// ============================================================
// ===== INITIALISATION =====
// ============================================================
document.addEventListener('DOMContentLoaded', async () => {
    console.log('👤 Page Profil — initialisation');

    const ok = await initPage('profil');
    if(!ok) return;

    const loader = document.getElementById('loader');
    if(loader) loader.classList.add('hidden');
    const app = document.getElementById('app');
    if(app) app.classList.add('active');

    await loadMyProfile();
    fillProfilForm();
    updateProfilHero();
    loadStats();
    loadLoginHistory();
    loadActionsLog();

    console.log('✅ Page Profil prête');
});

// ============================================================
// ===== CHARGEMENT PROFIL =====
// ============================================================
async function loadMyProfile(){
    if(!currentUser || !supabaseClient){
        console.warn('Pas de session ou Supabase');
        return;
    }
    try{
        const { data, error } = await supabaseClient
            .from('profiles')
            .select('*')
            .eq('id', currentUser.id)
            .maybeSingle();

        if(error && error.code !== 'PGRST116'){
            console.warn('Erreur load profile:', error);
        }

        if(data){
            _myProfile = data;
        } else {
            const defaultProfile = {
                id: currentUser.id,
                full_name: currentUser.user_metadata?.full_name || currentUser.email?.split('@')[0] || '',
                role: currentUser.user_metadata?.role || 'EMPLOYE',
                preferences: {},
                notif_push: true,
                notif_sound: true,
                notif_email: true
            };
            const { data: created } = await supabaseClient
                .from('profiles')
                .upsert([defaultProfile])
                .select()
                .single();
            _myProfile = created || defaultProfile;
            console.log('✅ Profil créé automatiquement');
        }
    }catch(e){
        console.warn('Erreur loadMyProfile:', e);
    }
}

// ============================================================
// ===== REMPLIR LE FORMULAIRE =====
// ============================================================
function fillProfilForm(){
    const p = _myProfile || {};
    const u = currentUser || {};

    document.getElementById('pInfosNom').value = p.full_name || u.user_metadata?.full_name || '';
    document.getElementById('pInfosTel').value = p.phone || '';
    document.getElementById('pInfosEmail').value = u.email || '';
    document.getElementById('pInfosEntreprise').value = p.company || '';
    document.getElementById('pInfosVille').value = p.city || '';
    document.getElementById('pInfosAdresse').value = p.address || '';
    document.getElementById('pInfosSite').value = p.website || '';
    document.getElementById('pInfosBio').value = p.bio || '';

    const s = window.APP_SETTINGS || {};
    const app = s.apparence || {};
    const lang = s.langue || {};

    const theme = p.theme || app.theme || 'dark';
    const densite = p.density || app.densite || 'confort';
    const fontSize = p.font_size || app.taillePolice || 'normale';
    const langue = p.language || lang.langue || 'fr';
    const accentColor = p.accent_color || app.couleurAccent || '#6C2BD9';

    document.querySelectorAll('.theme-btn').forEach(b => {
        b.classList.toggle('active', b.dataset.themeVal === theme);
    });
    const elAccent = document.getElementById('prefAccentColor');
    if(elAccent) elAccent.value = accentColor;
    const elDensite = document.getElementById('prefDensite');
    if(elDensite) elDensite.value = densite;
    const elFont = document.getElementById('prefFontSize');
    if(elFont) elFont.value = fontSize;
    const elLang = document.getElementById('prefLangue');
    if(elLang) elLang.value = langue;

    const elPush = document.getElementById('prefNotifPush');
    if(elPush) elPush.checked = p.notif_push !== false;
    const elSound = document.getElementById('prefNotifSound');
    if(elSound) elSound.checked = p.notif_sound !== false;
    const elMail = document.getElementById('prefNotifEmail');
    if(elMail) elMail.checked = p.notif_email !== false;
}

// ============================================================
// ===== HERO PROFIL =====
// ============================================================
function updateProfilHero(){
    const p = _myProfile || {};
    const u = currentUser || {};

    const nom = p.full_name || u.user_metadata?.full_name || u.email?.split('@')[0] || 'Utilisateur';
    const role = p.role || u.user_metadata?.role || 'EMPLOYE';
    const email = u.email || '—';

    const elName = document.getElementById('profilName');
    if(elName) elName.textContent = nom;
    const elRole = document.getElementById('profilRole');
    if(elRole) elRole.textContent = role;
    const elEmail = document.getElementById('profilEmail');
    if(elEmail) elEmail.textContent = email;

    renderAvatar();
}

function renderAvatar(){
    const p = _myProfile || {};
    const avatarUrl = p.avatar_url;
    const nom = p.full_name
        || currentUser?.user_metadata?.full_name
        || currentUser?.email?.split('@')[0]
        || 'U';
    const initiale = nom.charAt(0).toUpperCase();

    // Avatar de la page profil
    const img = document.getElementById('profilAvatarImg');
    const txt = document.getElementById('profilAvatarText');
    if(img && txt){
        if(avatarUrl){
            img.src = avatarUrl;
            img.style.display = 'block';
            txt.style.display = 'none';
        } else {
            txt.textContent = initiale;
            txt.style.display = 'block';
            img.style.display = 'none';
        }
    }

    // Avatar topbar
    const topAvatar = document.getElementById('topAvatar');
    if(topAvatar){
        if(avatarUrl){
            topAvatar.style.backgroundImage = 'url(' + avatarUrl + ')';
            topAvatar.style.backgroundSize = 'cover';
            topAvatar.style.backgroundPosition = 'center';
            topAvatar.textContent = '';
        } else {
            topAvatar.textContent = initiale;
            topAvatar.style.backgroundImage = '';
        }
    }

    // Avatar dropdown
    const ddAvatar = document.getElementById('ddAvatar');
    if(ddAvatar){
        if(avatarUrl){
            ddAvatar.style.backgroundImage = 'url(' + avatarUrl + ')';
            ddAvatar.style.backgroundSize = 'cover';
            ddAvatar.style.backgroundPosition = 'center';
            ddAvatar.textContent = '';
        } else {
            ddAvatar.textContent = initiale;
            ddAvatar.style.backgroundImage = '';
        }
    }

    // Cache local
    if(avatarUrl){
        localStorage.setItem('rasoa_avatar', avatarUrl);
    } else {
        localStorage.removeItem('rasoa_avatar');
    }

    console.log('✅ Avatars synchronisés');
}

// ============================================================
// ===== ONGLETS =====
// ============================================================
function switchProfilTab(tab){
    document.querySelectorAll('.ptab').forEach(b => {
        b.classList.toggle('active', b.dataset.tab === tab);
    });
    document.querySelectorAll('.profil-tab-content').forEach(c => {
        c.classList.toggle('active', c.id === 'tab-' + tab);
    });
}

// ============================================================
// ===== SAUVEGARDER INFOS =====
// ============================================================
async function saveInfos(e){
    e.preventDefault();
    if(!currentUser || !supabaseClient){ showToast('❌ Non connecté', 'error'); return; }

    const data = {
        id: currentUser.id,
        full_name: document.getElementById('pInfosNom').value.trim(),
        phone: document.getElementById('pInfosTel').value.trim() || null,
        company: document.getElementById('pInfosEntreprise').value.trim() || null,
        city: document.getElementById('pInfosVille').value.trim() || null,
        address: document.getElementById('pInfosAdresse').value.trim() || null,
        website: document.getElementById('pInfosSite').value.trim() || null,
        bio: document.getElementById('pInfosBio').value.trim() || null,
        updated_at: new Date().toISOString()
    };

    if(!data.full_name){ showToast('❌ Le nom est obligatoire', 'error'); return; }

    const btn = e.target.querySelector('button[type="submit"]');
    const originalText = btn.innerHTML;
    btn.disabled = true;
    btn.innerHTML = '<span class="spinner"></span> Enregistrement...';

    try{
        const { data: updated, error } = await supabaseClient
            .from('profiles')
            .upsert([data])
            .select()
            .single();
        if(error) throw error;

        _myProfile = updated || Object.assign(_myProfile || {}, data);
        updateProfilHero();
        await updateTopbar(currentUser);
        showToast('✅ Informations enregistrées');
        if(typeof addNotification === 'function'){
            addNotification('👤 Profil mis à jour', 'Vos informations ont été modifiées', 'success');
        }
        if(typeof logAction === 'function') logAction('profil_update', data.full_name);
    }catch(err){
        console.error('Erreur saveInfos:', err);
        showToast('❌ Erreur: ' + err.message, 'error');
    } finally {
        btn.disabled = false;
        btn.innerHTML = originalText;
    }
}

function resetInfosForm(){
    fillProfilForm();
    showToast('↩️ Formulaire réinitialisé', 'info');
}

// ============================================================
// ===== CHANGER MOT DE PASSE =====
// ============================================================
async function savePassword(e){
    e.preventDefault();
    if(!supabaseClient || !currentUser){ showToast('❌ Non connecté', 'error'); return; }

    const current = document.getElementById('pCurrentPass').value;
    const newPass = document.getElementById('pNewPass').value;
    const confirm = document.getElementById('pConfirmPass').value;

    if(!current || !newPass || !confirm){
        showToast('❌ Tous les champs sont obligatoires', 'error');
        return;
    }
    if(newPass.length < 6){
        showToast('❌ Le mot de passe doit faire au moins 6 caractères', 'error');
        return;
    }
    if(newPass !== confirm){
        showToast('❌ Les mots de passe ne correspondent pas', 'error');
        return;
    }

    const btn = e.target.querySelector('button[type="submit"]');
    const originalText = btn.innerHTML;
    btn.disabled = true;
    btn.innerHTML = '<span class="spinner"></span> Vérification...';

    try{
        const { error: signInError } = await supabaseClient.auth.signInWithPassword({
            email: currentUser.email,
            password: current
        });

        if(signInError){
            showToast('❌ Mot de passe actuel incorrect', 'error');
            btn.disabled = false;
            btn.innerHTML = originalText;
            return;
        }

        const { error } = await supabaseClient.auth.updateUser({ password: newPass });
        if(error) throw error;

        document.getElementById('passwordForm').reset();
        document.getElementById('psFill').style.width = '0%';
        document.getElementById('psLabel').textContent = '—';

        showToast('✅ Mot de passe changé avec succès');
        if(typeof addNotification === 'function'){
            addNotification('🔐 Mot de passe changé', 'Votre mot de passe a été mis à jour', 'success');
        }
        if(typeof logConnexion === 'function') logConnexion(currentUser.email, 'password_change');
    }catch(err){
        console.error('Erreur savePassword:', err);
        showToast('❌ Erreur: ' + err.message, 'error');
    } finally {
        btn.disabled = false;
        btn.innerHTML = originalText;
    }
}

function togglePass(inputId, btn){
    const input = document.getElementById(inputId);
    const icon = btn.querySelector('i');
    if(input.type === 'password'){
        input.type = 'text';
        icon.className = 'bi bi-eye-slash';
    } else {
        input.type = 'password';
        icon.className = 'bi bi-eye';
    }
}

// Force du mot de passe
document.addEventListener('input', function(e){
    if(e.target && e.target.id === 'pNewPass'){
        const val = e.target.value;
        let score = 0;
        if(val.length >= 6) score++;
        if(val.length >= 10) score++;
        if(/[A-Z]/.test(val)) score++;
        if(/[0-9]/.test(val)) score++;
        if(/[^A-Za-z0-9]/.test(val)) score++;

        const fill = document.getElementById('psFill');
        const label = document.getElementById('psLabel');
        if(!fill || !label) return;

        const colors = ['#EF4444', '#F59E0B', '#EAB308', '#10B981', '#059669'];
        const labels = ['Très faible', 'Faible', 'Moyen', 'Fort', 'Très fort'];

        if(val.length === 0){
            fill.style.width = '0%';
            label.textContent = '—';
            label.style.color = 'var(--text-dim)';
        } else {
            const idx = Math.min(score, 4);
            fill.style.width = ((idx + 1) * 20) + '%';
            fill.style.background = colors[idx];
            label.textContent = labels[idx];
            label.style.color = colors[idx];
        }
    }
});

// ============================================================
// ===== AVATAR — délégué à avatar-crop.js =====
// ============================================================
function openAvatarPicker(){
    if(window.AvatarCrop && typeof window.AvatarCrop.open === 'function'){
        window.AvatarCrop.open();
    } else {
        console.error('[profil] AvatarCrop non disponible — vérifier avatar-crop.js');
        showToast('❌ Erreur de chargement du module avatar', 'error');
    }
}

// ============================================================
// ===== PRÉFÉRENCES UTILISATEUR =====
// ============================================================
async function saveMyPref(key, value){
    if(!currentUser || !supabaseClient) return;
    try{
        const updates = { id: currentUser.id, updated_at: new Date().toISOString() };
        updates[key] = value;
        const { error } = await supabaseClient.from('profiles').upsert([updates]).select().single();
        if(error) throw error;
        _myProfile = Object.assign(_myProfile || {}, updates);
        showToast('✅ Préférence enregistrée');
        if(typeof logAction === 'function'){
            logAction('pref_update', key + ' = ' + value, 'PROFIL');
        }
    }catch(err){
        console.warn('Erreur saveMyPref:', err);
        showToast('❌ Erreur de sauvegarde', 'error');
    }
}

async function setMyTheme(theme){
    if(theme === 'light'){
        document.documentElement.setAttribute('data-theme', 'light');
    } else {
        document.documentElement.removeAttribute('data-theme');
    }
    document.querySelectorAll('.theme-btn').forEach(b => b.classList.toggle('active', b.dataset.themeVal === theme));
    await applyAndSavePreference('theme', theme);
    showToast('✅ Thème enregistré');
}

async function setMyAccentColor(color){
    document.documentElement.style.setProperty('--primary', color);
    await applyAndSavePreference('couleurAccent', color);
    showToast('✅ Couleur enregistrée');
}

async function setMyDensity(density){
    document.body.setAttribute('data-densite', density);
    await applyAndSavePreference('densite', density);
    showToast('✅ Densité enregistrée');
}

async function setMyFontSize(size){
    document.body.setAttribute('data-font-size', size);
    await applyAndSavePreference('taillePolice', size);
    showToast('✅ Taille enregistrée');
}

async function setMyLanguage(lang){
    if(typeof setLanguage === 'function') setLanguage(lang);
    await applyAndSavePreference('langue', lang);
    showToast('✅ Langue enregistrée');
}

async function setMyNotifPref(key, value){
    await applyAndSavePreference(key, value);
    showToast('✅ Préférence enregistrée');
}

// ============================================================
// ===== STATS =====
// ============================================================
function loadStats(){
    const nom = _myProfile?.full_name
        || currentUser?.user_metadata?.full_name
        || currentUser?.email?.split('@')[0]
        || '';

    let tachesDone = 0;
    if(typeof tachesData !== 'undefined' && Array.isArray(tachesData)){
        tachesDone = tachesData.filter(t => t.done && (
            t.employe === nom ||
            (Array.isArray(t.co_assignes) && t.co_assignes.includes(nom))
        )).length;
    }
    const elTaches = document.getElementById('statTaches');
    if(elTaches) elTaches.textContent = tachesDone;

    let cmd = 0;
    if(typeof commandesData !== 'undefined' && Array.isArray(commandesData)){
        if(typeof currentRole !== 'undefined' && currentRole === 'ADMIN'){
            cmd = commandesData.length;
        } else {
            cmd = commandesData.filter(c => c.created_by === nom).length;
        }
    }
    const elCmd = document.getElementById('statCommandes');
    if(elCmd) elCmd.textContent = cmd;

    (async () => {
        try{
            if(typeof supabaseClient === 'undefined' || !currentUser) return;
            const { count } = await supabaseClient
                .from('login_history')
                .select('*', { count: 'exact', head: true })
                .eq('user_id', currentUser.id)
                .eq('action', 'login');
            const el = document.getElementById('statConnexions');
            if(el) el.textContent = count || 0;
        }catch(e){}
    })();
}

// ============================================================
// ===== HISTORIQUE CONNEXIONS =====
// ============================================================
async function loadLoginHistory(){
    const container = document.getElementById('loginHistoryList');
    if(!container) return;

    container.innerHTML = '<div class="empty-state-small"><i class="bi bi-hourglass-split"></i><p>Chargement...</p></div>';

    try{
        if(typeof supabaseClient === 'undefined' || !currentUser){ throw new Error('Non connecté'); }
        const { data, error } = await supabaseClient
            .from('login_history')
            .select('*')
            .eq('user_id', currentUser.id)
            .order('created_at', { ascending: false })
            .limit(20);

        if(error) throw error;

        if(!data || data.length === 0){
            container.innerHTML = '<div class="empty-state-small"><i class="bi bi-inbox"></i><p>Aucun historique</p></div>';
            return;
        }

        container.innerHTML = data.map(h => {
            const isLogin = h.action === 'login';
            const isLogout = h.action === 'logout';
            const icon = isLogin ? 'bi-box-arrow-in-right' : isLogout ? 'bi-box-arrow-right' : 'bi-key-fill';
            const color = isLogin ? 'var(--success)' : isLogout ? 'var(--warning)' : 'var(--primary-light)';
            const label = isLogin ? 'Connexion' : isLogout ? 'Déconnexion' : 'Changement mdp';
            return '<div class="history-item">'
                + '<div class="hi-icon" style="color:' + color + ';"><i class="bi ' + icon + '"></i></div>'
                + '<div class="hi-content">'
                + '<div class="hi-title">' + label + '</div>'
                + '<div class="hi-time">' + new Date(h.created_at).toLocaleString('fr-FR') + '</div>'
                + '</div></div>';
        }).join('');
    }catch(e){
        console.warn('Erreur loadLoginHistory:', e);
        container.innerHTML = '<div class="empty-state-small"><i class="bi bi-x-circle"></i><p>Erreur de chargement</p></div>';
    }
}

async function loadActionsLog(){
    const container = document.getElementById('actionsLogList');
    if(!container) return;

    container.innerHTML = '<div class="empty-state-small"><i class="bi bi-hourglass-split"></i><p>Chargement...</p></div>';

    try{
        if(typeof supabaseClient === 'undefined' || !currentUser){ throw new Error('Non connecté'); }
        const { data, error } = await supabaseClient
            .from('action_log')
            .select('*')
            .eq('user_id', currentUser.id)
            .order('created_at', { ascending: false })
            .limit(20);

        if(error) throw error;

        if(!data || data.length === 0){
            container.innerHTML = '<div class="empty-state-small"><i class="bi bi-inbox"></i><p>Aucune action enregistrée</p></div>';
            return;
        }

        container.innerHTML = data.map(l => {
            return '<div class="history-item">'
                + '<div class="hi-icon" style="color:var(--primary-light);"><i class="bi bi-circle-fill" style="font-size:8px;"></i></div>'
                + '<div class="hi-content">'
                + '<div class="hi-title">' + (l.action || '—') + '</div>'
                + (l.details ? '<div class="hi-desc">' + l.details + '</div>' : '')
                + '<div class="hi-time">' + new Date(l.created_at).toLocaleString('fr-FR') + '</div>'
                + '</div></div>';
        }).join('');
    }catch(e){
        console.warn('Erreur loadActionsLog:', e);
        container.innerHTML = '<div class="empty-state-small"><i class="bi bi-x-circle"></i><p>Erreur de chargement</p></div>';
    }
}

// ============================================================
// ===== EXPORT / SUPPRESSION =====
// ============================================================
async function exportMyData(){
    showToast('⏳ Préparation de l\'export...');
    try{
        const data = {
            exportDate: new Date().toISOString(),
            profile: _myProfile,
            user: {
                email: currentUser?.email,
                metadata: currentUser?.user_metadata
            }
        };
        const json = JSON.stringify(data, null, 2);
        const blob = new Blob([json], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'mon_profil_' + new Date().toISOString().split('T')[0] + '.json';
        a.click();
        URL.revokeObjectURL(url);
        showToast('✅ Export réussi');
    }catch(err){
        showToast('❌ Erreur: ' + err.message, 'error');
    }
}

function confirmDeleteAccount(){
    showConfirm(
        '⚠️ ATTENTION\n\nCela va supprimer DÉFINITIVEMENT votre compte et toutes vos données.\n\nCette action est IRRÉVERSIBLE.\n\nContinuer ?',
        'Supprimer mon compte',
        () => {
            setTimeout(() => {
                const c = prompt('Tapez "SUPPRIMER MON COMPTE" pour confirmer :');
                if(c === 'SUPPRIMER MON COMPTE'){
                    showToast('❌ Contactez un administrateur pour supprimer votre compte', 'warning');
                } else {
                    showToast('❌ Annulé', 'info');
                }
            }, 300);
        }
    );
}

// ============================================================
// ===== EXPOSITION GLOBALE =====
// ============================================================
window.switchProfilTab       = switchProfilTab;
window.saveInfos             = saveInfos;
window.resetInfosForm        = resetInfosForm;
window.savePassword          = savePassword;
window.togglePass            = togglePass;
window.openAvatarPicker      = openAvatarPicker;
window.setMyTheme            = setMyTheme;
window.setMyAccentColor      = setMyAccentColor;
window.setMyDensity          = setMyDensity;
window.setMyFontSize         = setMyFontSize;
window.setMyLanguage         = setMyLanguage;
window.setMyNotifPref        = setMyNotifPref;
window.testMyNotification    = testMyNotification;
window.exportMyData          = exportMyData;
window.confirmDeleteAccount  = confirmDeleteAccount;

console.log('📦 page-profil.js chargé (v2.1 — avatar délégué)');
