// ============================================================
// RASOA EVENTS — Espace Fournisseur (accès par token)
// Fichier : js/page-fournisseur-acces.js
// ============================================================

let fournisseurActuel = null;
let missionsFournisseur = [];
let missionsFiltered = [];

// ============================================================
// ===== HELPERS =====
// ============================================================
function fEsc(s){ return (typeof escapeHtml === 'function') ? escapeHtml(s) : String(s || ''); }
function fDate(v){ return (typeof formatDateBySettings === 'function') ? formatDateBySettings(v) : (v ? new Date(v).toLocaleDateString('fr-FR') : '—'); }
function fFmt(v){ return (typeof fmtMoney === 'function') ? fmtMoney(v) : (parseFloat(v)||0).toLocaleString('fr-FR') + ' Ar'; }

function typeInfo(t){
    const map = {
        TRAITEUR: { icon: '🍽️', label: 'Traiteur' },
        PATISSIER: { icon: '🧁', label: 'Pâtissier' },
        DECORATEUR: { icon: '🎨', label: 'Décorateur' },
        PHOTOGRAPHE: { icon: '📷', label: 'Photographe' },
        DJ: { icon: '🎵', label: 'DJ' },
        FLEURISTE: { icon: '💐', label: 'Fleuriste' },
        SALLE: { icon: '🏛️', label: 'Salle' },
        TRANSPORT: { icon: '🚚', label: 'Transport' },
        AUTRE: { icon: '🎯', label: 'Autre' }
    };
    return map[t] || map.AUTRE;
}

function statutInfo(s){
    return ({
        EN_COURS: { label: 'En cours', cls: 'warning', icon: '⏳' },
        PLANIFIE: { label: 'Planifiée', cls: 'info', icon: '📅' },
        TERMINE: { label: 'Terminée', cls: 'success', icon: '✅' },
        ANNULE: { label: 'Annulée', cls: 'danger', icon: '❌' }
    })[s] || { label: s || '—', cls: 'info', icon: '•' };
}

// ============================================================
// ===== INITIALISATION =====
// ============================================================
document.addEventListener('DOMContentLoaded', async () => {
    console.log('🚚 Espace Fournisseur — initialisation');

    // Attendre que supabaseClient soit prêt
    let tries = 0;
    while(typeof supabaseClient === 'undefined' || !supabaseClient){
        await new Promise(r => setTimeout(r, 100));
        tries++;
        if(tries > 30){ break; }
    }

    if(!supabaseClient){
        showError('Impossible de se connecter au serveur. Réessayez plus tard.');
        return;
    }

    // Récupérer le token depuis l'URL
    const params = new URLSearchParams(window.location.search);
    const token = params.get('token');

    if(!token){
        showError('Aucun token fourni. Utilisez le lien envoyé par Rasoa Events.');
        return;
    }

    // Charger le fournisseur via token
    const ok = await loadFournisseurByToken(token);
    if(!ok) return;

    // Charger les missions (commandes liées)
    await loadMissionsFournisseur();

    // Cacher le loader, afficher l'app
    const loader = document.getElementById('loader');
    if(loader) loader.classList.add('hidden');
    document.getElementById('fournApp').classList.remove('hidden');

    renderHeader();
    renderHero();
    renderStats();
    renderMissions();

    console.log('✅ Espace Fournisseur prêt');
});

// ============================================================
// ===== AFFICHER ERREUR =====
// ============================================================
function showError(msg){
    const loader = document.getElementById('loader');
    if(loader) loader.classList.add('hidden');
    const err = document.getElementById('errorScreen');
    if(err) err.classList.remove('hidden');
    const em = document.getElementById('errorMessage');
    if(em) em.textContent = msg;
}

// ============================================================
// ===== CHARGER FOURNISSEUR PAR TOKEN =====
// ============================================================
async function loadFournisseurByToken(token){
    try{
        const { data, error } = await supabaseClient
            .from('fournisseurs')
            .select('*')
            .eq('token', token)
            .maybeSingle();

        if(error){
            console.error('Erreur loadFournisseur:', error);
            showError('Erreur de connexion. Réessayez plus tard.');
            return false;
        }

        if(!data){
            showError('Lien invalide ou fournisseur introuvable.');
            return false;
        }

        if(!data.actif){
            showError('Votre accès a été désactivé. Contactez Rasoa Events.');
            return false;
        }

        if(data.expires_at && new Date(data.expires_at) < new Date()){
            showError('Votre lien d\'accès a expiré. Contactez Rasoa Events.');
            return false;
        }

        fournisseurActuel = data;

        // Mettre à jour la date de dernier accès
        try{
            await supabaseClient.from('fournisseurs').update({ dernier_acces: new Date().toISOString() }).eq('id', data.id);
        }catch(e){}

        return true;
    }catch(e){
        console.error('Erreur loadFournisseurByToken:', e);
        showError('Erreur inattendue. Réessayez plus tard.');
        return false;
    }
}

// ============================================================
// ===== CHARGER LES MISSIONS =====
// ============================================================
async function loadMissionsFournisseur(){
    try{
        // 1. Récupérer les liaisons commande ↔ fournisseur
        const { data: liaisons, error: err1 } = await supabaseClient
            .from('commande_fournisseurs')
            .select('commande_id, role_metier, notes')
            .eq('fournisseur_id', fournisseurActuel.id);

        if(err1){ console.warn('Erreur liaisons:', err1); return; }

        const commandeIds = (liaisons || []).map(l => l.commande_id).filter(Boolean);

        if(commandeIds.length === 0){
            missionsFournisseur = [];
            return;
        }

        // 2. Récupérer les commandes
        const { data: commandes, error: err2 } = await supabaseClient
            .from('commandes')
            .select('*')
            .in('id', commandeIds);

        if(err2){ console.warn('Erreur commandes:', err2); return; }

        // 3. Fusionner avec les infos de liaison
        missionsFournisseur = (commandes || []).map(c => {
            const liaison = liaisons.find(l => l.commande_id === c.id);
            return Object.assign({}, c, {
                _role: liaison?.role_metier || '',
                _notes_liaison: liaison?.notes || ''
            });
        });

        // 4. Récupérer les clients pour affichage
        const clientIds = missionsFournisseur.map(m => m.client_id).filter(Boolean);
        if(clientIds.length > 0){
            try{
                const { data: clients } = await supabaseClient
                    .from('clients')
                    .select('id, nom, telephone, ville')
                    .in('id', clientIds);
                if(clients){
                    missionsFournisseur.forEach(m => {
                        const c = clients.find(x => x.id === m.client_id);
                        if(c) m._client = c;
                    });
                }
            }catch(e){}
        }

        console.log('✅ Missions chargées:', missionsFournisseur.length);
    }catch(e){
        console.warn('Erreur loadMissionsFournisseur:', e);
    }
}

// ============================================================
// ===== RENDU HEADER =====
// ============================================================
function renderHeader(){
    const f = fournisseurActuel;
    const type = typeInfo(f.type);
    document.getElementById('fhUserIcon').textContent = type.icon;
    document.getElementById('fhUserName').textContent = f.nom || 'Fournisseur';
    document.getElementById('fhUserType').textContent = type.label + (f.ville ? ' · ' + f.ville : '');
}

// ============================================================
// ===== RENDU HERO =====
// ============================================================
function renderHero(){
    const f = fournisseurActuel;
    const h = new Date().getHours();
    let greeting = '✦ Bonjour';
    if(h >= 12 && h < 18) greeting = '☀ Bon après-midi';
    else if(h >= 18) greeting = '✦ Bonsoir';
    document.getElementById('fournhGreeting').textContent = greeting;
    document.getElementById('fournhTitle').textContent = 'Bienvenue, ' + (f.contact || f.nom);

    const enCours = missionsFournisseur.filter(m => m.statut === 'EN_COURS').length;
    document.getElementById('fournhSub').textContent = enCours > 0
        ? enCours + ' mission' + (enCours > 1 ? 's' : '') + ' en cours'
        : 'Aucune mission en cours';
}

// ============================================================
// ===== RENDU STATS =====
// ============================================================
function renderStats(){
    const total = missionsFournisseur.length;
    const enCours = missionsFournisseur.filter(m => m.statut === 'EN_COURS' || m.statut === 'PLANIFIE').length;
    const termine = missionsFournisseur.filter(m => m.statut === 'TERMINE').length;
    const urgent = missionsFournisseur.filter(m => {
        if(m.statut === 'TERMINE' || m.statut === 'ANNULE') return false;
        if(!m.date) return false;
        const days = Math.ceil((new Date(m.date) - new Date()) / (1000*60*60*24));
        return days >= 0 && days <= 7;
    }).length;

    document.getElementById('fsTotal').textContent = total;
    document.getElementById('fsEnCours').textContent = enCours;
    document.getElementById('fsTermine').textContent = termine;
    document.getElementById('fsUrgent').textContent = urgent;
}

// ============================================================
// ===== RENDU MISSIONS =====
// ============================================================
function renderMissions(){
    const container = document.getElementById('fournMissions');
    if(!container) return;

    missionsFiltered = filterMissionsList(missionsFournisseur);

    if(missionsFiltered.length === 0){
        const msg = (missionsFiltered.length === 0 && missionsFournisseur.length > 0)
            ? 'Aucune mission ne correspond aux filtres'
            : 'Aucune mission assignée pour le moment';
        container.innerHTML = '<div class="empty-premium">'
            + '<div class="empty-icn"><i class="bi bi-inbox"></i></div>'
            + '<div class="empty-title">Rien à afficher</div>'
            + '<div class="empty-sub">' + msg + '</div>'
            + '</div>';
        return;
    }

    let html = '';
    missionsFiltered.forEach(m => {
        const statut = statutInfo(m.statut);
        const client = m._client;
        const nbJours = m.date ? Math.ceil((new Date(m.date) - new Date()) / (1000*60*60*24)) : null;
        const isUrgent = nbJours !== null && nbJours >= 0 && nbJours <= 7 && m.statut !== 'TERMINE';

        html += '<div class="mission-card ' + (isUrgent ? 'urgent' : '') + '" onclick="showMissionDetail(' + m.id + ')">'
            + '<div class="mc-header">'
                + '<span class="badge-esm ' + statut.cls + '">' + statut.icon + ' ' + statut.label + '</span>'
                + (isUrgent ? '<span class="badge-esm danger" style="margin-left:auto;"><i class="bi bi-fire"></i> J-' + nbJours + '</span>' : '')
            + '</div>'
            + '<div class="mc-title">' + fEsc(m.nom || 'Sans nom') + '</div>'
            + (m._role ? '<div class="mc-role">🎯 ' + fEsc(m._role) + '</div>' : '')
            + '<div class="mc-meta">'
                + (client ? '<div class="mc-meta-item"><i class="bi bi-person-fill"></i> ' + fEsc(client.nom) + '</div>' : '')
                + (m.date ? '<div class="mc-meta-item"><i class="bi bi-calendar3"></i> ' + fDate(m.date) + '</div>' : '')
                + (m.date_fin && m.date_fin !== m.date ? '<div class="mc-meta-item"><i class="bi bi-calendar-check"></i> → ' + fDate(m.date_fin) + '</div>' : '')
                + (m.lieu ? '<div class="mc-meta-item"><i class="bi bi-geo-alt-fill"></i> ' + fEsc(m.lieu) + '</div>' : '')
            + '</div>'
            + '<div class="mc-arrow"><i class="bi bi-chevron-right"></i></div>'
            + '</div>';
    });
    container.innerHTML = html;
}

// ============================================================
// ===== FILTRES =====
// ============================================================
function filterMissionsList(data){
    if(!Array.isArray(data)) return [];
    let result = data;
    const input = document.getElementById('fournMissionSearch');
    const select = document.getElementById('fournMissionStatut');

    const q = input ? (input.value || '').toLowerCase().trim() : '';
    const statut = select ? select.value : '';

    if(statut) result = result.filter(m => (m.statut || '') === statut);
    if(q){
        result = result.filter(m => {
            return (m.nom || '').toLowerCase().includes(q)
                || (m._role || '').toLowerCase().includes(q)
                || (m._client?.nom || '').toLowerCase().includes(q)
                || (m.lieu || '').toLowerCase().includes(q);
        });
    }
    return result;
}

function filterMissions(){
    renderMissions();
}

// ============================================================
// ===== DÉTAIL MISSION =====
// ============================================================
function showMissionDetail(id){
    const m = missionsFournisseur.find(x => x.id === id);
    if(!m){ showToast('❌ Mission introuvable', 'error'); return; }

    const statut = statutInfo(m.statut);
    const client = m._client;

    let html = '<div class="mission-detail-hero">'
        + '<div class="mdh-statut badge-esm ' + statut.cls + '">' + statut.icon + ' ' + statut.label + '</div>'
        + '<div class="mdh-title">' + fEsc(m.nom || 'Sans nom') + '</div>'
        + (m._role ? '<div class="mdh-role">🎯 ' + fEsc(m._role) + '</div>' : '')
        + '</div>';

    if(m.date) html += '<div class="detail-row"><span class="label">Date de début</span><span class="value">' + fDate(m.date) + '</span></div>';
    if(m.date_fin) html += '<div class="detail-row"><span class="label">Date de fin</span><span class="value">' + fDate(m.date_fin) + '</span></div>';
    if(m.lieu) html += '<div class="detail-row"><span class="label">Lieu</span><span class="value">' + fEsc(m.lieu) + '</span></div>';
    if(m.type) html += '<div class="detail-row"><span class="label">Type d\'événement</span><span class="value">' + fEsc(m.type) + '</span></div>';
    if(m.description) html += '<div class="detail-row"><span class="label">Description</span><span class="value" style="white-space:pre-wrap;">' + fEsc(m.description) + '</span></div>';
    if(m._notes_liaison) html += '<div class="detail-row"><span class="label">Notes</span><span class="value" style="white-space:pre-wrap;">' + fEsc(m._notes_liaison) + '</span></div>';

    if(client){
        html += '<div class="detail-row"><span class="label">Client</span><span class="value">' + fEsc(client.nom || '—') + '</span></div>';
        if(client.telephone) html += '<div class="detail-row"><span class="label">Téléphone client</span><span class="value">' + fEsc(client.telephone) + '</span></div>';
        if(client.ville) html += '<div class="detail-row"><span class="label">Ville client</span><span class="value">' + fEsc(client.ville) + '</span></div>';
    }

    document.getElementById('missionDetailBody').innerHTML = html;

    // Actions
    let actions = '<button class="btn-ghost" onclick="closeModal(\'missionDetailModal\')"><i class="bi bi-arrow-left"></i> Retour</button>';
    document.getElementById('missionDetailActions').innerHTML = actions;

    openModal('missionDetailModal');
}

// ============================================================
// ===== EXPOSITION =====
// ============================================================
window.filterMissions = filterMissions;
window.showMissionDetail = showMissionDetail;

console.log('📦 page-fournisseur-acces.js chargé');
