// ============================================================
// RASOA EVENTS - Page Factures
// Fichier : js/page-factures.js
// Version : 4.0 — Super correctif + boost fonctionnalités
//  - Fix addFacture() retour objet
//  - Auto-remplissage complet client → commande → facture
//  - Conversion devis → facture robuste
//  - Affichage des ressources/dépenses liées
//  - Export enrichi
// ============================================================

let facturesFiltered = [];
let facturesSearchQuery = '';
let facturesStatutFilter = '';
let facturesClientFilter = '';
let facturesTriCol = 'date';
let facturesTriDir = 'desc';
let _selectedFactures = new Set();

function fFmt(v){ return (typeof fmtMoney === 'function') ? fmtMoney(v) : (parseFloat(v)||0).toLocaleString('fr-FR') + ' Ar'; }
function fDate(v){ return (typeof formatDateBySettings === 'function') ? formatDateBySettings(v) : (v ? new Date(v).toLocaleDateString('fr-FR') : '-'); }
function fRef(id){ return 'FAC-' + String(id).padStart(5, '0'); }
function fSafeNum(v){ return (typeof safeNumParse === 'function') ? safeNumParse(v) : (parseFloat(v) || 0); }

function fStatutClass(s){
    return ({ PAYEE:'success', PARTIEL:'info', IMPAYEE:'danger', ANNULEE:'danger', EN_ATTENTE:'warning' })[s] || 'info';
}
function fStatutIcon(s){
    return ({ PAYEE:'bi-check-circle-fill', PARTIEL:'bi-hourglass-split', IMPAYEE:'bi-exclamation-circle-fill', ANNULEE:'bi-x-circle-fill', EN_ATTENTE:'bi-clock-fill' })[s] || 'bi-circle';
}
function fStatutLabel(s){
    return ({ PAYEE:'Payee', PARTIEL:'Partiel', IMPAYEE:'Impayee', ANNULEE:'Annulee', EN_ATTENTE:'En attente' })[s] || s;
}

// ============================================================
// ===== HELPERS DÉPENSES / RESSOURCES =====
// ============================================================
function getRessourcesByCommande(commandeId){
    if(!commandeId) return [];
    return (ressourcesData || []).filter(r => r.commande_id === commandeId);
}

function computeCommandeDepenses(commandeId){
    const ressources = getRessourcesByCommande(commandeId);
    const total = ressources.reduce((s, r) => s + (parseFloat(r.total) || (parseFloat(r.quantite)||0) * (parseFloat(r.cout_unitaire)||0)), 0);
    return { total, count: ressources.length, ressources };
}

// ============================================================
// ===== INITIALISATION =====
// ============================================================
document.addEventListener('DOMContentLoaded', async () => {
    console.log('Page Factures - initialisation');
    const ok = await initPage('factures');
    if(!ok) return;

    const loader = document.getElementById('loader');
    if(loader) loader.classList.add('hidden');
    const app = document.getElementById('app');
    if(app) app.classList.add('active');

    await loadAllData();
    populateFacturesClientFilter();
    renderFactures();
    updateFacturesStats();
    updateFacturesBadge();
    initBulkBarFactures();

    // ✅ Auto-ouvrir une facture si ?open=ID dans l'URL
    const urlParams = new URLSearchParams(window.location.search);
    const openId = urlParams.get('open');
    if(openId){
        setTimeout(() => {
            const facture = facturesData.find(f => Number(f.id) === Number(openId));
            if(facture) showFactureDetail(facture.id);
            window.history.replaceState({}, '', window.location.pathname);
        }, 400);
    }

    console.log('Page Factures prete');
});

// ============================================================
// ===== BULK ACTIONS =====
// ============================================================
function initBulkBarFactures(){
    if(document.getElementById('bulkBarFactures')) return;
    const toolbar = document.querySelector('.table-toolbar');
    if(!toolbar) return;

    const bar = document.createElement('div');
    bar.id = 'bulkBarFactures';
    bar.className = 'bulk-actions-bar';
    bar.innerHTML = '<div class="bulk-count">'
        + '<i class="bi bi-check2-square"></i>'
        + '<strong id="bulkCountFactures">0</strong> selectionne(s)'
        + '</div>'
        + '<div class="bulk-actions">'
        + '<button class="bulk-btn danger" onclick="bulkDeleteFactures()">'
        + '<i class="bi bi-trash3-fill"></i> Supprimer'
        + '</button>'
        + '<button class="bulk-btn export" onclick="bulkExportFactures()">'
        + '<i class="bi bi-file-earmark-excel"></i> Exporter'
        + '</button>'
        + '<button class="bulk-btn" onclick="clearSelectionFactures()">'
        + '<i class="bi bi-x-lg"></i> Annuler'
        + '</button>'
        + '</div>';
    toolbar.parentNode.insertBefore(bar, toolbar.nextSibling);
}

function toggleFactureSelection(id){
    if(_selectedFactures.has(id)) _selectedFactures.delete(id);
    else _selectedFactures.add(id);
    updateBulkBarFactures();
    updateRowSelectionFactures();
}

function toggleSelectAllFactures(){
    const headerCheckbox = document.getElementById('bulkSelectAllFactures');
    if(headerCheckbox && headerCheckbox.checked){
        facturesFiltered.forEach(function(f){ _selectedFactures.add(f.id); });
    } else {
        _selectedFactures.clear();
    }
    updateBulkBarFactures();
    updateRowSelectionFactures();
}

function updateRowSelectionFactures(){
    document.querySelectorAll('#facturesContainer tr').forEach(function(tr){
        const cb = tr.querySelector('.bulk-checkbox');
        if(cb){
            const id = parseInt(cb.dataset.id);
            tr.classList.toggle('selected', _selectedFactures.has(id));
        }
    });
}

function updateBulkBarFactures(){
    const bar = document.getElementById('bulkBarFactures');
    const countEl = document.getElementById('bulkCountFactures');
    if(!bar || !countEl) return;
    if(_selectedFactures.size > 0){
        bar.classList.add('show');
        countEl.textContent = _selectedFactures.size;
    } else {
        bar.classList.remove('show');
    }
}

function clearSelectionFactures(){
    _selectedFactures.clear();
    const headerCheckbox = document.getElementById('bulkSelectAllFactures');
    if(headerCheckbox) headerCheckbox.checked = false;
    updateBulkBarFactures();
    updateRowSelectionFactures();
}

async function bulkDeleteFactures(){
    if(_selectedFactures.size === 0) return;
    const count = _selectedFactures.size;
    showConfirm('Supprimer ' + count + ' facture(s) ?\n\nCette action est irreversible.', 'Confirmation', async function(){
        var deleted = 0;
        for(var id of _selectedFactures){
            try{
                await deleteFacture(id);
                deleted++;
            }catch(e){ console.warn('Erreur suppression facture', id, e); }
        }
        showToast(deleted + ' facture(s) supprimee(s)');
        clearSelectionFactures();
        await reloadFactures();
    });
}

function bulkExportFactures(){
    if(_selectedFactures.size === 0){
        showToast('Aucune facture selectionnee', 'error');
        return;
    }
    if(typeof XLSX === 'undefined'){ showToast('Excel non charge', 'error'); return; }

    try{
        const selected = facturesData.filter(function(f){ return _selectedFactures.has(f.id); });
        const headers = ['Reference', 'Client', 'Date', 'Montant', 'Paye', 'Reste', 'Statut'];
        const rows = [headers];
        selected.forEach(function(f){
            const client = clientsData.find(function(c){ return c.id === f.client_id; });
            const ttc = fSafeNum(f.montant || f.total_ttc || 0);
            const ac = fSafeNum(f.acompte || 0);
            rows.push([fRef(f.id), client ? client.nom : '', f.date || '', ttc, ac, Math.max(0, ttc - ac), f.statut || 'EN_ATTENTE']);
        });
        const ws = XLSX.utils.aoa_to_sheet(rows);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'Factures');
        XLSX.writeFile(wb, 'Factures_selection_' + new Date().toISOString().split('T')[0] + '.xlsx');
        showToast('Export reussi');
    }catch(e){
        showToast('Erreur export: ' + e.message, 'error');
    }
}

// ============================================================
// ===== TABLEAU =====
// ============================================================
function renderFactures(){
    const container = document.getElementById('facturesContainer');
    const countEl = document.getElementById('facturesCount');
    if(!container) return;

    facturesFiltered = filterFacturesList(facturesData);
    facturesFiltered = trierFactures(facturesFiltered);

    if(countEl) countEl.textContent = facturesFiltered.length;

    setTimeout(function(){
        const headerCb = document.getElementById('bulkSelectAllFactures');
        if(headerCb){
            headerCb.checked = facturesFiltered.length > 0 && facturesFiltered.every(function(f){ return _selectedFactures.has(f.id); });
        }
    }, 50);

    if(facturesFiltered.length === 0){
        const msg = (facturesSearchQuery || facturesStatutFilter || facturesClientFilter)
            ? 'Aucune facture ne correspond aux filtres'
            : 'Aucune facture - creez-en une depuis un devis accepte ou une commande';
        container.innerHTML = '<tr><td colspan="9" class="text-center text-faint" style="padding:24px;">'
            + '<i class="bi bi-receipt" style="font-size:28px;display:block;margin-bottom:8px;opacity:0.3;"></i>'
            + '<span>' + msg + '</span>'
            + '</td></tr>';
        return;
    }

    let html = '';
    facturesFiltered.forEach(f => {
        const client = clientsData.find(c => c.id === f.client_id);
        const clientNom = f.client_nom || (client ? client.nom : '-');
        const ttc = fSafeNum(f.montant || f.total_ttc || 0);
        const paye = fSafeNum(f.acompte || 0);
        const reste = Math.max(0, ttc - paye);
        const statut = f.statut || 'EN_ATTENTE';
        const isSelected = _selectedFactures.has(f.id);

        html += '<tr class="' + (isSelected ? 'selected' : '') + '" onclick="showFactureDetail(' + f.id + ')">'
            + '<td class="bulk-check-cell" onclick="event.stopPropagation();">'
            + '<input type="checkbox" class="bulk-checkbox" data-id="' + f.id + '"'
            + (isSelected ? ' checked' : '')
            + ' onchange="toggleFactureSelection(' + f.id + ')">'
            + '</td>'
            + '<td data-label="Reference"><strong style="color:var(--success);font-family:var(--font-number);">' + fRef(f.id) + '</strong></td>'
            + '<td data-label="Client"><strong style="color:var(--text);">' + escapeHtml(clientNom) + '</strong></td>'
            + '<td data-label="Date"><span style="font-size:12px;color:var(--text-dim);">' + fDate(f.date) + '</span></td>'
            + '<td data-label="Montant TTC" class="amount-cell" style="color:var(--text);font-weight:700;">' + fFmt(ttc) + '</td>'
            + '<td data-label="Paye" class="amount-cell" style="color:var(--success);">' + fFmt(paye) + '</td>'
            + '<td data-label="Reste" class="amount-cell" style="color:' + (reste > 0 ? 'var(--danger)' : 'var(--text-dim)') + ';">' + fFmt(reste) + '</td>'
            + '<td data-label="Statut"><span class="badge-esm ' + fStatutClass(statut) + '">'
                + '<i class="bi ' + fStatutIcon(statut) + '" style="font-size:10px;"></i> ' + fStatutLabel(statut)
                + '</span></td>'
            + '<td data-label="Actions">'
            + '<div class="actions-cell">'
            + '<button class="btn-card-details compact" onclick="event.stopPropagation();printFacturePDF(' + f.id + ')" title="PDF"><i class="bi bi-file-earmark-pdf"></i></button>'
            + (statut !== 'PAYEE' && statut !== 'ANNULEE'
                ? '<button class="btn-card-details compact" onclick="event.stopPropagation();markFacturePaid(' + f.id + ')" title="Marquer payee" style="color:var(--success);"><i class="bi bi-check-circle"></i></button>'
                : '')
            + '<button class="btn-card-details compact" onclick="event.stopPropagation();editFacture(' + f.id + ')" title="Modifier"><i class="bi bi-pencil-fill"></i></button>'
            + '<button class="btn-card-details compact" onclick="event.stopPropagation();deleteFactureItem(' + f.id + ')" title="Supprimer" style="color:var(--danger);"><i class="bi bi-trash-fill"></i></button>'
            + '</div>'
            + '</td>'
            + '</tr>';
    });
    container.innerHTML = html;
}

// ============================================================
// ===== TRI =====
// ============================================================
function trierFactures(list){
    const arr = list.slice();
    const dir = facturesTriDir === 'asc' ? 1 : -1;
    arr.sort((a, b) => {
        let va, vb;
        switch(facturesTriCol){
            case 'ref': va = a.id; vb = b.id; break;
            case 'client':
                va = (a.client_nom || '').toLowerCase();
                vb = (b.client_nom || '').toLowerCase();
                break;
            case 'montant':
                va = fSafeNum(a.montant || a.total_ttc || 0);
                vb = fSafeNum(b.montant || b.total_ttc || 0);
                break;
            case 'statut': va = a.statut || ''; vb = b.statut || ''; break;
            default:
                va = a.date ? new Date(a.date).getTime() : 0;
                vb = b.date ? new Date(b.date).getTime() : 0;
        }
        if(va < vb) return -1 * dir;
        if(va > vb) return 1 * dir;
        return 0;
    });
    return arr;
}

function trierFacturesPar(col){
    if(facturesTriCol === col) facturesTriDir = facturesTriDir === 'asc' ? 'desc' : 'asc';
    else { facturesTriCol = col; facturesTriDir = 'asc'; }
    renderFactures();
}

// ============================================================
// ===== STATS =====
// ============================================================
function updateFacturesStats(){
    let totalFacture = 0, totalEncaisse = 0, totalAttente = 0, totalImpayees = 0;

    (facturesData || []).forEach(f => {
        const ttc = fSafeNum(f.montant || f.total_ttc || 0);
        const acompte = fSafeNum(f.acompte || 0);
        const statut = f.statut || 'EN_ATTENTE';
        totalFacture += ttc;

        if(statut === 'PAYEE'){ totalEncaisse += ttc; }
        else if(statut === 'PARTIEL'){ totalEncaisse += acompte; totalAttente += Math.max(0, ttc - acompte); }
        else if(statut === 'IMPAYEE'){ totalImpayees += Math.max(0, ttc - acompte); }
        else if(statut === 'EN_ATTENTE'){ totalAttente += Math.max(0, ttc - acompte); }
    });

    const el1 = document.getElementById('facTotalFacture');
    const el2 = document.getElementById('facTotalEncaisse');
    const el3 = document.getElementById('facTotalAttente');
    const el4 = document.getElementById('facTotalImpayees');
    if(el1) el1.textContent = fFmt(totalFacture);
    if(el2) el2.textContent = fFmt(totalEncaisse);
    if(el3) el3.textContent = fFmt(totalAttente);
    if(el4) el4.textContent = fFmt(totalImpayees);
}

// ============================================================
// ===== FILTRES =====
// ============================================================
function filterFacturesList(data){
    if(!Array.isArray(data)) return [];
    let result = data;

    if(facturesStatutFilter){ result = result.filter(f => (f.statut || 'EN_ATTENTE') === facturesStatutFilter); }
    if(facturesClientFilter){ result = result.filter(f => String(f.client_id) === String(facturesClientFilter)); }
    if(facturesSearchQuery){
        const q = facturesSearchQuery.toLowerCase();
        result = result.filter(f => {
            const ref = fRef(f.id).toLowerCase();
            const client = clientsData.find(c => c.id === f.client_id);
            const clientNom = (f.client_nom || (client ? client.nom : '')).toLowerCase();
            const montant = String(fSafeNum(f.montant || f.total_ttc || 0));
            const notes = (f.notes || '').toLowerCase();
            return ref.includes(q) || clientNom.includes(q) || montant.includes(q) || notes.includes(q);
        });
    }
    return result;
}

function filterFactures(){
    const input = document.getElementById('facturesSearch');
    const select = document.getElementById('facturesStatutFilter');
    const selectClient = document.getElementById('facturesClientFilter');
    if(input) facturesSearchQuery = (input.value || '').trim();
    if(select) facturesStatutFilter = select.value;
    if(selectClient) facturesClientFilter = selectClient.value;
    renderFactures();
}

function resetFiltersFactures(){
    ['facturesSearch','facturesStatutFilter','facturesClientFilter'].forEach(id => {
        const el = document.getElementById(id);
        if(el) el.value = '';
    });
    facturesSearchQuery = '';
    facturesStatutFilter = '';
    facturesClientFilter = '';
    clearSelectionFactures();
    renderFactures();
}

function populateFacturesClientFilter(){
    const select = document.getElementById('facturesClientFilter');
    if(!select) return;
    const current = select.value;
    select.innerHTML = '<option value="">Tous les clients</option>'
        + clientsData.map(c => '<option value="' + c.id + '">' + escapeHtml(c.nom) + '</option>').join('');
    if(current) select.value = current;
}

// ============================================================
// ===== MODAL =====
// ============================================================
function openFactureModal(facture){
    document.getElementById('factureModalTitle').textContent = facture ? 'Modifier facture' : 'Nouvelle facture';
    document.getElementById('factureEditId').value = facture ? facture.id : '';

    const clientSelect = document.getElementById('factureClient');
    clientSelect.innerHTML = '<option value="">-- Selectionner un client --</option>'
        + clientsData.map(c => '<option value="' + c.id + '">' + escapeHtml(c.nom) + '</option>').join('');

    const commandeSelect = document.getElementById('factureCommande');
    commandeSelect.innerHTML = '<option value="">-- Aucune --</option>';

    document.getElementById('factureDate').value = facture?.date
        ? new Date(facture.date).toISOString().split('T')[0]
        : new Date().toISOString().split('T')[0];
    document.getElementById('factureEcheance').value = facture?.date_echeance
        ? new Date(facture.date_echeance).toISOString().split('T')[0]
        : '';

    document.getElementById('factureStatut').value = facture?.statut || 'EN_ATTENTE';
    document.getElementById('factureAcompte').value = facture?.acompte || 0;
    document.getElementById('factureNotes').value = facture?.notes || '';

    const lignes = Array.isArray(facture?.lignes) ? facture.lignes : [];
    renderFactureLignes(lignes);

    if(facture){
        if(facture.client_id) clientSelect.value = facture.client_id;
        onFactureClientChange();
        if(facture.commande_id) commandeSelect.value = facture.commande_id;
    }

    // ✅ Câbler le listener commande (une seule fois)
    if (commandeSelect && !commandeSelect.dataset.autoFillBound) {
        commandeSelect.dataset.autoFillBound = '1';
        commandeSelect.addEventListener('change', onFactureCommandeChange);
    }

    recalcFactureTotaux();
    openModal('factureModal');
}

/**
 * Quand le client change : recharger les commandes,
 * auto-sélectionner la 1ère si elle est unique.
 */
function onFactureClientChange(){
    const clientId = parseInt(document.getElementById('factureClient').value);
    const commandeSelect = document.getElementById('factureCommande');
    if(!clientId){
        commandeSelect.innerHTML = '<option value="">-- Aucune --</option>';
        return;
    }
    const commandes = (commandesData || [])
        .filter(c => c.client_id === clientId && c.statut !== 'ANNULE')
        .sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0));

    if (commandes.length === 0) {
        commandeSelect.innerHTML = '<option value="">-- Aucune commande --</option>';
        return;
    }

    commandeSelect.innerHTML = '<option value="">-- Aucune --</option>'
        + commandes.map(c => {
            const dateStr = c.date ? new Date(c.date).toLocaleDateString('fr-FR') : '';
            const montantStr = (parseFloat(c.montant) || 0).toLocaleString('fr-FR') + ' Ar';
            return '<option value="' + c.id + '">' + escapeHtml(c.nom || 'Sans nom') + ' — ' + dateStr + ' — ' + montantStr + '</option>';
        }).join('');

    // 🚀 Auto-sélection si commande unique
    if (commandes.length === 1) {
        commandeSelect.value = commandes[0].id;
        onFactureCommandeChange();
    }
}

/**
 * Quand la commande change : auto-remplir les lignes,
 * les dates, l'acompte, les notes.
 */
function onFactureCommandeChange(){
    const commandeId = parseInt(document.getElementById('factureCommande').value);
    if(!commandeId) return;

    const commande = (commandesData || []).find(c => c.id === commandeId);
    if(!commande){
        showToast('Commande introuvable', 'error');
        return;
    }

    // 1. Date = date de la commande
    if (commande.date) {
        const dateEl = document.getElementById('factureDate');
        if (dateEl && !dateEl.value) {
            dateEl.value = new Date(commande.date).toISOString().split('T')[0];
        }
    }

    // 2. Acompte = acompte de la commande
    const acompteInput = document.getElementById('factureAcompte');
    if (acompteInput) {
        acompteInput.value = parseFloat(commande.acompte) || 0;
    }

    // 3. Lignes : recopier les prestations
    let lignes = [];
    if (Array.isArray(commande.lignes) && commande.lignes.length > 0) {
        lignes = commande.lignes.map(l => ({
            designation: l.designation || 'Prestation',
            quantite: parseFloat(l.quantite) || 1,
            prix_unitaire: parseFloat(l.prix_unitaire) || 0,
            total: parseFloat(l.total) || ((parseFloat(l.quantite) || 1) * (parseFloat(l.prix_unitaire) || 0))
        }));
    } else {
        lignes = [{
            designation: commande.nom || 'Prestation',
            quantite: 1,
            prix_unitaire: parseFloat(commande.montant) || 0,
            total: parseFloat(commande.montant) || 0
        }];
    }
    renderFactureLignes(lignes);

    // 4. Notes = description commande
    const notesInput = document.getElementById('factureNotes');
    if (notesInput && !notesInput.value && commande.description) {
        notesInput.value = commande.description;
    }

    // 5. Recalculer
    recalcFactureTotaux();
    showToast('✅ Facture pré-remplie depuis la commande', 'success');
    if (window.Badges) window.Badges.refresh();
}

function editFacture(id){
    const facture = facturesData.find(f => f.id === id);
    if(facture) openFactureModal(facture);
    else showToast('Facture introuvable', 'error');
}

// ============================================================
// ===== LIGNES =====
// ============================================================
function renderFactureLignes(lignes){
    const container = document.getElementById('factureLignesContainer');
    if(!container) return;
    container.innerHTML = '';
    if(lignes.length === 0) addFactureLigne();
    else lignes.forEach(l => addFactureLigne(l));
}

function addFactureLigne(ligne){
    const container = document.getElementById('factureLignesContainer');
    const div = document.createElement('div');
    div.className = 'ligne-row';
    div.innerHTML =
        '<input type="text" class="ligne-designation" placeholder="Prestation" value="' + escapeHtml(ligne?.designation || '') + '">'
        + '<input type="number" class="ligne-quantite num" placeholder="1" value="' + (ligne?.quantite || 1) + '" min="1" step="1" oninput="recalcFactureTotaux()">'
        + '<input type="number" class="ligne-prix num" placeholder="0" value="' + (ligne?.prix_unitaire || 0) + '" min="0" step="any" oninput="recalcFactureTotaux()">'
        + '<input type="text" class="ligne-total num" value="0" readonly>'
        + '<button type="button" class="btn-remove-ligne" onclick="this.parentElement.remove();recalcFactureTotaux()"><i class="bi bi-x-lg"></i></button>';
    container.appendChild(div);
    recalcFactureTotaux();

    if (window.FormEnhancer?.enhanceRow) {
        setTimeout(function(){ window.FormEnhancer.enhanceRow(div); }, 50);
    }
}

function recalcFactureTotaux(){
    const container = document.getElementById('factureLignesContainer');
    if(!container) return;
    const rows = container.querySelectorAll('.ligne-row');
    let totalTTC = 0;

    rows.forEach(row => {
        const qte = parseFloat(row.querySelector('.ligne-quantite').value) || 0;
        const prix = parseFloat(row.querySelector('.ligne-prix').value) || 0;
        const total = qte * prix;
        row.querySelector('.ligne-total').value = total.toLocaleString('fr-FR');
        totalTTC += total;
    });

    const acompte = parseFloat(document.getElementById('factureAcompte').value) || 0;
    const reste = Math.max(0, totalTTC - acompte);

    document.getElementById('factureTotalDisplay').textContent = fFmt(totalTTC);
    const resteEl = document.getElementById('factureResteDisplay');
    if(resteEl) resteEl.value = fFmt(reste);

    container.dataset.totalTTC = totalTTC;
    container.dataset.reste = reste;
    container.dataset.totalHT = totalTTC;
}

// ============================================================
// ===== SAUVEGARDE =====
// ============================================================
async function saveFacture(e){
    e.preventDefault();
    const id = document.getElementById('factureEditId').value;
    const clientId = parseInt(document.getElementById('factureClient').value);
    const commandeId = parseInt(document.getElementById('factureCommande').value) || null;

    if(!clientId){ showToast('Selectionnez un client', 'error'); return; }

    const client = clientsData.find(c => c.id === clientId);

    const container = document.getElementById('factureLignesContainer');
    const lignes = [];
    container.querySelectorAll('.ligne-row').forEach(row => {
        const designation = row.querySelector('.ligne-designation').value.trim();
        const quantite = parseFloat(row.querySelector('.ligne-quantite').value) || 0;
        const prix_unitaire = parseFloat(row.querySelector('.ligne-prix').value) || 0;
        const total = quantite * prix_unitaire;
        if(designation && quantite > 0){
            lignes.push({ designation, quantite, prix_unitaire, total });
        }
    });

    if(lignes.length === 0){
        showToast('Ajoutez au moins une prestation', 'error');
        return;
    }

    const totalTTC = parseFloat(container.dataset.totalTTC) || 0;
    const acompte = parseFloat(document.getElementById('factureAcompte').value) || 0;

    const data = {
        client_id: clientId,
        client_nom: client?.nom || null,
        commande_id: commandeId,
        date: document.getElementById('factureDate').value || null,
        date_echeance: document.getElementById('factureEcheance').value || null,
        statut: document.getElementById('factureStatut').value,
        acompte: acompte,
        notes: document.getElementById('factureNotes').value.trim() || null,
        lignes: lignes,
        montant: totalTTC,
        montant_ht: totalTTC,
        total_ttc: totalTTC,
        total_ht: totalTTC,
        total_tva: 0,
        tva: 0,
        remise: 0
    };

    const submitBtn = e.target.querySelector('button[type="submit"]');
    const originalText = submitBtn.innerHTML;
    submitBtn.disabled = true;
    submitBtn.innerHTML = '<span class="spinner"></span> Enregistrement...';

    try{
        if(id){
            await updateFacture(parseInt(id), data);
            showToast('Facture modifiee');
            if (window.Badges) window.Badges.refresh();
            if (window.notify) window.notify('🧾 Facture modifiée', fRef(id), 'facture', '/factures');
        } else {
            const result = await addFacture(data);
            const created = Array.isArray(result) ? result[0] : result;
            showToast('Facture creee');
            if (window.Badges) window.Badges.refresh();
            if (window.notify) window.notify('🧾 Nouvelle facture', fRef(created?.id || '') + ' — ' + fFmt(totalTTC), 'facture', '/factures');
        }
        closeModal('factureModal');
        await reloadFactures();
    }catch(err){
        console.error('Erreur saveFacture:', err);
        showToast('Erreur: ' + err.message, 'error');
    } finally {
        submitBtn.disabled = false;
        submitBtn.innerHTML = originalText;
    }
}

// ============================================================
// ===== SUPPRESSION =====
// ============================================================
async function deleteFactureItem(id){
    const facture = facturesData.find(f => f.id === id);
    if(!facture){ showToast('Facture introuvable', 'error'); return; }
    const ref = fRef(id);
    showConfirm('Supprimer la facture "' + ref + '" ?', 'Confirmation', async () => {
        try{
            await deleteFacture(id);
            showToast('Facture supprimee');
            if (window.Badges) window.Badges.refresh();
            if (window.notify) window.notify('🗑️ Facture supprimée', ref, 'facture', '/factures');
            await reloadFactures();
        }catch(err){
            showToast('Erreur: ' + err.message, 'error');
        }
    });
}

// ============================================================
// ===== MARQUER PAYEE =====
// ============================================================
async function markFacturePaid(id){
    const facture = facturesData.find(f => f.id === id);
    if(!facture) return;
    const ttc = fSafeNum(facture.montant || facture.total_ttc || 0);
    showConfirm('Marquer la facture ' + fRef(id) + ' comme PAYEE ?\n\nMontant : ' + fFmt(ttc), 'Confirmation', async () => {
        try{
            await updateFacture(id, { statut: 'PAYEE', acompte: ttc });
            showToast('Facture marquee payee');
            if (window.Badges) window.Badges.refresh();
            if (window.notify) window.notify('💰 Facture payée', fRef(id) + ' — ' + fFmt(ttc), 'facture', '/factures');
            await reloadFactures();
            closeModal('detailFactureModal');
        }catch(err){
            showToast('Erreur: ' + err.message, 'error');
        }
    });
}

// ============================================================
// ===== DETAIL (avec ressources liées) =====
// ============================================================
function showFactureDetail(id){
    const facture = facturesData.find(f => f.id === id);
    if(!facture){ showToast('Facture introuvable', 'error'); return; }

    const client = clientsData.find(c => c.id === facture.client_id);
    const commande = commandesData.find(c => c.id === facture.commande_id);
    const clientNom = facture.client_nom || (client ? client.nom : 'N/A');
    const ref = fRef(id);

    const totalTTC = fSafeNum(facture.montant || facture.total_ttc || 0);
    const acompte = fSafeNum(facture.acompte || 0);
    const reste = Math.max(0, totalTTC - acompte);
    const statut = facture.statut || 'EN_ATTENTE';

    // ✅ Dépenses liées à la commande
    const depenses = commande ? computeCommandeDepenses(commande.id) : { total: 0, count: 0, ressources: [] };
    const benefice = totalTTC - depenses.total;
    const marge = totalTTC > 0 ? Math.round((benefice / totalTTC) * 100) : 0;

    document.getElementById('detailFactureModalType').textContent = 'Detail de la facture';

    let html = '<div style="display:flex;align-items:center;gap:14px;padding:16px;background:linear-gradient(135deg,rgba(16,185,129,0.1),rgba(56,189,248,0.05));border-radius:14px;margin-bottom:14px;border:1px solid var(--border-glass);">'
        + '<div style="width:60px;height:60px;border-radius:50%;background:linear-gradient(135deg,#10B981,#059669);display:flex;align-items:center;justify-content:center;color:#fff;font-weight:900;font-size:13px;flex-shrink:0;font-family:var(--font-number);">' + ref + '</div>'
        + '<div style="min-width:0;flex:1;">'
        + '<div style="font-weight:700;color:var(--text);font-size:16px;margin-bottom:2px;">' + escapeHtml(clientNom) + '</div>'
        + '<div style="font-size:12px;color:var(--text-dim);">' + (commande ? escapeHtml(commande.nom || 'Sans nom') : 'Sans commande') + '</div>'
        + '</div>'
        + '<span class="badge-esm ' + fStatutClass(statut) + '"><i class="bi ' + fStatutIcon(statut) + '"></i> ' + fStatutLabel(statut) + '</span>'
        + '</div>';

    html += '<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:14px;">'
        + '<div style="text-align:center;padding:14px;background:var(--bg-input);border-radius:10px;border:1px solid var(--border-glass);">'
        + '<div style="font-size:22px;font-family:var(--font-number);color:var(--text);line-height:1;">' + fFmt(totalTTC) + '</div>'
        + '<div style="font-size:10px;text-transform:uppercase;color:var(--text-dim);margin-top:4px;letter-spacing:0.1em;">Total TTC</div>'
        + '</div>'
        + '<div style="text-align:center;padding:14px;background:var(--bg-input);border-radius:10px;border:1px solid var(--border-glass);">'
        + '<div style="font-size:22px;font-family:var(--font-number);color:' + (reste > 0 ? 'var(--danger)' : 'var(--success)') + ';line-height:1;">' + fFmt(reste) + '</div>'
        + '<div style="font-size:10px;text-transform:uppercase;color:var(--text-dim);margin-top:4px;letter-spacing:0.1em;">Reste a payer</div>'
        + '</div>'
        + '</div>';

    // ✅ Bloc dépenses / bénéfice (si commande liée)
    if(commande && depenses.count > 0){
        html += '<div style="padding:14px;background:linear-gradient(135deg,rgba(239,68,68,0.08),rgba(245,158,11,0.05));border:1px solid rgba(239,68,68,0.2);border-radius:12px;margin-bottom:14px;">'
            + '<div style="font-weight:800;font-size:11px;color:var(--warning);margin-bottom:10px;text-transform:uppercase;letter-spacing:0.1em;">'
            + '<i class="bi bi-wallet2"></i> Dépenses liées (' + depenses.count + ' ressource' + (depenses.count > 1 ? 's' : '') + ')</div>'
            + '<div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;">'
            + '<div style="text-align:center;padding:8px;background:rgba(239,68,68,0.06);border-radius:8px;">'
            + '<div style="font-size:10px;color:var(--text-dim);text-transform:uppercase;letter-spacing:0.08em;">Dépenses</div>'
            + '<div style="font-family:var(--font-number);font-size:14px;color:var(--danger);margin-top:4px;">' + fFmt(depenses.total) + '</div>'
            + '</div>'
            + '<div style="text-align:center;padding:8px;background:rgba(16,185,129,0.06);border-radius:8px;">'
            + '<div style="font-size:10px;color:var(--text-dim);text-transform:uppercase;letter-spacing:0.08em;">Bénéfice</div>'
            + '<div style="font-family:var(--font-number);font-size:14px;color:' + (benefice >= 0 ? 'var(--success)' : 'var(--danger)') + ';margin-top:4px;">' + (benefice >= 0 ? '+' : '') + fFmt(benefice) + '</div>'
            + '</div>'
            + '<div style="text-align:center;padding:8px;background:rgba(139,92,246,0.06);border-radius:8px;">'
            + '<div style="font-size:10px;color:var(--text-dim);text-transform:uppercase;letter-spacing:0.08em;">Marge</div>'
            + '<div style="font-family:var(--font-number);font-size:14px;color:var(--primary-light);margin-top:4px;">' + marge + '%</div>'
            + '</div>'
            + '</div>'
            + '</div>';
    }

    html += '<div class="detail-row"><span class="label">Date facture</span><span class="value">' + fDate(facture.date) + '</span></div>';
    if(facture.date_echeance) html += '<div class="detail-row"><span class="label">Echeance</span><span class="value" style="color:var(--warning);">' + fDate(facture.date_echeance) + '</span></div>';
    html += '<div class="detail-row"><span class="label">Paye</span><span class="value" style="font-family:var(--font-number);color:var(--success);">' + fFmt(acompte) + '</span></div>';
    if(facture.notes) html += '<div class="detail-row"><span class="label">Notes</span><span class="value" style="white-space:pre-wrap;">' + escapeHtml(facture.notes) + '</span></div>';

    const lignes = Array.isArray(facture.lignes) ? facture.lignes : [];
    if(lignes.length > 0){
        html += '<div style="margin-top:14px;padding-top:14px;border-top:1px solid var(--border-glass);">'
            + '<div style="font-weight:800;font-size:11px;color:var(--success);margin-bottom:8px;text-transform:uppercase;letter-spacing:0.1em;">Prestations</div>';
        lignes.forEach(l => {
            html += '<div style="display:flex;justify-content:space-between;align-items:center;padding:8px 0;border-bottom:1px solid rgba(255,255,255,0.05);gap:8px;flex-wrap:wrap;">'
                + '<div style="min-width:0;flex:1;">'
                + '<div style="font-weight:700;color:var(--text);font-size:12px;margin-bottom:2px;">' + escapeHtml(l.designation || 'Prestation') + '</div>'
                + '<div style="font-size:10px;color:var(--text-dim);">' + l.quantite + ' x ' + fFmt(l.prix_unitaire) + '</div>'
                + '</div>'
                + '<span style="font-family:var(--font-number);color:var(--text);font-size:12px;white-space:nowrap;">' + fFmt(l.total) + '</span>'
                + '</div>';
        });
        html += '</div>';
    }

    // ✅ Liste des ressources si présentes
    if(depenses.ressources.length > 0){
        html += '<div style="margin-top:14px;padding-top:14px;border-top:1px solid var(--border-glass);">'
            + '<div style="font-weight:800;font-size:11px;color:var(--ocean);margin-bottom:8px;text-transform:uppercase;letter-spacing:0.1em;">Ressources / Ingrédients</div>';
        depenses.ressources.forEach(r => {
            const totalR = parseFloat(r.total) || (parseFloat(r.quantite)||0) * (parseFloat(r.cout_unitaire)||0);
            html += '<div style="display:flex;justify-content:space-between;padding:5px 0;font-size:11px;border-bottom:1px solid rgba(255,255,255,0.04);gap:8px;">'
                + '<span style="color:var(--text);">' + escapeHtml(r.nom || '—') + ' <span style="color:var(--text-dim);">(' + (r.quantite||0) + ' ' + (r.unite||'') + ')</span></span>'
                + '<span style="font-family:var(--font-number);color:var(--text-dim);white-space:nowrap;">' + fFmt(totalR) + '</span>'
                + '</div>';
        });
        html += '</div>';
    }

    document.getElementById('detailFactureModalBody').innerHTML = html;

    let actions = '<button class="btn-card-details" onclick="printFacturePDF(' + id + ')"><i class="bi bi-file-earmark-pdf"></i> PDF</button>';
    if(statut !== 'PAYEE' && statut !== 'ANNULEE'){
        actions += '<button class="btn-esm" onclick="markFacturePaid(' + id + ')"><i class="bi bi-check-circle"></i> Marquer payee</button>';
    }
    if(commande){
        actions += '<button class="btn-esm" onclick="closeModal(\'detailFactureModal\');window.location.href=\'commandes.html\'"><i class="bi bi-folder"></i> Voir commande</button>';
    }
    actions += '<button class="btn-esm" onclick="closeModal(\'detailFactureModal\');editFacture(' + id + ')"><i class="bi bi-pencil-fill"></i> Modifier</button>'
        + '<button class="btn-ghost" onclick="closeModal(\'detailFactureModal\')"><i class="bi bi-arrow-left"></i> Retour</button>';

    document.getElementById('detailFactureModalActions').innerHTML = actions;
    openModal('detailFactureModal');
}

// ============================================================
// ===== EXPORT EXCEL =====
// ============================================================
function exportFacturesExcel(){
    if(typeof XLSX === 'undefined'){ showToast('Excel non charge', 'error'); return; }
    try{
        const headers = ['Reference','Client','Commande','Date','Echeance','Total TTC','Paye','Reste','Depenses','Benefice','Statut'];
        const rows = [headers];
        facturesFiltered.forEach(f => {
            const client = clientsData.find(c => c.id === f.client_id);
            const commande = commandesData.find(c => c.id === f.commande_id);
            const ttc = fSafeNum(f.montant || f.total_ttc || 0);
            const ac = fSafeNum(f.acompte || 0);
            const dep = commande ? computeCommandeDepenses(commande.id).total : 0;
            rows.push([
                fRef(f.id),
                f.client_nom || (client ? client.nom : ''),
                commande ? commande.nom : '',
                fDate(f.date), fDate(f.date_echeance),
                ttc, ac, Math.max(0, ttc - ac),
                dep, ttc - dep,
                fStatutLabel(f.statut || 'EN_ATTENTE')
            ]);
        });
        const ws = XLSX.utils.aoa_to_sheet(rows);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'Factures');
        XLSX.writeFile(wb, 'Factures_' + new Date().toISOString().split('T')[0] + '.xlsx');
        showToast('Export reussi');
    }catch(err){ showToast('Erreur: ' + err.message, 'error'); }
}

// ============================================================
// ===== UTILITAIRES =====
// ============================================================
async function reloadFactures(){
    try{
        facturesData = await getFactures();
        window.facturesData = facturesData;
        renderFactures();
        updateFacturesStats();
        updateFacturesBadge();
    }catch(e){ console.warn('Erreur reloadFactures:', e); }
}

function updateFacturesBadge(){
    const badge = document.getElementById('facturesBadge');
    if(badge) badge.textContent = facturesData.length;
}

// ============================================================
// ===== CONVERSION DEVIS -> FACTURE (ROBUSTE) =====
// ============================================================
async function convertDevisToFacture(devisId){
    console.log('[convertDevisToFacture] ID reçu:', devisId, typeof devisId);

    const id = parseInt(devisId, 10);
    if(isNaN(id)){
        showToast('ID devis invalide', 'error');
        return;
    }

    // Chercher le devis — on essaie plusieurs sources
    let devis = null;
    if (typeof devisData !== 'undefined' && Array.isArray(devisData)) {
        devis = devisData.find(d => Number(d.id) === id);
    }
    if (!devis && typeof window.devisData !== 'undefined' && Array.isArray(window.devisData)) {
        devis = window.devisData.find(d => Number(d.id) === id);
    }

    if(!devis){
        console.error('[convertDevisToFacture] Devis introuvable pour ID:', id, 'devisData:', devisData);
        showToast('Devis introuvable (ID: ' + id + ')', 'error');
        return;
    }

    console.log('[convertDevisToFacture] Devis trouvé:', devis);

    // ✅ Vérifier si une facture existe déjà pour ce devis
    const existingFacture = (facturesData || []).find(f => Number(f.devis_id) === Number(devis.id));
    if(existingFacture){
        showConfirm(
            'Une facture existe déjà pour ce devis : ' + fRef(existingFacture.id) + '\n\nVoulez-vous la consulter ?',
            'Facture existante',
            () => {
                closeModal('detailDevisModal');
                window.location.href = 'factures.html?open=' + existingFacture.id;
            }
        );
        return;
    }

    // Vérifier le statut
    if(devis.statut !== 'ACCEPTE'){
        showConfirm(
            'Le devis ' + dRef(devis.id) + ' n\'est pas encore ACCEPTE.\n\nStatut actuel : ' + (devis.statut || 'BROUILLON') + '\n\nVoulez-vous le marquer accepté et créer la facture ?',
            'Devis non accepté',
            async () => {
                try {
                    await updateDevis(id, { statut: 'ACCEPTE' });
                    // Mettre à jour la donnée locale
                    if (typeof devisData !== 'undefined' && Array.isArray(devisData)) {
                        const idx = devisData.findIndex(d => Number(d.id) === id);
                        if (idx >= 0) devisData[idx].statut = 'ACCEPTE';
                    }
                    if (typeof window.devisData !== 'undefined' && Array.isArray(window.devisData)) {
                        const idx = window.devisData.findIndex(d => Number(d.id) === id);
                        if (idx >= 0) window.devisData[idx].statut = 'ACCEPTE';
                    }
                    devis.statut = 'ACCEPTE';
                    await doConvertDevisToFacture(devis);
                } catch (e) {
                    showToast('Erreur: ' + e.message, 'error');
                }
            }
        );
        return;
    }

    showConfirm(
        'Convertir le devis ' + dRef(devis.id) + ' en facture ?',
        'Confirmation',
        async () => { await doConvertDevisToFacture(devis); }
    );
}

async function doConvertDevisToFacture(devis){
    try {
        console.log('[doConvertDevisToFacture] Démarrage pour devis:', devis.id);

        const client = clientsData.find(c => c.id === devis.client_id);

        const totalTTC = fSafeNum(devis.total_ttc || devis.montant);
        const acompte = fSafeNum(devis.acompte);

        // ✅ Date d'échéance par défaut : +30 jours
        const dateFacture = new Date();
        const dateEcheance = new Date();
        dateEcheance.setDate(dateEcheance.getDate() + 30);

        const factureData = {
            client_id: devis.client_id,
            client_nom: client?.nom || devis.client_nom || null,
            commande_id: devis.commande_id || null,
            devis_id: devis.id,
            date: dateFacture.toISOString().split('T')[0],
            date_echeance: dateEcheance.toISOString().split('T')[0],
            statut: 'EN_ATTENTE',
            acompte: acompte,
            notes: devis.notes || null,
            lignes: Array.isArray(devis.lignes) ? devis.lignes : [],
            montant: totalTTC,
            montant_ht: totalTTC,
            total_ttc: totalTTC,
            total_ht: totalTTC,
            total_tva: 0,
            tva: 0,
            remise: 0
        };

        console.log('[doConvertDevisToFacture] Payload:', factureData);

        // ✅ addFacture retourne un OBJET (pas un tableau)
        const created = await addFacture(factureData);
        if (!created || !created.id) throw new Error('Facture créée mais ID manquant');
        
        console.log('[doConvertDevisToFacture] Facture créée:', created);

        showToast('✅ Facture ' + fRef(created.id) + ' créée');
        if (window.notify) window.notify('🧾 Devis converti', dRef(devis.id) + ' → ' + fRef(created.id), 'facture', '/factures');
        if (window.Badges) window.Badges.refresh();

        // Mise à jour locale
        if (typeof facturesData !== 'undefined' && Array.isArray(facturesData)) {
            facturesData.unshift(created);
            if (typeof window !== 'undefined') window.facturesData = facturesData;
        }

        // Recharger les deux listes
        if (typeof reloadFactures === 'function' && document.body.dataset.page === 'factures') {
            await reloadFactures();
        }
        if (typeof reloadDevis === 'function' && document.body.dataset.page === 'devis') {
            await reloadDevis();
        }

        // ✅ Si on est sur devis : proposer d'aller voir la facture
        if (document.body.dataset.page === 'devis') {
            setTimeout(() => {
                showConfirm(
                    'Facture ' + fRef(created.id) + ' créée avec succès.\n\nVoulez-vous la consulter ?',
                    'Facture créée',
                    () => { window.location.href = 'factures.html?open=' + created.id; }
                );
            }, 400);
        } else if (document.body.dataset.page === 'factures') {
            // Rediriger vers la facture sur la page factures
            setTimeout(() => {
                const f = facturesData.find(x => Number(x.id) === Number(created.id));
                if(f) showFactureDetail(f.id);
            }, 300);
        }

    } catch (err) {
        console.error('[doConvertDevisToFacture] Erreur:', err);
        showToast('Erreur conversion: ' + (err.message || err), 'error');
    }
}

// ============================================================
// ===== RELANCE =====
// ============================================================
async function relancerFacture(id){
    const facture = facturesData.find(f => f.id === id);
    if(!facture){ showToast('Facture introuvable', 'error'); return; }
    const client = clientsData.find(c => c.id === facture.client_id);
    const ttc = fSafeNum(facture.montant || facture.total_ttc || 0);
    const ac = fSafeNum(facture.acompte || 0);
    const reste = Math.max(0, ttc - ac);

    if (window.notify) window.notify(
        '🔔 Relance : ' + fRef(id),
        'Client : ' + (client?.nom || '-') + ' — Reste : ' + fFmt(reste),
        'facture',
        '/factures'
    );
    showToast('Relance enregistree pour ' + fRef(id));
}

// ============================================================
// ===== EXPOSITION GLOBALE =====
// ============================================================
window.renderFactures = renderFactures;
window.filterFactures = filterFactures;
window.resetFiltersFactures = resetFiltersFactures;
window.openFactureModal = openFactureModal;
window.onFactureClientChange = onFactureClientChange;
window.onFactureCommandeChange = onFactureCommandeChange;
window.editFacture = editFacture;
window.saveFacture = saveFacture;
window.deleteFactureItem = deleteFactureItem;
window.markFacturePaid = markFacturePaid;
window.showFactureDetail = showFactureDetail;
window.exportFacturesExcel = exportFacturesExcel;
window.reloadFactures = reloadFactures;
window.updateFacturesStats = updateFacturesStats;
window.updateFacturesBadge = updateFacturesBadge;
window.addFactureLigne = addFactureLigne;
window.recalcFactureTotaux = recalcFactureTotaux;
window.convertDevisToFacture = convertDevisToFacture;
window.doConvertDevisToFacture = doConvertDevisToFacture;
window.trierFacturesPar = trierFacturesPar;
window.relancerFacture = relancerFacture;
window.populateFacturesClientFilter = populateFacturesClientFilter;
window.toggleFactureSelection = toggleFactureSelection;
window.toggleSelectAllFactures = toggleSelectAllFactures;
window.clearSelectionFactures = clearSelectionFactures;
window.bulkDeleteFactures = bulkDeleteFactures;
window.bulkExportFactures = bulkExportFactures;
window.getRessourcesByCommande = getRessourcesByCommande;
window.computeCommandeDepenses = computeCommandeDepenses;

console.log('📦 page-factures.js chargé (v4.0 — Super correctif)');
