// ============================================================
// RASOA EVENTS - Page Clients (module)
// Fichier : js/page-clients.js
// Version : 2.2 (notifications via notify())
// ============================================================

// ===== ETAT LOCAL =====
let clientsFiltered = [];
let clientsSearchQuery = '';
let _selectedClients = new Set();

// ============================================================
// ===== INITIALISATION =====
// ============================================================
document.addEventListener('DOMContentLoaded', async () => {
    console.log('Page Clients - initialisation');

    const ok = await initPage('clients');
    if(!ok) return;

    const loader = document.getElementById('loader');
    if(loader) loader.classList.add('hidden');

    const app = document.getElementById('app');
    if(app) app.classList.add('active');

    await loadAllData();

    renderClients();
    updateClientsBadge();
    initBulkBarClients();

    console.log('Page Clients prete');
});

// ============================================================
// ===== BULK ACTIONS =====
// ============================================================
function initBulkBarClients(){
    if(document.getElementById('bulkBarClients')) return;
    const toolbar = document.querySelector('.table-toolbar');
    if(!toolbar) return;

    const bar = document.createElement('div');
    bar.id = 'bulkBarClients';
    bar.className = 'bulk-actions-bar';
    bar.innerHTML = '<div class="bulk-count">'
        + '<i class="bi bi-check2-square"></i>'
        + '<strong id="bulkCountClients">0</strong> selectionne(s)'
        + '</div>'
        + '<div class="bulk-actions">'
        + '<button class="bulk-btn danger" onclick="bulkDeleteClients()">'
        + '<i class="bi bi-trash3-fill"></i> Supprimer'
        + '</button>'
        + '<button class="bulk-btn export" onclick="bulkExportClients()">'
        + '<i class="bi bi-file-earmark-excel"></i> Exporter'
        + '</button>'
        + '<button class="bulk-btn" onclick="clearSelectionClients()">'
        + '<i class="bi bi-x-lg"></i> Annuler'
        + '</button>'
        + '</div>';

    toolbar.parentNode.insertBefore(bar, toolbar.nextSibling);
}

function toggleClientSelection(id){
    if(_selectedClients.has(id)){ _selectedClients.delete(id); }
    else { _selectedClients.add(id); }
    updateBulkBarClients();
    updateRowSelectionClients();
}

function toggleSelectAllClients(){
    const headerCheckbox = document.getElementById('bulkSelectAllClients');
    if(headerCheckbox && headerCheckbox.checked){
        clientsFiltered.forEach(function(c){ _selectedClients.add(c.id); });
    } else {
        _selectedClients.clear();
    }
    updateBulkBarClients();
    updateRowSelectionClients();
}

function updateRowSelectionClients(){
    document.querySelectorAll('#clientsContainer tr').forEach(function(tr){
        const cb = tr.querySelector('.bulk-checkbox');
        if(cb){
            const id = parseInt(cb.dataset.id);
            tr.classList.toggle('selected', _selectedClients.has(id));
        }
    });
}

function updateBulkBarClients(){
    const bar = document.getElementById('bulkBarClients');
    const countEl = document.getElementById('bulkCountClients');
    if(!bar || !countEl) return;
    if(_selectedClients.size > 0){
        bar.classList.add('show');
        countEl.textContent = _selectedClients.size;
    } else {
        bar.classList.remove('show');
    }
}

function clearSelectionClients(){
    _selectedClients.clear();
    const headerCheckbox = document.getElementById('bulkSelectAllClients');
    if(headerCheckbox) headerCheckbox.checked = false;
    updateBulkBarClients();
    updateRowSelectionClients();
}

async function bulkDeleteClients(){
    if(_selectedClients.size === 0) return;
    const count = _selectedClients.size;
    showConfirm('Supprimer ' + count + ' client(s) ?\n\nCette action est irreversible.', 'Confirmation', async function(){
        var deleted = 0;
        for(var id of _selectedClients){
            try{
                await deleteClient(id);
                deleted++;
            }catch(e){ console.warn('Erreur suppression client', id, e); }
        }
        showToast(deleted + ' client(s) supprime(s)');
        clearSelectionClients();
        await reloadClients();
    });
}

function bulkExportClients(){
    if(_selectedClients.size === 0){
        showToast('Aucun client selectionne', 'error');
        return;
    }
    if(typeof XLSX === 'undefined'){ showToast('Excel non charge', 'error'); return; }

    try{
        const selected = clientsData.filter(function(c){ return _selectedClients.has(c.id); });
        const headers = ['ID', 'Nom', 'Telephone', 'Ville', 'Adresse'];
        const rows = [headers];
        selected.forEach(function(c){
            rows.push([c.id, c.nom || '', c.telephone || '', c.ville || '', c.adresse || '']);
        });
        const ws = XLSX.utils.aoa_to_sheet(rows);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'Clients');
        XLSX.writeFile(wb, 'Clients_selection_' + new Date().toISOString().split('T')[0] + '.xlsx');
        showToast('Export reussi');
    }catch(e){
        showToast('Erreur export: ' + e.message, 'error');
    }
}

// ============================================================
// ===== AFFICHAGE DU TABLEAU =====
// ============================================================
function renderClients(){
    const container = document.getElementById('clientsContainer');
    const countEl = document.getElementById('clientsCount');
    if(!container) return;

    clientsFiltered = filterClientsList(clientsData);
    if(countEl) countEl.textContent = clientsFiltered.length;

    setTimeout(function(){
        const headerCb = document.getElementById('bulkSelectAllClients');
        if(headerCb){
            headerCb.checked = clientsFiltered.length > 0 && clientsFiltered.every(function(c){ return _selectedClients.has(c.id); });
        }
    }, 50);

    if(clientsFiltered.length === 0){
        const message = clientsSearchQuery
            ? 'Aucun client ne correspond a "' + escapeHtml(clientsSearchQuery) + '"'
            : 'Aucun client';
        container.innerHTML = '<tr><td colspan="7" class="text-center text-faint" style="padding:16px;">'
            + '<i class="bi bi-people" style="font-size:20px;display:block;margin-bottom:6px;opacity:0.3;"></i>'
            + '<span>' + message + '</span>'
            + '</td></tr>';
        return;
    }

    let html = '';
    clientsFiltered.forEach(c => {
        const nb = commandesData.filter(p => p.client_id === c.id).length;
        const ca = commandesData
            .filter(p => p.client_id === c.id)
            .reduce((s, p) => s + (p.montant || 0), 0);
        const isSelected = _selectedClients.has(c.id);

        html += '<tr class="' + (isSelected ? 'selected' : '') + '" onclick="showClientDetail(' + c.id + ')">'
            + '<td class="bulk-check-cell" onclick="event.stopPropagation();">'
            + '<input type="checkbox" class="bulk-checkbox" data-id="' + c.id + '"'
            + (isSelected ? ' checked' : '')
            + ' onchange="toggleClientSelection(' + c.id + ')">'
            + '</td>'
            + '<td data-label="Nom"><strong style="color:var(--text)">' + escapeHtml(c.nom || '') + '</strong></td>'
            + '<td data-label="Telephone"><span class="badge-esm info">' + escapeHtml(c.telephone || '') + '</span></td>'
            + '<td data-label="Ville">' + escapeHtml(c.ville || '-') + '</td>'
            + '<td data-label="Commandes"><span class="badge-esm info">' + nb + '</span></td>'
            + '<td data-label="CA" class="amount-cell" style="color:var(--success);">' + ca.toLocaleString() + ' Ar</td>'
            + '<td data-label="Actions">'
            + '<div class="actions-cell">'
            + '<button class="btn-ghost" onclick="event.stopPropagation();editClient(' + c.id + ')" title="Modifier"><i class="bi bi-pencil-fill"></i></button>'
            + '<button class="btn-ghost" onclick="event.stopPropagation();deleteClientItem(' + c.id + ')" title="Supprimer"><i class="bi bi-trash-fill"></i></button>'
            + '</div>'
            + '</td>'
            + '</tr>';
    });
    container.innerHTML = html;
}

// ============================================================
// ===== FILTRE =====
// ============================================================
function filterClientsList(data){
    if(!Array.isArray(data)) return [];
    if(!clientsSearchQuery) return data;
    const q = clientsSearchQuery.toLowerCase();
    return data.filter(c => {
        const nom = (c.nom || '').toLowerCase();
        const tel = (c.telephone || '').toLowerCase();
        const ville = (c.ville || '').toLowerCase();
        const adresse = (c.adresse || '').toLowerCase();
        return nom.includes(q) || tel.includes(q) || ville.includes(q) || adresse.includes(q);
    });
}

function filterClients(){
    const input = document.getElementById('clientsSearch');
    if(input) clientsSearchQuery = (input.value || '').trim();
    renderClients();
}

function resetFiltersClients(){
    const input = document.getElementById('clientsSearch');
    if(input) input.value = '';
    clientsSearchQuery = '';
    clearSelectionClients();
    renderClients();
}

// ============================================================
// ===== MODAL =====
// ============================================================
function openClientModal(client){
    document.getElementById('clientModalTitle').textContent = client ? 'Modifier client' : 'Nouveau client';
    document.getElementById('clientEditId').value = client ? client.id : '';
    document.getElementById('clientNom').value = client ? (client.nom || '') : '';
    document.getElementById('clientTelephone').value = client ? (client.telephone || '') : '';
    document.getElementById('clientVille').value = client ? (client.ville || 'Antananarivo') : 'Antananarivo';
    document.getElementById('clientAdresse').value = client ? (client.adresse || '') : '';
    document.getElementById('clientNotes').value = client ? (client.notes || '') : '';
    openModal('clientModal');
}

function editClient(id){
    const client = clientsData.find(c => c.id === id);
    if(client) openClientModal(client);
    else showToast('Client introuvable', 'error');
}

// ============================================================
// ===== SAUVEGARDE =====
// ============================================================
async function saveClient(e){
    e.preventDefault();
    const id = document.getElementById('clientEditId').value;
    const data = {
        nom: document.getElementById('clientNom').value.trim(),
        telephone: document.getElementById('clientTelephone').value.trim(),
        ville: document.getElementById('clientVille').value.trim() || 'Antananarivo',
        adresse: document.getElementById('clientAdresse').value.trim() || null,
        notes: document.getElementById('clientNotes').value.trim() || null
    };

    if(!data.nom){ showToast('Le nom est obligatoire', 'error'); return; }
    if(!data.telephone){ showToast('Le telephone est obligatoire', 'error'); return; }

    const submitBtn = e.target.querySelector('button[type="submit"]');
    const originalText = submitBtn.innerHTML;
    submitBtn.disabled = true;
    submitBtn.innerHTML = '<span class="spinner"></span> Enregistrement...';

    try{
        if(id){
            await updateClient(parseInt(id), data);
            showToast('Client modifie')
            // 🔄 Refresh badges
            if (window.Badges) window.Badges.refresh();;
            if (window.notify) window.notify('👤 Client modifié', data.nom, 'client', '/clients');
        } else {
            await addClient(data);
            showToast('Client cree')
            // 🔄 Refresh badges
            if (window.Badges) window.Badges.refresh();;
            if (window.notify) window.notify('👤 Nouveau client', data.nom, 'client', '/clients');
        }
        closeModal('clientModal');
        await reloadClients();
    }catch(err){
        console.error('Erreur saveClient:', err);
        showToast('Erreur: ' + err.message, 'error');
    } finally {
        submitBtn.disabled = false;
        submitBtn.innerHTML = originalText;
    }
}

// ============================================================
// ===== SUPPRESSION =====
// ============================================================
async function deleteClientItem(id){
    const client = clientsData.find(c => c.id === id);
    if(!client){ showToast('Client introuvable', 'error'); return; }

    const commandesLiees = commandesData.filter(c => c.client_id === id);
    let message = 'Supprimer ce client "' + client.nom + '" ?';
    if(commandesLiees.length > 0){
        message += '\n\nAttention : ' + commandesLiees.length + ' commande(s) sont liees a ce client.';
    }

    showConfirm(message, 'Confirmation', async () => {
        try{
            await deleteClient(id);
            showToast('Client supprime')
            // 🔄 Refresh badges
            if (window.Badges) window.Badges.refresh();;
            if (window.notify) window.notify('🗑️ Client supprimé', client.nom, 'client', '/clients');
            await reloadClients();
        }catch(err){
            console.error('Erreur deleteClient:', err);
            showToast('Erreur: ' + err.message, 'error');
        }
    });
}

// ============================================================
// ===== DETAIL =====
// ============================================================
function showClientDetail(id){
    const client = clientsData.find(c => c.id === id);
    if(!client){ showToast('Client introuvable', 'error'); return; }

    const commandes = commandesData.filter(p => p.client_id === id);
    const totalCA = commandes.reduce((s, p) => s + (p.montant || 0), 0);
    const totalAcomptes = commandes.reduce((s, p) => s + (p.acompte || 0), 0);
    const reste = Math.max(0, totalCA - totalAcomptes);

    document.getElementById('detailModalType').textContent = 'Detail du client';

    let html = '<div style="display:flex;align-items:center;gap:14px;padding:16px;background:linear-gradient(135deg,rgba(139,92,246,0.1),rgba(236,72,153,0.05));border-radius:14px;margin-bottom:14px;border:1px solid var(--border-glass);">'
        + '<div style="width:60px;height:60px;border-radius:50%;background:linear-gradient(135deg,var(--primary),var(--secondary));display:flex;align-items:center;justify-content:center;color:#fff;font-weight:800;font-size:24px;flex-shrink:0;">'
        + (client.nom || 'U').charAt(0).toUpperCase()
        + '</div>'
        + '<div style="min-width:0;flex:1;">'
        + '<div style="font-weight:700;color:var(--text);font-size:16px;margin-bottom:2px;">' + escapeHtml(client.nom || '') + '</div>'
        + '<div style="font-size:12px;color:var(--text-dim);">' + escapeHtml(client.telephone || '') + '</div>'
        + '</div>'
        + '</div>';

    html += '<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:14px;">'
        + '<div style="text-align:center;padding:14px;background:var(--bg-input);border-radius:10px;border:1px solid var(--border-glass);">'
        + '<div style="font-size:26px;font-family:var(--font-number);color:var(--primary-light);line-height:1;">' + commandes.length + '</div>'
        + '<div style="font-size:10px;text-transform:uppercase;color:var(--text-dim);margin-top:4px;letter-spacing:0.1em;">Commandes</div>'
        + '</div>'
        + '<div style="text-align:center;padding:14px;background:var(--bg-input);border-radius:10px;border:1px solid var(--border-glass);">'
        + '<div style="font-size:26px;font-family:var(--font-number);color:var(--success);line-height:1;">' + totalCA.toLocaleString() + ' Ar</div>'
        + '<div style="font-size:10px;text-transform:uppercase;color:var(--text-dim);margin-top:4px;letter-spacing:0.1em;">CA total</div>'
        + '</div>'
        + '</div>';

    html += '<div class="detail-row"><span class="label">Telephone</span><span class="value">' + escapeHtml(client.telephone || '-') + '</span></div>';
    html += '<div class="detail-row"><span class="label">Ville</span><span class="value">' + escapeHtml(client.ville || '-') + '</span></div>';
    if(client.adresse) html += '<div class="detail-row"><span class="label">Adresse</span><span class="value">' + escapeHtml(client.adresse) + '</span></div>';
    if(client.notes) html += '<div class="detail-row"><span class="label">Notes</span><span class="value" style="white-space:pre-wrap;">' + escapeHtml(client.notes) + '</span></div>';
    if(client.created_at){
        html += '<div class="detail-row"><span class="label">Cree le</span><span class="value">' + new Date(client.created_at).toLocaleDateString('fr-FR') + '</span></div>';
    }
    html += '<div class="detail-row"><span class="label">Reste a encaisser</span><span class="value" style="color:var(--danger);font-family:var(--font-number);">' + reste.toLocaleString() + ' Ar</span></div>';

    if(commandes.length > 0){
        html += '<div style="margin-top:14px;padding-top:14px;border-top:1px solid var(--border-glass);">'
            + '<div style="font-weight:800;font-size:11px;color:var(--gold);margin-bottom:8px;text-transform:uppercase;letter-spacing:0.1em;">Commandes</div>';
        commandes.forEach(p => {
            const cls = p.statut === 'TERMINE' ? 'success' : p.statut === 'ANNULE' ? 'danger' : p.statut === 'PLANIFIE' ? 'info' : 'warning';
            html += '<div style="display:flex;justify-content:space-between;align-items:center;padding:8px 0;border-bottom:1px solid rgba(255,255,255,0.05);gap:8px;flex-wrap:wrap;">'
                + '<div style="min-width:0;flex:1;">'
                + '<div style="font-weight:700;color:var(--text);font-size:12px;margin-bottom:2px;">' + escapeHtml(p.nom || 'Sans nom') + '</div>'
                + '<div style="font-size:10px;color:var(--text-dim);">' + (p.date ? new Date(p.date).toLocaleDateString('fr-FR') : '-') + '</div>'
                + '</div>'
                + '<span class="badge-esm ' + cls + '">' + (p.statut || 'EN_COURS') + '</span>'
                + '<span style="font-family:var(--font-number);color:var(--success);font-size:12px;white-space:nowrap;">' + (p.montant || 0).toLocaleString() + ' Ar</span>'
                + '</div>';
        });
        html += '</div>';
    }

    document.getElementById('detailModalBody').innerHTML = html;
    document.getElementById('detailModalActions').innerHTML =
        '<button class="btn-pdf" onclick="printClientPDF(' + id + ')"><i class="bi bi-file-earmark-pdf"></i> Fiche PDF</button>'
        + '<button class="btn-esm" onclick="generateClientLink(' + id + ')"><i class="bi bi-link-45deg"></i> Lien client</button>'
        + '<button class="btn-esm" onclick="closeModal(\'detailModal\');editClient(' + id + ')"><i class="bi bi-pencil-fill"></i> Modifier</button>'
        + '<button class="btn-ghost" onclick="closeModal(\'detailModal\')"><i class="bi bi-arrow-left"></i> Retour</button>';

    openModal('detailModal');
}

// ============================================================
// ===== EXPORT EXCEL =====
// ============================================================
function exportClientsExcel(){
    if(typeof XLSX === 'undefined'){ showToast('Bibliotheque Excel non chargee', 'error'); return; }
    try{
        const headers = ['ID', 'Nom', 'Telephone', 'Ville', 'Adresse', 'Commandes', 'CA (Ar)', 'Notes', 'Date creation'];
        const rows = [headers];

        clientsFiltered.forEach(c => {
            const nb = commandesData.filter(p => p.client_id === c.id).length;
            const ca = commandesData
                .filter(p => p.client_id === c.id)
                .reduce((s, p) => s + (p.montant || 0), 0);
            rows.push([
                c.id, c.nom || '', c.telephone || '', c.ville || '', c.adresse || '',
                nb, ca, c.notes || '',
                c.created_at ? new Date(c.created_at).toLocaleDateString('fr-FR') : ''
            ]);
        });

        const ws = XLSX.utils.aoa_to_sheet(rows);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'Clients');
        XLSX.writeFile(wb, 'Clients_' + new Date().toISOString().split('T')[0] + '.xlsx');
        showToast('Export Clients reussi');
    }catch(err){
        console.error('Erreur export:', err);
        showToast('Erreur export: ' + err.message, 'error');
    }
}

// ============================================================
// ===== UTILITAIRES =====
// ============================================================
async function reloadClients(){
    try{
        clientsData = await getClients();
        renderClients();
        updateClientsBadge();
    }catch(e){ console.warn('Erreur reloadClients:', e); }
}

function updateClientsBadge(){
    const badge = document.getElementById('clientsBadge');
    if(badge) badge.textContent = clientsData.length;
}

// ===== LIEN CLIENT (TOKEN) =====
async function generateClientLink(id){
    var client = clientsData.find(function(c){ return c.id === id; });
    if(!client){ showToast('Client introuvable', 'error'); return; }

    if(!client.token){
        var newToken = generateClientToken();
        try{
            var r = await supabaseClient.from('clients').update({ token: newToken }).eq('id', id);
            if(r.error) throw r.error;
            client.token = newToken;
            showToast('Token genere');
        }catch(e){
            showToast('Erreur: ' + e.message, 'error');
            return;
        }
    }

    var baseUrl = window.location.origin;
    var link = baseUrl + '/client-acces.html?token=' + client.token;

    if(navigator.clipboard && navigator.clipboard.writeText){
        try{
            await navigator.clipboard.writeText(link);
            showToast('Lien copie ! Envoyez-le a ' + client.nom, 'success');
        }catch(e){
            prompt('Copiez ce lien et envoyez-le au client :', link);
        }
    } else {
        prompt('Copiez ce lien et envoyez-le au client :', link);
    }
}

function generateClientToken(){
    var chars = 'abcdef0123456789';
    var t = '';
    for(var i = 0; i < 32; i++){ t += chars.charAt(Math.floor(Math.random() * chars.length)); }
    return t;
}

window.generateClientLink = generateClientLink;
window.generateClientToken = generateClientToken;

// ============================================================
// ===== EXPOSITION GLOBALE =====
// ============================================================
window.renderClients = renderClients;
window.filterClients = filterClients;
window.resetFiltersClients = resetFiltersClients;
window.openClientModal = openClientModal;
window.editClient = editClient;
window.saveClient = saveClient;
window.deleteClientItem = deleteClientItem;
window.showClientDetail = showClientDetail;
window.exportClientsExcel = exportClientsExcel;
window.reloadClients = reloadClients;
window.updateClientsBadge = updateClientsBadge;
window.toggleClientSelection = toggleClientSelection;
window.toggleSelectAllClients = toggleSelectAllClients;
window.clearSelectionClients = clearSelectionClients;
window.bulkDeleteClients = bulkDeleteClients;
window.bulkExportClients = bulkExportClients;

console.log('page-clients.js charge');
