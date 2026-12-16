// ============================================================
// RASOA EVENTS — Page Paramètres
// Fichier : js/page-parametres.js
// Version : 2.2 (notify + integration globale)
// ============================================================

let _originalSettings = null;
let _currentSection = null;
let _pendingSettings = null;
let _hasUnsavedChanges = false;

// ===== SAUVEGARDE SUPABASE =====
async function persistSettings(){
    try{
        if(typeof saveAppSettings !== 'function'){
            throw new Error('saveAppSettings non définie (supabase.js non chargé)');
        }
        await saveAppSettings(window.APP_SETTINGS);
        console.log('✅ Paramètres sauvegardés dans Supabase');
        localStorage.setItem(SETTINGS_KEY, JSON.stringify(window.APP_SETTINGS));
        syncSettingsToLocalStorage(window.APP_SETTINGS);
        return true;
    }catch(err){
        console.error('❌ Erreur persistance Supabase:', err);
        localStorage.setItem(SETTINGS_KEY, JSON.stringify(window.APP_SETTINGS));
        syncSettingsToLocalStorage(window.APP_SETTINGS);
        throw err;
    }
}

function syncSettingsToLocalStorage(s){
    if(!s) return;
    if(s.langue){
        if(s.langue.langue) localStorage.setItem('rasoa_lang', s.langue.langue);
        if(s.langue.devise) localStorage.setItem('rasoa_devise', s.langue.devise);
    }
    if(s.apparence){
        if(s.apparence.theme) localStorage.setItem('rasoa_theme', s.apparence.theme);
        if(s.apparence.couleurAccent) localStorage.setItem('rasoa_couleur_accent', s.apparence.couleurAccent);
        if(s.apparence.couleurSecondaire) localStorage.setItem('rasoa_couleur_secondaire', s.apparence.couleurSecondaire);
    }
    if(s.identite){
        localStorage.setItem('entreprise_nom', s.identite.nom);
        localStorage.setItem('entreprise_logo', s.identite.logoUrl);
        localStorage.setItem('entreprise_telephone', s.identite.telephone);
        localStorage.setItem('entreprise_email', s.identite.email);
        localStorage.setItem('entreprise_ville', s.identite.ville);
        localStorage.setItem('entreprise_pays', s.identite.pays);
        localStorage.setItem('entreprise_adresse', s.identite.adresse);
    }
}

function applyVisualSettings(){
    if(typeof applyAppSettings === 'function'){
        applyAppSettings();
    }
}

// ===== INITIALISATION =====
document.addEventListener('DOMContentLoaded', async () => {
    console.log('⚙️ Page Paramètres — initialisation');

    const ok = await initPage('parametres');
    if(!ok) return;

    if(typeof currentRole !== 'undefined' && currentRole !== 'ADMIN'){
        showToast('🔒 Accès réservé aux administrateurs', 'error');
        setTimeout(() => { window.location.href = '/dashboard'; }, 1500);
        return;
    }

    if(typeof mergeSettings === 'function' && typeof DEFAULT_SETTINGS !== 'undefined'){
        window.APP_SETTINGS = mergeSettings(DEFAULT_SETTINGS, window.APP_SETTINGS || {});
    }

    const loader = document.getElementById('loader');
    if(loader) loader.classList.add('hidden');

    const app = document.getElementById('app');
    if(app) app.classList.add('active');

    applyVisualSettings();

    console.log('✅ Page Paramètres prête');
});

// ===== OUVRIR UNE SECTION =====
function openSection(sectionKey){
    _currentSection = sectionKey;
    _pendingSettings = (typeof mergeSettings === 'function')
        ? mergeSettings(DEFAULT_SETTINGS, window.APP_SETTINGS || {})
        : JSON.parse(JSON.stringify(window.APP_SETTINGS || {}));
    _hasUnsavedChanges = false;

    const titles = {
        identite: { icon: 'bi-building', title: '🏢 Identité de l\'entreprise' },
        apparence: { icon: 'bi-palette-fill', title: '🎨 Apparence' },
        langue: { icon: 'bi-globe2', title: '🌍 Langue & Région' },
        finance: { icon: 'bi-cash-stack', title: '💰 Finance' },
        documents: { icon: 'bi-file-earmark-pdf-fill', title: '📄 Documents PDF' },
        notifications: { icon: 'bi-bell-fill', title: '🔔 Notifications' },
        alertes: { icon: 'bi-exclamation-triangle-fill', title: '⚠️ Alertes métier' },
        comportement: { icon: 'bi-sliders2', title: '⚙️ Comportement' },
        securite: { icon: 'bi-shield-lock-fill', title: '🔐 Sécurité' },
        donnees: { icon: 'bi-database-fill', title: '💾 Données' }
    };

    const info = titles[sectionKey];
    if(!info) return;

    document.getElementById('sectionTitle').textContent = info.title;
    document.getElementById('sectionIcon').className = 'bi ' + info.icon + ' text-cosmic';

    const footer = document.getElementById('sectionModalFooter');
    if(footer) footer.style.display = 'flex';

    const body = document.getElementById('sectionBody');
    body.innerHTML = renderSectionHTML(sectionKey, _pendingSettings[sectionKey] || {});

    openModal('sectionModal');
}

// ===== RENDU DES SECTIONS =====
function renderSectionHTML(section, data){
    if(!data) data = (DEFAULT_SETTINGS[section] || {});
    if(typeof DEFAULT_SETTINGS !== 'undefined' && DEFAULT_SETTINGS[section]){
        data = Object.assign({}, DEFAULT_SETTINGS[section], data);
    }
    switch(section){
        case 'identite': return renderIdentite(data);
        case 'apparence': return renderApparence(data);
        case 'langue': return renderLangue(data);
        case 'finance': return renderFinance(data);
        case 'documents': return renderDocuments(data);
        case 'notifications': return renderNotifications(data);
        case 'alertes': return renderAlertes(data);
        case 'comportement': return renderComportement(data);
        case 'securite': return renderSecurite(data);
        case 'donnees': return renderDonnees(data);
        default: return '<p>Section inconnue</p>';
    }
}

// ===== HELPERS DE RENDU =====
function fieldText(key, label, value, placeholder, hint){
    return '<div class="form-group">'
        + '<label class="form-label">' + label + '</label>'
        + '<input type="text" class="form-control" data-key="' + key + '" value="' + escapeHtml(value || '') + '" placeholder="' + escapeHtml(placeholder || '') + '" onchange="markDirty()">'
        + (hint ? '<div class="field-hint">' + hint + '</div>' : '')
        + '</div>';
}
function fieldNumber(key, label, value, min, max, step, hint){
    return '<div class="form-group">'
        + '<label class="form-label">' + label + '</label>'
        + '<input type="number" class="form-control" data-key="' + key + '" value="' + (value || 0) + '" min="' + (min || 0) + '" max="' + (max || 999999999) + '" step="' + (step || 1) + '" onchange="markDirty()">'
        + (hint ? '<div class="field-hint">' + hint + '</div>' : '')
        + '</div>';
}
function fieldTextarea(key, label, value, placeholder, rows){
    return '<div class="form-group">'
        + '<label class="form-label">' + label + '</label>'
        + '<textarea class="form-control" data-key="' + key + '" rows="' + (rows || 3) + '" placeholder="' + escapeHtml(placeholder || '') + '" onchange="markDirty()">' + escapeHtml(value || '') + '</textarea>'
        + '</div>';
}
function fieldSelect(key, label, value, options, hint){
    return '<div class="form-group">'
        + '<label class="form-label">' + label + '</label>'
        + '<select class="form-control" data-key="' + key + '" onchange="markDirty()">'
        + options.map(o => '<option value="' + o.value + '"' + (String(o.value) === String(value) ? ' selected' : '') + '>' + o.label + '</option>').join('')
        + '</select>'
        + (hint ? '<div class="field-hint">' + hint + '</div>' : '')
        + '</div>';
}
function fieldToggle(key, label, value, desc){
    return '<div class="form-group toggle-group">'
        + '<div style="display:flex;justify-content:space-between;align-items:center;gap:12px;">'
        + '<div style="flex:1;min-width:0;">'
        + '<div class="toggle-label">' + label + '</div>'
        + (desc ? '<div class="toggle-desc">' + desc + '</div>' : '')
        + '</div>'
        + '<label class="toggle-switch">'
        + '<input type="checkbox" data-key="' + key + '"' + (value ? ' checked' : '') + ' onchange="markDirty()">'
        + '<span class="toggle-slider"></span>'
        + '</label>'
        + '</div>'
        + '</div>';
}

// ===== 1. IDENTITÉ =====
function renderIdentite(d){
    let html = '';
    html += '<div class="section-block">';
    html += '<div class="section-block-title">🏢 Informations générales</div>';
    html += fieldText('nom', 'Nom de l\'entreprise *', d.nom, 'RASOA EVENTS');
    html += fieldText('slogan', 'Slogan', d.slogan, 'Events & Pâtisseries');
    html += fieldText('logoUrl', 'URL du logo', d.logoUrl, 'https://...', 'Format carré recommandé (200x200 minimum)');
    html += '</div>';

    html += '<div class="section-block">';
    html += '<div class="section-block-title">📞 Coordonnées</div>';
    html += '<div class="form-row">'
        + fieldText('telephone', 'Téléphone', d.telephone, '+261 ...')
        + fieldText('email', 'Email', d.email, 'contact@...')
        + '</div>';
    html += fieldText('siteWeb', 'Site web (optionnel)', d.siteWeb, 'https://...');
    html += fieldText('adresse', 'Adresse', d.adresse, 'Rue, quartier...');
    html += '<div class="form-row">'
        + fieldText('ville', 'Ville', d.ville, 'Antananarivo')
        + fieldText('pays', 'Pays', d.pays, 'Madagascar')
        + '</div>';
    html += '</div>';

    html += '<div class="section-block">';
    html += '<div class="section-block-title">📋 Informations légales</div>';
    html += '<div class="form-row">'
        + fieldText('nif', 'NIF', d.nif, 'Numéro fiscal')
        + fieldText('stat', 'STAT', d.stat, 'Numéro statistique')
        + '</div>';
    html += fieldText('rcs', 'RCS', d.rcs, 'Registre du commerce');
    html += fieldTextarea('mentionsLegales', 'Mentions légales (apparaîtront sur les PDF)', d.mentionsLegales, 'Ex: SARL au capital de ...', 3);
    html += '</div>';
    return html;
}

// ===== 2. APPARENCE =====
function renderApparence(d){
    let html = '';
    html += '<div class="section-block">';
    html += '<div class="section-block-title">🎨 Thème</div>';
    html += '<div class="form-group">'
        + '<label class="form-label">Thème de l\'interface</label>'
        + '<div class="theme-picker">'
        + '<label class="theme-option ' + (d.theme === 'dark' ? 'active' : '') + '">'
        + '<input type="radio" name="theme-picker" data-key="theme" value="dark"' + (d.theme === 'dark' ? ' checked' : '') + ' onchange="markDirty();applyThemePreview(\'dark\')">'
        + '<div class="to-preview dark"><i class="bi bi-moon-stars-fill"></i></div>'
        + '<div class="to-label">Sombre</div>'
        + '</label>'
        + '<label class="theme-option ' + (d.theme === 'light' ? 'active' : '') + '">'
        + '<input type="radio" name="theme-picker" data-key="theme" value="light"' + (d.theme === 'light' ? ' checked' : '') + ' onchange="markDirty();applyThemePreview(\'light\')">'
        + '<div class="to-preview light"><i class="bi bi-sun-fill"></i></div>'
        + '<div class="to-label">Clair</div>'
        + '</label>'
        + '</div>'
        + '</div>';
    html += '<div class="form-row">'
        + '<div class="form-group"><label class="form-label">Couleur principale</label>'
        + '<input type="color" class="form-control color-input" data-key="couleurAccent" value="' + d.couleurAccent + '" onchange="markDirty();applyColorPreview(\'primary\', this.value)"></div>'
        + '<div class="form-group"><label class="form-label">Couleur secondaire</label>'
        + '<input type="color" class="form-control color-input" data-key="couleurSecondaire" value="' + d.couleurSecondaire + '" onchange="markDirty();applyColorPreview(\'secondary\', this.value)"></div>'
        + '</div>';
    html += '</div>';

    html += '<div class="section-block">';
    html += '<div class="section-block-title">📐 Affichage</div>';
    html += fieldSelect('densite', 'Densité d\'affichage', d.densite, [
        { value: 'compact', label: 'Compact (plus d\'infos à l\'écran)' },
        { value: 'confort', label: 'Confort (équilibré)' },
        { value: 'spacieux', label: 'Spacieux (aéré)' }
    ]);
    html += fieldSelect('taillePolice', 'Taille du texte', d.taillePolice, [
        { value: 'petite', label: 'Petite' },
        { value: 'normale', label: 'Normale' },
        { value: 'grande', label: 'Grande' }
    ]);
    html += '</div>';

    html += '<div class="section-block">';
    html += '<div class="section-block-title">✨ Effets visuels</div>';
    html += fieldToggle('animations', 'Animations', d.animations, 'Activer les transitions et effets visuels');
    html += fieldToggle('fondAnime', 'Fond animé', d.fondAnime, 'Effets de lumière en arrière-plan');
    html += fieldToggle('coinsArrondis', 'Coins arrondis', d.coinsArrondis, 'Style arrondi pour les cartes et boutons');
    html += '</div>';
    return html;
}

// ===== 3. LANGUE =====
function renderLangue(d){
    let html = '';
    html += '<div class="section-block">';
    html += '<div class="section-block-title">🌍 Langue & Devise</div>';
    html += fieldSelect('langue', 'Langue de l\'interface', d.langue, [
        { value: 'fr', label: '🇫🇷 Français' },
        { value: 'en', label: '🇬🇧 English' },
        { value: 'mg', label: '🇲🇬 Malagasy' }
    ]);
    html += '<div class="form-row">'
        + fieldText('devise', 'Devise', d.devise, 'Ar, €, $...')
        + fieldSelect('positionDevise', 'Position de la devise', d.positionDevise, [
            { value: 'avant', label: 'Avant (Ar 1 000)' },
            { value: 'apres', label: 'Après (1 000 Ar)' }
        ])
        + '</div>';
    html += '</div>';

    html += '<div class="section-block">';
    html += '<div class="section-block-title">📅 Dates & Fuseau horaire</div>';
    html += fieldSelect('formatDate', 'Format de date', d.formatDate, [
        { value: 'DD/MM/YYYY', label: 'JJ/MM/AAAA (31/12/2026)' },
        { value: 'MM/DD/YYYY', label: 'MM/JJ/AAAA (12/31/2026)' },
        { value: 'YYYY-MM-DD', label: 'AAAA-MM-JJ (2026-12-31)' }
    ]);
    html += fieldSelect('fuseau', 'Fuseau horaire', d.fuseau, [
        { value: 'Indian/Antananarivo', label: 'Madagascar (GMT+3)' },
        { value: 'Europe/Paris', label: 'Paris (GMT+1/+2)' },
        { value: 'UTC', label: 'UTC' }
    ]);
    html += fieldSelect('premierJourSemaine', 'Premier jour de la semaine', String(d.premierJourSemaine), [
        { value: '1', label: 'Lundi' },
        { value: '0', label: 'Dimanche' }
    ]);
    html += '</div>';
    return html;
}

// ===== 4. FINANCE =====
function renderFinance(d){
    let html = '';
    html += '<div class="section-block">';
    html += '<div class="section-block-title">💰 Acomptes</div>';
    html += fieldNumber('tauxAcompteDefaut', 'Taux d\'acompte par défaut (%)', d.tauxAcompteDefaut, 0, 100, 5);
    html += '</div>';

    html += '<div class="section-block">';
    html += '<div class="section-block-title">💵 Montants</div>';
    html += '<div class="form-row">'
        + fieldSelect('formatMontant', 'Format des milliers', d.formatMontant, [
            { value: 'espace', label: '1 000 000 (espace)' },
            { value: 'virgule', label: '1,000,000 (virgule)' },
            { value: 'point', label: '1.000.000 (point)' }
        ])
        + '</div>';
    html += '<div class="field-hint" style="margin-top:8px;">ℹ️ Les montants sont utilisés exactement comme saisis, sans arrondi.</div>';
    html += '</div>';

    html += '<div class="section-block">';
    html += '<div class="section-block-title">📝 Conditions de paiement</div>';
    html += fieldNumber('delaiPaiement', 'Délai de paiement (jours avant événement)', d.delaiPaiement, 0, 365, 1, 'Nombre de jours avant l\'événement où le solde doit être réglé');
    html += fieldTextarea('conditionsPaiement', 'Conditions générales', d.conditionsPaiement, '', 3, 'Apparaîtront sur les devis et factures');
    html += fieldNumber('penalitesRetard', 'Pénalités de retard (% par mois)', d.penalitesRetard, 0, 50, 0.5, '0 = pas de pénalité');
    html += '</div>';
    return html;
}

// ===== 5. DOCUMENTS PDF =====
function renderDocuments(d){
    let html = '';
    html += '<div class="section-block">';
    html += '<div class="section-block-title">📄 Contenu des documents</div>';
    html += fieldToggle('afficherLogo', 'Afficher le logo', d.afficherLogo, 'Logo en en-tête des documents PDF');
    html += fieldToggle('afficherSignatures', 'Afficher les signatures', d.afficherSignatures, 'Zone de signature client + responsable');
    html += fieldToggle('afficherMentions', 'Afficher les mentions légales', d.afficherMentions, 'NIF, STAT, RCS apparaîtront en pied de page');
    html += '</div>';

    html += '<div class="section-block">';
    html += '<div class="section-block-title">📝 Textes personnalisés</div>';
    html += fieldTextarea('enTetePersonnalise', 'En-tête personnalisé (optionnel)', d.enTetePersonnalise, 'Texte qui apparaîtra en haut de chaque document', 2);
    html += fieldTextarea('piedPagePersonnalise', 'Pied de page personnalisé', d.piedPagePersonnalise, 'Merci de votre confiance !', 2);
    html += '</div>';

    html += '<div class="section-block">';
    html += '<div class="section-block-title">🎨 Style des documents</div>';
    html += '<div class="form-group"><label class="form-label">Couleur principale des documents</label>'
        + '<input type="color" class="form-control color-input" data-key="couleurDocuments" value="' + d.couleurDocuments + '" onchange="markDirty()"></div>';
    html += fieldSelect('policeDocuments', 'Police des documents', d.policeDocuments, [
        { value: 'Montserrat', label: 'Montserrat (moderne)' },
        { value: 'Playfair Display', label: 'Playfair Display (élégant)' },
        { value: 'Anton', label: 'Anton (impact)' }
    ]);
    html += '</div>';
    return html;
}

// ===== 6. NOTIFICATIONS =====
function renderNotifications(d){
    if(!d || typeof d !== 'object') d = {};
    const defaults = (typeof DEFAULT_SETTINGS !== 'undefined' && DEFAULT_SETTINGS.notifications) ? DEFAULT_SETTINGS.notifications : {};
    d = Object.assign({}, defaults, d);

    let html = '';
    html += '<div class="section-block">';
    html += '<div class="section-block-title">🔔 Notifications générales</div>';
    html += fieldToggle('pushActif', 'Notifications push', d.pushActif, 'Recevoir des notifications sur cet appareil');
    html += fieldToggle('sonActif', 'Sons', d.sonActif, 'Jouer un son à chaque notification');
    html += '</div>';

    html += '<div class="section-block">';
    html += '<div class="section-block-title">📋 Événements à notifier</div>';
    html += fieldToggle('notifNouvelleCommande', 'Nouvelle commande', d.notifNouvelleCommande, 'Notifier à chaque nouvelle commande');
    html += fieldToggle('notifNouveauDevis', 'Nouveau devis', d.notifNouveauDevis, 'Notifier à chaque nouveau devis');
    html += fieldToggle('notifFacturePayee', 'Facture payée', d.notifFacturePayee, 'Notifier à chaque facture payée');
    html += fieldToggle('notifTacheAssignee', 'Tâche assignée', d.notifTacheAssignee, 'Notifier quand une tâche est assignée');
    html += fieldToggle('notifRappelJour', 'Rappel des tâches du jour', d.notifRappelJour, 'Rappel chaque matin des tâches prévues');
    html += fieldToggle('notifValidation', 'Demandes de validation', d.notifValidation, 'Notifier quand une validation est requise');
    html += '</div>';

    html += '<div style="margin-top:14px;text-align:center;">'
        + '<button type="button" class="btn-ghost" onclick="testNotification()" style="width:100%;justify-content:center;">'
        + '<i class="bi bi-bell-fill"></i> Tester une notification'
        + '</button>'
        + '</div>';
    return html;
}

// ===== 7. ALERTES =====
function renderAlertes(d){
    let html = '';
    html += '<div class="section-block">';
    html += '<div class="section-block-title">📅 Échéances</div>';
    html += fieldToggle('alerteEcheance', 'Alerte échéances proches', d.alerteEcheance, 'Recevoir une alerte quand un événement approche');
    html += fieldNumber('alerteEcheanceJours', 'Prévenir X jours avant', d.alerteEcheanceJours, 1, 60, 1);
    html += '</div>';

    html += '<div class="section-block">';
    html += '<div class="section-block-title">📦 Stock & Ressources</div>';
    html += fieldToggle('alerteStockBas', 'Alerte stock bas', d.alerteStockBas, 'Quand les ingrédients passent sous le seuil critique');
    html += '</div>';

    html += '<div class="section-block">';
    html += '<div class="section-block-title">⏰ Tâches</div>';
    html += fieldToggle('alerteTacheRetard', 'Alerte tâches en retard', d.alerteTacheRetard, 'Notifier quand une tâche dépasse sa date');
    html += '</div>';

    html += '<div class="section-block">';
    html += '<div class="section-block-title">📋 Commandes</div>';
    html += fieldToggle('alerteCommandeInactive', 'Alerte commandes inactives', d.alerteCommandeInactive, 'Notifier quand une commande stagne');
    html += fieldNumber('alerteCommandeInactiveJours', 'Inactive depuis X jours', d.alerteCommandeInactiveJours, 7, 90, 1);
    html += '</div>';

    html += '<div class="section-block">';
    html += '<div class="section-block-title">💰 Factures</div>';
    html += fieldToggle('alerteFactureImpayee', 'Alerte factures impayées', d.alerteFactureImpayee, 'Notifier quand une facture n\'est pas payée');
    html += fieldNumber('alerteFactureImpayeeJours', 'Impayée depuis X jours', d.alerteFactureImpayeeJours, 7, 180, 1);
    html += '</div>';
    return html;
}

// ===== 8. COMPORTEMENT =====
function renderComportement(d){
    let html = '';
    html += '<div class="section-block">';
    html += '<div class="section-block-title">🖱️ Interaction</div>';
    html += fieldToggle('dragDropActif', 'Activer le drag & drop', d.dragDropActif, 'Déplacer les tâches par glisser-déposer');
    html += fieldToggle('raccourcisActifs', 'Raccourcis clavier', d.raccourcisActifs, 'Ctrl+K pour la recherche, etc.');
    html += fieldToggle('afficherAide', 'Afficher les bulles d\'aide', d.afficherAide, 'Afficher les astuces au survol des éléments');
    html += '</div>';

    html += '<div class="section-block">';
    html += '<div class="section-block-title">💾 Sauvegarde</div>';
    html += fieldToggle('sauvegardeAuto', 'Sauvegarde automatique', d.sauvegardeAuto, 'Enregistrer automatiquement les modifications');
    html += fieldNumber('sauvegardeAutoDelai', 'Délai de sauvegarde auto (ms)', d.sauvegardeAutoDelai, 500, 30000, 500, 'Délai avant sauvegarde automatique');
    html += '</div>';

    html += '<div class="section-block">';
    html += '<div class="section-block-title">🚀 Démarrage</div>';
    html += fieldSelect('pageDemarrage', 'Page d\'accueil au démarrage', d.pageDemarrage, [
        { value: '/dashboard', label: '📊 Tableau de bord' },
        { value: '/planning', label: '📅 Planning' },
        { value: '/commandes', label: '📋 Commandes' },
        { value: '/clients', label: '👥 Clients' }
    ]);
    html += fieldToggle('modeExpert', 'Mode expert', d.modeExpert, 'Afficher les options avancées');
    html += '</div>';
    return html;
}

// ===== 9. SÉCURITÉ =====
function renderSecurite(d){
    let html = '';
    html += '<div class="section-block">';
    html += '<div class="section-block-title">🔐 Authentification</div>';
    html += fieldToggle('deuxFA', 'Authentification à 2 facteurs', d.deuxFA, 'Sécurité renforcée (bientôt disponible)');
    html += fieldNumber('dureeSession', 'Durée de session (heures)', d.dureeSession, 1, 168, 1, 'Déconnexion automatique après inactivité');
    html += '</div>';

    html += '<div class="section-block">';
    html += '<div class="section-block-title">📋 Journal & Traçabilité</div>';
    html += fieldToggle('journalActions', 'Journal des actions', d.journalActions, 'Enregistrer toutes les actions utilisateurs');
    html += fieldToggle('logConnexions', 'Journal des connexions', d.logConnexions, 'Enregistrer les connexions/déconnexions');
    html += '</div>';

    html += '<div class="section-block">';
    html += '<div class="section-block-title">👁️ Confidentialité</div>';
    html += fieldToggle('masquerMontants', 'Masquer les montants', d.masquerMontants, 'Masquer les montants pour les rôles non-admin');
    html += '</div>';

    html += '<div style="margin-top:14px;padding:12px;background:var(--bg-input);border-radius:10px;border:1px solid var(--border-glass);">'
        + '<div style="font-size:12px;font-weight:700;color:var(--text);margin-bottom:6px;">📋 Historique</div>'
        + '<button type="button" class="btn-ghost" style="width:100%;justify-content:center;margin-top:6px;" onclick="showLoginHistory()">'
        + '<i class="bi bi-clock-history"></i> Voir l\'historique des connexions'
        + '</button>'
        + '</div>';
    return html;
}

// ===== 10. DONNÉES =====
function renderDonnees(d){
    let html = '';
    html += '<div class="section-block">';
    html += '<div class="section-block-title">💾 Sauvegarde & Restauration</div>';
    html += '<div class="data-actions">';

    html += '<div class="data-card">'
        + '<div class="dc-icon" style="background:linear-gradient(135deg,#10b981,#059669);"><i class="bi bi-cloud-arrow-down-fill"></i></div>'
        + '<div class="dc-info">'
        + '<div class="dc-title">Exporter les données</div>'
        + '<div class="dc-desc">Télécharger un fichier JSON avec toutes les données</div>'
        + '</div>'
        + '<button type="button" class="btn-esm" onclick="exportAllData()"><i class="bi bi-download"></i> Exporter</button>'
        + '</div>';

    html += '<div class="data-card">'
        + '<div class="dc-icon" style="background:linear-gradient(135deg,#3b82f6,#1d4ed8);"><i class="bi bi-cloud-arrow-up-fill"></i></div>'
        + '<div class="dc-info">'
        + '<div class="dc-title">Importer des données</div>'
        + '<div class="dc-desc">Restaurer depuis un fichier de sauvegarde</div>'
        + '</div>'
        + '<button type="button" class="btn-ghost" onclick="importAllData()"><i class="bi bi-upload"></i> Importer</button>'
        + '</div>';

    html += '<div class="data-card danger">'
        + '<div class="dc-icon" style="background:linear-gradient(135deg,#ef4444,#dc2626);"><i class="bi bi-exclamation-triangle-fill"></i></div>'
        + '<div class="dc-info">'
        + '<div class="dc-title">Réinitialiser l\'ERP</div>'
        + '<div class="dc-desc">⚠️ Supprime toutes les données (irréversible)</div>'
        + '</div>'
        + '<button type="button" class="btn-ghost" style="color:#fca5a5;border-color:rgba(239,68,68,0.3);" onclick="confirmResetAll()"><i class="bi bi-trash"></i> Réinitialiser</button>'
        + '</div>';

    html += '</div>';
    html += '</div>';

    const used = (localStorage.getItem(SETTINGS_KEY) || '').length;
    html += '<div class="storage-info">'
        + '<div style="display:flex;justify-content:space-between;margin-bottom:6px;">'
        + '<span>Paramètres stockés en local</span>'
        + '<span style="color:var(--text);font-weight:700;">' + (used / 1024).toFixed(2) + ' Ko</span>'
        + '</div>'
        + '<div style="display:flex;justify-content:space-between;">'
        + '<span>Dernière sauvegarde Supabase</span>'
        + '<span style="color:var(--text);font-weight:700;">' + (d && d.derniereSauvegarde ? new Date(d.derniereSauvegarde).toLocaleString('fr-FR') : 'Jamais') + '</span>'
        + '</div>'
        + '</div>';
    return html;
}

// ===== GESTION DES MODIFICATIONS =====
function markDirty(){
    _hasUnsavedChanges = true;
    const btn = document.getElementById('btnSaveSection');
    if(btn) btn.classList.add('has-changes');
    const title = document.getElementById('sectionTitle');
    if(title && !title.textContent.endsWith(' •')){
        title.textContent = title.textContent + ' •';
    }
}

function applyThemePreview(theme){
    if(theme === 'light'){
        document.documentElement.setAttribute('data-theme', 'light');
    } else {
        document.documentElement.removeAttribute('data-theme');
    }
}

function applyColorPreview(type, value){
    if(type === 'primary') document.documentElement.style.setProperty('--primary', value);
    else if(type === 'secondary') document.documentElement.style.setProperty('--secondary', value);
}

// ===== SAUVEGARDER UNE SECTION =====
async function saveSectionSettings(){
    if(!_currentSection || !_pendingSettings) return;

    if(['historique', 'changelog', 'aide'].includes(_currentSection)){
        closeModal('sectionModal');
        return;
    }

    const body = document.getElementById('sectionBody');
    const defaults = (typeof DEFAULT_SETTINGS !== 'undefined') ? DEFAULT_SETTINGS : {};
    const section = Object.assign({}, defaults[_currentSection] || {}, _pendingSettings[_currentSection] || {});

    body.querySelectorAll('[data-key]').forEach(input => {
        const key = input.dataset.key;
        let value;
        if(input.type === 'checkbox') value = input.checked;
        else if(input.type === 'number') value = parseFloat(input.value) || 0;
        else if(input.type === 'radio'){ if(input.checked) value = input.value; else return; }
        else value = input.value;
        section[key] = value;
    });

    if(typeof mergeSettings === 'function' && typeof DEFAULT_SETTINGS !== 'undefined'){
        window.APP_SETTINGS = mergeSettings(DEFAULT_SETTINGS, window.APP_SETTINGS || {});
    }
    window.APP_SETTINGS[_currentSection] = JSON.parse(JSON.stringify(section));
    if(!window.APP_SETTINGS.donnees) window.APP_SETTINGS.donnees = {};
    window.APP_SETTINGS.donnees.derniereSauvegarde = new Date().toISOString();

    const btn = document.getElementById('btnSaveSection');
    const originalText = btn ? btn.innerHTML : '';
    if(btn){
        btn.disabled = true;
        btn.innerHTML = '<span class="spinner" style="width:14px;height:14px;border-width:2px;"></span> Sauvegarde...';
    }

    try{
        await persistSettings();

        if(_currentSection === 'apparence' ||
           _currentSection === 'langue' ||
           _currentSection === 'identite' ||
           _currentSection === 'documents'){
            applyVisualSettings();
        }

        if(typeof loadUserPreferences === 'function'){
            await loadUserPreferences();
            applyVisualSettings();
        }

        if(_currentSection === 'langue' && typeof setLanguage === 'function'){
            setLanguage(window.APP_SETTINGS.langue.langue);
        }

        if(_currentSection === 'apparence'){
            applyAppSettings();
        }

        _hasUnsavedChanges = false;
        showToast('✅ Paramètres sauvegardés dans Supabase');
        if (window.notify) {
            window.notify('⚙️ Paramètres enregistrés', 'Section : ' + _currentSection, 'info', '/parametres');
        }
        closeModal('sectionModal');
    }catch(err){
        console.error('Erreur sauvegarde:', err);
        showToast('❌ Erreur: ' + err.message, 'error');
    } finally {
        if(btn){
            btn.disabled = false;
            btn.innerHTML = originalText;
        }
    }
}

// ===== ANNULER =====
function cancelSectionSettings(){
    if(_hasUnsavedChanges){
        showConfirm('Annuler les modifications ?', 'Confirmation', () => {
            applyVisualSettings();
            _hasUnsavedChanges = false;
            _pendingSettings = null;
            closeModal('sectionModal');
            showToast('↩️ Modifications annulées', 'info');
        });
    } else {
        applyVisualSettings();
        _pendingSettings = null;
        closeModal('sectionModal');
    }
}

// ===== SAUVEGARDER TOUT =====
async function saveAllSettings(){
    try{
        if(!window.APP_SETTINGS.donnees) window.APP_SETTINGS.donnees = {};
        window.APP_SETTINGS.donnees.derniereSauvegarde = new Date().toISOString();
        await persistSettings();
        applyVisualSettings();
        showToast('✅ Tous les paramètres ont été sauvegardés');
        if (window.notify) {
            window.notify('⚙️ Sauvegarde globale', 'Tous les paramètres enregistrés', 'info', '/parametres');
        }
    }catch(err){
        showToast('❌ Erreur: ' + err.message, 'error');
    }
}

// ===== RÉINITIALISER =====
function resetAllSettings(){
    showConfirm('Réinitialiser TOUS les paramètres ?', 'Attention', async () => {
        window.APP_SETTINGS = JSON.parse(JSON.stringify(DEFAULT_SETTINGS));
        try{
            await persistSettings();
            applyVisualSettings();
            showToast('✅ Paramètres réinitialisés');
            setTimeout(() => location.reload(), 1000);
        }catch(err){
            showToast('❌ Erreur: ' + err.message, 'error');
        }
    });
}

// ===== TEST NOTIFICATION =====
function testNotification(){
    if (window.notify) {
        window.notify('🔔 Test', 'Ceci est une notification de test', 'info', '/parametres');
    }
    if (typeof showToast === 'function') {
        showToast('🔔 Notification de test envoyée', 'success');
    }
}

// ===== HISTORIQUE =====
function showLoginHistory(){
    const history = JSON.parse(localStorage.getItem('rasoa_login_history') || '[]');
    let html = '';
    if(history.length === 0){
        html = '<div style="padding:20px;text-align:center;color:var(--text-dim);font-style:italic;">Aucun historique disponible</div>';
    } else {
        html = '<div style="max-height:300px;overflow-y:auto;">';
        history.slice(0, 20).forEach(h => {
            html += '<div style="padding:8px 12px;border-bottom:1px solid var(--border-glass);display:flex;justify-content:space-between;font-size:11px;">'
                + '<span style="color:var(--text);">' + escapeHtml(h.email || 'Utilisateur') + '</span>'
                + '<span style="color:var(--text-dim);">' + new Date(h.date).toLocaleString('fr-FR') + '</span>'
                + '</div>';
        });
        html += '</div>';
    }

    document.getElementById('sectionTitle').textContent = '📋 Historique des connexions';
    document.getElementById('sectionIcon').className = 'bi bi-clock-history text-cosmic';
    document.getElementById('sectionBody').innerHTML = html;
    _currentSection = 'historique';

    const footer = document.getElementById('sectionModalFooter');
    if(footer) footer.style.display = 'none';

    openModal('sectionModal');
}

// ===== EXPORT / IMPORT =====
async function exportAllData(){
    showToast('⏳ Préparation de l\'export...');
    try{
        const exportData = {
            exportDate: new Date().toISOString(),
            version: '2.0',
            settings: window.APP_SETTINGS,
            data: {
                clients: (typeof clientsData !== 'undefined' ? clientsData : []),
                commandes: (typeof commandesData !== 'undefined' ? commandesData : []),
                devis: (typeof devisData !== 'undefined' ? devisData : []),
                factures: (typeof facturesData !== 'undefined' ? facturesData : []),
                recettes: (typeof recettesData !== 'undefined' ? recettesData : []),
                taches: (typeof tachesData !== 'undefined' ? tachesData : []),
                ressources: (typeof ressourcesData !== 'undefined' ? ressourcesData : [])
            }
        };
        const json = JSON.stringify(exportData, null, 2);
        const blob = new Blob([json], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'rasoa_export_' + new Date().toISOString().split('T')[0] + '.json';
        a.click();
        URL.revokeObjectURL(url);
        showToast('✅ Export réussi');
    }catch(err){
        showToast('❌ Erreur export: ' + err.message, 'error');
    }
}

function importAllData(){
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json';
    input.onchange = async (e) => {
        const file = e.target.files[0];
        if(!file) return;
        try{
            const text = await file.text();
            const data = JSON.parse(text);
            if(!data.settings && !data.data){ showToast('❌ Fichier invalide', 'error'); return; }
            showConfirm('Écraser les paramètres actuels ?', 'Confirmer l\'import', async () => {
                if(data.settings){
                    window.APP_SETTINGS = mergeSettings(DEFAULT_SETTINGS, data.settings);
                    try{ await persistSettings(); }catch(e){}
                }
                showToast('✅ Import réussi. Rechargement...');
                setTimeout(() => location.reload(), 1500);
            });
        }catch(err){
            showToast('❌ Erreur lecture: ' + err.message, 'error');
        }
    };
    input.click();
}

function confirmResetAll(){
    showConfirm('⚠️ DANGER : supprimer TOUTES les données ?', 'Réinitialisation totale', () => {
        setTimeout(() => {
            const confirm = prompt('Tapez "SUPPRIMER" pour confirmer :');
            if(confirm === 'SUPPRIMER'){
                localStorage.clear();
                sessionStorage.clear();
                showToast('✅ Réinitialisation effectuée');
                setTimeout(() => { window.location.href = '/login'; }, 800);
            } else {
                showToast('❌ Annulé', 'info');
            }
        }, 300);
    });
}

// ===== CHANGELOG / AIDE =====
function showChangelog(e){
    if(e) e.preventDefault();
    const html = '<div style="max-height:400px;overflow-y:auto;">'
        + '<div style="padding:12px 0;border-bottom:1px solid var(--border-glass);">'
        + '<div style="font-weight:800;color:var(--primary-light);font-size:13px;margin-bottom:4px;">🚀 Version 2.0 (2026)</div>'
        + '<ul style="padding-left:18px;font-size:11px;color:var(--text-dim);line-height:1.8;">'
        + '<li>Module Planning avec 3 vues</li>'
        + '<li>Drag & drop des tâches</li>'
        + '<li>Conversion Commande → Devis → Facture</li>'
        + '<li>Paramètres synchronisés Supabase</li>'
        + '</ul></div></div>';

    document.getElementById('sectionTitle').textContent = '📋 Nouveautés';
    document.getElementById('sectionIcon').className = 'bi bi-info-circle text-cosmic';
    document.getElementById('sectionBody').innerHTML = html;
    _currentSection = 'changelog';
    const footer = document.getElementById('sectionModalFooter');
    if(footer) footer.style.display = 'none';
    openModal('sectionModal');
}

function showHelp(e){
    if(e) e.preventDefault();
    const id = (typeof getSettingSection === 'function') ? getSettingSection('identite') : {};
    const html = '<div style="font-size:12px;line-height:1.8;color:var(--text-dim);">'
        + '<h4 style="color:var(--text);margin-bottom:8px;">📖 Aide Rapide</h4>'
        + '<ul style="padding-left:18px;">'
        + '<li><strong style="color:var(--text);">Ctrl+K</strong> : Palette de commandes</li>'
        + '<li><strong style="color:var(--text);">Planning</strong> : glissez les tâches</li>'
        + '<li><strong style="color:var(--text);">Devis accepté</strong> : converti en facture en 1 clic</li>'
        + '</ul>'
        + (id.email ? '<p style="margin-top:12px;">Contact : <a href="mailto:' + id.email + '" style="color:var(--primary-light);">' + id.email + '</a></p>' : '')
        + '</div>';

    document.getElementById('sectionTitle').textContent = '❓ Aide';
    document.getElementById('sectionIcon').className = 'bi bi-question-circle text-cosmic';
    document.getElementById('sectionBody').innerHTML = html;
    _currentSection = 'aide';
    const footer = document.getElementById('sectionModalFooter');
    if(footer) footer.style.display = 'none';
    openModal('sectionModal');
}

// ===== WRAPPER =====
const _origOpenSection = openSection;
window.openSection = function(sectionKey){
    const footer = document.getElementById('sectionModalFooter');
    if(footer) footer.style.display = 'flex';
    _origOpenSection(sectionKey);
};

// ===== EXPOSITION GLOBALE =====
window.openSection = window.openSection;
window.saveSectionSettings = saveSectionSettings;
window.cancelSectionSettings = cancelSectionSettings;
window.markDirty = markDirty;
window.applyThemePreview = applyThemePreview;
window.applyColorPreview = applyColorPreview;
window.saveAllSettings = saveAllSettings;
window.resetAllSettings = resetAllSettings;
window.testNotification = testNotification;
window.showLoginHistory = showLoginHistory;
window.exportAllData = exportAllData;
window.importAllData = importAllData;
window.confirmResetAll = confirmResetAll;
window.showChangelog = showChangelog;
window.showHelp = showHelp;

console.log('📦 page-parametres.js chargé (v2.2 — notify + uniforme)');
