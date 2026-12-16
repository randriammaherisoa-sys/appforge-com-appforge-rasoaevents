// ============================================================
// RASOA EVENTS — Page Recettes
// Fichier : js/page-recettes.js
// ============================================================

let recettesFiltered = [];
let recettesSearchQuery = '';
let recettesCategorieFilter = '';

// ============================================================
// ===== HELPERS =====
// ============================================================
function rFmt(v){ return (typeof fmtMoney === 'function') ? fmtMoney(v) : (parseFloat(v)||0).toLocaleString('fr-FR') + ' Ar'; }
function rDate(v){ return (typeof formatDateBySettings === 'function') ? formatDateBySettings(v) : (v ? new Date(v).toLocaleDateString('fr-FR') : '—'); }
function rEscape(s){ return (typeof escapeHtml === 'function') ? escapeHtml(s) : String(s || ''); }

function catInfo(cat){
    const map = {
        ENTREE: { icon: '🥗', label: 'Entrée', cls: 'success' },
        PLAT: { icon: '🍽️', label: 'Plat', cls: 'warning' },
        DESSERT: { icon: '🍰', label: 'Dessert', cls: 'info' },
        PATISSERIE: { icon: '🧁', label: 'Pâtisserie', cls: 'info' },
        BOISSON: { icon: '🍹', label: 'Boisson', cls: 'success' },
        COCKTAIL: { icon: '🍸', label: 'Cocktail', cls: 'warning' },
        AUTRE: { icon: '🎯', label: 'Autre', cls: 'info' }
    };
    return map[cat] || map.AUTRE;
}

function diffInfo(d){
    return ({ facile: { icon: '🟢', label: 'Facile', cls: 'success' },
              moyen: { icon: '🟠', label: 'Moyen', cls: 'warning' },
              difficile: { icon: '🔴', label: 'Difficile', cls: 'danger' } })[d] || { icon: '🟢', label: 'Facile', cls: 'success' };
}

// ============================================================
// ===== INITIALISATION =====
// ============================================================
document.addEventListener('DOMContentLoaded', async () => {
    console.log('📖 Page Recettes — initialisation');

    const ok = await initPage('recettes');
    if(!ok) return;

    const loader = document.getElementById('loader');
    if(loader) loader.classList.add('hidden');
    const app = document.getElementById('app');
    if(app) app.classList.add('active');

    await loadAllData();
    renderRecettes();
    updateRecettesStats();
    updateRecettesBadge();

    console.log('✅ Page Recettes prête');
});

// ============================================================
// ===== STATS =====
// ============================================================
function updateRecettesStats(){
    const all = recettesData || [];
    const total = all.length;

    const coutTotal = all.reduce((s, r) => s + (parseFloat(r.cout_revient) || 0), 0);
    const coutMoyen = total > 0 ? Math.round(coutTotal / total) : 0;

    const tempsTotal = all.reduce((s, r) => s + (parseInt(r.temps) || 0), 0);
    const tempsMoyen = total > 0 ? Math.round(tempsTotal / total) : 0;

    const cats = new Set(all.map(r => r.categorie || 'AUTRE'));

    const el1 = document.getElementById('recStatsTotal'); if(el1) el1.textContent = total;
    const el2 = document.getElementById('recStatsCout'); if(el2) el2.textContent = rFmt(coutMoyen);
    const el3 = document.getElementById('recStatsTemps'); if(el3) el3.textContent = tempsMoyen + ' min';
    const el4 = document.getElementById('recStatsCat'); if(el4) el4.textContent = cats.size;
}

// ============================================================
// ===== GRILLE DE RECETTES =====
// ============================================================
function renderRecettes(){
    const container = document.getElementById('recettesContainer');
    const countEl = document.getElementById('recettesCount');
    if(!container) return;

    recettesFiltered = filterRecettesList(recettesData);
    if(countEl) countEl.textContent = recettesFiltered.length;

    if(recettesFiltered.length === 0){
        const msg = (recettesSearchQuery || recettesCategorieFilter)
            ? 'Aucune recette ne correspond aux filtres'
            : 'Aucune recette — cliquez sur "Nouvelle" pour commencer';
        container.innerHTML = '<div class="empty-premium" style="grid-column:1/-1;">'
            + '<div class="empty-icn"><i class="bi bi-journal-bookmark"></i></div>'
            + '<div class="empty-title">Rien à afficher</div>'
            + '<div class="empty-sub">' + msg + '</div>'
            + '</div>';
        return;
    }

    let html = '';
    recettesFiltered.forEach(r => {
        const cat = catInfo(r.categorie);
        const diff = diffInfo(r.difficulte);
        const ingredients = Array.isArray(r.ingredients) ? r.ingredients : [];
        const etapes = Array.isArray(r.etapes) ? r.etapes : [];

        html += '<div class="recette-card" onclick="showRecetteDetail(' + r.id + ')">'
            + '<div class="rc-header">'
                + '<div class="rc-cat-icon">' + cat.icon + '</div>'
                + '<div class="rc-cat-label">' + cat.label + '</div>'
                + '<span class="badge-esm ' + diff.cls + '" style="margin-left:auto;">' + diff.icon + ' ' + diff.label + '</span>'
            + '</div>'
            + '<div class="rc-title">' + rEscape(r.nom) + '</div>'
            + (r.description ? '<div class="rc-desc">' + rEscape(r.description.substring(0, 80)) + (r.description.length > 80 ? '…' : '') + '</div>' : '')
            + '<div class="rc-meta">'
                + '<span title="Parts"><i class="bi bi-people-fill"></i> ' + (r.parts || 0) + ' parts</span>'
                + '<span title="Temps"><i class="bi bi-clock-fill"></i> ' + (r.temps || 0) + ' min</span>'
                + '<span title="Coût"><i class="bi bi-cash-coin"></i> ' + rFmt(r.cout_revient || 0) + '</span>'
            + '</div>'
            + '<div class="rc-ingredients-count">'
                + '<i class="bi bi-basket-fill"></i> ' + ingredients.length + ' ingrédient(s)'
                + ' · <i class="bi bi-list-ol"></i> ' + etapes.length + ' étape(s)'
            + '</div>'
            + '<div class="rc-actions" onclick="event.stopPropagation()">'
                + '<button class="btn-pdf compact icon-only" onclick="printRecettePDF(' + r.id + ')" title="Imprimer"><i class="bi bi-file-earmark-pdf-fill"></i></button>'
                + '<button class="btn-card-details compact icon-only" onclick="editRecette(' + r.id + ')" title="Modifier"><i class="bi bi-pencil-fill"></i></button>'
                + '<button class="btn-card-details compact icon-only" onclick="deleteRecetteItem(' + r.id + ')" title="Supprimer" style="color:var(--danger);border-color:rgba(239,68,68,0.3);"><i class="bi bi-trash-fill"></i></button>'
            + '</div>'
            + '</div>';
    });
    container.innerHTML = html;
}

// ============================================================
// ===== FILTRES =====
// ============================================================
function filterRecettesList(data){
    if(!Array.isArray(data)) return [];
    let result = data;

    if(recettesCategorieFilter){
        result = result.filter(r => (r.categorie || 'AUTRE') === recettesCategorieFilter);
    }
    if(recettesSearchQuery){
        const q = recettesSearchQuery.toLowerCase();
        result = result.filter(r => {
            const nom = (r.nom || '').toLowerCase();
            const desc = (r.description || '').toLowerCase();
            const ing = (Array.isArray(r.ingredients) ? r.ingredients.join(' ') : '').toLowerCase();
            const notes = (r.notes || '').toLowerCase();
            return nom.includes(q) || desc.includes(q) || ing.includes(q) || notes.includes(q);
        });
    }
    return result;
}

function filterRecettes(){
    const input = document.getElementById('recettesSearch');
    const select = document.getElementById('recettesCategorieFilter');
    if(input) recettesSearchQuery = (input.value || '').trim();
    if(select) recettesCategorieFilter = select.value;
    renderRecettes();
}

function resetFiltersRecettes(){
    const input = document.getElementById('recettesSearch');
    const select = document.getElementById('recettesCategorieFilter');
    if(input) input.value = '';
    if(select) select.value = '';
    recettesSearchQuery = '';
    recettesCategorieFilter = '';
    renderRecettes();
}

// ============================================================
// ===== MODAL CRÉATION / ÉDITION =====
// ============================================================
function openRecetteModal(recette){
    document.getElementById('recetteModalTitle').textContent = recette ? 'Modifier la recette' : 'Nouvelle recette';
    document.getElementById('recetteEditId').value = recette ? recette.id : '';
    document.getElementById('recetteNom').value = recette?.nom || '';
    document.getElementById('recetteCategorie').value = recette?.categorie || 'DESSERT';
    document.getElementById('recetteParts').value = recette?.parts || 10;
    document.getElementById('recetteTemps').value = recette?.temps || 60;
    document.getElementById('recetteCout').value = recette?.cout_revient || 0;
    document.getElementById('recetteDifficulte').value = recette?.difficulte || 'facile';
    document.getElementById('recetteDescription').value = recette?.description || '';
    document.getElementById('recetteNotes').value = recette?.notes || '';

    // Remplir ingrédients
    const ingContainer = document.getElementById('ingredientsContainer');
    ingContainer.innerHTML = '';
    const ings = Array.isArray(recette?.ingredients) ? recette.ingredients : [];
    if(ings.length === 0){
        addIngredientRow();
    } else {
        ings.forEach(i => addIngredientRow(i));
    }

    // Remplir étapes
    const etContainer = document.getElementById('etapesContainer');
    etContainer.innerHTML = '';
    const ets = Array.isArray(recette?.etapes) ? recette.etapes : [];
    if(ets.length === 0){
        addEtapeRow();
    } else {
        ets.forEach(e => addEtapeRow(e));
    }

    openModal('recetteModal');
}

function editRecette(id){
    const r = recettesData.find(x => x.id === id);
    if(r) openRecetteModal(r);
    else showToast('❌ Recette introuvable', 'error');
}

// ============================================================
// ===== INGRÉDIENTS DYNAMIQUES =====
// ============================================================
function addIngredientRow(value){
    const container = document.getElementById('ingredientsContainer');
    const div = document.createElement('div');
    div.className = 'dynamic-row';
    div.innerHTML =
        '<span class="dr-bullet">•</span>'
        + '<input type="text" class="dr-input ingredient-input" placeholder="Ex: Farine 500g" value="' + rEscape(value || '') + '">'
        + '<button type="button" class="dr-remove" onclick="this.parentElement.remove()"><i class="bi bi-x-lg"></i></button>';
    container.appendChild(div);
    // Focus sur le nouveau champ
    setTimeout(() => div.querySelector('input')?.focus(), 50);
}

// ============================================================
// ===== ÉTAPES DYNAMIQUES =====
// ============================================================
function addEtapeRow(value){
    const container = document.getElementById('etapesContainer');
    const index = container.children.length + 1;
    const div = document.createElement('div');
    div.className = 'dynamic-row etape-row';
    div.innerHTML =
        '<span class="dr-num">' + index + '</span>'
        + '<input type="text" class="dr-input etape-input" placeholder="Décrivez cette étape..." value="' + rEscape(value || '') + '">'
        + '<button type="button" class="dr-remove" onclick="this.parentElement.remove();renumberEtapes()"><i class="bi bi-x-lg"></i></button>';
    container.appendChild(div);
    setTimeout(() => div.querySelector('input')?.focus(), 50);
}

function renumberEtapes(){
    document.querySelectorAll('.etape-row').forEach((row, i) => {
        const num = row.querySelector('.dr-num');
        if(num) num.textContent = i + 1;
    });
}

// ============================================================
// ===== SAUVEGARDE =====
// ============================================================
async function saveRecette(e){
    e.preventDefault();
    const id = document.getElementById('recetteEditId').value;

    // Ingrédients
    const ingredients = [];
    document.querySelectorAll('#ingredientsContainer .ingredient-input').forEach(inp => {
        const v = inp.value.trim();
        if(v) ingredients.push(v);
    });

    // Étapes
    const etapes = [];
    document.querySelectorAll('#etapesContainer .etape-input').forEach(inp => {
        const v = inp.value.trim();
        if(v) etapes.push(v);
    });

    const data = {
        nom: document.getElementById('recetteNom').value.trim(),
        categorie: document.getElementById('recetteCategorie').value,
        parts: parseInt(document.getElementById('recetteParts').value) || 10,
        temps: parseInt(document.getElementById('recetteTemps').value) || 60,
        cout_revient: parseFloat(document.getElementById('recetteCout').value) || 0,
        difficulte: document.getElementById('recetteDifficulte').value,
        description: document.getElementById('recetteDescription').value.trim() || null,
        notes: document.getElementById('recetteNotes').value.trim() || null,
        ingredients: ingredients,
        etapes: etapes,
        updated_at: new Date().toISOString()
    };

    if(!data.nom){ showToast('❌ Le nom est obligatoire', 'error'); return; }
    if(ingredients.length === 0){ showToast('❌ Ajoutez au moins un ingrédient', 'error'); return; }

    const submitBtn = e.target.querySelector('button[type="submit"]');
    const originalText = submitBtn.innerHTML;
    submitBtn.disabled = true;
    submitBtn.innerHTML = '<span class="spinner"></span> Enregistrement...';

    try{
        if(id){
            await updateRecette(parseInt(id), data);
            showToast('✅ Recette modifiée')
            // 🔄 Refresh badges
            if (window.Badges) window.Badges.refresh();;
            addNotification('📖 Recette modifiée', data.nom, 'success');
        } else {
            const created = await addRecette(data);
            showToast('✅ Recette créée')
            // 🔄 Refresh badges
            if (window.Badges) window.Badges.refresh();;
            addNotification('📖 Nouvelle recette', data.nom, 'success');
        }
        closeModal('recetteModal');
        await reloadRecettes();
    }catch(err){
        console.error('Erreur saveRecette:', err);
        showToast('❌ Erreur: ' + err.message, 'error');
    } finally {
        submitBtn.disabled = false;
        submitBtn.innerHTML = originalText;
    }
}

// ============================================================
// ===== SUPPRESSION =====
// ============================================================
async function deleteRecetteItem(id){
    const r = recettesData.find(x => x.id === id);
    if(!r){ showToast('❌ Recette introuvable', 'error'); return; }
    showConfirm('Supprimer la recette "' + r.nom + '" ?', 'Confirmation', async () => {
        try{
            await deleteRecette(id);
            showToast('✅ Recette supprimée')
            // 🔄 Refresh badges
            if (window.Badges) window.Badges.refresh();;
            addNotification('🗑️ Recette supprimée', r.nom, 'info');
            await reloadRecettes();
        }catch(err){
            showToast('❌ Erreur: ' + err.message, 'error');
        }
    });
}

// ============================================================
// ===== DÉTAIL =====
// ============================================================
function showRecetteDetail(id){
    const r = recettesData.find(x => x.id === id);
    if(!r){ showToast('❌ Recette introuvable', 'error'); return; }

    const cat = catInfo(r.categorie);
    const diff = diffInfo(r.difficulte);
    const ingredients = Array.isArray(r.ingredients) ? r.ingredients : [];
    const etapes = Array.isArray(r.etapes) ? r.etapes : [];

    document.getElementById('detailRecetteModalType').textContent = '📖 Détail de la recette';

    let html = '<div class="recette-detail-hero">'
        + '<div class="rdh-icon">' + cat.icon + '</div>'
        + '<div class="rdh-info">'
        + '<div class="rdh-title">' + rEscape(r.nom) + '</div>'
        + '<div class="rdh-meta">'
        + '<span class="badge-esm ' + cat.cls + '">' + cat.label + '</span>'
        + '<span class="badge-esm ' + diff.cls + '">' + diff.icon + ' ' + diff.label + '</span>'
        + '</div></div></div>';

    // Description
    if(r.description){
        html += '<div class="rdh-desc">' + rEscape(r.description) + '</div>';
    }

    // Stats
    html += '<div class="recette-detail-stats">'
        + '<div class="rds-item"><i class="bi bi-people-fill"></i><div><div class="rds-num">' + (r.parts || 0) + '</div><div class="rds-lbl">Parts</div></div></div>'
        + '<div class="rds-item"><i class="bi bi-clock-fill"></i><div><div class="rds-num">' + (r.temps || 0) + '</div><div class="rds-lbl">Minutes</div></div></div>'
        + '<div class="rds-item"><i class="bi bi-cash-coin"></i><div><div class="rds-num">' + rFmt(r.cout_revient || 0) + '</div><div class="rds-lbl">Coût de revient</div></div></div>'
        + '</div>';

    // Ingrédients
    if(ingredients.length > 0){
        html += '<div class="recette-section">'
            + '<div class="recette-section-title"><i class="bi bi-basket-fill"></i> Ingrédients (' + ingredients.length + ')</div>'
            + '<ul class="ingredients-list">';
        ingredients.forEach(i => {
            html += '<li><i class="bi bi-check-circle-fill"></i> ' + rEscape(i) + '</li>';
        });
        html += '</ul></div>';
    }

    // Étapes
    if(etapes.length > 0){
        html += '<div class="recette-section">'
            + '<div class="recette-section-title"><i class="bi bi-list-ol"></i> Préparation (' + etapes.length + ' étapes)</div>'
            + '<ol class="etapes-list">';
        etapes.forEach(e => {
            html += '<li>' + rEscape(e) + '</li>';
        });
        html += '</ol></div>';
    }

    // Notes
    if(r.notes){
        html += '<div class="recette-section notes-section">'
            + '<div class="recette-section-title"><i class="bi bi-lightbulb-fill"></i> Notes & Astuces</div>'
            + '<div class="notes-content">' + rEscape(r.notes) + '</div>'
            + '</div>';
    }

    // Date de création
    if(r.created_at){
        html += '<div class="recette-footer">📅 Créée le ' + rDate(r.created_at) + '</div>';
    }

    document.getElementById('detailRecetteModalBody').innerHTML = html;

    let actions = '<button class="btn-pdf" onclick="printRecettePDF(' + id + ')"><i class="bi bi-file-earmark-pdf-fill"></i> <span class="btn-label">Imprimer PDF</span></button>'
        + '<button class="btn-esm" onclick="closeModal(\'detailRecetteModal\');editRecette(' + id + ')"><i class="bi bi-pencil-fill"></i> Modifier</button>'
        + '<button class="btn-ghost" onclick="closeModal(\'detailRecetteModal\');deleteRecetteItem(' + id + ')"><i class="bi bi-trash-fill"></i> Supprimer</button>'
        + '<button class="btn-ghost" onclick="closeModal(\'detailRecetteModal\')"><i class="bi bi-arrow-left"></i> Retour</button>';

    document.getElementById('detailRecetteModalActions').innerHTML = actions;
    openModal('detailRecetteModal');
}

// ============================================================
// ===== EXPORT EXCEL =====
// ============================================================
function exportRecettesExcel(){
    if(typeof XLSX === 'undefined'){ showToast('❌ Excel non chargé', 'error'); return; }
    try{
        const headers = ['ID', 'Nom', 'Catégorie', 'Difficulté', 'Parts', 'Temps (min)', 'Coût de revient', 'Ingrédients', 'Étapes', 'Notes'];
        const rows = [headers];
        recettesFiltered.forEach(r => {
            rows.push([
                r.id,
                r.nom || '',
                catInfo(r.categorie).label,
                diffInfo(r.difficulte).label,
                r.parts || 0,
                r.temps || 0,
                r.cout_revient || 0,
                (Array.isArray(r.ingredients) ? r.ingredients.join(' | ') : ''),
                (Array.isArray(r.etapes) ? r.etapes.join(' | ') : ''),
                r.notes || ''
            ]);
        });
        const ws = XLSX.utils.aoa_to_sheet(rows);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'Recettes');
        XLSX.writeFile(wb, 'Recettes_' + new Date().toISOString().split('T')[0] + '.xlsx');
        showToast('✅ Export réussi');
    }catch(err){ showToast('❌ Erreur: ' + err.message, 'error'); }
}

// ============================================================
// ===== UTILITAIRES =====
// ============================================================
async function reloadRecettes(){
    try{
        recettesData = await getRecettes();
        renderRecettes();
        updateRecettesStats();
        updateRecettesBadge();
    }catch(e){ console.warn('Erreur reloadRecettes:', e); }
}

function updateRecettesBadge(){
    const badge = document.getElementById('recettesBadge');
    if(badge) badge.textContent = recettesData.length;
}

// ============================================================
// ===== DUPLIQUER =====
// ============================================================
async function dupliquerRecette(id){
    const r = recettesData.find(x => x.id === id);
    if(!r){ showToast('❌ Recette introuvable', 'error'); return; }
    const copie = {
        nom: (r.nom || '') + ' (copie)',
        categorie: r.categorie,
        difficulte: r.difficulte,
        parts: r.parts,
        temps: r.temps,
        cout_revient: r.cout_revient,
        description: r.description,
        notes: r.notes,
        ingredients: r.ingredients,
        etapes: r.etapes
    };
    try{
        await addRecette(copie);
        showToast('✅ Recette dupliquée')
            // 🔄 Refresh badges
            if (window.Badges) window.Badges.refresh();;
        await reloadRecettes();
    }catch(err){ showToast('❌ Erreur: ' + err.message, 'error'); }
}

// ============================================================
// ===== EXPOSITION GLOBALE =====
// ============================================================
window.renderRecettes = renderRecettes;
window.filterRecettes = filterRecettes;
window.resetFiltersRecettes = resetFiltersRecettes;
window.openRecetteModal = openRecetteModal;
window.editRecette = editRecette;
window.saveRecette = saveRecette;
window.deleteRecetteItem = deleteRecetteItem;
window.showRecetteDetail = showRecetteDetail;
window.exportRecettesExcel = exportRecettesExcel;
window.reloadRecettes = reloadRecettes;
window.updateRecettesStats = updateRecettesStats;
window.updateRecettesBadge = updateRecettesBadge;
window.addIngredientRow = addIngredientRow;
window.addEtapeRow = addEtapeRow;
window.renumberEtapes = renumberEtapes;
window.dupliquerRecette = dupliquerRecette;

console.log('📦 page-recettes.js chargé');
