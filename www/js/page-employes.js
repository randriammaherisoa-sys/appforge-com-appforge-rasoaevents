// ============================================================
// RASOA EVENTS - Module Employes (RH)
// Fichier : js/page-employes.js
// ============================================================

var employesData = [];
var employesFiltered = [];
var employesSearchQuery = '';
var employesPosteFilter = '';
var employesStatutFilter = '';
var _selectedEmployes = new Set();

// ============================================================
// ===== HELPERS =====
// ============================================================
function empFmt(v){
    if(typeof fmtMoney === 'function') return fmtMoney(v);
    return (parseFloat(v) || 0).toLocaleString('fr-FR') + ' Ar';
}
function empDate(v){
    if(!v) return '-';
    if(typeof formatDateBySettings === 'function') return formatDateBySettings(v);
    return new Date(v).toLocaleDateString('fr-FR');
}

function posteInfo(p){
    var map = {
        PATISSIER: { icon: '🧁', label: 'Patissier' },
        CUISINIER: { icon: '👨‍🍳', label: 'Cuisinier' },
        DECORATEUR: { icon: '🎨', label: 'Decorateur' },
        SERVEUR: { icon: '🍽️', label: 'Serveur' },
        LIVREUR: { icon: '🚚', label: 'Livreur' },
        COMMERCIAL: { icon: '💼', label: 'Commercial' },
        ADMIN: { icon: '🛡️', label: 'Admin' },
        AUTRE: { icon: '👤', label: 'Autre' }
    };
    return map[p] || map.AUTRE;
}

function statutEmpInfo(s){
    var map = {
        ACTIF: { cls: 'success', label: 'Actif' },
        CONGE: { cls: 'warning', label: 'En conge' },
        SUSPENDU: { cls: 'danger', label: 'Suspendu' },
        PARTI: { cls: 'info', label: 'Parti' }
    };
    return map[s] || { cls: 'info', label: s || '-' };
}

// ============================================================
// ===== INITIALISATION =====
// ============================================================
document.addEventListener('DOMContentLoaded', async function(){
    console.log('Page Employes - initialisation');

    var ok = await initPage('employes');
    if(!ok) return;

    var loader = document.getElementById('loader');
    if(loader) loader.classList.add('hidden');
    var app = document.getElementById('app');
    if(app) app.classList.add('active');

    await loadEmployesData();
    await loadAllData();
    populatePosteFilter();

    renderEmployes();
    updateEmployesStats();
    initBulkBarEmployes();

    console.log('Page Employes prete');
});

// ============================================================
// ===== CHARGEMENT EMPLOYES =====
// ============================================================
async function loadEmployesData(){
    if(typeof supabaseClient === 'undefined' || !supabaseClient){
        employesData = [];
        return;
    }
    try{
        var result = await supabaseClient
            .from('employes')
            .select('*')
            .order('nom', { ascending: true });
        if(result.error) throw result.error;
        employesData = result.data || [];
        console.log('Employes charges:', employesData.length);
    }catch(e){
        console.warn('Erreur loadEmployesData:', e);
        employesData = [];
    }
}

// ============================================================
// ===== BULK =====
// ============================================================
function initBulkBarEmployes(){
    if(document.getElementById('bulkBarEmployes')) return;
    var toolbar = document.querySelector('.table-toolbar');
    if(!toolbar) return;

    var bar = document.createElement('div');
    bar.id = 'bulkBarEmployes';
    bar.className = 'bulk-actions-bar';
    bar.innerHTML = '<div class="bulk-count">'
        + '<i class="bi bi-check2-square"></i>'
        + '<strong id="bulkCountEmployes">0</strong> selectionne(s)'
        + '</div>'
        + '<div class="bulk-actions">'
        + '<button class="bulk-btn danger" onclick="bulkDeleteEmployes()">'
        + '<i class="bi bi-trash3-fill"></i> Supprimer'
        + '</button>'
        + '<button class="bulk-btn export" onclick="bulkExportEmployes()">'
        + '<i class="bi bi-file-earmark-excel"></i> Exporter'
        + '</button>'
        + '<button class="bulk-btn" onclick="clearSelectionEmployes()">'
        + '<i class="bi bi-x-lg"></i> Annuler'
        + '</button>'
        + '</div>';
    toolbar.parentNode.insertBefore(bar, toolbar.nextSibling);
}

function toggleEmployeSelection(id){
    if(_selectedEmployes.has(id)) _selectedEmployes.delete(id);
    else _selectedEmployes.add(id);
    updateBulkBarEmployes();
    updateRowSelectionEmployes();
}

function toggleSelectAllEmployes(){
    var headerCheckbox = document.getElementById('bulkSelectAllEmployes');
    if(headerCheckbox && headerCheckbox.checked){
        employesFiltered.forEach(function(e){ _selectedEmployes.add(e.id); });
    } else {
        _selectedEmployes.clear();
    }
    updateBulkBarEmployes();
    updateRowSelectionEmployes();
}

function updateRowSelectionEmployes(){
    document.querySelectorAll('#employesContainer tr').forEach(function(tr){
        var cb = tr.querySelector('.bulk-checkbox');
        if(cb){
            var id = parseInt(cb.dataset.id);
            tr.classList.toggle('selected', _selectedEmployes.has(id));
        }
    });
}

function updateBulkBarEmployes(){
    var bar = document.getElementById('bulkBarEmployes');
    var countEl = document.getElementById('bulkCountEmployes');
    if(!bar || !countEl) return;
    if(_selectedEmployes.size > 0){
        bar.classList.add('show');
        countEl.textContent = _selectedEmployes.size;
    } else {
        bar.classList.remove('show');
    }
}

function clearSelectionEmployes(){
    _selectedEmployes.clear();
    var h = document.getElementById('bulkSelectAllEmployes');
    if(h) h.checked = false;
    updateBulkBarEmployes();
    updateRowSelectionEmployes();
}

async function bulkDeleteEmployes(){
    if(_selectedEmployes.size === 0) return;
    var count = _selectedEmployes.size;
    showConfirm('Supprimer ' + count + ' employe(s) ?\n\nCette action est irreversible.', 'Confirmation', async function(){
        var deleted = 0;
        for(var id of _selectedEmployes){
            try{
                await supabaseClient.from('employes').delete().eq('id', id);
                deleted++;
            }catch(e){ console.warn('Erreur suppression employe', id, e); }
        }
        showToast(deleted + ' employe(s) supprime(s)');
        clearSelectionEmployes();
        await reloadEmployes();
    });
}

function bulkExportEmployes(){
    if(_selectedEmployes.size === 0){
        showToast('Aucun employe selectionne', 'error');
        return;
    }
    if(typeof XLSX === 'undefined'){ showToast('Excel non charge', 'error'); return; }

    try{
        var selected = employesData.filter(function(e){ return _selectedEmployes.has(e.id); });
        var headers = ['Nom', 'Poste', 'Telephone', 'Email', 'Contrat', 'Salaire', 'Statut'];
        var rows = [headers];
        selected.forEach(function(e){
            rows.push([
                e.nom || '',
                posteInfo(e.poste).label,
                e.telephone || '',
                e.email || '',
                e.type_contrat || '',
                e.salaire_base || 0,
                e.statut || 'ACTIF'
            ]);
        });
        var ws = XLSX.utils.aoa_to_sheet(rows);
        var wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'Employes');
        XLSX.writeFile(wb, 'Employes_selection_' + new Date().toISOString().split('T')[0] + '.xlsx');
        showToast('Export reussi');
    }catch(e){
        showToast('Erreur export: ' + e.message, 'error');
    }
}

// ============================================================
// ===== TABLEAU =====
// ============================================================
function renderEmployes(){
    var container = document.getElementById('employesContainer');
    var countEl = document.getElementById('employesCount');
    if(!container) return;

    employesFiltered = filterEmployesList(employesData);
    if(countEl) countEl.textContent = employesFiltered.length;

    setTimeout(function(){
        var headerCb = document.getElementById('bulkSelectAllEmployes');
        if(headerCb){
            headerCb.checked = employesFiltered.length > 0 && employesFiltered.every(function(e){ return _selectedEmployes.has(e.id); });
        }
    }, 50);

    if(employesFiltered.length === 0){
        var message = (employesSearchQuery || employesPosteFilter || employesStatutFilter)
            ? 'Aucun employe ne correspond aux filtres'
            : 'Aucun employe - cliquez sur "Nouveau" pour ajouter';
        container.innerHTML = '<tr><td colspan="8" class="text-center text-faint" style="padding:24px;">'
            + '<i class="bi bi-people-fill" style="font-size:28px;display:block;margin-bottom:8px;opacity:0.3;"></i>'
            + '<span>' + message + '</span>'
            + '</td></tr>';
        return;
    }

    var html = '';
    employesFiltered.forEach(function(e){
        var poste = posteInfo(e.poste);
        var statut = statutEmpInfo(e.statut);
        var isSelected = _selectedEmployes.has(e.id);

        html += '<tr class="' + (isSelected ? 'selected' : '') + '" onclick="showEmployeDetail(' + e.id + ')">'
            + '<td class="bulk-check-cell" onclick="event.stopPropagation();">'
            + '<input type="checkbox" class="bulk-checkbox" data-id="' + e.id + '"'
            + (isSelected ? ' checked' : '')
            + ' onchange="toggleEmployeSelection(' + e.id + ')">'
            + '</td>'
            + '<td data-label="Nom"><strong style="color:var(--text);">' + escapeHtml(e.nom || '') + '</strong></td>'
            + '<td data-label="Poste"><span style="font-size:12px;">' + poste.icon + ' ' + poste.label + '</span></td>'
            + '<td data-label="Telephone"><span class="badge-esm info">' + escapeHtml(e.telephone || '-') + '</span></td>'
            + '<td data-label="Contrat">' + escapeHtml(e.type_contrat || 'CDI') + '</td>'
            + '<td data-label="Salaire" class="amount-cell" style="color:var(--gold);">' + empFmt(e.salaire_base || 0) + '</td>'
            + '<td data-label="Statut"><span class="badge-esm ' + statut.cls + '">' + statut.label + '</span></td>'
            + '<td data-label="Actions">'
            + '<div class="actions-cell">'
            + '<button class="btn-card-details compact" onclick="event.stopPropagation();showEmployeDetail(' + e.id + ')" title="Voir"><i class="bi bi-eye"></i></button>'
            + '<button class="btn-card-details compact" onclick="event.stopPropagation();editEmploye(' + e.id + ')" title="Modifier"><i class="bi bi-pencil-fill"></i></button>'
            + '<button class="btn-card-details compact" onclick="event.stopPropagation();deleteEmployeItem(' + e.id + ')" title="Supprimer" style="color:var(--danger);border-color:rgba(239,68,68,0.3);"><i class="bi bi-trash-fill"></i></button>'
            + '</div>'
            + '</td>'
            + '</tr>';
    });
    container.innerHTML = html;
}

// ============================================================
// ===== FILTRES =====
// ============================================================
function filterEmployesList(data){
    if(!Array.isArray(data)) return [];
    var result = data;

    if(employesPosteFilter){
        result = result.filter(function(e){ return (e.poste || '') === employesPosteFilter; });
    }
    if(employesStatutFilter){
        result = result.filter(function(e){ return (e.statut || 'ACTIF') === employesStatutFilter; });
    }
    if(employesSearchQuery){
        var q = employesSearchQuery.toLowerCase();
        result = result.filter(function(e){
            return (e.nom || '').toLowerCase().includes(q)
                || (e.telephone || '').toLowerCase().includes(q)
                || (e.email || '').toLowerCase().includes(q)
                || (e.poste || '').toLowerCase().includes(q);
        });
    }
    return result;
}

function filterEmployes(){
    var input = document.getElementById('employesSearch');
    var poste = document.getElementById('employesPosteFilter');
    var statut = document.getElementById('employesStatutFilter');
    if(input) employesSearchQuery = (input.value || '').trim();
    if(poste) employesPosteFilter = poste.value;
    if(statut) employesStatutFilter = statut.value;
    renderEmployes();
}

function resetFiltersEmployes(){
    ['employesSearch','employesPosteFilter','employesStatutFilter'].forEach(function(id){
        var el = document.getElementById(id);
        if(el) el.value = '';
    });
    employesSearchQuery = '';
    employesPosteFilter = '';
    employesStatutFilter = '';
    clearSelectionEmployes();
    renderEmployes();
}

function populatePosteFilter(){
    // Deja dans le HTML, rien a faire
}

// ============================================================
// ===== STATS =====
// ============================================================
function updateEmployesStats(){
    var all = employesData || [];
    var total = all.length;
    var actifs = all.filter(function(e){ return (e.statut || 'ACTIF') === 'ACTIF'; }).length;
    var conges = all.filter(function(e){ return e.statut === 'CONGE'; }).length;
    var masse = all.filter(function(e){ return (e.statut || 'ACTIF') === 'ACTIF'; })
        .reduce(function(s, e){ return s + (parseFloat(e.salaire_base) || 0); }, 0);

    var el1 = document.getElementById('empTotal'); if(el1) el1.textContent = total;
    var el2 = document.getElementById('empActifs'); if(el2) el2.textContent = actifs;
    var el3 = document.getElementById('empConges'); if(el3) el3.textContent = conges;
    var el4 = document.getElementById('empMasse'); if(el4) el4.textContent = empFmt(masse);
}

// ============================================================
// ===== MODAL =====
// ============================================================
function openEmployeModal(employe){
    document.getElementById('employeModalTitle').textContent = employe ? 'Modifier l\'employe' : 'Nouvel employe';
    document.getElementById('employeEditId').value = employe ? employe.id : '';
    document.getElementById('employeNom').value = employe?.nom || '';
    document.getElementById('employePoste').value = employe?.poste || 'PATISSIER';
    document.getElementById('employeTelephone').value = employe?.telephone || '';
    document.getElementById('employeEmail').value = employe?.email || '';
    document.getElementById('employeTypeContrat').value = employe?.type_contrat || 'CDI';
    document.getElementById('employeStatut').value = employe?.statut || 'ACTIF';
    document.getElementById('employeDateEmbauche').value = employe?.date_embauche || '';
    document.getElementById('employeDateFin').value = employe?.date_fin_contrat || '';
    document.getElementById('employeSalaire').value = employe?.salaire_base || 0;
    document.getElementById('employeTauxHoraire').value = employe?.taux_horaire || 0;
    document.getElementById('employeAdresse').value = employe?.adresse || '';
    document.getElementById('employeVille').value = employe?.ville || 'Antananarivo';
    document.getElementById('employeDateNaissance').value = employe?.date_naissance || '';
    document.getElementById('employeCin').value = employe?.numero_cin || '';
    document.getElementById('employeCnaps').value = employe?.numero_cnaps || '';
    document.getElementById('employeBanque').value = employe?.banque || '';
    document.getElementById('employeCompte').value = employe?.numero_compte || '';
    document.getElementById('employeUrgenceContact').value = employe?.urgence_contact || '';
    document.getElementById('employeUrgenceTel').value = employe?.urgence_telephone || '';
    document.getElementById('employeNotes').value = employe?.notes || '';
    openModal('employeModal');
}

function editEmploye(id){
    var e = employesData.find(function(x){ return x.id === id; });
    if(e) openEmployeModal(e);
    else showToast('Employe introuvable', 'error');
}

// ============================================================
// ===== SAUVEGARDE =====
// ============================================================
async function saveEmploye(e){
    e.preventDefault();
    var id = document.getElementById('employeEditId').value;

    var data = {
        nom: document.getElementById('employeNom').value.trim(),
        poste: document.getElementById('employePoste').value,
        telephone: document.getElementById('employeTelephone').value.trim() || null,
        email: document.getElementById('employeEmail').value.trim() || null,
        type_contrat: document.getElementById('employeTypeContrat').value,
        statut: document.getElementById('employeStatut').value,
        date_embauche: document.getElementById('employeDateEmbauche').value || null,
        date_fin_contrat: document.getElementById('employeDateFin').value || null,
        salaire_base: parseFloat(document.getElementById('employeSalaire').value) || 0,
        taux_horaire: parseFloat(document.getElementById('employeTauxHoraire').value) || 0,
        adresse: document.getElementById('employeAdresse').value.trim() || null,
        ville: document.getElementById('employeVille').value.trim() || 'Antananarivo',
        date_naissance: document.getElementById('employeDateNaissance').value || null,
        numero_cin: document.getElementById('employeCin').value.trim() || null,
        numero_cnaps: document.getElementById('employeCnaps').value.trim() || null,
        banque: document.getElementById('employeBanque').value.trim() || null,
        numero_compte: document.getElementById('employeCompte').value.trim() || null,
        urgence_contact: document.getElementById('employeUrgenceContact').value.trim() || null,
        urgence_telephone: document.getElementById('employeUrgenceTel').value.trim() || null,
        notes: document.getElementById('employeNotes').value.trim() || null,
        updated_at: new Date().toISOString()
    };

    if(!data.nom){ showToast('Le nom est obligatoire', 'error'); return; }

    var submitBtn = e.target.querySelector('button[type="submit"]');
    var originalText = submitBtn.innerHTML;
    submitBtn.disabled = true;
    submitBtn.innerHTML = '<span class="spinner"></span> Enregistrement...';

    try{
        if(id){
            var r1 = await supabaseClient.from('employes').update(data).eq('id', parseInt(id));
            if(r1.error) throw r1.error;
            showToast('Employe modifie')
            // 🔄 Refresh badges
            if (window.Badges) window.Badges.refresh();;
        } else {
            var r2 = await supabaseClient.from('employes').insert([data]);
            if(r2.error) throw r2.error;
            showToast('Employe cree')
            // 🔄 Refresh badges
            if (window.Badges) window.Badges.refresh();;
        }
        closeModal('employeModal');
        await reloadEmployes();
    }catch(err){
        console.error('Erreur saveEmploye:', err);
        showToast('Erreur: ' + err.message, 'error');
    } finally {
        submitBtn.disabled = false;
        submitBtn.innerHTML = originalText;
    }
}

// ============================================================
// ===== SUPPRESSION =====
// ============================================================
async function deleteEmployeItem(id){
    var e = employesData.find(function(x){ return x.id === id; });
    if(!e){ showToast('Employe introuvable', 'error'); return; }

    showConfirm('Supprimer l\'employe "' + e.nom + '" ?\n\nCette action est irreversible.', 'Confirmation', async function(){
        try{
            var r = await supabaseClient.from('employes').delete().eq('id', id);
            if(r.error) throw r.error;
            showToast('Employe supprime')
            // 🔄 Refresh badges
            if (window.Badges) window.Badges.refresh();;
            await reloadEmployes();
        }catch(err){
            showToast('Erreur: ' + err.message, 'error');
        }
    });
}

// ============================================================
// ===== DETAIL =====
// ============================================================
function showEmployeDetail(id){
    var e = employesData.find(function(x){ return x.id === id; });
    if(!e){ showToast('Employe introuvable', 'error'); return; }

    var poste = posteInfo(e.poste);
    var statut = statutEmpInfo(e.statut);

    document.getElementById('detailEmployeModalType').textContent = 'Fiche employe';

    var html = '<div style="display:flex;align-items:center;gap:14px;padding:16px;background:linear-gradient(135deg,rgba(139,92,246,0.1),rgba(236,72,153,0.05));border-radius:14px;margin-bottom:14px;border:1px solid var(--border-glass);">'
        + '<div style="width:60px;height:60px;border-radius:50%;background:linear-gradient(135deg,var(--primary),var(--secondary));display:flex;align-items:center;justify-content:center;color:#fff;font-weight:800;font-size:24px;flex-shrink:0;">'
        + (e.nom || 'U').charAt(0).toUpperCase()
        + '</div>'
        + '<div style="min-width:0;flex:1;">'
        + '<div style="font-weight:700;color:var(--text);font-size:16px;margin-bottom:2px;">' + escapeHtml(e.nom || '') + '</div>'
        + '<div style="font-size:12px;color:var(--text-dim);">' + poste.icon + ' ' + poste.label + '</div>'
        + '<div style="margin-top:6px;"><span class="badge-esm ' + statut.cls + '">' + statut.label + '</span></div>'
        + '</div>'
        + '</div>';

    html += '<div class="detail-row"><span class="label">Telephone</span><span class="value">' + escapeHtml(e.telephone || '-') + '</span></div>';
    if(e.email) html += '<div class="detail-row"><span class="label">Email</span><span class="value">' + escapeHtml(e.email) + '</span></div>';
    html += '<div class="detail-row"><span class="label">Type de contrat</span><span class="value">' + escapeHtml(e.type_contrat || 'CDI') + '</span></div>';
    if(e.date_embauche) html += '<div class="detail-row"><span class="label">Date d\'embauche</span><span class="value">' + empDate(e.date_embauche) + '</span></div>';
    if(e.date_fin_contrat) html += '<div class="detail-row"><span class="label">Fin de contrat</span><span class="value">' + empDate(e.date_fin_contrat) + '</span></div>';
    html += '<div class="detail-row"><span class="label">Salaire de base</span><span class="value" style="font-family:var(--font-number);color:var(--gold);">' + empFmt(e.salaire_base || 0) + '</span></div>';
    if(e.taux_horaire) html += '<div class="detail-row"><span class="label">Taux horaire</span><span class="value" style="font-family:var(--font-number);">' + empFmt(e.taux_horaire) + '</span></div>';
    if(e.adresse) html += '<div class="detail-row"><span class="label">Adresse</span><span class="value">' + escapeHtml(e.adresse) + '</span></div>';
    if(e.ville) html += '<div class="detail-row"><span class="label">Ville</span><span class="value">' + escapeHtml(e.ville) + '</span></div>';
    if(e.date_naissance) html += '<div class="detail-row"><span class="label">Date de naissance</span><span class="value">' + empDate(e.date_naissance) + '</span></div>';
    if(e.numero_cin) html += '<div class="detail-row"><span class="label">CIN</span><span class="value">' + escapeHtml(e.numero_cin) + '</span></div>';
    if(e.numero_cnaps) html += '<div class="detail-row"><span class="label">CNAPS</span><span class="value">' + escapeHtml(e.numero_cnaps) + '</span></div>';
    if(e.banque) html += '<div class="detail-row"><span class="label">Banque</span><span class="value">' + escapeHtml(e.banque) + '</span></div>';
    if(e.numero_compte) html += '<div class="detail-row"><span class="label">Compte bancaire</span><span class="value">' + escapeHtml(e.numero_compte) + '</span></div>';
    if(e.urgence_contact) html += '<div class="detail-row"><span class="label">Contact urgence</span><span class="value">' + escapeHtml(e.urgence_contact) + ' - ' + escapeHtml(e.urgence_telephone || '') + '</span></div>';
    if(e.notes) html += '<div class="detail-row"><span class="label">Notes</span><span class="value" style="white-space:pre-wrap;">' + escapeHtml(e.notes) + '</span></div>';

    document.getElementById('detailEmployeModalBody').innerHTML = html;
    document.getElementById('detailEmployeModalActions').innerHTML =
        '<button class="btn-pdf" onclick="printFicheEmployePDF(' + id + ')"><i class="bi bi-file-earmark-pdf"></i> Fiche PDF</button>'
        + '<button class="btn-esm" onclick="closeModal(\'detailEmployeModal\');editEmploye(' + id + ')"><i class="bi bi-pencil-fill"></i> Modifier</button>'
        + '<button class="btn-ghost" onclick="closeModal(\'detailEmployeModal\')"><i class="bi bi-arrow-left"></i> Retour</button>';
    openModal('detailEmployeModal');
}

// ============================================================
// ===== PDF FICHE EMPLOYE =====
// ============================================================
function printFicheEmployePDF(id){
    var e = employesData.find(function(x){ return x.id === id; });
    if(!e){ showToast('Employe introuvable', 'error'); return; }

    var poste = posteInfo(e.poste);
    var statut = statutEmpInfo(e.statut);
    var today = new Date().toLocaleDateString('fr-FR');

    var html = '<!DOCTYPE html><html><head><meta charset="UTF-8"><title>Fiche employe - ' + escapeHtml(e.nom || '') + '</title>'
        + '<link href="https://fonts.googleapis.com/css2?family=Montserrat:wght@400;700;900&family=Anton&display=swap" rel="stylesheet">'
        + '<style>'
        + 'body{font-family:Montserrat,sans-serif;padding:30px;color:#0a0810;max-width:800px;margin:0 auto;}'
        + '.header{text-align:center;border-bottom:4px double #C9A24F;padding-bottom:16px;margin-bottom:24px;}'
        + '.header h1{font-size:24px;font-weight:900;letter-spacing:3px;color:#1a1030;margin-bottom:4px;}'
        + '.header .sub{font-size:10px;color:#8f8896;letter-spacing:2px;}'
        + '.photo{width:100px;height:100px;border-radius:50%;background:linear-gradient(135deg,#6C2BD9,#EC4899);color:#fff;display:flex;align-items:center;justify-content:center;font-size:36px;font-weight:900;margin:0 auto 16px;}'
        + '.info{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin:20px 0;}'
        + '.info-item{padding:10px 14px;background:#fbf8f2;border-left:4px solid #C9A24F;border-radius:6px;}'
        + '.info-item .lbl{font-size:9px;text-transform:uppercase;letter-spacing:1.5px;color:#8f8896;font-weight:800;}'
        + '.info-item .val{font-size:13px;color:#0a0810;margin-top:3px;font-weight:600;}'
        + 'h2{font-size:14px;font-weight:900;text-transform:uppercase;letter-spacing:2px;margin:24px 0 12px;padding-bottom:6px;border-bottom:2px solid #C9A24F;color:#1a1030;}'
        + '.footer{margin-top:30px;padding-top:14px;border-top:2px solid #C9A24F;text-align:center;font-size:10px;color:#8f8896;}'
        + '@media print{body{padding:0;}.no-print{display:none;}}'
        + '</style></head><body>'
        + '<div class="header"><h1>FICHE EMPLOYE</h1><div class="sub">RASOA EVENTS - ' + today + '</div></div>'
        + '<div class="photo">' + (e.nom || 'U').charAt(0).toUpperCase() + '</div>'
        + '<div class="info">'
        + '<div class="info-item"><div class="lbl">Nom complet</div><div class="val">' + escapeHtml(e.nom || '-') + '</div></div>'
        + '<div class="info-item"><div class="lbl">Poste</div><div class="val">' + poste.label + '</div></div>'
        + '<div class="info-item"><div class="lbl">Statut</div><div class="val">' + statut.label + '</div></div>'
        + '<div class="info-item"><div class="lbl">Contrat</div><div class="val">' + escapeHtml(e.type_contrat || 'CDI') + '</div></div>'
        + '<div class="info-item"><div class="lbl">Telephone</div><div class="val">' + escapeHtml(e.telephone || '-') + '</div></div>'
        + '<div class="info-item"><div class="lbl">Email</div><div class="val">' + escapeHtml(e.email || '-') + '</div></div>'
        + '<div class="info-item"><div class="lbl">Salaire de base</div><div class="val">' + empFmt(e.salaire_base || 0) + '</div></div>'
        + '<div class="info-item"><div class="lbl">Date embauche</div><div class="val">' + empDate(e.date_embauche) + '</div></div>'
        + '</div>'
        + (e.adresse ? '<h2>Adresse</h2><div style="padding:12px 16px;background:#fbf8f2;border-radius:6px;font-size:12px;">' + escapeHtml(e.adresse) + (e.ville ? ', ' + escapeHtml(e.ville) : '') + '</div>' : '')
        + ((e.numero_cin || e.numero_cnaps || e.banque) ? '<h2>Informations administratives</h2><div class="info">'
            + (e.numero_cin ? '<div class="info-item"><div class="lbl">CIN</div><div class="val">' + escapeHtml(e.numero_cin) + '</div></div>' : '')
            + (e.numero_cnaps ? '<div class="info-item"><div class="lbl">CNAPS</div><div class="val">' + escapeHtml(e.numero_cnaps) + '</div></div>' : '')
            + (e.banque ? '<div class="info-item"><div class="lbl">Banque</div><div class="val">' + escapeHtml(e.banque) + '</div></div>' : '')
            + (e.numero_compte ? '<div class="info-item"><div class="lbl">Compte</div><div class="val">' + escapeHtml(e.numero_compte) + '</div></div>' : '')
            + '</div>' : '')
        + (e.urgence_contact ? '<h2>Contact d\'urgence</h2><div class="info"><div class="info-item"><div class="lbl">Nom</div><div class="val">' + escapeHtml(e.urgence_contact) + '</div></div><div class="info-item"><div class="lbl">Telephone</div><div class="val">' + escapeHtml(e.urgence_telephone || '-') + '</div></div></div>' : '')
        + (e.notes ? '<h2>Notes</h2><div style="padding:12px 16px;background:#fbf8f2;border-left:3px solid #C9A24F;border-radius:6px;font-size:12px;line-height:1.6;">' + escapeHtml(e.notes) + '</div>' : '')
        + '<div class="footer">Document genere le ' + today + ' - RASOA EVENTS</div>'
        + '<div class="no-print" style="text-align:center;margin-top:20px;">'
        + '<button onclick="window.print()" style="padding:10px 24px;background:#1a1030;color:#fff;border:none;border-radius:8px;font-weight:700;cursor:pointer;font-family:Montserrat,sans-serif;">🖨️ Imprimer</button>'
        + '</div>'
        + '</body></html>';

    var w = window.open('', '_blank');
    if(!w){ showToast('Popup bloquee', 'error'); return; }
    w.document.open();
    w.document.write(html);
    w.document.close();
    showToast('Fiche employe ouverte');
}

// ============================================================
// ===== EXPORT EXCEL =====
// ============================================================
function exportEmployesExcel(){
    if(typeof XLSX === 'undefined'){ showToast('Excel non charge', 'error'); return; }
    try{
        var headers = ['ID', 'Nom', 'Poste', 'Telephone', 'Email', 'Contrat', 'Statut', 'Salaire base', 'Date embauche', 'Ville', 'CIN', 'CNAPS'];
        var rows = [headers];
        employesFiltered.forEach(function(e){
            rows.push([
                e.id,
                e.nom || '',
                posteInfo(e.poste).label,
                e.telephone || '',
                e.email || '',
                e.type_contrat || 'CDI',
                e.statut || 'ACTIF',
                e.salaire_base || 0,
                empDate(e.date_embauche),
                e.ville || '',
                e.numero_cin || '',
                e.numero_cnaps || ''
            ]);
        });
        var ws = XLSX.utils.aoa_to_sheet(rows);
        var wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'Employes');
        XLSX.writeFile(wb, 'Employes_' + new Date().toISOString().split('T')[0] + '.xlsx');
        showToast('Export reussi');
    }catch(err){ showToast('Erreur: ' + err.message, 'error'); }
}

// ============================================================
// ===== UTILITAIRES =====
// ============================================================
async function reloadEmployes(){
    await loadEmployesData();
    renderEmployes();
    updateEmployesStats();
}

// ============================================================
// ===== EXPOSITION =====
// ============================================================
window.renderEmployes = renderEmployes;
window.filterEmployes = filterEmployes;
window.resetFiltersEmployes = resetFiltersEmployes;
window.openEmployeModal = openEmployeModal;
window.editEmploye = editEmploye;
window.saveEmploye = saveEmploye;
window.deleteEmployeItem = deleteEmployeItem;
window.showEmployeDetail = showEmployeDetail;
window.exportEmployesExcel = exportEmployesExcel;
window.reloadEmployes = reloadEmployes;
window.updateEmployesStats = updateEmployesStats;
window.toggleEmployeSelection = toggleEmployeSelection;
window.toggleSelectAllEmployes = toggleSelectAllEmployes;
window.clearSelectionEmployes = clearSelectionEmployes;
window.bulkDeleteEmployes = bulkDeleteEmployes;
window.bulkExportEmployes = bulkExportEmployes;
window.printFicheEmployePDF = printFicheEmployePDF;

console.log('page-employes.js charge');
