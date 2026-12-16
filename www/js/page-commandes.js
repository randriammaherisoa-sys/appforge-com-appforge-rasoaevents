// ============================================================
// RASOA EVENTS - Page Commandes
// Fichier : js/page-commandes.js
// Version : 3.0
// - Lecture seule pour EMPLOYE
// - CRUD complet pour ADMIN/MANAGER
// ============================================================

let commandesFiltered = [];
let commandesSearchQuery = '';
let commandesStatutFilter = 'all';
let _selectedCommandes = new Set();

// ============================================================
// ===== HELPERS PERMISSIONS =====
// ============================================================
function isReadOnlyMode(){
    if (typeof window.isReadOnly === 'function') {
        return window.isReadOnly('commandes');
    }
    return false;
}

// ============================================================
// ===== INITIALISATION =====
// ============================================================
document.addEventListener('DOMContentLoaded', async () => {
    console.log('Page Commandes - initialisation');

    const ok = await initPage('commandes');
    if(!ok) return;

    const loader = document.getElementById('loader');
    if(loader) loader.classList.add('hidden');
    const app = document.getElementById('app');
    if(app) app.classList.add('active');

    await loadAllData();

    // ✅ Adapter l'UI selon le mode
    applyReadOnlyUI();

    renderCommandes();
    updateCommandesBadge();
    initBulkBarCommandes();

    console.log('Page Commandes prete', isReadOnlyMode() ? '(lecture seule)' : '');
});

/**
 * Cache les boutons d'action en mode lecture seule
 */
function applyReadOnlyUI(){
    if(!isReadOnlyMode()) return;

    // Masquer le bouton "Nouvelle"
    document.querySelectorAll('.btn-esm[onclick*="openCommandeModal"]').forEach(btn => {
        btn.style.display = 'none';
    });

    // Masquer la colonne bulk check
    document.querySelectorAll('.bulk-check-cell').forEach(el => {
        el.style.display = 'none';
    });

    // Ajouter un indicateur
    const head = document.querySelector('#page-commandes .card-soft .head');
    if(head && !head.querySelector('.readonly-badge')){
        const badge = document.createElement('span');
        badge.className = 'readonly-badge';
        badge.innerHTML = '<i class="bi bi-eye"></i> Lecture seule';
        badge.style.cssText = [
            'display:inline-flex',
            'align-items:center',
            'gap:5px',
            'font-size:10px',
            'font-weight:800',
            'text-transform:uppercase',
            'letter-spacing:0.08em',
            'padding:4px 10px',
            'border-radius:999px',
            'background:rgba(139,92,246,0.12)',
            'color:#c4b5fd',
            'border:1px solid rgba(139,92,246,0.25)',
            'margin-left:10px'
        ].join(';');
        head.querySelector('span').appendChild(badge);
    }
}

// ============================================================
// ===== BULK ACTIONS =====
// ============================================================
function initBulkBarCommandes(){
    if(isReadOnlyMode()) return;
    if(document.getElementById('bulkBarCommandes')) return;
    const toolbar = document.querySelector('.table-toolbar');
    if(!toolbar) return;

    const bar = document.createElement('div');
    bar.id = 'bulkBarCommandes';
    bar.className = 'bulk-actions-bar';
    bar.innerHTML = '<div class="bulk-count">'
        + '<i class="bi bi-check2-square"></i>'
        + '<strong id="bulkCountCommandes">0</strong> selectionne(s)'
        + '</div>'
        + '<div class="bulk-actions">'
        + '<button class="bulk-btn danger" onclick="bulkDeleteCommandes()">'
        + '<i class="bi bi-trash3-fill"></i> Supprimer'
        + '</button>'
        + '<button class="bulk-btn export" onclick="bulkExportCommandes()">'
        + '<i class="bi bi-file-earmark-excel"></i> Exporter'
        + '</button>'
        + '<button class="bulk-btn" onclick="clearSelectionCommandes()">'
        + '<i class="bi bi-x-lg"></i> Annuler'
        + '</button>'
        + '</div>';

    toolbar.parentNode.insertBefore(bar, toolbar.nextSibling);
}

function toggleCommandeSelection(id){
    if(_selectedCommandes.has(id)) _selectedCommandes.delete(id);
    else _selectedCommandes.add(id);
    updateBulkBarCommandes();
    updateRowSelectionCommandes();
}

function toggleSelectAllCommandes(){
    const headerCheckbox = document.getElementById('bulkSelectAllCommandes');
    if(headerCheckbox && headerCheckbox.checked){
        commandesFiltered.forEach(function(c){ _selectedCommandes.add(c.id); });
    } else {
        _selectedCommandes.clear();
    }
    updateBulkBarCommandes();
    updateRowSelectionCommandes();
}

function updateRowSelectionCommandes(){
    document.querySelectorAll('#commandesContainer tr').forEach(function(tr){
        const cb = tr.querySelector('.bulk-checkbox');
        if(cb){
            const id = parseInt(cb.dataset.id);
            tr.classList.toggle('selected', _selectedCommandes.has(id));
        }
    });
}

function updateBulkBarCommandes(){
    const bar = document.getElementById('bulkBarCommandes');
    const countEl = document.getElementById('bulkCountCommandes');
    if(!bar || !countEl) return;
    if(_selectedCommandes.size > 0){
        bar.classList.add('show');
        countEl.textContent = _selectedCommandes.size;
    } else {
        bar.classList.remove('show');
    }
}

function clearSelectionCommandes(){
    _selectedCommandes.clear();
    const headerCheckbox = document.getElementById('bulkSelectAllCommandes');
    if(headerCheckbox) headerCheckbox.checked = false;
    updateBulkBarCommandes();
    updateRowSelectionCommandes();
}

async function bulkDeleteCommandes(){
    if(_selectedCommandes.size === 0) return;
    const count = _selectedCommandes.size;
    showConfirm('Supprimer ' + count + ' commande(s) ?\n\nCette action est irreversible.', 'Confirmation', async function(){
        var deleted = 0;
        for(var id of _selectedCommandes){
            try{
                await deleteRessourcesByCommande(id);
                await deleteCommande(id);
                deleted++;
            }catch(e){ console.warn('Erreur suppression commande', id, e); }
        }
        showToast(deleted + ' commande(s) supprimee(s)');
        clearSelectionCommandes();
        await reloadCommandes();
    });
}

function bulkExportCommandes(){
    if(_selectedCommandes.size === 0){
        showToast('Aucune commande selectionnee', 'error');
        return;
    }
    if(typeof XLSX === 'undefined'){ showToast('Excel non charge', 'error'); return; }

    try{
        const selected = commandesData.filter(function(c){ return _selectedCommandes.has(c.id); });
        const headers = ['ID', 'Nom', 'Client', 'Type', 'Date', 'Montant'];
        const rows = [headers];
        selected.forEach(function(c){
            const client = clientsData.find(function(cl){ return cl.id === c.client_id; });
            rows.push([c.id, c.nom || '', client ? client.nom : '', c.type || '', c.date || '', c.montant || 0]);
        });
        const ws = XLSX.utils.aoa_to_sheet(rows);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'Commandes');
        XLSX.writeFile(wb, 'Commandes_selection_' + new Date().toISOString().split('T')[0] + '.xlsx');
        showToast('Export reussi');
    }catch(e){
        showToast('Erreur export: ' + e.message, 'error');
    }
}

// ============================================================
// ===== AFFICHAGE DU TABLEAU =====
// ============================================================
function renderCommandes(){
    const container = document.getElementById('commandesContainer');
    const countEl = document.getElementById('commandesCount');
    if(!container) return;

    commandesFiltered = filterCommandesList(commandesData);
    if(countEl) countEl.textContent = commandesFiltered.length;

    const readOnly = isReadOnlyMode();

    setTimeout(function(){
        const headerCb = document.getElementById('bulkSelectAllCommandes');
        if(headerCb && !readOnly){
            headerCb.checked = commandesFiltered.length > 0 && commandesFiltered.every(function(c){ return _selectedCommandes.has(c.id); });
        }
    }, 50);

    if(commandesFiltered.length === 0){
        container.innerHTML = '<tr><td colspan="8" class="text-center text-faint" style="padding:16px;">'
            + '<i class="bi bi-folder" style="font-size:20px;display:block;margin-bottom:6px;opacity:0.3;"></i>'
            + '<span>Aucune commande</span>'
            + '</td></tr>';
        return;
    }

    let html = '';
    commandesFiltered.forEach(p => {
        const client = clientsData.find(c => c.id === p.client_id);
        const cls = ((p.type || 'AUTRE') + '').toLowerCase();
        const nbJours = getNbJours(p.date, p.date_fin);
        const periodeHtml = formatPeriode(p.date, p.date_fin);
        const dureeBadge = nbJours > 1 ? '<span class="duree-badge" style="margin-left:6px;">' + nbJours + 'j</span>' : '';
        const statutCls = p.statut === 'TERMINE' ? 'success' : p.statut === 'ANNULE' ? 'danger' : p.statut === 'PLANIFIE' ? 'info' : 'warning';
        const isSelected = _selectedCommandes.has(p.id);

        // Colonne bulk (cachée en mode lecture)
        const bulkCell = readOnly
            ? ''
            : '<td class="bulk-check-cell" onclick="event.stopPropagation();">'
                + '<input type="checkbox" class="bulk-checkbox" data-id="' + p.id + '"'
                + (isSelected ? ' checked' : '')
                + ' onchange="toggleCommandeSelection(' + p.id + ')">'
                + '</td>';

        // Boutons d'action (cachés en mode lecture seule)
        const actionsCell = readOnly
            ? '<td data-label="Actions"><div class="actions-cell">'
                + '<button class="btn-detail" onclick="event.stopPropagation();showCommandeDetail(' + p.id + ')" title="Voir"><i class="bi bi-eye"></i></button>'
                + '</div></td>'
            : '<td data-label="Actions"><div class="actions-cell">'
                + '<button class="btn-detail" onclick="event.stopPropagation();showCommandeDetail(' + p.id + ')" title="Voir"><i class="bi bi-eye"></i></button>'
                + '<button class="btn-ghost" onclick="event.stopPropagation();editCommande(' + p.id + ')" title="Modifier"><i class="bi bi-pencil-fill"></i></button>'
                + '<button class="btn-ghost" onclick="event.stopPropagation();printAcomptePDF(' + p.id + ')" style="color:var(--gold);" title="Acompte PDF"><i class="bi bi-file-earmark-pdf"></i></button>'
                + '<button class="btn-ghost" onclick="event.stopPropagation();deleteCommandeItem(' + p.id + ')" title="Supprimer"><i class="bi bi-trash-fill"></i></button>'
                + '</div></td>';

        html += '<tr class="' + (isSelected ? 'selected' : '') + '" onclick="showCommandeDetail(' + p.id + ')">'
            + bulkCell
            + '<td data-label="Commande"><strong style="color:var(--text)">' + escapeHtml(p.nom || 'Sans nom') + '</strong></td>'
            + '<td data-label="Client">' + escapeHtml(client ? client.nom : 'N/A') + '</td>'
            + '<td data-label="Type"><span class="event-tag ' + cls + '">' + (p.type || 'AUTRE') + '</span></td>'
            + '<td data-label="Periode">' + (periodeHtml !== '-' ? periodeHtml + dureeBadge : '-') + '</td>'
            + '<td data-label="Montant" class="amount-cell" style="color:var(--success);">' + (p.montant || 0).toLocaleString() + ' Ar</td>'
            + '<td data-label="Statut"><span class="badge-esm ' + statutCls + '">' + (p.statut || 'EN_COURS') + '</span></td>'
            + actionsCell
            + '</tr>';
    });
    container.innerHTML = html;
}

// ============================================================
// ===== FILTRES =====
// ============================================================
function filterCommandesList(data){
    if(!Array.isArray(data)) return [];
    let filtered = [...data];

    if(commandesSearchQuery){
        const q = commandesSearchQuery.toLowerCase();
        filtered = filtered.filter(p => {
            const nom = (p.nom || '').toLowerCase();
            const type = (p.type || '').toLowerCase();
            const client = clientsData.find(c => c.id === p.client_id);
            const clientNom = client ? (client.nom || '').toLowerCase() : '';
            return nom.includes(q) || type.includes(q) || clientNom.includes(q);
        });
    }
    if(commandesStatutFilter !== 'all'){
        filtered = filtered.filter(p => p.statut === commandesStatutFilter);
    }
    return filtered;
}

function filterCommandes(){
    const input = document.getElementById('commandesSearch');
    const select = document.getElementById('commandesFilter');
    if(input) commandesSearchQuery = (input.value || '').trim();
    if(select) commandesStatutFilter = select.value;
    renderCommandes();
}

function resetFiltersCommandes(){
    const input = document.getElementById('commandesSearch');
    const select = document.getElementById('commandesFilter');
    if(input) input.value = '';
    if(select) select.value = 'all';
    commandesSearchQuery = '';
    commandesStatutFilter = 'all';
    clearSelectionCommandes();
    renderCommandes();
}

// ============================================================
// ===== MODAL (bloqué en lecture seule) =====
// ============================================================
function openCommandeModal(commande){
    if(isReadOnlyMode()){
        showToast('🔒 Mode lecture seule — action non autorisée', 'warning');
        return;
    }

    loadClientsSelect();

    document.getElementById('commandeModalTitle').textContent = commande ? 'Modifier commande' : 'Nouvelle commande';
    document.getElementById('commandeEditId').value = commande ? commande.id : '';
    document.getElementById('commandeClient').value = commande ? (commande.client_id || '') : '';
    document.getElementById('commandeNom').value = commande ? (commande.nom || '') : '';
    document.getElementById('commandeType').value = commande ? (commande.type || 'AUTRE') : 'MARIAGE';
    document.getElementById('commandeStatut').value = commande ? (commande.statut || 'EN_COURS') : 'EN_COURS';
    document.getElementById('commandeDate').value = commande ? (commande.date || '') : '';
    document.getElementById('commandeDateFin').value = commande ? (commande.date_fin || '') : '';
    document.getElementById('commandeAcompte').value = commande ? (commande.acompte || 0) : 0;
    document.getElementById('commandeDescription').value = commande ? (commande.description || '') : '';

    const lignesContainer = document.getElementById('lignesContainer');
    if(lignesContainer) lignesContainer.innerHTML = '';
    if(commande && Array.isArray(commande.lignes) && commande.lignes.length > 0){
        commande.lignes.forEach(l => addLignePrestation(l));
    } else {
        addLignePrestation();
    }
    updateCommandeTotal();

    const ressourcesContainer = document.getElementById('ressourcesContainer');
    if(ressourcesContainer){
        ressourcesContainer.innerHTML = '<div class="ressource-header"><span>Nom</span><span>Type</span><span>Qte</span><span>Unite</span><span>Cout unitaire</span><span></span></div>';
        if(commande){
            const ressources = ressourcesData.filter(r => r.commande_id === commande.id);
            ressources.forEach(r => addRessourceRow(r.nom, r.type, r.quantite, r.unite, r.cout_unitaire));
        }
        if(ressourcesContainer.querySelectorAll('.ressource-row').length === 0){
            addRessourceRow();
        }
    }

    openModal('commandeModal');
}

function editCommande(id){
    if(isReadOnlyMode()){
        showToast('🔒 Mode lecture seule', 'warning');
        return;
    }
    const commande = commandesData.find(p => p.id === id);
    if(commande) openCommandeModal(commande);
    else showToast('Commande introuvable', 'error');
}

function loadClientsSelect(){
    const sel = document.getElementById('commandeClient');
    if(!sel) return;
    sel.innerHTML = '<option value="">Selectionner...</option>';
    clientsData.forEach(c => {
        sel.innerHTML += '<option value="' + c.id + '">' + escapeHtml(c.nom || '') + '</option>';
    });
}

// ============================================================
// ===== SAUVEGARDE =====
// ============================================================
async function saveCommande(e){
    e.preventDefault();
    if(isReadOnlyMode()){
        showToast('🔒 Mode lecture seule', 'warning');
        return;
    }

    const id = document.getElementById('commandeEditId').value;
    const clientId = parseInt(document.getElementById('commandeClient').value);
    if(!clientId){
        showToast('Selectionnez un client', 'error');
        return;
    }

    const lignes = getLignesFromContainer('lignesContainer');
    const montantLignes = computeLignesSousTotal(lignes);
    const dateDebut = document.getElementById('commandeDate').value || null;
    const dateFin = document.getElementById('commandeDateFin').value || dateDebut;

    const data = {
        client_id: clientId,
        nom: document.getElementById('commandeNom').value.trim(),
        type: document.getElementById('commandeType').value,
        date: dateDebut,
        date_fin: dateFin,
        statut: document.getElementById('commandeStatut').value,
        montant: montantLignes,
        acompte: parseFloat(document.getElementById('commandeAcompte').value) || 0,
        description: document.getElementById('commandeDescription').value.trim() || null,
        lignes: lignes
    };

    if(!data.nom){ showToast('Le nom est obligatoire', 'error'); return; }

    const submitBtn = e.target.querySelector('button[type="submit"]');
    const originalText = submitBtn.innerHTML;
    submitBtn.disabled = true;
    submitBtn.innerHTML = '<span class="spinner"></span> Enregistrement...';

    try{
        let commandeId;
        if(id){
            await updateCommande(parseInt(id), data);
            commandeId = parseInt(id);
            showToast('Commande modifiee')
            // 🔄 Refresh badges
            if (window.Badges) window.Badges.refresh();;
            if (window.notify) window.notify('📦 Commande modifiée', data.nom, 'commande', '/commandes');
        } else {
            const result = await addCommande(data);
            commandeId = result[0]?.id;
            showToast('Commande creee')
            // 🔄 Refresh badges
            if (window.Badges) window.Badges.refresh();;
            if (window.notify) window.notify('📦 Nouvelle commande', data.nom + ' — ' + formatMoney(data.montant), 'commande', '/commandes');
        }

        if(commandeId){
            await deleteRessourcesByCommande(commandeId);
            const ressources = getRessourcesData();
            for(const r of ressources){
                await addRessource({
                    commande_id: commandeId,
                    nom: r.nom,
                    type: r.type,
                    quantite: r.quantite,
                    unite: r.unite,
                    cout_unitaire: r.cout_unitaire,
                    total: r.quantite * r.cout_unitaire
                });
            }
        }

        closeModal('commandeModal');
        await reloadCommandes();
    }catch(err){
        console.error('Erreur saveCommande:', err);
        showToast('Erreur: ' + err.message, 'error');
    } finally {
        submitBtn.disabled = false;
        submitBtn.innerHTML = originalText;
    }
}

// ============================================================
// ===== SUPPRESSION =====
// ============================================================
async function deleteCommandeItem(id){
    if(isReadOnlyMode()){
        showToast('🔒 Mode lecture seule', 'warning');
        return;
    }
    const commande = commandesData.find(p => p.id === id);
    if(!commande){ showToast('Commande introuvable', 'error'); return; }

    showConfirm('Supprimer la commande "' + commande.nom + '" ?', 'Confirmation', async () => {
        try{
            await deleteRessourcesByCommande(id);
            await deleteCommande(id);
            showToast('Commande supprimee')
            // 🔄 Refresh badges
            if (window.Badges) window.Badges.refresh();;
            if (window.notify) window.notify('🗑️ Commande supprimée', commande.nom, 'commande', '/commandes');
            await reloadCommandes();
        }catch(err){
            console.error('Erreur deleteCommande:', err);
            showToast('Erreur: ' + err.message, 'error');
        }
    });
}

// ============================================================
// ===== DETAIL (accessible à tous) =====
// ============================================================
function showCommandeDetail(id){
    const commande = commandesData.find(p => p.id === id);
    if(!commande){ showToast('Commande introuvable', 'error'); return; }

    const client = clientsData.find(c => c.id === commande.client_id);
    const ressources = ressourcesData.filter(r => r.commande_id === id);
    const totalRessources = ressources.reduce((s, r) => s + (r.total || 0), 0);
    const marge = (commande.montant || 0) - totalRessources;
    const nbJours = getNbJours(commande.date, commande.date_fin);
    const readOnly = isReadOnlyMode();

    document.getElementById('detailModalType').textContent = 'Details de la commande';

    let html = '';

    html += '<div style="padding:16px;background:linear-gradient(135deg,rgba(139,92,246,0.1),rgba(56,189,248,0.05));border-radius:14px;margin-bottom:14px;border:1px solid var(--border-glass);">'
        + '<div style="font-size:18px;font-weight:800;color:var(--text);margin-bottom:6px;font-family:var(--font-display);">'
        + escapeHtml(commande.nom || 'Sans nom')
        + '</div>'
        + '<div style="display:flex;gap:8px;flex-wrap:wrap;">'
        + '<span class="event-tag ' + ((commande.type || 'autre') + '').toLowerCase() + '">' + (commande.type || 'AUTRE') + '</span>'
        + '<span class="badge-esm ' + (commande.statut === 'TERMINE' ? 'success' : commande.statut === 'ANNULE' ? 'danger' : commande.statut === 'PLANIFIE' ? 'info' : 'warning') + '">' + (commande.statut || 'EN_COURS') + '</span>'
        + (readOnly ? '<span class="badge-esm info"><i class="bi bi-eye"></i> Lecture seule</span>' : '')
        + '</div>'
        + '</div>';

    html += '<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:14px;">'
        + '<div style="text-align:center;padding:14px;background:var(--bg-input);border-radius:10px;border:1px solid var(--border-glass);">'
        + '<div style="font-size:22px;font-family:var(--font-number);color:var(--success);line-height:1;">' + (commande.montant || 0).toLocaleString() + '</div>'
        + '<div style="font-size:10px;text-transform:uppercase;color:var(--text-dim);margin-top:4px;letter-spacing:0.1em;">Montant (Ar)</div>'
        + '</div>'
        + '<div style="text-align:center;padding:14px;background:var(--bg-input);border-radius:10px;border:1px solid var(--border-glass);">'
        + '<div style="font-size:22px;font-family:var(--font-number);color:var(--gold);line-height:1;">' + (commande.acompte || 0).toLocaleString() + '</div>'
        + '<div style="font-size:10px;text-transform:uppercase;color:var(--text-dim);margin-top:4px;letter-spacing:0.1em;">Acompte (Ar)</div>'
        + '</div>'
        + '</div>';

    html += '<div class="detail-row"><span class="label">Client</span><span class="value">' + escapeHtml(client ? client.nom : 'N/A') + '</span></div>';
    if(client && client.telephone) html += '<div class="detail-row"><span class="label">Telephone</span><span class="value">' + escapeHtml(client.telephone) + '</span></div>';
    html += '<div class="detail-row"><span class="label">Periode</span><span class="value">' + formatPeriode(commande.date, commande.date_fin) + (nbJours > 1 ? ' <span class="duree-badge">' + nbJours + ' jours</span>' : '') + '</span></div>';
    html += '<div class="detail-row"><span class="label">Reste a payer</span><span class="value" style="color:var(--danger);font-family:var(--font-number);">' + ((commande.montant || 0) - (commande.acompte || 0)).toLocaleString() + ' Ar</span></div>';
    if(commande.description) html += '<div class="detail-row"><span class="label">Description</span><span class="value">' + escapeHtml(commande.description) + '</span></div>';

    if(Array.isArray(commande.lignes) && commande.lignes.length > 0){
        html += '<div style="margin-top:14px;padding-top:14px;border-top:1px solid var(--border-glass);">'
            + '<div style="font-weight:800;font-size:11px;color:var(--gold);margin-bottom:8px;text-transform:uppercase;letter-spacing:0.1em;">Prestations</div>';
        commande.lignes.forEach(l => {
            html += '<div style="display:flex;justify-content:space-between;padding:6px 0;border-bottom:1px solid rgba(255,255,255,0.05);font-size:12px;gap:8px;flex-wrap:wrap;">'
                + '<span><strong>' + escapeHtml(l.designation || '') + '</strong> <span style="color:var(--text-dim);">x ' + l.quantite + '</span></span>'
                + '<span style="font-family:var(--font-number);color:var(--success);white-space:nowrap;">' + (l.total || 0).toLocaleString() + ' Ar</span>'
                + '</div>';
        });
        html += '</div>';
    }

    if(ressources.length > 0){
        html += '<div style="margin-top:14px;padding-top:14px;border-top:1px solid var(--border-glass);">'
            + '<div style="font-weight:800;font-size:11px;color:var(--ocean);margin-bottom:8px;text-transform:uppercase;letter-spacing:0.1em;">Materiels & Ingredients</div>';
        ressources.forEach(r => {
            html += '<div style="display:flex;justify-content:space-between;padding:5px 0;font-size:11px;border-bottom:1px solid rgba(255,255,255,0.04);">'
                + '<span>' + escapeHtml(r.nom) + ' (' + r.quantite + ' ' + (r.unite || '') + ')</span>'
                + '<span style="color:var(--text-dim);">' + (r.total || 0).toLocaleString() + ' Ar</span>'
                + '</div>';
        });
        html += '<div style="display:flex;justify-content:space-between;padding:8px 0;font-weight:700;border-top:1px solid var(--border-glass);margin-top:4px;">'
            + '<span>Total ressources</span>'
            + '<span style="color:var(--gold);">' + totalRessources.toLocaleString() + ' Ar</span>'
            + '</div>'
            + '<div style="display:flex;justify-content:space-between;padding:4px 0;font-weight:700;">'
            + '<span>Marge estimee</span>'
            + '<span style="color:' + (marge >= 0 ? 'var(--success)' : 'var(--danger)') + ';">' + marge.toLocaleString() + ' Ar</span>'
            + '</div>'
            + '</div>';
    }

    document.getElementById('detailModalBody').innerHTML = html;

    // Actions : cachées en mode lecture seule
    let actionsHtml = '';
    if(readOnly){
        actionsHtml = '<button class="btn-ghost" onclick="closeModal(\'detailModal\')"><i class="bi bi-arrow-left"></i> Retour</button>';
    } else {
        actionsHtml = '<button class="btn-pdf" onclick="printAcomptePDF(' + id + ')"><i class="bi bi-receipt"></i> Acompte PDF</button>'
            + '<button class="btn-pdf" onclick="printRessourcesList(' + id + ')"><i class="bi bi-printer"></i> Liste de course</button>'
            + '<button class="btn-esm" onclick="closeModal(\'detailModal\');editCommande(' + id + ')"><i class="bi bi-pencil-fill"></i> Modifier</button>'
            + '<button class="btn-esm" onclick="closeModal(\'detailModal\');convertCommandeToDevis(' + id + ')"><i class="bi bi-file-earmark-text"></i> Creer un devis</button>'
            + '<button class="btn-ghost" onclick="closeModal(\'detailModal\')"><i class="bi bi-arrow-left"></i> Retour</button>';
    }
    document.getElementById('detailModalActions').innerHTML = actionsHtml;
    openModal('detailModal');
}

// ============================================================
// ===== LIGNES =====
// ============================================================
function addLignePrestation(data){
    const container = document.getElementById('lignesContainer');
    if(!container) return;
    const ligne = data || { designation: '', quantite: 1, prix_unitaire: 0 };
    const row = document.createElement('div');
    row.className = 'ligne-row';
    row.innerHTML = '<input type="text" class="ligne-designation" placeholder="Ex: Decoration salle" value="' + escapeHtml(ligne.designation || '') + '">'
        + '<input type="number" class="ligne-quantite num" placeholder="1" value="' + (ligne.quantite || 1) + '" min="0" step="0.01">'
        + '<input type="number" class="ligne-prix num" placeholder="0" value="' + (ligne.prix_unitaire || 0) + '" min="0" step="0.01">'
        + '<input type="text" class="ligne-total num" value="' + (((ligne.quantite || 1) * (ligne.prix_unitaire || 0))).toLocaleString() + '" readonly>'
        + '<button type="button" class="btn-remove-ligne" onclick="this.closest(\'.ligne-row\').remove();updateCommandeTotal()">x</button>';
    row.querySelector('.ligne-quantite').addEventListener('input', () => { updateLigneRow(row); updateCommandeTotal(); });
    row.querySelector('.ligne-prix').addEventListener('input', () => { updateLigneRow(row); updateCommandeTotal(); });
    container.appendChild(row);
}

function updateLigneRow(row){
    const qte = parseFloat(row.querySelector('.ligne-quantite')?.value) || 0;
    const prix = parseFloat(row.querySelector('.ligne-prix')?.value) || 0;
    const totalEl = row.querySelector('.ligne-total');
    if(totalEl) totalEl.value = (qte * prix).toLocaleString();
}

function getLignesFromContainer(containerId){
    const container = document.getElementById(containerId);
    if(!container) return [];
    const rows = container.querySelectorAll('.ligne-row');
    const lignes = [];
    rows.forEach(row => {
        const designation = row.querySelector('.ligne-designation')?.value?.trim() || '';
        const quantite = parseFloat(row.querySelector('.ligne-quantite')?.value) || 0;
        const prix_unitaire = parseFloat(row.querySelector('.ligne-prix')?.value) || 0;
        if(!designation && quantite === 0 && prix_unitaire === 0) return;
        lignes.push({
            designation: designation || 'Prestation',
            quantite: quantite || 1,
            prix_unitaire: prix_unitaire || 0,
            total: (quantite || 1) * (prix_unitaire || 0)
        });
    });
    return lignes;
}

function computeLignesSousTotal(lignes){
    return lignes.reduce((sum, l) => sum + (l.total || 0), 0);
}

function updateCommandeTotal(){
    const lignes = getLignesFromContainer('lignesContainer');
    const total = computeLignesSousTotal(lignes);
    const el = document.getElementById('lignesTotal');
    if(el) el.textContent = total.toLocaleString() + ' Ar';
    const hidden = document.getElementById('commandeMontant');
    if(hidden) hidden.value = total;
}

// ============================================================
// ===== RESSOURCES =====
// ============================================================
function addRessourceRow(nom, type, quantite, unite, cout){
    const container = document.getElementById('ressourcesContainer');
    if(!container) return;
    nom = nom || '';
    type = type || 'MATERIEL';
    quantite = quantite || 1;
    unite = unite || '';
    cout = cout || 0;

    const row = document.createElement('div');
    row.className = 'ressource-row';
    row.innerHTML = '<input type="text" class="form-control ressource-nom" placeholder="Nom" value="' + escapeHtml(nom) + '">'
        + '<select class="form-control ressource-type">'
        + '<option value="MATERIEL" ' + (type === 'MATERIEL' ? 'selected' : '') + '>Materiel</option>'
        + '<option value="INGREDIENT" ' + (type === 'INGREDIENT' ? 'selected' : '') + '>Ingredient</option>'
        + '</select>'
        + '<input type="number" class="form-control ressource-quantite" placeholder="Qte" value="' + quantite + '" step="0.01">'
        + '<input type="text" class="form-control ressource-unite" placeholder="Unite" value="' + escapeHtml(unite) + '">'
        + '<input type="number" class="form-control ressource-cout" placeholder="Cout" value="' + cout + '" step="0.01">'
        + '<button type="button" class="btn-remove" onclick="removeRessource(this)">x</button>';
    container.appendChild(row);
}

function removeRessource(btn){
    const row = btn.closest('.ressource-row');
    if(row) row.remove();
}

function getRessourcesData(){
    const rows = document.querySelectorAll('.ressource-row');
    const data = [];
    rows.forEach(row => {
        const nom = row.querySelector('.ressource-nom')?.value?.trim();
        if(!nom) return;
        data.push({
            nom: nom,
            type: row.querySelector('.ressource-type')?.value || 'MATERIEL',
            quantite: parseFloat(row.querySelector('.ressource-quantite')?.value) || 1,
            unite: row.querySelector('.ressource-unite')?.value || '',
            cout_unitaire: parseFloat(row.querySelector('.ressource-cout')?.value) || 0
        });
    });
    return data;
}

// ============================================================
// ===== EXPORT EXCEL =====
// ============================================================
function exportCommandesExcel(){
    if(typeof XLSX === 'undefined'){
        showToast('Bibliotheque Excel non chargee', 'error');
        return;
    }
    try{
        const headers = ['ID', 'Commande', 'Client', 'Type', 'Debut', 'Fin', 'Montant (Ar)', 'Acompte (Ar)', 'Statut'];
        const rows = [headers];
        commandesFiltered.forEach(p => {
            const client = clientsData.find(c => c.id === p.client_id);
            rows.push([
                p.id, p.nom || '', client ? client.nom : 'N/A', p.type || 'AUTRE',
                p.date ? new Date(p.date).toLocaleDateString('fr-FR') : '',
                p.date_fin ? new Date(p.date_fin).toLocaleDateString('fr-FR') : '',
                p.montant || 0, p.acompte || 0, p.statut || 'EN_COURS'
            ]);
        });
        const ws = XLSX.utils.aoa_to_sheet(rows);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'Commandes');
        XLSX.writeFile(wb, 'Commandes_' + new Date().toISOString().split('T')[0] + '.xlsx');
        showToast('Export Commandes reussi');
    }catch(err){
        console.error('Erreur export:', err);
        showToast('Erreur export: ' + err.message, 'error');
    }
}

// ============================================================
// ===== UTILITAIRES =====
// ============================================================
async function reloadCommandes(){
    try{
        commandesData = await getCommandes();
        ressourcesData = await getRessources();
        renderCommandes();
        updateCommandesBadge();
    }catch(e){ console.warn('Erreur reloadCommandes:', e); }
}

function updateCommandesBadge(){
    const badge = document.getElementById('commandesBadge');
    if(badge) badge.textContent = commandesData.length;
}

// ============================================================
// ===== EXPOSITION GLOBALE =====
// ============================================================
window.renderCommandes = renderCommandes;
window.filterCommandes = filterCommandes;
window.resetFiltersCommandes = resetFiltersCommandes;
window.openCommandeModal = openCommandeModal;
window.editCommande = editCommande;
window.saveCommande = saveCommande;
window.deleteCommandeItem = deleteCommandeItem;
window.showCommandeDetail = showCommandeDetail;
window.addLignePrestation = addLignePrestation;
window.updateLigneRow = updateLigneRow;
window.getLignesFromContainer = getLignesFromContainer;
window.computeLignesSousTotal = computeLignesSousTotal;
window.updateCommandeTotal = updateCommandeTotal;
window.addRessourceRow = addRessourceRow;
window.removeRessource = removeRessource;
window.getRessourcesData = getRessourcesData;
window.exportCommandesExcel = exportCommandesExcel;
window.reloadCommandes = reloadCommandes;
window.updateCommandesBadge = updateCommandesBadge;
window.toggleCommandeSelection = toggleCommandeSelection;
window.toggleSelectAllCommandes = toggleSelectAllCommandes;
window.clearSelectionCommandes = clearSelectionCommandes;
window.bulkDeleteCommandes = bulkDeleteCommandes;
window.bulkExportCommandes = bulkExportCommandes;

console.log('📦 page-commandes.js chargé (v3.0 — lecture seule employé)');
