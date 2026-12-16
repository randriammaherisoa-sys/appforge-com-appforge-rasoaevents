// ============================================================
// RASOA EVENTS - Page Devis
// Fichier : js/page-devis.js
// Version : 3.1 — Bouton Convertir toujours visible
// ============================================================

let devisFiltered = [];
let devisSearchQuery = '';
let devisStatutFilter = '';
let devisClientFilter = '';
let devisTriCol = 'date';
let devisTriDir = 'desc';
let _selectedDevis = new Set();

function dFmt(v){ return (typeof fmtMoney === 'function') ? fmtMoney(v) : (parseFloat(v)||0).toLocaleString('fr-FR') + ' Ar'; }
function dDate(v){ return (typeof formatDateBySettings === 'function') ? formatDateBySettings(v) : (v ? new Date(v).toLocaleDateString('fr-FR') : '-'); }
function dRef(id){ return 'DEV-' + String(id).padStart(5, '0'); }

function dStatutClass(s){
    return ({ ACCEPTE:'success', REFUSE:'danger', ENVOYE:'warning', BROUILLON:'info', EXPIRE:'info' })[s] || 'info';
}
function dStatutIcon(s){
    return ({ ACCEPTE:'bi-check-circle-fill', REFUSE:'bi-x-circle-fill', ENVOYE:'bi-send-fill', BROUILLON:'bi-pencil-fill', EXPIRE:'bi-clock-history' })[s] || 'bi-circle';
}
function dStatutLabel(s){
    return ({ ACCEPTE:'Accepte', REFUSE:'Refuse', ENVOYE:'Envoye', BROUILLON:'Brouillon', EXPIRE:'Expire' })[s] || s;
}

// ============================================================
// ===== INITIALISATION =====
// ============================================================
document.addEventListener('DOMContentLoaded', async () => {
    console.log('Page Devis - initialisation');
    const ok = await initPage('devis');
    if(!ok) return;

    const loader = document.getElementById('loader');
    if(loader) loader.classList.add('hidden');
    const app = document.getElementById('app');
    if(app) app.classList.add('active');

    await loadAllData();
    populateDevisClientFilter();
    renderDevis();
    updateDevisStats();
    updateDevisBadge();
    initBulkBarDevis();

    wireAutoFill();

    console.log('Page Devis prete');
});

// ============================================================
// ===== AUTO-REMPLISSAGE =====
// ============================================================
function wireAutoFill(){
    const clientSel = document.getElementById('devisClient');
    const commandeSel = document.getElementById('devisCommande');

    if (clientSel && !clientSel.dataset.autoFillBound) {
        clientSel.dataset.autoFillBound = '1';
        clientSel.addEventListener('change', function(){
            onDevisClientChange();
        });
    }

    if (commandeSel && !commandeSel.dataset.autoFillBound) {
        commandeSel.dataset.autoFillBound = '1';
        commandeSel.addEventListener('change', function(){
            onDevisCommandeChange();
        });
    }
}

function onDevisClientChange(){
    const clientId = parseInt(document.getElementById('devisClient').value);
    const commandeSel = document.getElementById('devisCommande');

    if(!clientId){
        commandeSel.innerHTML = '<option value="">-- Sélectionner une commande --</option>';
        return;
    }

    const commandes = (commandesData || [])
        .filter(c => c.client_id === clientId && c.statut !== 'ANNULE')
        .sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0));

    if (commandes.length === 0) {
        commandeSel.innerHTML = '<option value="">-- Aucune commande pour ce client --</option>';
        showToast('Ce client n\'a aucune commande. Créez-en une d\'abord.', 'warning');
        return;
    }

    commandeSel.innerHTML = '<option value="">-- Sélectionner une commande --</option>'
        + commandes.map(c => {
            const dateStr = c.date ? new Date(c.date).toLocaleDateString('fr-FR') : '';
            const montantStr = (parseFloat(c.montant) || 0).toLocaleString('fr-FR') + ' Ar';
            return '<option value="' + c.id + '">' + escapeHtml(c.nom || 'Sans nom') + ' — ' + dateStr + ' — ' + montantStr + '</option>';
        }).join('');

    if (commandes.length === 1) {
        commandeSel.value = commandes[0].id;
        onDevisCommandeChange();
    }
}

function onDevisCommandeChange(){
    const commandeId = parseInt(document.getElementById('devisCommande').value);
    if(!commandeId) return;

    const commande = (commandesData || []).find(c => c.id === commandeId);
    if(!commande){
        showToast('Commande introuvable', 'error');
        return;
    }

    if (commande.date) {
        const dateEvt = document.getElementById('devisDateEvenement');
        if (dateEvt && !dateEvt.value) {
            dateEvt.value = new Date(commande.date).toISOString().split('T')[0];
        }
    }

    const acompteInput = document.getElementById('devisAcompte');
    if (acompteInput) {
        acompteInput.value = parseFloat(commande.acompte) || 0;
    }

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
            designation: commande.nom || 'Prestation événementielle',
            quantite: 1,
            prix_unitaire: parseFloat(commande.montant) || 0,
            total: parseFloat(commande.montant) || 0
        }];
    }
    renderDevisLignes(lignes);

    const notesInput = document.getElementById('devisNotes');
    if (notesInput && !notesInput.value && commande.description) {
        notesInput.value = commande.description;
    }

    recalcDevisTotaux();
    showToast('✅ Devis pré-rempli depuis la commande', 'success');
    if (window.Badges) window.Badges.refresh();
}

// ============================================================
// ===== BULK ACTIONS =====
// ============================================================
function initBulkBarDevis(){
    if(document.getElementById('bulkBarDevis')) return;
    const toolbar = document.querySelector('.table-toolbar');
    if(!toolbar) return;

    const bar = document.createElement('div');
    bar.id = 'bulkBarDevis';
    bar.className = 'bulk-actions-bar';
    bar.innerHTML = '<div class="bulk-count">'
        + '<i class="bi bi-check2-square"></i>'
        + '<strong id="bulkCountDevis">0</strong> selectionne(s)'
        + '</div>'
        + '<div class="bulk-actions">'
        + '<button class="bulk-btn danger" onclick="bulkDeleteDevis()">'
        + '<i class="bi bi-trash3-fill"></i> Supprimer'
        + '</button>'
        + '<button class="bulk-btn export" onclick="bulkExportDevis()">'
        + '<i class="bi bi-file-earmark-excel"></i> Exporter'
        + '</button>'
        + '<button class="bulk-btn" onclick="clearSelectionDevis()">'
        + '<i class="bi bi-x-lg"></i> Annuler'
        + '</button>'
        + '</div>';
    toolbar.parentNode.insertBefore(bar, toolbar.nextSibling);
}

function toggleDevisSelection(id){
    if(_selectedDevis.has(id)) _selectedDevis.delete(id);
    else _selectedDevis.add(id);
    updateBulkBarDevis();
    updateRowSelectionDevis();
}

function toggleSelectAllDevis(){
    const headerCheckbox = document.getElementById('bulkSelectAllDevis');
    if(headerCheckbox && headerCheckbox.checked){
        devisFiltered.forEach(function(d){ _selectedDevis.add(d.id); });
    } else {
        _selectedDevis.clear();
    }
    updateBulkBarDevis();
    updateRowSelectionDevis();
}

function updateRowSelectionDevis(){
    document.querySelectorAll('#devisContainer tr').forEach(function(tr){
        const cb = tr.querySelector('.bulk-checkbox');
        if(cb){
            const id = parseInt(cb.dataset.id);
            tr.classList.toggle('selected', _selectedDevis.has(id));
        }
    });
}

function updateBulkBarDevis(){
    const bar = document.getElementById('bulkBarDevis');
    const countEl = document.getElementById('bulkCountDevis');
    if(!bar || !countEl) return;
    if(_selectedDevis.size > 0){
        bar.classList.add('show');
        countEl.textContent = _selectedDevis.size;
    } else {
        bar.classList.remove('show');
    }
}

function clearSelectionDevis(){
    _selectedDevis.clear();
    const headerCheckbox = document.getElementById('bulkSelectAllDevis');
    if(headerCheckbox) headerCheckbox.checked = false;
    updateBulkBarDevis();
    updateRowSelectionDevis();
}

async function bulkDeleteDevis(){
    if(_selectedDevis.size === 0) return;
    const count = _selectedDevis.size;
    showConfirm('Supprimer ' + count + ' devis ?\n\nCette action est irreversible.', 'Confirmation', async function(){
        var deleted = 0;
        for(var id of _selectedDevis){
            try{ await deleteDevis(id); deleted++; }catch(e){}
        }
        showToast(deleted + ' devis supprime(s)');
        clearSelectionDevis();
        await reloadDevis();
    });
}

function bulkExportDevis(){
    if(_selectedDevis.size === 0){ showToast('Aucun devis selectionne', 'error'); return; }
    if(typeof XLSX === 'undefined'){ showToast('Excel non charge', 'error'); return; }
    try{
        const selected = devisData.filter(function(d){ return _selectedDevis.has(d.id); });
        const headers = ['Reference', 'Client', 'Date', 'Montant', 'Statut'];
        const rows = [headers];
        selected.forEach(function(d){
            const client = clientsData.find(function(c){ return c.id === d.client_id; });
            rows.push([dRef(d.id), client ? client.nom : '', d.date || '', d.montant || 0, d.statut || 'BROUILLON']);
        });
        const ws = XLSX.utils.aoa_to_sheet(rows);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'Devis');
        XLSX.writeFile(wb, 'Devis_selection_' + new Date().toISOString().split('T')[0] + '.xlsx');
        showToast('Export reussi');
    }catch(e){ showToast('Erreur export: ' + e.message, 'error'); }
}

// ============================================================
// ===== STATS =====
// ============================================================
function updateDevisStats(){
    const all = devisData || [];
    let totalMontant = 0, attente = 0, acceptes = 0, caSigne = 0;

    all.forEach(d => {
        const ttc = safeNumParse(d.total_ttc || d.montant);
        totalMontant += ttc;
        const s = d.statut || 'BROUILLON';
        if(s === 'BROUILLON' || s === 'ENVOYE') attente += ttc;
        if(s === 'ACCEPTE'){ acceptes++; caSigne += ttc; }
    });

    const el1 = document.getElementById('devisStatsTotal');
    const el2 = document.getElementById('devisStatsAttente');
    const el3 = document.getElementById('devisStatsSigne');
    const el4 = document.getElementById('devisStatsTaux');
    if(el1) el1.textContent = dFmt(totalMontant);
    if(el2) el2.textContent = dFmt(attente);
    if(el3) el3.textContent = dFmt(caSigne);
    if(el4){
        const taux = all.length > 0 ? Math.round(acceptes / all.length * 100) : 0;
        el4.textContent = taux + '%';
    }
}

// ============================================================
// ===== TABLEAU =====
// ============================================================
function renderDevis(){
    const container = document.getElementById('devisContainer');
    const countEl = document.getElementById('devisCount');
    if(!container) return;

    devisFiltered = filterDevisList(devisData);
    devisFiltered = trierDevis(devisFiltered);

    if(countEl) countEl.textContent = devisFiltered.length;

    setTimeout(function(){
        const headerCb = document.getElementById('bulkSelectAllDevis');
        if(headerCb){
            headerCb.checked = devisFiltered.length > 0 && devisFiltered.every(function(d){ return _selectedDevis.has(d.id); });
        }
    }, 50);

    if(devisFiltered.length === 0){
        const msg = (devisSearchQuery || devisStatutFilter || devisClientFilter)
            ? 'Aucun devis ne correspond aux filtres'
            : 'Aucun devis - cliquez sur "Nouveau" pour commencer';
        container.innerHTML = '<tr><td colspan="8" class="text-center text-faint" style="padding:24px;">'
            + '<i class="bi bi-file-earmark-text" style="font-size:28px;display:block;margin-bottom:8px;opacity:0.3;"></i>'
            + '<span>' + msg + '</span>'
            + '</td></tr>';
        return;
    }

    let html = '';
    devisFiltered.forEach(d => {
        const client = clientsData.find(c => c.id === d.client_id);
        const clientNom = d.client_nom || (client ? client.nom : '-');
        const ttc = safeNumParse(d.total_ttc || d.montant);
        const acompte = safeNumParse(d.acompte);
        const statut = d.statut || 'BROUILLON';
        const isSelected = _selectedDevis.has(d.id);

        // ✅ Vérifier si déjà converti en facture
        const alreadyConverted = (facturesData || []).some(f => Number(f.devis_id) === Number(d.id));
        const convertBtn = alreadyConverted
            ? '<button class="btn-card-details compact" onclick="event.stopPropagation();" title="Déjà converti" style="color:var(--text-dim);cursor:default;" disabled><i class="bi bi-check-circle-fill"></i></button>'
            : '<button class="btn-card-details compact" onclick="event.stopPropagation();convertDevisToFacture(' + d.id + ')" title="Convertir en facture" style="color:var(--success);"><i class="bi bi-receipt"></i></button>';

        html += '<tr class="' + (isSelected ? 'selected' : '') + '" onclick="showDevisDetail(' + d.id + ')">'
            + '<td class="bulk-check-cell" onclick="event.stopPropagation();">'
            + '<input type="checkbox" class="bulk-checkbox" data-id="' + d.id + '"'
            + (isSelected ? ' checked' : '')
            + ' onchange="toggleDevisSelection(' + d.id + ')">'
            + '</td>'
            + '<td data-label="Reference"><strong style="color:var(--gold);font-family:var(--font-number);">' + dRef(d.id) + '</strong></td>'
            + '<td data-label="Client"><strong style="color:var(--text);">' + escapeHtml(clientNom) + '</strong></td>'
            + '<td data-label="Date"><span style="font-size:12px;color:var(--text-dim);">' + dDate(d.date_evenement || d.date) + '</span></td>'
            + '<td data-label="Montant TTC" class="amount-cell" style="color:var(--success);font-weight:700;">' + dFmt(ttc) + '</td>'
            + '<td data-label="Acompte" class="amount-cell" style="color:var(--ocean);">' + dFmt(acompte) + '</td>'
            + '<td data-label="Statut"><span class="badge-esm ' + dStatutClass(statut) + '">'
                + '<i class="bi ' + dStatutIcon(statut) + '" style="font-size:10px;"></i> ' + dStatutLabel(statut)
                + '</span></td>'
            + '<td data-label="Actions">'
            + '<div class="actions-cell">'
            + '<button class="btn-card-details compact" onclick="event.stopPropagation();printDevisPDF(' + d.id + ')" title="PDF"><i class="bi bi-file-earmark-pdf"></i></button>'
            + convertBtn
            + '<button class="btn-card-details compact" onclick="event.stopPropagation();editDevis(' + d.id + ')" title="Modifier"><i class="bi bi-pencil-fill"></i></button>'
            + '<button class="btn-card-details compact" onclick="event.stopPropagation();deleteDevisItem(' + d.id + ')" title="Supprimer" style="color:var(--danger);"><i class="bi bi-trash-fill"></i></button>'
            + '</div>'
            + '</td>'
            + '</tr>';
    });
    container.innerHTML = html;
}

// ============================================================
// ===== TRI =====
// ============================================================
function trierDevis(list){
    const arr = list.slice();
    const dir = devisTriDir === 'asc' ? 1 : -1;
    arr.sort((a, b) => {
        let va, vb;
        switch(devisTriCol){
            case 'ref': va = a.id; vb = b.id; break;
            case 'client':
                va = (a.client_nom || '').toLowerCase();
                vb = (b.client_nom || '').toLowerCase();
                break;
            case 'montant':
                va = safeNumParse(a.total_ttc || a.montant);
                vb = safeNumParse(b.total_ttc || b.montant);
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

function trierDevisPar(col){
    if(devisTriCol === col) devisTriDir = devisTriDir === 'asc' ? 'desc' : 'asc';
    else { devisTriCol = col; devisTriDir = 'asc'; }
    renderDevis();
}

// ============================================================
// ===== FILTRES =====
// ============================================================
function filterDevisList(data){
    if(!Array.isArray(data)) return [];
    let result = data;

    if(devisStatutFilter){ result = result.filter(d => (d.statut || 'BROUILLON') === devisStatutFilter); }
    if(devisClientFilter){ result = result.filter(d => String(d.client_id) === String(devisClientFilter)); }
    if(devisSearchQuery){
        const q = devisSearchQuery.toLowerCase();
        result = result.filter(d => {
            const ref = dRef(d.id).toLowerCase();
            const client = clientsData.find(c => c.id === d.client_id);
            const clientNom = (d.client_nom || (client ? client.nom : '')).toLowerCase();
            const montant = String(safeNumParse(d.total_ttc || d.montant));
            const notes = (d.notes || '').toLowerCase();
            return ref.includes(q) || clientNom.includes(q) || montant.includes(q) || notes.includes(q);
        });
    }
    return result;
}

function filterDevis(){
    const input = document.getElementById('devisSearch');
    const select = document.getElementById('devisStatutFilter');
    const selectClient = document.getElementById('devisClientFilter');
    if(input) devisSearchQuery = (input.value || '').trim();
    if(select) devisStatutFilter = select.value;
    if(selectClient) devisClientFilter = selectClient.value;
    renderDevis();
}

function resetFiltersDevis(){
    ['devisSearch','devisStatutFilter','devisClientFilter'].forEach(id => {
        const el = document.getElementById(id);
        if(el) el.value = '';
    });
    devisSearchQuery = '';
    devisStatutFilter = '';
    devisClientFilter = '';
    clearSelectionDevis();
    renderDevis();
}

function populateDevisClientFilter(){
    const select = document.getElementById('devisClientFilter');
    if(!select) return;
    const current = select.value;
    select.innerHTML = '<option value="">Tous les clients</option>'
        + clientsData.map(c => '<option value="' + c.id + '">' + escapeHtml(c.nom) + '</option>').join('');
    if(current) select.value = current;
}

// ============================================================
// ===== MODAL =====
// ============================================================
function openDevisModal(devis){
    document.getElementById('devisModalTitle').textContent = devis ? 'Modifier devis' : 'Nouveau devis';
    document.getElementById('devisEditId').value = devis ? devis.id : '';

    const clientSelect = document.getElementById('devisClient');
    clientSelect.innerHTML = '<option value="">-- Sélectionner un client --</option>'
        + clientsData.map(c => '<option value="' + c.id + '">' + escapeHtml(c.nom) + '</option>').join('');

    const commandeSelect = document.getElementById('devisCommande');
    commandeSelect.innerHTML = '<option value="">-- Sélectionner une commande --</option>';

    document.getElementById('devisDate').value = devis?.date
        ? new Date(devis.date).toISOString().split('T')[0]
        : new Date().toISOString().split('T')[0];
    document.getElementById('devisDateEvenement').value = devis?.date_evenement
        ? new Date(devis.date_evenement).toISOString().split('T')[0]
        : '';

    document.getElementById('devisStatut').value = devis?.statut || 'BROUILLON';
    document.getElementById('devisAcompte').value = devis?.acompte || 0;
    document.getElementById('devisNotes').value = devis?.notes || '';

    const lignes = Array.isArray(devis?.lignes) ? devis.lignes : [];
    renderDevisLignes(lignes);

    if(devis){
        if(devis.client_id) clientSelect.value = devis.client_id;
        onDevisClientChange();
        if(devis.commande_id) commandeSelect.value = devis.commande_id;
    }

    recalcDevisTotaux();
    wireAutoFill();
    openModal('devisModal');
}

function editDevis(id){
    const devis = devisData.find(d => d.id === id);
    if(devis) openDevisModal(devis);
    else showToast('Devis introuvable', 'error');
}

// ============================================================
// ===== LIGNES =====
// ============================================================
function renderDevisLignes(lignes){
    const container = document.getElementById('devisLignesContainer');
    if(!container) return;
    container.innerHTML = '';
    if(lignes.length === 0) addDevisLigne();
    else lignes.forEach(l => addDevisLigne(l));
}

function addDevisLigne(ligne){
    const container = document.getElementById('devisLignesContainer');
    const div = document.createElement('div');
    div.className = 'ligne-row';
    div.innerHTML =
        '<input type="text" class="ligne-designation" placeholder="Prestation" value="' + escapeHtml(ligne?.designation || '') + '">'
        + '<input type="number" class="ligne-quantite num" placeholder="1" value="' + (ligne?.quantite || 1) + '" min="1" step="1" oninput="recalcDevisTotaux()">'
        + '<input type="number" class="ligne-prix num" placeholder="0" value="' + (ligne?.prix_unitaire || 0) + '" min="0" step="any" oninput="recalcDevisTotaux()">'
        + '<input type="text" class="ligne-total num" value="0" readonly>'
        + '<button type="button" class="btn-remove-ligne" onclick="this.parentElement.remove();recalcDevisTotaux()"><i class="bi bi-x-lg"></i></button>';
    container.appendChild(div);
    recalcDevisTotaux();

    if (window.FormEnhancer?.enhanceRow) {
        setTimeout(function(){ window.FormEnhancer.enhanceRow(div); }, 50);
    }
}

function recalcDevisTotaux(){
    const container = document.getElementById('devisLignesContainer');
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

    const acompte = parseFloat(document.getElementById('devisAcompte').value) || 0;
    const reste = Math.max(0, totalTTC - acompte);

    document.getElementById('devisTotalDisplay').textContent = dFmt(totalTTC);
    document.getElementById('devisResteDisplay').value = dFmt(reste);

    container.dataset.totalTTC = totalTTC;
    container.dataset.reste = reste;
    container.dataset.totalHT = totalTTC;
}

// ============================================================
// ===== SAUVEGARDE =====
// ============================================================
async function saveDevis(e){
    e.preventDefault();
    const id = document.getElementById('devisEditId').value;
    const clientId = parseInt(document.getElementById('devisClient').value);
    const commandeId = parseInt(document.getElementById('devisCommande').value);

    if(!clientId){ showToast('Sélectionnez un client', 'error'); return; }
    if(!commandeId){ showToast('Sélectionnez une commande', 'error'); return; }

    const client = clientsData.find(c => c.id === clientId);

    const container = document.getElementById('devisLignesContainer');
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
    const acompte = parseFloat(document.getElementById('devisAcompte').value) || 0;

    const data = {
        client_id: clientId,
        client_nom: client?.nom || null,
        commande_id: commandeId,
        date: document.getElementById('devisDate').value || null,
        date_evenement: document.getElementById('devisDateEvenement').value || null,
        statut: document.getElementById('devisStatut').value,
        acompte: acompte,
        notes: document.getElementById('devisNotes').value.trim() || null,
        lignes: lignes,
        total_ttc: totalTTC,
        montant: totalTTC,
        total_ht: totalTTC,
        montant_ht: totalTTC,
        total_tva: 0, tva: 0, remise: 0
    };

    const submitBtn = e.target.querySelector('button[type="submit"]');
    const originalText = submitBtn.innerHTML;
    submitBtn.disabled = true;
    submitBtn.innerHTML = '<span class="spinner"></span> Enregistrement...';

    try{
        if(id){
            await updateDevis(parseInt(id), data);
            showToast('Devis modifie');
            if (window.Badges) window.Badges.refresh();
            if (window.notify) window.notify('📄 Devis modifié', dRef(id), 'devis', '/devis');
        } else {
            const created = await addDevis(data);
            showToast('Devis cree');
            if (window.Badges) window.Badges.refresh();
            if (window.notify) window.notify('📄 Nouveau devis', dRef(created?.id || '') + ' — ' + dFmt(totalTTC), 'devis', '/devis');
        }
        closeModal('devisModal');
        await reloadDevis();
        updateDevisStats();
    }catch(err){
        console.error('Erreur saveDevis:', err);
        showToast('Erreur: ' + err.message, 'error');
    } finally {
        submitBtn.disabled = false;
        submitBtn.innerHTML = originalText;
    }
}

// ============================================================
// ===== SUPPRESSION =====
// ============================================================
async function deleteDevisItem(id){
    const devis = devisData.find(d => d.id === id);
    if(!devis){ showToast('Devis introuvable', 'error'); return; }
    const ref = dRef(id);
    showConfirm('Supprimer le devis "' + ref + '" ?', 'Confirmation', async () => {
        try{
            await deleteDevis(id);
            showToast('Devis supprime');
            if (window.Badges) window.Badges.refresh();
            if (window.notify) window.notify('🗑️ Devis supprimé', ref, 'devis', '/devis');
            await reloadDevis();
            updateDevisStats();
        }catch(err){
            showToast('Erreur: ' + err.message, 'error');
        }
    });
}

// ============================================================
// ===== DETAIL =====
// ============================================================
function showDevisDetail(id){
    const devis = devisData.find(d => d.id === id);
    if(!devis){ showToast('Devis introuvable', 'error'); return; }

    const client = clientsData.find(c => c.id === devis.client_id);
    const commande = commandesData.find(c => c.id === devis.commande_id);
    const clientNom = devis.client_nom || (client ? client.nom : 'N/A');
    const ref = dRef(id);

    const totalTTC = safeNumParse(devis.total_ttc || devis.montant);
    const acompte = safeNumParse(devis.acompte);
    const reste = Math.max(0, totalTTC - acompte);
    const statut = devis.statut || 'BROUILLON';

    // ✅ Vérifier si déjà converti
    const alreadyConverted = (facturesData || []).some(f => Number(f.devis_id) === Number(devis.id));
    const existingFacture = alreadyConverted ? facturesData.find(f => Number(f.devis_id) === Number(devis.id)) : null;

    document.getElementById('detailDevisModalType').textContent = 'Detail du devis';

    let html = '<div style="display:flex;align-items:center;gap:14px;padding:16px;background:linear-gradient(135deg,rgba(212,175,55,0.1),rgba(245,158,11,0.05));border-radius:14px;margin-bottom:14px;border:1px solid var(--border-glass);">'
        + '<div style="width:60px;height:60px;border-radius:50%;background:linear-gradient(135deg,#D4AF37,#F59E0B);display:flex;align-items:center;justify-content:center;color:#fff;font-weight:900;font-size:14px;flex-shrink:0;font-family:var(--font-number);">' + ref + '</div>'
        + '<div style="min-width:0;flex:1;">'
        + '<div style="font-weight:700;color:var(--text);font-size:16px;margin-bottom:2px;">' + escapeHtml(clientNom) + '</div>'
        + '<div style="font-size:12px;color:var(--text-dim);">' + (commande ? escapeHtml(commande.nom || 'Sans nom') : 'Sans commande') + '</div>'
        + '</div>'
        + '<span class="badge-esm ' + dStatutClass(statut) + '"><i class="bi ' + dStatutIcon(statut) + '"></i> ' + dStatutLabel(statut) + '</span>'
        + '</div>';

    // ✅ Bandeau "déjà converti"
    if(alreadyConverted && existingFacture){
        html += '<div style="padding:10px 14px;background:rgba(16,185,129,0.1);border:1px solid rgba(16,185,129,0.3);border-radius:10px;margin-bottom:14px;display:flex;align-items:center;gap:10px;">'
            + '<i class="bi bi-check-circle-fill" style="color:var(--success);font-size:18px;"></i>'
            + '<div style="flex:1;min-width:0;">'
            + '<div style="font-size:12px;font-weight:700;color:var(--text);">Déjà converti en facture</div>'
            + '<div style="font-size:11px;color:var(--text-dim);">' + fRef(existingFacture.id) + '</div>'
            + '</div>'
            + '<button class="btn-card-details compact" onclick="closeModal(\'detailDevisModal\');window.location.href=\'factures.html?open=' + existingFacture.id + '\'" title="Voir la facture"><i class="bi bi-receipt"></i> Voir</button>'
            + '</div>';
    }

    html += '<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:14px;">'
        + '<div style="text-align:center;padding:14px;background:var(--bg-input);border-radius:10px;border:1px solid var(--border-glass);">'
        + '<div style="font-size:22px;font-family:var(--font-number);color:var(--success);line-height:1;">' + dFmt(totalTTC) + '</div>'
        + '<div style="font-size:10px;text-transform:uppercase;color:var(--text-dim);margin-top:4px;letter-spacing:0.1em;">Total TTC</div>'
        + '</div>'
        + '<div style="text-align:center;padding:14px;background:var(--bg-input);border-radius:10px;border:1px solid var(--border-glass);">'
        + '<div style="font-size:22px;font-family:var(--font-number);color:var(--danger);line-height:1;">' + dFmt(reste) + '</div>'
        + '<div style="font-size:10px;text-transform:uppercase;color:var(--text-dim);margin-top:4px;letter-spacing:0.1em;">Reste a payer</div>'
        + '</div>'
        + '</div>';

    html += '<div class="detail-row"><span class="label">Date du devis</span><span class="value">' + dDate(devis.date) + '</span></div>';
    html += '<div class="detail-row"><span class="label">Date evenement</span><span class="value">' + dDate(devis.date_evenement) + '</span></div>';
    html += '<div class="detail-row"><span class="label">Acompte</span><span class="value" style="font-family:var(--font-number);color:var(--success);">' + dFmt(acompte) + '</span></div>';
    if(devis.notes) html += '<div class="detail-row"><span class="label">Notes</span><span class="value" style="white-space:pre-wrap;">' + escapeHtml(devis.notes) + '</span></div>';

    const lignes = Array.isArray(devis.lignes) ? devis.lignes : [];
    if(lignes.length > 0){
        html += '<div style="margin-top:14px;padding-top:14px;border-top:1px solid var(--border-glass);">'
            + '<div style="font-weight:800;font-size:11px;color:var(--gold);margin-bottom:8px;text-transform:uppercase;letter-spacing:0.1em;">Prestations</div>';
        lignes.forEach(l => {
            html += '<div style="display:flex;justify-content:space-between;align-items:center;padding:8px 0;border-bottom:1px solid rgba(255,255,255,0.05);gap:8px;flex-wrap:wrap;">'
                + '<div style="min-width:0;flex:1;">'
                + '<div style="font-weight:700;color:var(--text);font-size:12px;margin-bottom:2px;">' + escapeHtml(l.designation || 'Prestation') + '</div>'
                + '<div style="font-size:10px;color:var(--text-dim);">' + l.quantite + ' x ' + dFmt(l.prix_unitaire) + '</div>'
                + '</div>'
                + '<span style="font-family:var(--font-number);color:var(--success);font-size:12px;white-space:nowrap;">' + dFmt(l.total) + '</span>'
                + '</div>';
        });
        html += '</div>';
    }

    document.getElementById('detailDevisModalBody').innerHTML = html;

    let actions = '<button class="btn-pdf" onclick="printDevisPDF(' + id + ')"><i class="bi bi-file-earmark-pdf"></i> PDF</button>';

    if(alreadyConverted && existingFacture){
        actions += '<button class="btn-esm" style="background:linear-gradient(135deg,#10B981,#059669);" onclick="closeModal(\'detailDevisModal\');window.location.href=\'factures.html?open=' + existingFacture.id + '\'"><i class="bi bi-receipt"></i> Voir la facture</button>';
    } else {
        actions += '<button class="btn-esm" style="background:linear-gradient(135deg,#10B981,#059669);" onclick="closeModal(\'detailDevisModal\');convertDevisToFacture(' + id + ')"><i class="bi bi-receipt"></i> Convertir en facture</button>';
    }

    actions += '<button class="btn-esm" onclick="closeModal(\'detailDevisModal\');editDevis(' + id + ')"><i class="bi bi-pencil-fill"></i> Modifier</button>'
        + '<button class="btn-ghost" onclick="closeModal(\'detailDevisModal\')"><i class="bi bi-arrow-left"></i> Retour</button>';

    document.getElementById('detailDevisModalActions').innerHTML = actions;
    openModal('detailDevisModal');
}

// ============================================================
// ===== EXPORT EXCEL =====
// ============================================================
function exportDevisExcel(){
    if(typeof XLSX === 'undefined'){ showToast('Excel non charge', 'error'); return; }
    try{
        const headers = ['Reference', 'Client', 'Commande', 'Date', 'Date evenement', 'Total TTC', 'Acompte', 'Reste', 'Statut'];
        const rows = [headers];
        devisFiltered.forEach(d => {
            const client = clientsData.find(c => c.id === d.client_id);
            const commande = commandesData.find(c => c.id === d.commande_id);
            const ttc = safeNumParse(d.total_ttc || d.montant);
            const ac = safeNumParse(d.acompte);
            rows.push([
                dRef(d.id),
                d.client_nom || (client ? client.nom : ''),
                commande ? commande.nom : '',
                dDate(d.date), dDate(d.date_evenement),
                ttc, ac, Math.max(0, ttc - ac),
                dStatutLabel(d.statut || 'BROUILLON')
            ]);
        });
        const ws = XLSX.utils.aoa_to_sheet(rows);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'Devis');
        XLSX.writeFile(wb, 'Devis_' + new Date().toISOString().split('T')[0] + '.xlsx');
        showToast('Export reussi');
    }catch(err){ showToast('Erreur: ' + err.message, 'error'); }
}

// ============================================================
// ===== UTILITAIRES =====
// ============================================================
async function reloadDevis(){
    try{
        devisData = await getDevis();
        window.devisData = devisData;
        renderDevis();
        updateDevisBadge();
        updateDevisStats();
    }catch(e){ console.warn('Erreur reloadDevis:', e); }
}

function updateDevisBadge(){
    const badge = document.getElementById('devisBadge');
    if(badge) badge.textContent = devisData.length;
}

// ============================================================
// ===== CONVERSION COMMANDE -> DEVIS =====
// ============================================================
function convertCommandeToDevis(commandeId){
    const commande = (typeof commandesData !== 'undefined' ? commandesData : []).find(c => c.id === commandeId);
    if(!commande){ showToast('Commande introuvable', 'error'); return; }

    openDevisModal();

    setTimeout(() => {
        const clientSelect = document.getElementById('devisClient');
        const commandeSelect = document.getElementById('devisCommande');
        if(clientSelect && commande.client_id){
            clientSelect.value = commande.client_id;
            onDevisClientChange();
        }
        setTimeout(() => {
            if(commandeSelect && commande.id){
                commandeSelect.value = commande.id;
                onDevisCommandeChange();
            }
        }, 100);
    }, 100);

    showToast('Devis pré-rempli depuis la commande ' + escapeHtml(commande.nom), 'info');
}

// ============================================================
// ===== EXPOSITION GLOBALE =====
// ============================================================
window.renderDevis = renderDevis;
window.filterDevis = filterDevis;
window.resetFiltersDevis = resetFiltersDevis;
window.openDevisModal = openDevisModal;
window.onDevisClientChange = onDevisClientChange;
window.onDevisCommandeChange = onDevisCommandeChange;
window.editDevis = editDevis;
window.saveDevis = saveDevis;
window.deleteDevisItem = deleteDevisItem;
window.showDevisDetail = showDevisDetail;
window.exportDevisExcel = exportDevisExcel;
window.reloadDevis = reloadDevis;
window.updateDevisBadge = updateDevisBadge;
window.updateDevisStats = updateDevisStats;
window.addDevisLigne = addDevisLigne;
window.recalcDevisTotaux = recalcDevisTotaux;
window.convertCommandeToDevis = convertCommandeToDevis;
window.trierDevisPar = trierDevisPar;
window.populateDevisClientFilter = populateDevisClientFilter;
window.toggleDevisSelection = toggleDevisSelection;
window.toggleSelectAllDevis = toggleSelectAllDevis;
window.clearSelectionDevis = clearSelectionDevis;
window.bulkDeleteDevis = bulkDeleteDevis;
window.bulkExportDevis = bulkExportDevis;
window.wireAutoFill = wireAutoFill;

console.log('📦 page-devis.js chargé (v3.1 — Bouton Convertir toujours visible)');
