// ============================================================
// RASOA EVENTS - Espace client (acces par token)
// Fichier : js/page-client-acces.js
// ============================================================

var clientActuel = null;
var clientCommandes = [];
var clientDevis = [];
var clientFactures = [];

// ============================================================
// ===== INITIALISATION =====
// ============================================================
document.addEventListener('DOMContentLoaded', async function(){
    console.log('Espace client - initialisation');

    // Attendre supabaseClient
    var tries = 0;
    while(typeof supabaseClient === 'undefined' || !supabaseClient){
        await new Promise(function(r){ setTimeout(r, 100); });
        tries++;
        if(tries > 30){ break; }
    }

    if(!supabaseClient){
        showError('Impossible de se connecter au serveur. Reessayez plus tard.');
        return;
    }

    // Recuperer le token
    var params = new URLSearchParams(window.location.search);
    var token = params.get('token');

    if(!token){
        showError('Aucun token fourni. Utilisez le lien envoye par Rasoa Events.');
        return;
    }

    // Charger le client via token
    var ok = await loadClientByToken(token);
    if(!ok) return;

    // Charger les donnees liees
    await loadClientData();

    // Cacher loader, afficher app
    var loader = document.getElementById('loader');
    if(loader) loader.classList.add('hidden');
    document.getElementById('clientApp').classList.remove('hidden');

    renderHeader();
    renderHero();
    renderStats();
    renderCommandes();
    renderDevis();
    renderFactures();

    console.log('Espace client pret');
});

// ============================================================
// ===== ERREUR =====
// ============================================================
function showError(msg){
    var loader = document.getElementById('loader');
    if(loader) loader.classList.add('hidden');
    var err = document.getElementById('errorScreen');
    if(err) err.classList.remove('hidden');
    var em = document.getElementById('errorMessage');
    if(em) em.textContent = msg;
}

// ============================================================
// ===== CHARGER CLIENT PAR TOKEN =====
// ============================================================
async function loadClientByToken(token){
    try{
        var result = await supabaseClient
            .from('clients')
            .select('*')
            .eq('token', token)
            .maybeSingle();

        if(result.error){
            console.error('Erreur loadClient:', result.error);
            showError('Erreur de connexion. Reessayez plus tard.');
            return false;
        }
        if(!result.data){
            showError('Lien invalide ou client introuvable.');
            return false;
        }

        clientActuel = result.data;

        // Mettre a jour derniere_connexion
        try{
            await supabaseClient.from('clients').update({
                derniere_connexion: new Date().toISOString()
            }).eq('id', clientActuel.id);
        }catch(e){}

        return true;
    }catch(e){
        console.error('Erreur loadClientByToken:', e);
        showError('Erreur inattendue. Reessayez plus tard.');
        return false;
    }
}

// ============================================================
// ===== CHARGER DONNEES CLIENT =====
// ============================================================
async function loadClientData(){
    if(!clientActuel) return;
    var cid = clientActuel.id;

    try{
        // Commandes
        var r1 = await supabaseClient.from('commandes').select('*').eq('client_id', cid).order('date', { ascending: false });
        clientCommandes = r1.data || [];

        // Devis
        var r2 = await supabaseClient.from('devis').select('*').eq('client_id', cid).order('date', { ascending: false });
        clientDevis = r2.data || [];

        // Factures
        var r3 = await supabaseClient.from('factures').select('*').eq('client_id', cid).order('date', { ascending: false });
        clientFactures = r3.data || [];

        console.log('Donnees client chargees:', {
            commandes: clientCommandes.length,
            devis: clientDevis.length,
            factures: clientFactures.length
        });
    }catch(e){
        console.warn('Erreur loadClientData:', e);
    }
}

// ============================================================
// ===== RENDU HEADER =====
// ============================================================
function renderHeader(){
    var c = clientActuel;
    document.getElementById('fhUserName').textContent = c.nom || 'Client';
    document.getElementById('fhUserType').textContent = (c.ville || 'Madagascar') + (c.telephone ? ' - ' + c.telephone : '');
}

// ============================================================
// ===== RENDU HERO =====
// ============================================================
function renderHero(){
    var c = clientActuel;
    var h = new Date().getHours();
    var greeting = 'Bonjour';
    if(h >= 12 && h < 18) greeting = 'Bon apres-midi';
    else if(h >= 18) greeting = 'Bonsoir';

    document.getElementById('fournhGreeting').textContent = greeting;
    document.getElementById('fournhTitle').textContent = 'Bienvenue, ' + (c.nom || '');
    document.getElementById('fournhSub').textContent = clientCommandes.length > 0
        ? clientCommandes.length + ' commande(s) enregistree(s)'
        : 'Aucune commande pour le moment';
}

// ============================================================
// ===== RENDU STATS =====
// ============================================================
function renderStats(){
    document.getElementById('fsTotal').textContent = clientCommandes.length;
    document.getElementById('fsDevis').textContent = clientDevis.length;
    document.getElementById('fsFactures').textContent = clientFactures.length;

    var reste = clientFactures.reduce(function(s, f){
        if(f.statut === 'PAYEE' || f.statut === 'ANNULEE') return s;
        var ttc = parseFloat(f.montant) || 0;
        var paye = parseFloat(f.acompte) || 0;
        return s + Math.max(0, ttc - paye);
    }, 0);

    document.getElementById('fsReste').textContent = reste.toLocaleString('fr-FR') + ' Ar';
}

// ============================================================
// ===== RENDU COMMANDES =====
// ============================================================
function renderCommandes(){
    var container = document.getElementById('clientCommandes');
    if(!container) return;

    if(clientCommandes.length === 0){
        container.innerHTML = '<div class="empty-premium">'
            + '<div class="empty-icn"><i class="bi bi-inbox"></i></div>'
            + '<div class="empty-title">Aucune commande</div>'
            + '<div class="empty-sub">Vos commandes apparaitront ici</div>'
            + '</div>';
        return;
    }

    container.innerHTML = clientCommandes.map(function(c){
        var statut = c.statut || 'EN_COURS';
        var cls = statut === 'TERMINE' ? 'success' : statut === 'ANNULE' ? 'danger' : statut === 'PLANIFIE' ? 'info' : 'warning';
        var dateStr = c.date ? new Date(c.date).toLocaleDateString('fr-FR') : '-';

        return '<div class="mission-card" onclick="showClientItemDetail(\'commande\', ' + c.id + ')">'
            + '<div class="mc-header">'
            + '<span class="badge-esm ' + cls + '">' + statut + '</span>'
            + '</div>'
            + '<div class="mc-title">' + escapeHtml(c.nom || 'Commande') + '</div>'
            + '<div class="mc-meta">'
            + '<div class="mc-meta-item"><i class="bi bi-calendar3"></i> ' + dateStr + '</div>'
            + (c.type ? '<div class="mc-meta-item"><i class="bi bi-tag-fill"></i> ' + escapeHtml(c.type) + '</div>' : '')
            + '</div>'
            + '<div style="margin-top:10px;font-family:var(--font-number);font-size:16px;color:var(--success);">' + (parseFloat(c.montant) || 0).toLocaleString('fr-FR') + ' Ar</div>'
            + '</div>';
    }).join('');
}

// ============================================================
// ===== RENDU DEVIS =====
// ============================================================
function renderDevis(){
    var container = document.getElementById('clientDevis');
    if(!container) return;

    if(clientDevis.length === 0){
        container.innerHTML = '<div class="empty-premium">'
            + '<div class="empty-icn"><i class="bi bi-file-earmark-text"></i></div>'
            + '<div class="empty-title">Aucun devis</div>'
            + '</div>';
        return;
    }

    container.innerHTML = clientDevis.map(function(d){
        var statut = d.statut || 'BROUILLON';
        var cls = statut === 'ACCEPTE' ? 'success' : statut === 'REFUSE' ? 'danger' : statut === 'ENVOYE' ? 'warning' : 'info';
        var dateStr = d.date ? new Date(d.date).toLocaleDateString('fr-FR') : '-';

        return '<div class="mission-card" onclick="showClientItemDetail(\'devis\', ' + d.id + ')">'
            + '<div class="mc-header">'
            + '<span class="badge-esm ' + cls + '">' + statut + '</span>'
            + (statut === 'ENVOYE' ? '<span class="badge-esm warning" style="margin-left:auto;">A valider</span>' : '')
            + '</div>'
            + '<div class="mc-title">DEV-' + String(d.id).padStart(5, '0') + '</div>'
            + '<div class="mc-meta">'
            + '<div class="mc-meta-item"><i class="bi bi-calendar3"></i> ' + dateStr + '</div>'
            + '</div>'
            + '<div style="margin-top:10px;font-family:var(--font-number);font-size:16px;color:var(--gold);">' + (parseFloat(d.montant) || 0).toLocaleString('fr-FR') + ' Ar</div>'
            + '</div>';
    }).join('');
}

// ============================================================
// ===== RENDU FACTURES =====
// ============================================================
function renderFactures(){
    var container = document.getElementById('clientFactures');
    if(!container) return;

    if(clientFactures.length === 0){
        container.innerHTML = '<div class="empty-premium">'
            + '<div class="empty-icn"><i class="bi bi-receipt"></i></div>'
            + '<div class="empty-title">Aucune facture</div>'
            + '</div>';
        return;
    }

    container.innerHTML = clientFactures.map(function(f){
        var statut = f.statut || 'EN_ATTENTE';
        var cls = statut === 'PAYEE' ? 'success' : statut === 'PARTIEL' ? 'info' : statut === 'IMPAYEE' ? 'danger' : statut === 'ANNULEE' ? 'danger' : 'warning';
        var dateStr = f.date ? new Date(f.date).toLocaleDateString('fr-FR') : '-';
        var ttc = parseFloat(f.montant) || 0;
        var paye = parseFloat(f.acompte) || 0;
        var reste = Math.max(0, ttc - paye);

        return '<div class="mission-card" onclick="showClientItemDetail(\'facture\', ' + f.id + ')">'
            + '<div class="mc-header">'
            + '<span class="badge-esm ' + cls + '">' + statut + '</span>'
            + '</div>'
            + '<div class="mc-title">FAC-' + String(f.id).padStart(5, '0') + '</div>'
            + '<div class="mc-meta">'
            + '<div class="mc-meta-item"><i class="bi bi-calendar3"></i> ' + dateStr + '</div>'
            + '</div>'
            + '<div style="margin-top:10px;display:flex;justify-content:space-between;align-items:center;">'
            + '<span style="font-family:var(--font-number);font-size:16px;color:var(--text);">' + ttc.toLocaleString('fr-FR') + ' Ar</span>'
            + (reste > 0 ? '<span style="font-family:var(--font-number);font-size:12px;color:var(--danger);">Reste : ' + reste.toLocaleString('fr-FR') + ' Ar</span>' : '<span class="badge-esm success">Payee</span>')
            + '</div>'
            + '</div>';
    }).join('');
}

// ============================================================
// ===== SWITCH ONGLET =====
// ============================================================
function switchClientTab(tab){
    document.querySelectorAll('.client-tab').forEach(function(b){
        b.classList.toggle('active', b.dataset.tab === tab);
    });
    document.querySelectorAll('.client-tab-content').forEach(function(c){
        c.classList.toggle('active', c.id === 'tab-' + tab);
    });
}

// ============================================================
// ===== DETAIL ITEM =====
// ============================================================
function showClientItemDetail(type, id){
    var item, html;

    if(type === 'commande'){
        item = clientCommandes.find(function(c){ return c.id === id; });
        if(!item) return;
        html = '<div class="detail-row"><span class="label">Nom</span><span class="value">' + escapeHtml(item.nom || '') + '</span></div>'
            + '<div class="detail-row"><span class="label">Type</span><span class="value">' + escapeHtml(item.type || '-') + '</span></div>'
            + '<div class="detail-row"><span class="label">Statut</span><span class="value">' + escapeHtml(item.statut || '-') + '</span></div>'
            + '<div class="detail-row"><span class="label">Date</span><span class="value">' + (item.date ? new Date(item.date).toLocaleDateString('fr-FR') : '-') + '</span></div>'
            + '<div class="detail-row"><span class="label">Montant</span><span class="value" style="color:var(--success);font-family:var(--font-number);">' + (parseFloat(item.montant) || 0).toLocaleString('fr-FR') + ' Ar</span></div>'
            + '<div class="detail-row"><span class="label">Acompte</span><span class="value" style="color:var(--gold);font-family:var(--font-number);">' + (parseFloat(item.acompte) || 0).toLocaleString('fr-FR') + ' Ar</span></div>';
    } else if(type === 'devis'){
        item = clientDevis.find(function(d){ return d.id === id; });
        if(!item) return;
        html = '<div class="detail-row"><span class="label">Reference</span><span class="value">DEV-' + String(item.id).padStart(5, '0') + '</span></div>'
            + '<div class="detail-row"><span class="label">Statut</span><span class="value">' + escapeHtml(item.statut || '-') + '</span></div>'
            + '<div class="detail-row"><span class="label">Montant</span><span class="value" style="color:var(--gold);font-family:var(--font-number);">' + (parseFloat(item.montant) || 0).toLocaleString('fr-FR') + ' Ar</span></div>'
            + (item.notes ? '<div class="detail-row"><span class="label">Notes</span><span class="value" style="white-space:pre-wrap;">' + escapeHtml(item.notes) + '</span></div>' : '');
    } else if(type === 'facture'){
        item = clientFactures.find(function(f){ return f.id === id; });
        if(!item) return;
        var ttc = parseFloat(item.montant) || 0;
        var paye = parseFloat(item.acompte) || 0;
        var reste = Math.max(0, ttc - paye);
        html = '<div class="detail-row"><span class="label">Reference</span><span class="value">FAC-' + String(item.id).padStart(5, '0') + '</span></div>'
            + '<div class="detail-row"><span class="label">Statut</span><span class="value">' + escapeHtml(item.statut || '-') + '</span></div>'
            + '<div class="detail-row"><span class="label">Montant TTC</span><span class="value" style="font-family:var(--font-number);">' + ttc.toLocaleString('fr-FR') + ' Ar</span></div>'
            + '<div class="detail-row"><span class="label">Paye</span><span class="value" style="color:var(--success);font-family:var(--font-number);">' + paye.toLocaleString('fr-FR') + ' Ar</span></div>'
            + '<div class="detail-row"><span class="label">Reste</span><span class="value" style="color:var(--danger);font-family:var(--font-number);">' + reste.toLocaleString('fr-FR') + ' Ar</span></div>'
            + (item.date_echeance ? '<div class="detail-row"><span class="label">Echeance</span><span class="value">' + new Date(item.date_echeance).toLocaleDateString('fr-FR') + '</span></div>' : '');
    }

    document.getElementById('clientDetailBody').innerHTML = html;
    document.getElementById('clientDetailActions').innerHTML =
        '<button class="btn-ghost" onclick="closeModal(\'clientDetailModal\')"><i class="bi bi-arrow-left"></i> Retour</button>';
    openModal('clientDetailModal');
}

// ============================================================
// ===== EXPOSITION =====
// ============================================================
window.switchClientTab = switchClientTab;
window.showClientItemDetail = showClientItemDetail;

console.log('page-client-acces.js charge');
