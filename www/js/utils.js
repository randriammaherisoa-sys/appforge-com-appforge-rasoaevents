// ============================================================
// RASOA EVENTS — Utilitaires communs
// Fichier : js/utils.js
// Version : 2.2 (modales scroll + partage natif)
// ============================================================

// ===== 1. PARAMÈTRES PAR DÉFAUT =====
const SETTINGS_KEY = 'rasoa_settings_v1';

const DEFAULT_SETTINGS = {
    identite: {
        nom: 'RASOA EVENTS', slogan: 'Events & Pâtisseries',
        logoUrl: 'https://i.ibb.co/XfGpMHCb/logo3.png',
        telephone: '+261 34 70 636 04', email: 'contact@rasoa-events.mg',
        siteWeb: '', adresse: 'Anjanahary - Pavé cimetière',
        ville: 'Antananarivo', pays: 'Madagascar',
        nif: '', stat: '', rcs: '', mentionsLegales: ''
    },
    apparence: {
        theme: 'dark', couleurAccent: '#6C2BD9', couleurSecondaire: '#EC4899',
        animations: true, densite: 'confort', taillePolice: 'normale',
        fondAnime: true, coinsArrondis: true
    },
    langue: {
        langue: 'fr', devise: 'Ar', positionDevise: 'apres',
        formatDate: 'DD/MM/YYYY', fuseau: 'Indian/Antananarivo', premierJourSemaine: 1
    },
    finance: {
        tvaDefaut: 20, tauxAcompteDefaut: 30, arrondi: 1, formatMontant: 'espace',
        conditionsPaiement: 'Acompte de 30% à la commande, solde avant l\'événement',
        delaiPaiement: 7, penalitesRetard: 0
    },
    documents: {
        afficherLogo: true, afficherSignatures: true, afficherQRCode: false,
        afficherMentions: true, enTetePersonnalise: '',
        piedPagePersonnalise: 'Merci de votre confiance !',
        couleurDocuments: '#C9A24F', policeDocuments: 'Montserrat'
    },
    notifications: {
        pushActif: true, sonActif: true, notifNouvelleCommande: true,
        notifNouveauDevis: true, notifFacturePayee: true,
        notifTacheAssignee: true, notifRappelJour: true, notifValidation: true
    },
    alertes: {
        alerteEcheance: true, alerteEcheanceJours: 7, alerteStockBas: true,
        alerteTacheRetard: true, alerteCommandeInactive: true,
        alerteCommandeInactiveJours: 14, alerteFactureImpayee: true,
        alerteFactureImpayeeJours: 30
    },
    comportement: {
        dragDropActif: true, raccourcisActifs: true, sauvegardeAuto: true,
        sauvegardeAutoDelai: 3000, pageDemarrage: '/dashboard',
        afficherAide: true, modeExpert: false
    },
    securite: {
        deuxFA: false, dureeSession: 24, journalActions: true,
        logConnexions: true, masquerMontants: false
    },
    donnees: { derniereSauvegarde: null, sauvegardeAuto: true, frequenceSauvegarde: 24 }
};

window.APP_SETTINGS = JSON.parse(JSON.stringify(DEFAULT_SETTINGS));

function getSettingSection(sectionName){
    const s = window.APP_SETTINGS || {};
    return (s && s[sectionName]) ? s[sectionName] : JSON.parse(JSON.stringify(DEFAULT_SETTINGS[sectionName] || {}));
}

// ===== 2. CHARGEMENT / SAUVEGARDE =====
async function loadAppSettings(){
    try{
        if(typeof supabaseClient !== 'undefined' && supabaseClient && typeof getAppSettings === 'function'){
            const remote = await getAppSettings();
            if(remote && typeof remote === 'object' && Object.keys(remote).length > 0){
                window.APP_SETTINGS = mergeSettings(DEFAULT_SETTINGS, remote);
                localStorage.setItem(SETTINGS_KEY, JSON.stringify(window.APP_SETTINGS));
                console.log('✅ Paramètres globaux chargés depuis Supabase');
            }
        }
    }catch(e){ console.warn('Supabase settings indisponible, fallback localStorage'); }

    if(!window.APP_SETTINGS || Object.keys(window.APP_SETTINGS).length === 0){
        const local = localStorage.getItem(SETTINGS_KEY);
        if(local){
            try{ window.APP_SETTINGS = mergeSettings(DEFAULT_SETTINGS, JSON.parse(local)); console.log('✅ Paramètres depuis localStorage'); }catch(e){}
        }
    }

    try{ await loadUserPreferences(); }catch(e){}

    window.APP_SETTINGS = mergeSettings(DEFAULT_SETTINGS, window.APP_SETTINGS || {});
    return window.APP_SETTINGS;
}

function mergeSettings(defaults, saved){
    const merged = JSON.parse(JSON.stringify(defaults));
    if(!saved || typeof saved !== 'object') return merged;
    Object.keys(saved).forEach(key => {
        if(typeof saved[key] === 'object' && saved[key] !== null && !Array.isArray(saved[key])){
            merged[key] = { ...(merged[key] || {}), ...saved[key] };
        } else { merged[key] = saved[key]; }
    });
    return merged;
}

function applyAppSettings(){
    let s = window.APP_SETTINGS || {};
    s = mergeSettings(DEFAULT_SETTINGS, s);
    window.APP_SETTINGS = s;

    const app = s.apparence, sec = s.securite, lang = s.langue,
          comp = s.comportement, id = s.identite;

    if(app.theme === 'light'){ document.documentElement.setAttribute('data-theme', 'light'); }
    else { document.documentElement.removeAttribute('data-theme'); }

    if(app.couleurAccent){
        document.documentElement.style.setProperty('--primary', app.couleurAccent);
        const hex = app.couleurAccent.replace('#', '');
        const r = parseInt(hex.substring(0,2),16), g = parseInt(hex.substring(2,4),16), b = parseInt(hex.substring(4,6),16);
        document.documentElement.style.setProperty('--primary-glow', `rgba(${r}, ${g}, ${b}, 0.3)`);
    }
    if(app.couleurSecondaire){
        document.documentElement.style.setProperty('--secondary', app.couleurSecondaire);
        const hex = app.couleurSecondaire.replace('#', '');
        const r = parseInt(hex.substring(0,2),16), g = parseInt(hex.substring(2,4),16), b = parseInt(hex.substring(4,6),16);
        document.documentElement.style.setProperty('--secondary-glow', `rgba(${r}, ${g}, ${b}, 0.25)`);
    }

    document.body.setAttribute('data-densite', app.densite || 'confort');
    document.body.setAttribute('data-font-size', app.taillePolice || 'normale');
    document.body.classList.toggle('no-animations', !app.animations);
    document.body.classList.toggle('no-bg-anim', !app.fondAnime);
    document.body.classList.toggle('no-rounded', !app.coinsArrondis);
    document.body.classList.toggle('hide-amount', sec.masquerMontants);

    if(lang.langue && typeof setLanguage === 'function'){ try{ setLanguage(lang.langue); }catch(e){} }
    if(lang.devise){ document.documentElement.setAttribute('data-devise', lang.devise); }

    document.querySelectorAll('[data-entreprise-nom]').forEach(el => { el.textContent = id.nom || 'RASOA EVENTS'; });
    document.querySelectorAll('[data-entreprise-slogan]').forEach(el => { el.textContent = id.slogan || ''; });
    document.querySelectorAll('[data-entreprise-tel]').forEach(el => { el.textContent = id.telephone || ''; });
    document.querySelectorAll('[data-entreprise-email]').forEach(el => { el.textContent = id.email || ''; });

    if(comp.sauvegardeAuto){ startAutoSave(); }

    console.log('🎨 Paramètres appliqués:', { theme: app.theme, densite: app.densite, police: app.taillePolice, animations: app.animations, langue: lang.langue });
}

// ===== 3. HELPERS FORMAT =====
function formatMoney(value){
    const fin = getSettingSection('finance'), lang = getSettingSection('langue');
    let n = parseFloat(value) || 0;
    let formatted;
    if(fin.formatMontant === 'virgule'){ formatted = n.toLocaleString('en-US'); }
    else if(fin.formatMontant === 'point'){ formatted = n.toLocaleString('de-DE'); }
    else { formatted = n.toLocaleString('fr-FR'); }
    const devise = lang.devise || 'Ar';
    if(lang.positionDevise === 'avant'){ return devise + ' ' + formatted; }
    return formatted + ' ' + devise;
}
function fmtMoney(v){ return formatMoney(v); }

function formatDateBySettings(date, options){
    if(!date) return '-';
    const d = new Date(date);
    if(isNaN(d.getTime())) return '-';
    const lang = getSettingSection('langue');
    const fmt = lang.formatDate || 'DD/MM/YYYY';
    const day = String(d.getDate()).padStart(2,'0');
    const month = String(d.getMonth()+1).padStart(2,'0');
    const year = d.getFullYear();
    let result;
    if(fmt === 'MM/DD/YYYY') result = month + '/' + day + '/' + year;
    else if(fmt === 'YYYY-MM-DD') result = year + '-' + month + '-' + day;
    else result = day + '/' + month + '/' + year;
    if(options && options.withTime){
        result += ' ' + String(d.getHours()).padStart(2,'0') + ':' + String(d.getMinutes()).padStart(2,'0');
    }
    return result;
}

function getDefaultTVA(){ return parseFloat(getSettingSection('finance').tvaDefaut) || 20; }
function getDefaultAcompte(){ return parseFloat(getSettingSection('finance').tauxAcompteDefaut) || 30; }

function escapeHtml(str){
    if(str === null || str === undefined) return '';
    return String(str).replace(/[&<>"']/g, m => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[m]);
}
function safeNumParse(v, fallback){
    fallback = fallback || 0;
    if(v === null || v === undefined || v === '') return fallback;
    const n = parseFloat(v);
    return isNaN(n) || !isFinite(n) ? fallback : n;
}

// ===== 5. TOAST =====
function showToast(message, type='success'){
    const existing = document.querySelector('.toast-esm');
    if(existing) existing.remove();
    const toast = document.createElement('div');
    toast.className = 'toast-esm ' + type;
    const icons = { success:'✨', error:'❌', info:'ℹ️', warning:'⚠️' };
    toast.innerHTML = '<span style="font-size:15px;">' + (icons[type]||'✦') + '</span> ' + message;
    document.body.appendChild(toast);
    requestAnimationFrame(()=>{ toast.style.transform='translateY(0)'; toast.style.opacity='1'; });
    setTimeout(()=>{ toast.style.transform='translateY(20px)'; toast.style.opacity='0'; setTimeout(()=>toast.remove(), 500); }, 3200);
}

// ===== 6. CONFIRM / MODALES =====
let confirmCallback = null;
function showConfirm(m, t, c){
    const modal = document.getElementById('confirmModal');
    if(!modal){ if(confirm(m)) c && c(); return; }
    document.getElementById('confirmMessage').textContent = m;
    document.getElementById('confirmTitle').textContent = t;
    document.getElementById('confirmIcon').textContent = '⚠️';
    confirmCallback = c;
    modal.classList.add('open');
    document.body.classList.add('modal-open');
    document.body.style.overflow = 'hidden';

    // ✅ Bug 5 : pousse un état d'historique pour Android back
    if (typeof window.__pushModalHistory === 'function') {
        window.__pushModalHistory();
    }
}

function closeConfirm(){
    const modal = document.getElementById('confirmModal');
    if(modal) modal.classList.remove('open');
    confirmCallback = null;

    // ✅ Bug 2 : retire le verrou seulement si plus rien n'est ouvert
    const anyModal = document.querySelector('.modal-ultra[style*="display: flex"]');
    if(!anyModal){
        document.body.classList.remove('modal-open');
        document.body.style.overflow = '';
    }
}

// ============================================================
// MODALES — avec verrouillage du scroll (Bug 2)
// ============================================================
function openModal(id){
    const modal = document.getElementById(id);
    if(!modal) return;
    modal.classList.add('active');
    modal.style.display = 'flex';
    document.body.classList.add('modal-open');
    document.body.style.overflow = 'hidden';

    // ✅ Bug 5 : Android back ferme la modale
    if (typeof window.__pushModalHistory === 'function') {
        window.__pushModalHistory();
    }
}

function closeModal(id){
    const modal = document.getElementById(id);
    if(!modal) return;
    modal.classList.remove('active');
    modal.style.display = 'none';

    // Retire le verrou SEULEMENT s'il n'y a plus aucune modale ouverte
    const anyOpen = document.querySelector('.modal-ultra[style*="display: flex"]')
                 || document.getElementById('confirmModal')?.classList.contains('open');
    if(!anyOpen){
        document.body.classList.remove('modal-open');
        document.body.style.overflow = '';
    }
}

function unlockScroll(){
    const openModals = document.querySelectorAll('.modal-ultra[style*="display: flex"], .modal-ultra[style*="display:flex"]');
    const confirmOpen = document.getElementById('confirmModal')?.classList.contains('open');
    const notifOpen = document.getElementById('notifPanel')?.classList.contains('open');
    const sidebarOpen = document.getElementById('sidebar')?.classList.contains('open');
    const cmdOpen = document.getElementById('cmdPalette')?.classList.contains('open');
    if(openModals.length === 0 && !confirmOpen && !notifOpen && !sidebarOpen && !cmdOpen){
        document.body.classList.remove('modal-open');
        document.body.style.overflow = '';
    }
}

// ===== 7. THÈME =====
function applyTheme(t){
    if(t === 'light'){ document.documentElement.setAttribute('data-theme','light'); }
    else { document.documentElement.removeAttribute('data-theme'); }
    localStorage.setItem('rasoa_theme', t);
}
async function loadTheme(){
    try{
        if(typeof currentUser !== 'undefined' && currentUser && typeof supabaseClient !== 'undefined' && supabaseClient){
            const { data } = await supabaseClient.from('profiles').select('theme').eq('id', currentUser.id).maybeSingle();
            if(data?.theme){ applyTheme(data.theme); return; }
        }
    }catch(e){}
    const s = window.APP_SETTINGS;
    if(s?.apparence?.theme){ applyTheme(s.apparence.theme); return; }
    applyTheme(localStorage.getItem('rasoa_theme') || 'dark');
}
function toggleDarkMode(){
    const current = document.documentElement.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
    applyTheme(current);
}

// ===== 8. DATES =====
function formatPeriode(dateDebut, dateFin){
    if(!dateDebut) return '-';
    const d1 = new Date(dateDebut), s1 = d1.toLocaleDateString('fr-FR');
    if(!dateFin || dateFin === dateDebut) return s1;
    const d2 = new Date(dateFin), s2 = d2.toLocaleDateString('fr-FR');
    const nbJours = Math.ceil((d2 - d1) / (1000*60*60*24)) + 1;
    return s1 + ' → ' + s2 + ' (' + nbJours + 'j)';
}
function getNbJours(dateDebut, dateFin){
    if(!dateDebut) return 0;
    if(!dateFin || dateFin === dateDebut) return 1;
    return Math.ceil((new Date(dateFin) - new Date(dateDebut)) / (1000*60*60*24)) + 1;
}

// ===== 9. LANGUE =====
const translations = {
    fr: { loginTitle:'Rasoa Events', loginSub:'Manager · Gestion d\'Événements', loginEmailLabel:'Email', loginPasswordLabel:'Mot de passe', loginBtnText:'✦ Se connecter', loginFooter:'© 2026 · Made with ♥ in Madagascar' },
    en: { loginTitle:'Rasoa Events', loginSub:'Manager · Event Management', loginEmailLabel:'Email', loginPasswordLabel:'Password', loginBtnText:'✦ Sign in', loginFooter:'© 2026 · Made with ♥ in Madagascar' },
    mg: { loginTitle:'Rasoa Events', loginSub:'Manager · Fitantanana hetsika', loginEmailLabel:'Mailaka', loginPasswordLabel:'Teny miafina', loginBtnText:'✦ Hiditra', loginFooter:'© 2026 · Vita tamin\'ny ♥ tany Madagasikara' }
};
let currentLang = localStorage.getItem('rasoa_lang') || 'fr';
function setLanguage(l){
    if(!translations[l]) l = 'fr';
    currentLang = l;
    localStorage.setItem('rasoa_lang', l);
    document.querySelectorAll('.lang-switch button').forEach(b => { b.classList.toggle('active', b.dataset.lang === l); });
}

// ===== 10. INFOS ENTREPRISE =====
function getEntrepriseInfo(){
    const id = getSettingSection('identite');
    return { nom:id.nom, slogan:id.slogan, telephone:id.telephone, email:id.email,
             siteWeb:id.siteWeb, ville:id.ville, pays:id.pays, adresse:id.adresse,
             nif:id.nif, stat:id.stat, rcs:id.rcs, mentionsLegales:id.mentionsLegales, logo:id.logoUrl };
}

// ===== 11. NOTIFICATIONS =====
function updateNotifBadge(){ if(window.Notifications?.refresh) window.Notifications.refresh(); }
function toggleNotifPanel(){ if(window.Notifications?.togglePanel) window.Notifications.togglePanel(); }
function markAllRead(){ if(window.Notifications?.markAllAsRead) window.Notifications.markAllAsRead(); }
function loadNotifications(){ if(window.Notifications?.refresh) return window.Notifications.refresh(); return Promise.resolve(0); }

function addNotification(title, desc, type, link){
    if (typeof window.notify === 'function') { return window.notify(title, desc, type, link); }
    console.warn('[addNotification] notify() non disponible');
}

function saveNotificationsToSupabase(){ }
function renderNotifications(){ }

function clearAllNotifications(){
    if(typeof currentUser === 'undefined' || !currentUser) return;
    if(typeof supabaseClient === 'undefined' || !supabaseClient) return;
    showConfirm('Effacer toutes les notifications ?', 'Confirmation', async () => {
        try{
            await supabaseClient.from('notifications').delete().eq('user_id', currentUser.id);
            if(window.Notifications?.refresh) await window.Notifications.refresh();
            if(window.Notifications?.closePanel) window.Notifications.closePanel();
            showToast('✅ Notifications effacées', 'info');
        }catch(e){ showToast('Erreur: ' + e.message, 'error'); }
    });
}

function markNotifRead(id){
    if(typeof supabaseClient === 'undefined' || !supabaseClient) return;
    supabaseClient.from('notifications').update({ lu: true }).eq('id', id)
        .then(() => { if(window.Notifications?.refresh) window.Notifications.refresh(); })
        .catch(e => console.warn('markNotifRead:', e));
}

async function enablePushNotifications(){
    if(!('Notification' in window)){ showToast('❌ Notifications non supportées', 'error'); return; }
    if(Notification.permission === 'granted'){ showToast('✅ Notifications déjà activées', 'success'); return; }
    try{
        const permission = await Notification.requestPermission();
        if(permission === 'granted'){ showToast('✅ Notifications activées !', 'success'); }
        else { showToast('⚠️ Notifications refusées', 'warning'); }
    }catch(e){ showToast('❌ Erreur: ' + e.message, 'error'); }
}

function sendPushNotification(title, body){
    try{
        if(!('Notification' in window) || Notification.permission !== 'granted') return;
        if(document.visibilityState === 'visible') return;
        const id = getSettingSection('identite');
        new Notification(title, { body, icon: id.logoUrl, tag: 'rasoa-' + Date.now() });
    }catch(e){}
}

// ===== 12. SONS =====
let _audioCtx = null, _audioUnlocked = false;
function unlockAudioContext(){
    try{
        if(!_audioCtx) _audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        if(_audioCtx.state === 'suspended'){ _audioCtx.resume().then(() => { _audioUnlocked = true; }); }
        else { _audioUnlocked = true; }
    }catch(e){}
}
document.addEventListener('click', unlockAudioContext, { once: true });
document.addEventListener('touchstart', unlockAudioContext, { once: true });
document.addEventListener('keydown', unlockAudioContext, { once: true });

function playNotifSound(){
    try{
        if(!_audioCtx) _audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        if(_audioCtx.state === 'suspended') return;
        const osc = _audioCtx.createOscillator(), gain = _audioCtx.createGain();
        osc.connect(gain); gain.connect(_audioCtx.destination);
        osc.frequency.value = 800; gain.gain.value = 0.08;
        osc.start(); setTimeout(() => { osc.stop(); }, 150);
    }catch(e){}
}

// ===== 13. JOURNAL =====
async function logAction(action, details, module){
    const sec = getSettingSection('securite');
    if(!sec.journalActions) return;
    if(typeof currentUser === 'undefined' || !currentUser || typeof supabaseClient === 'undefined' || !supabaseClient) return;
    try{
        await supabaseClient.from('action_log').insert([{ user_id: currentUser.id, action, details: details || '', module: module || 'GENERAL' }]);
    }catch(e){ console.warn('Erreur logAction:', e); }
}
async function logConnexion(email, action){
    const sec = getSettingSection('securite');
    if(!sec.logConnexions) return;
    if(typeof currentUser === 'undefined' || !currentUser || typeof supabaseClient === 'undefined' || !supabaseClient) return;
    try{
        await supabaseClient.from('login_history').insert([{
            user_id: currentUser.id, email: email || currentUser.email,
            action: action || 'login', user_agent: navigator.userAgent.substring(0, 200)
        }]);
        console.log('✅ Connexion enregistrée dans Supabase');
    }catch(e){ console.warn('Erreur logConnexion:', e); }
}

// ===== 14. ALERTES MÉTIER =====
function checkAlertes(){
    const al = getSettingSection('alertes');
    if(!al) return;
    const today = new Date(); today.setHours(0,0,0,0);
    const alerts = [];

    if(al.alerteEcheance && typeof commandesData !== 'undefined'){
        commandesData.forEach(c => {
            if(!c.date) return;
            const d = new Date(c.date); d.setHours(0,0,0,0);
            const diffJours = Math.ceil((d - today) / (1000*60*60*24));
            if(diffJours >= 0 && diffJours <= al.alerteEcheanceJours){
                alerts.push({ title: '📅 Échéance proche', desc: c.nom + ' dans ' + diffJours + 'j', type: 'warning' });
            }
        });
    }
    if(al.alerteTacheRetard && typeof tachesData !== 'undefined'){
        tachesData.forEach(t => {
            if(t.done || t.statut === 'TERMINE') return;
            if(!t.date) return;
            if(new Date(t.date) < today){
                alerts.push({ title: '⏰ Tâche en retard', desc: t.titre, type: 'alerte' });
            }
        });
    }
    if(al.alerteFactureImpayee && typeof facturesData !== 'undefined'){
        facturesData.forEach(f => {
            if(f.statut === 'PAYEE') return;
            if(!f.date) return;
            const diffJours = Math.ceil((today - new Date(f.date)) / (1000*60*60*24));
            if(diffJours >= al.alerteFactureImpayeeJours){
                alerts.push({ title: '💰 Facture impayée', desc: 'FAC-' + String(f.id).padStart(5,'0'), type: 'warning' });
            }
        });
    }
    if(al.alerteCommandeInactive && typeof commandesData !== 'undefined'){
        commandesData.forEach(c => {
            if(c.statut === 'TERMINE' || c.statut === 'ANNULE') return;
            if(!c.created_at) return;
            const diffJours = Math.ceil((today - new Date(c.created_at)) / (1000*60*60*24));
            if(diffJours >= al.alerteCommandeInactiveJours){
                alerts.push({ title: '📋 Commande inactive', desc: c.nom, type: 'info' });
            }
        });
    }

    if(alerts.length > 0){
        alerts.slice(0, 3).forEach(a => {
            if (typeof window.notify === 'function') {
                window.notify(a.title, a.desc, a.type);
            }
        });
    }
}

// ===== 15. SAUVEGARDE AUTO =====
let _autoSaveTimer = null;
function startAutoSave(){
    if(_autoSaveTimer) clearInterval(_autoSaveTimer);
    const comp = getSettingSection('comportement');
    const delay = comp.sauvegardeAutoDelai || 30000;
    _autoSaveTimer = setInterval(() => { }, Math.max(30000, delay * 10));
}

// ===== 16. SKELETON LOADING =====
function showSkeleton(containerId, count, type, loadingText){
    const container = document.getElementById(containerId);
    if(!container) return;
    if(!container.dataset.originalHtml){ container.dataset.originalHtml = container.innerHTML; }
    count = count || 5; type = type || 'table'; loadingText = loadingText || 'Chargement...';
    container.dataset.skeletonActive = 'true';
    let html = '';
    const loadingHeader = '<div class="skeleton-loading-text"><span class="skeleton-spinner"></span><span>' + loadingText + '</span></div>';

    if(type === 'table'){
        html = '<tr><td colspan="20" style="padding:0;border:none;">' + loadingHeader + '</td></tr>';
        for(let i=0;i<count;i++){
            html += '<tr class="skeleton-tr"><td><div class="skeleton-line w-80"></div></td><td><div class="skeleton-line w-60"></div></td><td><div class="skeleton-line w-40"></div></td><td><div class="skeleton-line w-70"></div></td></tr>';
        }
        container.innerHTML = html;
    } else if(type === 'card'){
        html = loadingHeader;
        for(let i=0;i<count;i++){
            html += '<div class="skeleton-card"><div class="skeleton-hdr"><div class="skeleton-line w-40"></div><div class="skeleton-block"></div></div><div class="skeleton-val"></div><div class="skeleton-line w-60"></div></div>';
        }
        container.innerHTML = html;
    } else if(type === 'grid'){
        html = loadingHeader + '<div class="skeleton-grid">';
        for(let i=0;i<count;i++){
            html += '<div class="skeleton-card"><div class="skeleton-hdr"><div class="skeleton-line w-50"></div><div class="skeleton-block"></div></div><div class="skeleton-val"></div><div class="skeleton-line w-70"></div></div>';
        }
        html += '</div>';
        container.innerHTML = html;
    } else if(type === 'list'){
        html = loadingHeader + '<div class="skeleton-list">';
        for(let i=0;i<count;i++){
            html += '<div class="skeleton-list-item"><div class="skeleton-block"></div><div class="skeleton-content"><div class="skeleton-line w-70"></div><div class="skeleton-line w-40"></div></div></div>';
        }
        html += '</div>';
        container.innerHTML = html;
    } else if(type === 'kpi'){
        html = '<div class="skeleton-card"><div class="skeleton-hdr"><div class="skeleton-line w-50"></div><div class="skeleton-block"></div></div><div class="skeleton-val"></div><div class="skeleton-line w-70"></div></div>';
        container.innerHTML = html;
    } else {
        html = loadingHeader;
        for(let i=0;i<count;i++){ html += '<div class="skeleton-line w-100" style="margin-bottom:8px;"></div>'; }
        container.innerHTML = html;
    }
}
function hideSkeleton(containerId){
    const container = document.getElementById(containerId);
    if(!container) return;
    delete container.dataset.skeletonActive;
}
function isSkeletonActive(containerId){
    const container = document.getElementById(containerId);
    if(!container) return false;
    return container.dataset.skeletonActive === 'true';
}

// ===== 17. ERROR BOUNDARY =====
function showErrorBoundary(containerId, message, retryFn){
    const container = document.getElementById(containerId);
    if(!container) return;
    const retryId = 'eb-retry-' + containerId;
    container.innerHTML = '<div class="error-boundary"><div class="eb-icon"><i class="bi bi-exclamation-triangle-fill"></i></div><div class="eb-title">Une erreur est survenue</div><div class="eb-message">' + escapeHtml(message || 'Impossible de charger les données.') + '</div><button class="eb-reload" id="' + retryId + '"><i class="bi bi-arrow-clockwise"></i> Recharger</button></div>';
    if(typeof retryFn === 'function'){
        const btn = document.getElementById(retryId);
        if(btn){ btn.addEventListener('click', function(){ showSkeleton(containerId, 5, 'table'); setTimeout(function(){ retryFn(); }, 200); }); }
    }
}

// ===== 18. PRÉFÉRENCES UTILISATEUR =====
async function loadUserPreferences(){
    if(typeof currentUser === 'undefined' || !currentUser) return null;
    if(typeof supabaseClient === 'undefined' || !supabaseClient) return null;
    try{
        const { data, error } = await supabaseClient
            .from('profiles')
            .select('theme, density, font_size, language, accent_color, secondary_color, notif_push, notif_email, notif_sound, preferences')
            .eq('id', currentUser.id).maybeSingle();
        if(error){ console.warn('Erreur loadUserPreferences:', error); return null; }
        if(!data) return null;

        const s = window.APP_SETTINGS || {};
        if(!s.apparence) s.apparence = {};
        if(!s.langue) s.langue = {};
        if(!s.notifications) s.notifications = {};

        if(data.theme) s.apparence.theme = data.theme;
        if(data.density) s.apparence.densite = data.density;
        if(data.font_size) s.apparence.taillePolice = data.font_size;
        if(data.accent_color) s.apparence.couleurAccent = data.accent_color;
        if(data.secondary_color) s.apparence.couleurSecondaire = data.secondary_color;
        if(data.language) s.langue.langue = data.language;
        if(data.notif_push !== null) s.notifications.pushActif = data.notif_push;
        if(data.notif_email !== null) s.notifications.notifEmail = data.notif_email;
        if(data.notif_sound !== null) s.notifications.sonActif = data.notif_sound;
        if(data.preferences && typeof data.preferences === 'object'){
            s.apparence = { ...s.apparence, ...(data.preferences.apparence || {}) };
            s.langue = { ...s.langue, ...(data.preferences.langue || {}) };
            s.notifications = { ...s.notifications, ...(data.preferences.notifications || {}) };
        }
        window.APP_SETTINGS = s;
        console.log('✅ Préférences utilisateur chargées');
        return s;
    }catch(e){ console.warn('Erreur loadUserPreferences:', e); return null; }
}

async function saveUserPreference(key, value){
    if(typeof currentUser === 'undefined' || !currentUser) return false;
    if(typeof supabaseClient === 'undefined' || !supabaseClient) return false;
    const columnMap = {
        'theme':'theme','densite':'density','taillePolice':'font_size','langue':'language',
        'couleurAccent':'accent_color','couleurSecondaire':'secondary_color',
        'pushActif':'notif_push','notifEmail':'notif_email','sonActif':'notif_sound'
    };
    const column = columnMap[key];
    if(!column){ console.warn('Colonne inconnue:', key); return false; }
    try{
        const update = { updated_at: new Date().toISOString() };
        update[column] = value;
        const { error } = await supabaseClient.from('profiles').update(update).eq('id', currentUser.id);
        if(error){ console.warn('Erreur saveUserPreference:', error); return false; }
        console.log('✅ Préférence sauvegardée:', key, '=', value);
        return true;
    }catch(e){ console.warn('Erreur saveUserPreference:', e); return false; }
}

async function applyAndSavePreference(key, value){
    const s = window.APP_SETTINGS || {};
    if(!s.apparence) s.apparence = {};
    if(!s.langue) s.langue = {};
    if(!s.notifications) s.notifications = {};
    switch(key){
        case 'theme': s.apparence.theme = value; break;
        case 'densite': s.apparence.densite = value; break;
        case 'taillePolice': s.apparence.taillePolice = value; break;
        case 'langue': s.langue.langue = value; break;
        case 'couleurAccent': s.apparence.couleurAccent = value; break;
        case 'couleurSecondaire': s.apparence.couleurSecondaire = value; break;
        case 'pushActif': s.notifications.pushActif = value; break;
        case 'notifEmail': s.notifications.notifEmail = value; break;
        case 'sonActif': s.notifications.sonActif = value; break;
    }
    window.APP_SETTINGS = s;
    applyAppSettings();
    await saveUserPreference(key, value);
    return true;
}

// ===== 19. TEST NOTIFICATION =====
async function testMyNotification(){
    try{
        if(typeof showToast === 'function'){ showToast('🔔 Test de notification réussi !', 'success'); }
        if(window.notify){
            await window.notify(
                'Test de notification',
                'Cette notification a été créée depuis la page Profil.',
                'info',
                '/profil'
            );
            if(typeof showToast === 'function'){ showToast('✅ Notification créée dans Supabase', 'success'); }
        } else {
            if(typeof showToast === 'function'){ showToast('⚠️ notify() indisponible', 'warning'); }
        }
    }catch(e){
        console.error('[test-notif] error:', e);
        if(typeof showToast === 'function'){ showToast('❌ Erreur : ' + e.message, 'error'); }
    }
}

// ============================================================
// PARTAGE NATIF (Bug 5)
// ============================================================
async function shareNative({ title, text, url }) {
    if (navigator.share) {
        try {
            await navigator.share({ title, text, url: url || location.href });
            return true;
        } catch (e) {
            if (e.name !== 'AbortError') console.warn('[share]', e);
            return false;
        }
    }
    try {
        await navigator.clipboard.writeText(url || location.href);
        if (typeof showToast === 'function') showToast('🔗 Lien copié', 'success');
        return true;
    } catch (e) {
        return false;
    }
}

// ===== 20. FORCE BLANC AU HOVER =====
(function(){
    function forceWhite(btn){
        btn.style.setProperty('color', '#ffffff', 'important');
        btn.querySelectorAll('*').forEach(el => {
            el.style.setProperty('color', '#ffffff', 'important');
            el.style.setProperty('-webkit-text-fill-color', '#ffffff', 'important');
        });
    }
    function resetColor(btn){
        btn.style.removeProperty('color');
        btn.querySelectorAll('*').forEach(el => {
            el.style.removeProperty('color');
            el.style.removeProperty('-webkit-text-fill-color');
        });
    }
    function attachHoverFix(){
        document.querySelectorAll('.btn-export-excel, .btn-pdf, .btn-print-pdf').forEach(function(btn){
            if(btn.dataset.hoverFixed) return;
            btn.dataset.hoverFixed = '1';
            btn.addEventListener('mouseenter', function(){ forceWhite(btn); });
            btn.addEventListener('mouseleave', function(){ resetColor(btn); });
            btn.addEventListener('touchstart', function(){ forceWhite(btn); }, { passive: true });
            btn.addEventListener('touchend', function(){ setTimeout(function(){ resetColor(btn); }, 500); }, { passive: true });
        });
    }
    if(document.readyState === 'loading'){ document.addEventListener('DOMContentLoaded', attachHoverFix); }
    else { attachHoverFix(); }
    const observer = new MutationObserver(attachHoverFix);
    if(document.body){ observer.observe(document.body, { childList: true, subtree: true }); }
})();

// ===== 21. EXPOSITION GLOBALE =====
window.DEFAULT_SETTINGS = DEFAULT_SETTINGS;
window.SETTINGS_KEY = SETTINGS_KEY;
window.getSettingSection = getSettingSection;
window.loadAppSettings = loadAppSettings;
window.applyAppSettings = applyAppSettings;
window.mergeSettings = mergeSettings;
window.formatMoney = formatMoney;
window.fmtMoney = fmtMoney;
window.formatDateBySettings = formatDateBySettings;
window.getDefaultTVA = getDefaultTVA;
window.getDefaultAcompte = getDefaultAcompte;
window.escapeHtml = escapeHtml;
window.safeNumParse = safeNumParse;
window.showToast = showToast;
window.showConfirm = showConfirm;
window.closeConfirm = closeConfirm;
window.openModal = openModal;
window.closeModal = closeModal;
window.unlockScroll = unlockScroll;
window.applyTheme = applyTheme;
window.loadTheme = loadTheme;
window.toggleDarkMode = toggleDarkMode;
window.formatPeriode = formatPeriode;
window.getNbJours = getNbJours;
window.setLanguage = setLanguage;
window.getEntrepriseInfo = getEntrepriseInfo;
window.addNotification = addNotification;
window.updateNotifBadge = updateNotifBadge;
window.markAllRead = markAllRead;
window.clearAllNotifications = clearAllNotifications;
window.markNotifRead = markNotifRead;
window.toggleNotifPanel = toggleNotifPanel;
window.loadNotifications = loadNotifications;
window.enablePushNotifications = enablePushNotifications;
window.sendPushNotification = sendPushNotification;
window.playNotifSound = playNotifSound;
window.unlockAudioContext = unlockAudioContext;
window.logAction = logAction;
window.logConnexion = logConnexion;
window.checkAlertes = checkAlertes;
window.startAutoSave = startAutoSave;
window.showSkeleton = showSkeleton;
window.hideSkeleton = hideSkeleton;
window.isSkeletonActive = isSkeletonActive;
window.showErrorBoundary = showErrorBoundary;
window.loadUserPreferences = loadUserPreferences;
window.saveUserPreference = saveUserPreference;
window.applyAndSavePreference = applyAndSavePreference;
window.testMyNotification = testMyNotification;
window.shareNative = shareNative;
window.translations = translations;

console.log('📦 utils.js chargé (v2.2 — modales scroll + partage natif)');