// ============================================================
// RASOA EVENTS — Chargement et application des paramètres
// Fichier : js/settings-loader.js
// Version : 1.1 — IIFE wrapper (anti-conflit avec utils.js)
// ============================================================
(function () {
    'use strict';

    const SETTINGS_KEY = 'rasoa_settings_v1';

const DEFAULT_SETTINGS = {
    identite: {
        nom: 'RASOA EVENTS',
        slogan: 'Events & Pâtisseries',
        logoUrl: 'https://i.ibb.co/XfGpMHCb/logo3.png',
        telephone: '+261 34 70 636 04',
        email: 'contact@rasoa-events.mg',
        siteWeb: '',
        adresse: 'Anjanahary - Pavé cimetière',
        ville: 'Antananarivo',
        pays: 'Madagascar',
        nif: '',
        stat: '',
        rcs: '',
        mentionsLegales: ''
    },
    apparence: {
        theme: 'dark',
        couleurAccent: '#6C2BD9',
        couleurSecondaire: '#EC4899',
        animations: true,
        densite: 'confort',
        taillePolice: 'normale',
        fondAnime: true,
        coinsArrondis: true
    },
    langue: {
        langue: 'fr',
        devise: 'Ar',
        positionDevise: 'apres',
        formatDate: 'DD/MM/YYYY',
        fuseau: 'Indian/Antananarivo',
        premierJourSemaine: 1
    },
    finance: {
        tvaDefaut: 20,
        tauxAcompteDefaut: 30,
        arrondi: 1000,
        formatMontant: 'espace',
        conditionsPaiement: 'Acompte de 30% à la commande, solde avant l\'événement',
        delaiPaiement: 7,
        penalitesRetard: 0
    },
    documents: {
        afficherLogo: true,
        afficherSignatures: true,
        afficherQRCode: true,
        afficherMentions: true,
        enTetePersonnalise: '',
        piedPagePersonnalise: 'Merci de votre confiance !',
        couleurDocuments: '#C9A24F',
        policeDocuments: 'Montserrat'
    },
    notifications: {
        pushActif: true,
        sonActif: true,
        notifNouvelleCommande: true,
        notifNouveauDevis: true,
        notifFacturePayee: true,
        notifTacheAssignee: true,
        notifRappelJour: true,
        notifValidation: true
    },
    alertes: {
        alerteEcheance: true,
        alerteEcheanceJours: 7,
        alerteStockBas: true,
        alerteTacheRetard: true,
        alerteCommandeInactive: true,
        alerteCommandeInactiveJours: 14,
        alerteFactureImpayee: true,
        alerteFactureImpayeeJours: 30
    },
    comportement: {
        dragDropActif: true,
        raccourcisActifs: true,
        sauvegardeAuto: true,
        sauvegardeAutoDelai: 3000,
        pageDemarrage: '/dashboard',
        afficherAide: true,
        modeExpert: false
    },
    securite: {
        deuxFA: false,
        dureeSession: 24,
        journalActions: true,
        logConnexions: true,
        masquerMontants: false
    },
    donnees: {
        derniereSauvegarde: null,
        sauvegardeAuto: true,
        frequenceSauvegarde: 24
    }
};

// Variable globale exposée partout
window.APP_SETTINGS = JSON.parse(JSON.stringify(DEFAULT_SETTINGS));

// ============================================================
// ===== CHARGEMENT =====
// ============================================================
async function loadAppSettings(){
    // 1. Essayer Supabase
    try{
        if(typeof supabaseClient !== 'undefined' && supabaseClient){
            const remote = await getAppSettings();
            if(remote && typeof remote === 'object' && Object.keys(remote).length > 0){
                window.APP_SETTINGS = mergeSettings(DEFAULT_SETTINGS, remote);
                localStorage.setItem(SETTINGS_KEY, JSON.stringify(window.APP_SETTINGS));
                console.log('✅ Paramètres chargés depuis Supabase');
                return window.APP_SETTINGS;
            }
        }
    }catch(e){
        console.warn('⚠️ Supabase indisponible pour settings, fallback localStorage');
    }

    // 2. Fallback localStorage
    const local = localStorage.getItem(SETTINGS_KEY);
    if(local){
        try{
            const parsed = JSON.parse(local);
            window.APP_SETTINGS = mergeSettings(DEFAULT_SETTINGS, parsed);
            console.log('✅ Paramètres chargés depuis localStorage');
            return window.APP_SETTINGS;
        }catch(e){}
    }

    // 3. Défauts
    console.log('ℹ️ Paramètres par défaut');
    return window.APP_SETTINGS;
}

function mergeSettings(defaults, saved){
    const merged = JSON.parse(JSON.stringify(defaults));
    Object.keys(saved).forEach(key => {
        if(typeof saved[key] === 'object' && saved[key] !== null && !Array.isArray(saved[key])){
            merged[key] = { ...(merged[key] || {}), ...saved[key] };
        } else {
            merged[key] = saved[key];
        }
    });
    return merged;
}

// ============================================================
// ===== APPLICATION VISUELLE =====
// ============================================================
function applyAppSettings(){
    const s = window.APP_SETTINGS;
    if(!s) return;

    // 1. Thème
    if(s.apparence.theme === 'light'){
        document.documentElement.setAttribute('data-theme', 'light');
    } else {
        document.documentElement.removeAttribute('data-theme');
    }

    // 2. Couleurs
    if(s.apparence.couleurAccent){
        document.documentElement.style.setProperty('--primary', s.apparence.couleurAccent);
    }
    if(s.apparence.couleurSecondaire){
        document.documentElement.style.setProperty('--secondary', s.apparence.couleurSecondaire);
    }

    // 3. Densité
    document.body.setAttribute('data-densite', s.apparence.densite || 'confort');
    document.body.setAttribute('data-font-size', s.apparence.taillePolice || 'normale');

    // 4. Animations
    document.body.classList.toggle('no-animations', !s.apparence.animations);

    // 5. Masquer montants (sécurité)
    if(s.securite && s.securite.masquerMontants){
        document.body.classList.add('hide-amount');
    } else {
        document.body.classList.remove('hide-amount');
    }

    // 6. Langue
    if(s.langue && s.langue.langue && typeof setLanguage === 'function'){
        try{ setLanguage(s.langue.langue); }catch(e){}
    }
}

// ============================================================
// ===== HELPERS EXPLOITABLES =====
// ============================================================

// Formater un montant avec devise + arrondi + format
function formatMoney(value, options){
    options = options || {};
    const s = window.APP_SETTINGS;
    let n = parseFloat(value) || 0;

    // Arrondi
    if(s.finance.arrondi > 0 && !options.noRound){
        n = Math.round(n / s.finance.arrondi) * s.finance.arrondi;
    }

    // Format des milliers
    let formatted = n.toLocaleString('fr-FR');
    if(s.finance.formatMontant === 'virgule'){
        formatted = n.toLocaleString('en-US');
    } else if(s.finance.formatMontant === 'point'){
        formatted = n.toLocaleString('de-DE');
    }

    // Devise
    const devise = s.langue.devise || 'Ar';
    if(s.langue.positionDevise === 'avant'){
        return devise + ' ' + formatted;
    }
    return formatted + ' ' + devise;
}

// Alias simple
function fmtMoney(v){ return formatMoney(v); }

// Formater une date selon le format choisi
function formatDateBySettings(date, options){
    if(!date) return '-';
    const d = new Date(date);
    if(isNaN(d.getTime())) return '-';

    const s = window.APP_SETTINGS;
    const fmt = s.langue.formatDate || 'DD/MM/YYYY';
    const day = String(d.getDate()).padStart(2, '0');
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const year = d.getFullYear();

    let result;
    if(fmt === 'MM/DD/YYYY') result = month + '/' + day + '/' + year;
    else if(fmt === 'YYYY-MM-DD') result = year + '-' + month + '-' + day;
    else result = day + '/' + month + '/' + year;

    if(options && options.withTime){
        const h = String(d.getHours()).padStart(2, '0');
        const m = String(d.getMinutes()).padStart(2, '0');
        result += ' ' + h + ':' + m;
    }
    return result;
}

// Récupérer la TVA par défaut
function getDefaultTVA(){
    return parseFloat(window.APP_SETTINGS.finance.tvaDefaut) || 20;
}

// Récupérer le taux d'acompte par défaut
function getDefaultAcompte(){
    return parseFloat(window.APP_SETTINGS.finance.tauxAcompteDefaut) || 30;
}

// Infos entreprise enrichies (pour PDF)
function getEntrepriseInfoFromSettings(){
    const s = window.APP_SETTINGS;
    return {
        nom: s.identite.nom,
        slogan: s.identite.slogan,
        telephone: s.identite.telephone,
        email: s.identite.email,
        siteWeb: s.identite.siteWeb,
        ville: s.identite.ville,
        pays: s.identite.pays,
        adresse: s.identite.adresse,
        nif: s.identite.nif,
        stat: s.identite.stat,
        rcs: s.identite.rcs,
        mentionsLegales: s.identite.mentionsLegales,
        logo: s.identite.logoUrl
    };
}

// Vérifier si une alerte doit être déclenchée
function shouldShowAlerte(type){
    const a = window.APP_SETTINGS.alertes;
    switch(type){
        case 'echeance': return a.alerteEcheance;
        case 'stock': return a.alerteStockBas;
        case 'tache_retard': return a.alerteTacheRetard;
        case 'commande_inactive': return a.alerteCommandeInactive;
        case 'facture_impayee': return a.alerteFactureImpayee;
        default: return false;
    }
}

// Vérifier si une notification est activée
function shouldNotify(type){
    const n = window.APP_SETTINGS.notifications;
    switch(type){
        case 'nouvelle_commande': return n.notifNouvelleCommande;
        case 'nouveau_devis': return n.notifNouveauDevis;
        case 'facture_payee': return n.notifFacturePayee;
        case 'tache_assignee': return n.notifTacheAssignee;
        case 'rappel_jour': return n.notifRappelJour;
        case 'validation': return n.notifValidation;
        default: return true;
    }
}

// Journal des actions (si activé)
function logAction(action, details){
    if(!window.APP_SETTINGS.securite.journalActions) return;
    try{
        const log = JSON.parse(localStorage.getItem('rasoa_action_log') || '[]');
        log.unshift({
            action: action,
            details: details || '',
            user: (typeof currentUser !== 'undefined' && currentUser) ? currentUser.email : 'anonyme',
            date: new Date().toISOString()
        });
        localStorage.setItem('rasoa_action_log', JSON.stringify(log.slice(0, 200)));
    }catch(e){}
}

// ============================================================
// ===== EXPOSITION =====
// ============================================================
window.DEFAULT_SETTINGS = DEFAULT_SETTINGS;
window.loadAppSettings = loadAppSettings;
window.applyAppSettings = applyAppSettings;
window.formatMoney = formatMoney;
window.fmtMoney = fmtMoney;
window.formatDateBySettings = formatDateBySettings;
window.getDefaultTVA = getDefaultTVA;
window.getDefaultAcompte = getDefaultAcompte;
window.getEntrepriseInfoFromSettings = getEntrepriseInfoFromSettings;
window.shouldShowAlerte = shouldShowAlerte;
window.shouldNotify = shouldNotify;
window.logAction = logAction;

console.log('📦 settings-loader.js chargé');

})();
