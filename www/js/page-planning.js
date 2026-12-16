// ============================================================
// RASOA EVENTS - Page Planning
// Fichier : js/page-planning.js
// Version : 3.0
// - Filtre automatique sur les tâches de l'employé connecté
// - Admin/Manager voient tout
// ============================================================

let planningView = 'semaine';
let planningDateRef = new Date();
let planningFiltered = [];
let planningSearchQuery = '';
let planningEmployeFilter = '';
let planningPrioriteFilter = '';
let planningStatutFilter = '';
let _selectedTaches = new Set();

// ============================================================
// ===== HELPERS PERMISSIONS =====
// ============================================================
function isOwnTasksOnly(){
    if (typeof currentPermissions === 'undefined') return false;
    return !!currentPermissions.onlyOwnTasks;
}

function getMyName(){
    if (typeof currentUser !== 'undefined' && currentUser) {
        return currentUser.user_metadata?.full_name || currentUser.email?.split('@')[0] || '';
    }
    return '';
}

// ============================================================
// ===== INITIALISATION =====
// ============================================================
document.addEventListener('DOMContentLoaded', async () => {
    console.log('Page Planning - initialisation');

    const ok = await initPage('planning');
    if(!ok) return;

    const loader = document.getElementById('loader');
    if(loader) loader.classList.add('hidden');
    const app = document.getElementById('app');
    if(app) app.classList.add('active');

    await loadAllData();

    // ✅ Adapter l'UI selon le rôle
    applyPlanningRoleUI();

    populateEmployeFilters();
    renderPlanning();
    updatePlanningStats();

    console.log('Page Planning prete', isOwnTasksOnly() ? '(tâches perso)' : '');
});

/**
 * Cache les filtres d'employé si on est en mode "mes tâches"
 */
function applyPlanningRoleUI(){
    if(!isOwnTasksOnly()) return;

    // Masquer le filtre employé (il ne voit que les siennes)
    const empFilter = document.getElementById('planningEmployeFilter');
    if(empFilter){
        empFilter.style.display = 'none';
    }

    // Ajouter un badge dans le hero
    const phLeft = document.querySelector('.planning-hero .ph-left');
    if(phLeft && !phLeft.querySelector('.my-tasks-badge')){
        const badge = document.createElement('div');
        badge.className = 'my-tasks-badge';
        badge.innerHTML = '<i class="bi bi-person-check-fill"></i> Mes tâches uniquement';
        badge.style.cssText = [
            'display:inline-flex',
            'align-items:center',
            'gap:6px',
            'font-size:11px',
            'font-weight:800',
            'text-transform:uppercase',
            'letter-spacing:0.08em',
            'padding:6px 12px',
            'border-radius:999px',
            'background:linear-gradient(135deg,rgba(139,92,246,0.2),rgba(6,182,212,0.15))',
            'color:#c4b5fd',
            'border:1px solid rgba(139,92,246,0.3)',
            'margin-top:8px'
        ].join(';');
        phLeft.appendChild(badge);
    }
}

// ============================================================
// ===== HELPERS DATE =====
// ============================================================
function getLundi(date){
    const d = new Date(date);
    const day = d.getDay();
    const diff = (day === 0 ? -6 : 1 - day);
    d.setDate(d.getDate() + diff);
    d.setHours(0, 0, 0, 0);
    return d;
}
function formatDateISO(d){ return d.toISOString().split('T')[0]; }
function formatDateFR(d){
    if(!d) return '-';
    const dt = new Date(d);
    if(isNaN(dt.getTime())) return '-';
    return dt.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' });
}
function formatDateFRLong(d){
    if(!d) return '-';
    const dt = new Date(d);
    return dt.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
}
function isSameDay(d1, d2){ return formatDateISO(d1) === formatDateISO(d2); }
function isToday(d){ return isSameDay(new Date(), d); }

// ============================================================
// ===== BULK ACTIONS =====
// ============================================================
function toggleTacheSelection(id){
    if(_selectedTaches.has(id)) _selectedTaches.delete(id);
    else _selectedTaches.add(id);
    updateBulkBarPlanning();
    updateRowSelectionPlanning();
}

function toggleSelectAllTaches(){
    const headerCheckbox = document.getElementById('bulkSelectAllTaches');
    if(headerCheckbox && headerCheckbox.checked){
        planningFiltered.forEach(function(t){ _selectedTaches.add(t.id); });
    } else {
        _selectedTaches.clear();
    }
    updateBulkBarPlanning();
    updateRowSelectionPlanning();
}

function updateRowSelectionPlanning(){
    document.querySelectorAll('.task-list-item').forEach(function(el){
        const cb = el.querySelector('.bulk-checkbox');
        if(cb){
            const id = parseInt(cb.dataset.id);
            el.classList.toggle('selected', _selectedTaches.has(id));
        }
    });
}

function updateBulkBarPlanning(){
    const bar = document.getElementById('bulkBarPlanning');
    const countEl = document.getElementById('bulkCountPlanning');
    if(!bar || !countEl) return;
    if(_selectedTaches.size > 0){
        bar.classList.add('show');
        countEl.textContent = _selectedTaches.size;
    } else {
        bar.classList.remove('show');
    }
}

function clearSelectionPlanning(){
    _selectedTaches.clear();
    const headerCheckbox = document.getElementById('bulkSelectAllTaches');
    if(headerCheckbox) headerCheckbox.checked = false;
    updateBulkBarPlanning();
    updateRowSelectionPlanning();
}

async function bulkDeleteTaches(){
    if(_selectedTaches.size === 0) return;
    const count = _selectedTaches.size;
    showConfirm('Supprimer ' + count + ' tache(s) ?\n\nCette action est irreversible.', 'Confirmation', async function(){
        var deleted = 0;
        for(var id of _selectedTaches){
            try{
                await deleteTache(id);
                deleted++;
            }catch(e){ console.warn('Erreur suppression tache', id, e); }
        }
        showToast(deleted + ' tache(s) supprimee(s)');
        clearSelectionPlanning();
        await reloadTaches();
        renderPlanning();
    });
}

function bulkExportTaches(){
    if(_selectedTaches.size === 0){
        showToast('Aucune tache selectionnee', 'error');
        return;
    }
    if(typeof XLSX === 'undefined'){ showToast('Excel non charge', 'error'); return; }

    try{
        const selected = tachesData.filter(function(t){ return _selectedTaches.has(t.id); });
        const headers = ['Titre', 'Date', 'Heure', 'Employe', 'Priorite', 'Statut'];
        const rows = [headers];
        selected.forEach(function(t){
            rows.push([t.titre || '', formatDateFR(t.date), t.heure || '', t.employe || '', t.priorite || 'normale', t.statut || 'A_FAIRE']);
        });
        const ws = XLSX.utils.aoa_to_sheet(rows);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'Taches');
        XLSX.writeFile(wb, 'Taches_selection_' + new Date().toISOString().split('T')[0] + '.xlsx');
        showToast('Export reussi');
    }catch(e){
        showToast('Erreur export: ' + e.message, 'error');
    }
}

async function bulkMarkTachesDone(){
    if(_selectedTaches.size === 0) return;
    const count = _selectedTaches.size;
    showConfirm('Marquer ' + count + ' tache(s) comme TERMINEE(S) ?', 'Confirmation', async function(){
        var updated = 0;
        for(var id of _selectedTaches){
            try{
                await updateTache(id, { done: true, statut: 'TERMINE' });
                updated++;
            }catch(e){ console.warn('Erreur maj tache', id, e); }
        }
        showToast(updated + ' tache(s) terminee(s)');
        clearSelectionPlanning();
        await reloadTaches();
        renderPlanning();
    });
}

// ============================================================
// ===== SWITCH VUE =====
// ============================================================
function switchPlanningView(view){
    planningView = view;
    document.querySelectorAll('.view-btn').forEach(b => {
        b.classList.toggle('active', b.dataset.view === view);
    });
    document.querySelectorAll('.planning-view').forEach(v => v.classList.remove('active'));
    const target = document.getElementById('planningView' + view.charAt(0).toUpperCase() + view.slice(1));
    if(target) target.classList.add('active');
    renderPlanning();
}

// ============================================================
// ===== NAVIGATION =====
// ============================================================
function navigatePlanning(direction){
    if(direction === 0){
        planningDateRef = new Date();
    } else {
        const d = new Date(planningDateRef);
        if(planningView === 'semaine'){ d.setDate(d.getDate() + (direction * 7)); }
        else if(planningView === 'mois'){ d.setMonth(d.getMonth() + direction); }
        else { d.setDate(d.getDate() + (direction * 30)); }
        planningDateRef = d;
    }
    renderPlanning();
}

// ============================================================
// ===== RENDU =====
// ============================================================
function renderPlanning(){
    planningFiltered = filterPlanningList(tachesData);

    const countEl = document.getElementById('planningCount');
    if(countEl) countEl.textContent = planningFiltered.length;

    updatePlanningTitle();

    if(planningView === 'semaine'){ renderPlanningSemaine(); }
    else if(planningView === 'mois'){ renderPlanningMois(); }
    else { renderPlanningListe(); }

    updatePlanningStats();
}

function updatePlanningTitle(){
    const titleEl = document.getElementById('planningTitle');
    if(!titleEl) return;

    if(planningView === 'semaine'){
        const lundi = getLundi(planningDateRef);
        const dimanche = new Date(lundi); dimanche.setDate(dimanche.getDate() + 6);
        const options = { day: 'numeric', month: 'short' };
        titleEl.textContent = 'Semaine du ' + lundi.toLocaleDateString('fr-FR', options) + ' au ' + dimanche.toLocaleDateString('fr-FR', options);
    } else if(planningView === 'mois'){
        titleEl.textContent = planningDateRef.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
    } else {
        titleEl.textContent = 'Toutes les taches';
    }
}

// ============================================================
// ===== FILTRES =====
// ============================================================
function filterPlanningList(data){
    if(!Array.isArray(data)) return [];
    let result = data.slice();

    // ✅ Filtre auto : si "onlyOwnTasks", ne garder que les tâches de l'employé
    if(isOwnTasksOnly()){
        const me = getMyName();
        result = result.filter(t => {
            const employe = (t.employe || '').toLowerCase();
            const co = Array.isArray(t.co_assignes) ? t.co_assignes.map(x => String(x).toLowerCase()) : [];
            return employe === me.toLowerCase() || co.includes(me.toLowerCase());
        });
    }

    if(planningSearchQuery){
        const q = planningSearchQuery.toLowerCase();
        result = result.filter(t => {
            return (t.titre || '').toLowerCase().includes(q)
                || (t.description || '').toLowerCase().includes(q)
                || (t.employe || '').toLowerCase().includes(q)
                || (t.lieu || '').toLowerCase().includes(q);
        });
    }

    // Filtre employé : uniquement si non "onlyOwnTasks"
    if(planningEmployeFilter && !isOwnTasksOnly()){
        result = result.filter(t => (t.employe || '') === planningEmployeFilter);
    }
    if(planningPrioriteFilter){ result = result.filter(t => (t.priorite || 'normale') === planningPrioriteFilter); }

    if(planningStatutFilter === 'RETARD_INTERNE'){
        const today = new Date(); today.setHours(0, 0, 0, 0);
        result = result.filter(t => {
            if(t.done || t.statut === 'TERMINE') return false;
            if(!t.date) return false;
            return new Date(t.date) < today;
        });
    } else if(planningStatutFilter){
        result = result.filter(t => (t.statut || 'A_FAIRE') === planningStatutFilter);
    }
    return result;
}

function filterPlanning(){
    const input = document.getElementById('planningSearch');
    const employe = document.getElementById('planningEmployeFilter');
    const priorite = document.getElementById('planningPrioriteFilter');
    const statut = document.getElementById('planningStatutFilter');
    if(input) planningSearchQuery = (input.value || '').trim();
    if(employe) planningEmployeFilter = employe.value;
    if(priorite) planningPrioriteFilter = priorite.value;
    if(statut) planningStatutFilter = statut.value;
    renderPlanning();
}

function resetFiltersPlanning(){
    const input = document.getElementById('planningSearch');
    const employe = document.getElementById('planningEmployeFilter');
    const priorite = document.getElementById('planningPrioriteFilter');
    const statut = document.getElementById('planningStatutFilter');
    if(input) input.value = '';
    if(employe) employe.value = '';
    if(priorite) priorite.value = '';
    if(statut) statut.value = '';
    planningSearchQuery = '';
    planningEmployeFilter = '';
    planningPrioriteFilter = '';
    planningStatutFilter = '';
    clearSelectionPlanning();
    renderPlanning();
}

function populateEmployeFilters(){
    const employes = new Set();
    (tachesData || []).forEach(t => {
        if(t.employe && t.employe !== 'Non assigne') employes.add(t.employe);
        if(Array.isArray(t.co_assignes)){ t.co_assignes.forEach(c => { if(c) employes.add(c); }); }
    });
    (typeof usersData !== 'undefined' ? usersData : []).forEach(u => {
        const nom = u.full_name || u.user_metadata?.full_name || u.email;
        if(nom) employes.add(nom);
    });

    const filterSelect = document.getElementById('planningEmployeFilter');
    const modalSelect = document.getElementById('tacheEmploye');
    const coContainer = document.getElementById('tacheCoAssignes');

    const list = Array.from(employes).sort();

    if(filterSelect){
        filterSelect.innerHTML = '<option value="">Tous employes</option>'
            + list.map(e => '<option value="' + escapeHtml(e) + '">' + escapeHtml(e) + '</option>').join('');
    }
    if(modalSelect){
        modalSelect.innerHTML = '<option value="Non assigne">Non assigne</option>'
            + list.map(e => '<option value="' + escapeHtml(e) + '">' + escapeHtml(e) + '</option>').join('');
    }
    if(coContainer){
        coContainer.innerHTML = list.length === 0
            ? '<span style="font-size:11px;color:var(--text-faint);">Aucun employe disponible</span>'
            : list.map(e => '<button type="button" class="co-assigne-btn" data-name="' + escapeHtml(e) + '" onclick="toggleCoAssigne(this)">' + escapeHtml(e) + '</button>').join('');
    }

    const commandeSelect = document.getElementById('tacheCommande');
    if(commandeSelect){
        commandeSelect.innerHTML = '<option value="">Aucune</option>'
            + (commandesData || []).map(c => '<option value="' + c.id + '">' + escapeHtml(c.nom || 'Sans nom') + '</option>').join('');
    }
}

function toggleCoAssigne(btn){ btn.classList.toggle('active'); }

// ============================================================
// ===== VUE SEMAINE =====
// ============================================================
function renderPlanningSemaine(){
    const grid = document.getElementById('planningGridSemaine');
    if(!grid) return;

    const lundi = getLundi(planningDateRef);
    const jours = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];

    let html = '';
    for(let i = 0; i < 7; i++){
        const d = new Date(lundi); d.setDate(d.getDate() + i);
        const isTodayCls = isToday(d) ? ' today' : '';
        html += '<div class="day-header' + isTodayCls + '">'
            + '<div class="d-short">' + jours[i] + '</div>'
            + '<div class="d-full">' + jours[i] + ' ' + d.getDate() + '</div>'
            + '</div>';
    }

    for(let i = 0; i < 7; i++){
        const d = new Date(lundi); d.setDate(d.getDate() + i);
        const dateISO = formatDateISO(d);
        const isTodayCls = isToday(d) ? ' today' : '';

        const tachesJour = planningFiltered.filter(t => {
            if(!t.date) return false;
            return formatDateISO(new Date(t.date)) === dateISO;
        }).sort((a, b) => {
            const ha = a.heure || '99:99';
            const hb = b.heure || '99:99';
            return ha.localeCompare(hb);
        });

        html += '<div class="day-cell' + isTodayCls + '" data-date="' + dateISO + '">'
            + '<div class="day-date">' + d.getDate() + '</div>';

        if(tachesJour.length === 0){
            html += '<div class="empty-day"><i class="bi bi-circle"></i>Libre</div>';
        } else {
            tachesJour.forEach(t => { html += renderTacheItem(t); });
        }

        html += '<button class="add-task-btn" onclick="openTacheModalForDate(\'' + dateISO + '\')">'
            + '<i class="bi bi-plus-lg"></i> Ajouter'
            + '</button>';
        html += '</div>';
    }

    grid.innerHTML = html;
}

function renderTacheItem(t){
    const priorite = t.priorite || 'normale';
    const isDone = t.done || t.statut === 'TERMINE';
    const cls = 'task-item' + (isDone ? ' done' : '') + ' ' + priorite;

    const coAvatars = Array.isArray(t.co_assignes) && t.co_assignes.length > 0
        ? '<div class="co-avatars">'
            + t.co_assignes.slice(0, 4).map(c =>
                '<span class="co-avatar" title="' + escapeHtml(c) + '">'
                + escapeHtml(String(c).charAt(0).toUpperCase())
                + '</span>'
            ).join('')
            + (t.co_assignes.length > 4 ? '<span class="co-avatar">+' + (t.co_assignes.length - 4) + '</span>' : '')
        + '</div>'
        : '';

    const metaParts = [];
    if(t.heure) metaParts.push('<i class="bi bi-clock"></i> ' + t.heure);
    if(t.employe && t.employe !== 'Non assigne'){ metaParts.push('<i class="bi bi-person"></i> ' + escapeHtml(t.employe)); }
    const metaStr = metaParts.length > 0
        ? '<span class="task-meta">' + metaParts.join(' - ') + '</span>'
        : '';

    return '<div class="' + cls + '" data-id="' + t.id + '"'
        + ' onclick="showTacheDetail(' + t.id + ')">'
        + '<div class="task-content">'
        + '<span class="task-title">' + escapeHtml(t.titre || 'Sans titre') + '</span>'
        + metaStr
        + coAvatars
        + '</div>'
        + '<div class="task-actions">'
        + '<button class="task-btn done-btn" onclick="event.stopPropagation();toggleTacheDone(' + t.id + ')" title="' + (isDone ? 'Rouvrir' : 'Marquer fait') + '">'
        + '<i class="bi bi-' + (isDone ? 'arrow-counterclockwise' : 'check') + '"></i>'
        + '</button>'
        + '</div>'
        + '</div>';
}

// ============================================================
// ===== VUE MOIS =====
// ============================================================
function renderPlanningMois(){
    const grid = document.getElementById('planningGridMois');
    if(!grid) return;

    const year = planningDateRef.getFullYear();
    const month = planningDateRef.getMonth();
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const startDay = (firstDay.getDay() === 0 ? 6 : firstDay.getDay() - 1);

    const jours = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];
    let html = '';

    jours.forEach(j => { html += '<div class="day-header">' + j + '</div>'; });

    for(let i = 0; i < startDay; i++){ html += '<div class="day-cell empty"></div>'; }

    for(let day = 1; day <= lastDay.getDate(); day++){
        const d = new Date(year, month, day);
        const dateISO = formatDateISO(d);
        const isTodayCls = isToday(d) ? ' today' : '';

        const tachesJour = planningFiltered.filter(t => {
            if(!t.date) return false;
            return formatDateISO(new Date(t.date)) === dateISO;
        });

        html += '<div class="day-cell' + isTodayCls + '" data-date="' + dateISO + '">'
            + '<div class="day-date">' + day + '</div>';

        tachesJour.slice(0, 3).forEach(t => {
            const priorite = t.priorite || 'normale';
            const isDone = t.done || t.statut === 'TERMINE';
            html += '<div class="task-item mini' + (isDone ? ' done' : '') + ' ' + priorite + '" onclick="showTacheDetail(' + t.id + ')">'
                + '<span class="task-title">' + escapeHtml(t.titre || '') + '</span>'
                + '</div>';
        });
        if(tachesJour.length > 3){
            html += '<div style="font-size:9px;color:var(--text-dim);text-align:center;">+' + (tachesJour.length - 3) + ' autres</div>';
        }

        html += '<button class="add-task-btn" onclick="openTacheModalForDate(\'' + dateISO + '\')"><i class="bi bi-plus-lg"></i></button>';
        html += '</div>';
    }

    grid.innerHTML = html;
}

// ============================================================
// ===== VUE LISTE =====
// ============================================================
function renderPlanningListe(){
    const container = document.getElementById('planningListe');
    if(!container) return;

    if(!document.getElementById('bulkBarPlanning')){
        const bar = document.createElement('div');
        bar.id = 'bulkBarPlanning';
        bar.className = 'bulk-actions-bar';
        bar.innerHTML = '<div class="bulk-count">'
            + '<i class="bi bi-check2-square"></i>'
            + '<strong id="bulkCountPlanning">0</strong> selectionne(s)'
            + '</div>'
            + '<div class="bulk-actions">'
            + '<button class="bulk-btn danger" onclick="bulkDeleteTaches()">'
            + '<i class="bi bi-trash3-fill"></i> Supprimer'
            + '</button>'
            + '<button class="bulk-btn primary" onclick="bulkMarkTachesDone()">'
            + '<i class="bi bi-check-circle-fill"></i> Marquer fait'
            + '</button>'
            + '<button class="bulk-btn export" onclick="bulkExportTaches()">'
            + '<i class="bi bi-file-earmark-excel"></i> Exporter'
            + '</button>'
            + '<button class="bulk-btn" onclick="clearSelectionPlanning()">'
            + '<i class="bi bi-x-lg"></i> Annuler'
            + '</button>'
            + '</div>';
        container.parentNode.insertBefore(bar, container);
    }

    if(planningFiltered.length === 0){
        container.innerHTML = '<div class="empty-premium">'
            + '<div class="empty-icn"><i class="bi bi-calendar-x"></i></div>'
            + '<div class="empty-title">Aucune tache</div>'
            + '<div class="empty-sub">' + (isOwnTasksOnly() ? 'Vous n\'avez aucune tâche assignée' : 'Ajoutez une tache pour commencer a planifier vos evenements.') + '</div>'
            + '</div>';
        return;
    }

    const sorted = planningFiltered.slice().sort((a, b) => {
        const da = a.date ? new Date(a.date).getTime() : 0;
        const db = b.date ? new Date(b.date).getTime() : 0;
        if(da !== db) return da - db;
        const ha = a.heure || '99:99';
        const hb = b.heure || '99:99';
        return ha.localeCompare(hb);
    });

    const groups = {};
    sorted.forEach(t => {
        const dateKey = t.date ? formatDateISO(new Date(t.date)) : 'no-date';
        if(!groups[dateKey]) groups[dateKey] = [];
        groups[dateKey].push(t);
    });

    let html = '';
    const todayISO = formatDateISO(new Date());

    html += '<div style="padding:10px 14px;background:var(--bg-input);border-radius:10px;margin-bottom:14px;display:flex;align-items:center;gap:10px;">'
        + '<input type="checkbox" class="bulk-checkbox" id="bulkSelectAllTaches" onchange="toggleSelectAllTaches()">'
        + '<label for="bulkSelectAllTaches" style="font-size:12px;font-weight:700;cursor:pointer;">Tout selectionner (' + planningFiltered.length + ')</label>'
        + '</div>';

    Object.keys(groups).forEach(dateKey => {
        const taches = groups[dateKey];
        const dateObj = dateKey === 'no-date' ? null : new Date(dateKey);
        const isTodayGrp = dateKey === todayISO;
        const isPast = dateObj && dateObj < new Date(new Date().setHours(0,0,0,0));

        let dateLabel = 'Sans date';
        let dateSub = '';
        if(dateObj){
            const dayName = dateObj.toLocaleDateString('fr-FR', { weekday: 'long' });
            const dayNum = dateObj.getDate();
            const monthName = dateObj.toLocaleDateString('fr-FR', { month: 'long' });
            const year = dateObj.getFullYear();
            dateLabel = dayName.charAt(0).toUpperCase() + dayName.slice(1) + ' ' + dayNum + ' ' + monthName;
            dateSub = year;
            if(isTodayGrp) dateSub = 'Aujourd\'hui - ' + year;
        }

        html += '<div class="planning-list-group' + (isTodayGrp ? ' today' : '') + '">';

        html += '<div class="planning-list-date">'
            + '<div class="pld-badge' + (isTodayGrp ? ' today' : '') + (isPast ? ' past' : '') + '">'
            + '<span class="pld-day">' + (dateObj ? dateObj.getDate().toString().padStart(2, '0') : '-') + '</span>'
            + '<span class="pld-month">' + (dateObj ? dateObj.toLocaleDateString('fr-FR', { month: 'short' }).toUpperCase() : '') + '</span>'
            + '</div>'
            + '<div class="pld-info">'
            + '<div class="pld-label">' + escapeHtml(dateLabel) + '</div>'
            + '<div class="pld-sub">' + escapeHtml(dateSub) + ' - ' + taches.length + ' tache' + (taches.length > 1 ? 's' : '') + '</div>'
            + '</div>'
            + '<div class="pld-line"></div>'
            + '</div>';

        html += '<div class="planning-list-items">';
        taches.forEach(t => { html += renderTacheListeItem(t); });
        html += '</div>';

        html += '</div>';
    });

    container.innerHTML = html;
}

function renderTacheListeItem(t){
    const priorite = t.priorite || 'normale';
    const isDone = t.done || t.statut === 'TERMINE';
    const prioriteInfo = getPrioriteInfo(priorite);
    const isSelected = _selectedTaches.has(t.id);

    const commande = (commandesData || []).find(c => c.id === t.commande_id);

    const coAvatars = Array.isArray(t.co_assignes) && t.co_assignes.length > 0
        ? '<div class="co-avatars">'
            + t.co_assignes.slice(0, 4).map(c =>
                '<span class="co-avatar" title="' + escapeHtml(c) + '">'
                + escapeHtml(String(c).charAt(0).toUpperCase())
                + '</span>'
            ).join('')
            + (t.co_assignes.length > 4 ? '<span class="co-avatar">+' + (t.co_assignes.length - 4) + '</span>' : '')
        + '</div>'
        : '';

    const heureHTML = t.heure
        ? '<div class="tli-heure"><i class="bi bi-clock-fill"></i><span>' + escapeHtml(t.heure) + '</span></div>'
        : '<div class="tli-heure no-heure"><i class="bi bi-clock"></i><span>Toute la journee</span></div>';

    return '<div class="task-list-item' + (isDone ? ' done' : '') + ' priorite-' + priorite + (isSelected ? ' selected' : '') + '" onclick="showTacheDetail(' + t.id + ')">'

        + '<div class="tli-bar"></div>'

        + '<div class="bulk-check-cell" onclick="event.stopPropagation();" style="min-width:40px;">'
        + '<input type="checkbox" class="bulk-checkbox" data-id="' + t.id + '"'
        + (isSelected ? ' checked' : '')
        + ' onchange="toggleTacheSelection(' + t.id + ')">'
        + '</div>'

        + heureHTML

        + '<div class="tli-content">'
            + '<div class="tli-title-row">'
                + '<span class="tli-title">' + escapeHtml(t.titre || 'Sans titre') + '</span>'
                + '<span class="tli-priorite-badge">' + prioriteInfo.icon + ' ' + prioriteInfo.label + '</span>'
                + (isDone ? '<span class="tli-done-badge"><i class="bi bi-check-circle-fill"></i> Terminee</span>' : '')
            + '</div>'
            + '<div class="tli-meta">'
                + (t.employe && t.employe !== 'Non assigne'
                    ? '<span class="tli-meta-item"><i class="bi bi-person-fill"></i>' + escapeHtml(t.employe) + '</span>'
                    : '<span class="tli-meta-item tli-unassigned"><i class="bi bi-person-dash"></i>Non assigne</span>')
                + (t.lieu ? '<span class="tli-meta-item"><i class="bi bi-geo-alt-fill"></i>' + escapeHtml(t.lieu) + '</span>' : '')
                + (commande ? '<span class="tli-meta-item"><i class="bi bi-folder-fill"></i>' + escapeHtml(commande.nom || '') + '</span>' : '')
                + coAvatars
            + '</div>'
            + (t.description ? '<div class="tli-desc">' + escapeHtml(t.description.substring(0, 120)) + (t.description.length > 120 ? '...' : '') + '</div>' : '')
        + '</div>'

        + '<div class="tli-actions">'
            + '<button class="tli-btn' + (isDone ? ' revert' : ' done') + '" onclick="event.stopPropagation();toggleTacheDone(' + t.id + ')" title="' + (isDone ? 'Rouvrir' : 'Marquer fait') + '">'
                + '<i class="bi bi-' + (isDone ? 'arrow-counterclockwise' : 'check-lg') + '"></i>'
            + '</button>'
            + '<button class="tli-btn edit" onclick="event.stopPropagation();editTache(' + t.id + ')" title="Modifier">'
                + '<i class="bi bi-pencil-fill"></i>'
            + '</button>'
            + '<button class="tli-btn delete" onclick="event.stopPropagation();deleteTacheItem(' + t.id + ')" title="Supprimer">'
                + '<i class="bi bi-trash3-fill"></i>'
            + '</button>'
        + '</div>'

        + '</div>';
}

function getPrioriteInfo(p){
    switch(p){
        case 'urgent': return { icon: 'U', label: 'Urgent', cls: 'danger' };
        case 'haute': return { icon: 'H', label: 'Haute', cls: 'warning' };
        case 'basse': return { icon: 'B', label: 'Basse', cls: 'info' };
        default: return { icon: 'N', label: 'Normale', cls: 'info' };
    }
}

function getPrioriteClass(p){
    switch(p){
        case 'urgent': return 'danger';
        case 'haute': return 'warning';
        case 'basse': return 'info';
        default: return 'info';
    }
}

// ============================================================
// ===== STATS =====
// ============================================================
function updatePlanningStats(){
    // ✅ Si onlyOwnTasks, on filtre aussi les stats
    let all = (typeof tachesData !== 'undefined' ? tachesData : []);
    if(isOwnTasksOnly()){
        const me = getMyName();
        all = all.filter(t => {
            const employe = (t.employe || '').toLowerCase();
            const co = Array.isArray(t.co_assignes) ? t.co_assignes.map(x => String(x).toLowerCase()) : [];
            return employe === me.toLowerCase() || co.includes(me.toLowerCase());
        });
    }

    const today = new Date(); today.setHours(0, 0, 0, 0);

    const total = all.length;
    const aFaire = all.filter(t => !t.done && (t.statut || 'A_FAIRE') !== 'TERMINE').length;
    const faites = all.filter(t => t.done || t.statut === 'TERMINE').length;
    const retard = all.filter(t => {
        if(t.done || t.statut === 'TERMINE') return false;
        if(!t.date) return false;
        return new Date(t.date) < today;
    }).length;

    setCountAnimated('planTotal', total);
    setCountAnimated('planAFaire', aFaire);
    setCountAnimated('planFaites', faites);
    setCountAnimated('planRetard', retard);

    const heroCount = document.getElementById('planHeroCount');
    if(heroCount) heroCount.textContent = total;

    const greetingEl = document.getElementById('planGreeting');
    if(greetingEl){
        const h = new Date().getHours();
        let greeting = 'Bonjour';
        if(h >= 12 && h < 18) greeting = 'Bon apres-midi';
        else if(h >= 18) greeting = 'Bonsoir';
        greetingEl.textContent = greeting;
    }

    const subEl = document.getElementById('planHeroSub');
    if(subEl){
        const todayTasks = all.filter(t => {
            if(!t.date) return false;
            return formatDateISO(new Date(t.date)) === formatDateISO(today);
        });
        const semaineEnCours = all.filter(t => {
            if(!t.date) return false;
            const d = new Date(t.date);
            const lundi = getLundi(new Date());
            const dimanche = new Date(lundi); dimanche.setDate(dimanche.getDate() + 7);
            return d >= lundi && d < dimanche;
        });
        subEl.textContent = todayTasks.length + ' tache' + (todayTasks.length > 1 ? 's' : '') + ' aujourd\'hui - ' + semaineEnCours.length + ' cette semaine';
    }

    const semaineTasks = all.filter(t => {
        if(!t.date) return false;
        const d = new Date(t.date);
        const lundi = getLundi(new Date());
        const dimanche = new Date(lundi); dimanche.setDate(dimanche.getDate() + 7);
        return d >= lundi && d < dimanche;
    });
    const semaineFaites = semaineTasks.filter(t => t.done || t.statut === 'TERMINE').length;
    const progress = semaineTasks.length > 0 ? Math.round((semaineFaites / semaineTasks.length) * 100) : 0;

    const bar = document.getElementById('planWeekProgressBar');
    const txt = document.getElementById('planWeekProgressTxt');
    if(bar) bar.style.width = progress + '%';
    if(txt) txt.textContent = progress + '%';

    renderTodaySection(today, all);
}

function setCountAnimated(id, value){
    const el = document.getElementById(id);
    if(!el) return;
    const oldVal = parseInt(el.textContent) || 0;
    if(oldVal === value){ el.textContent = value; return; }
    el.classList.add('updated');
    setTimeout(() => el.classList.remove('updated'), 600);
    el.textContent = value;
}

function renderTodaySection(today, allTasks){
    const container = document.getElementById('planningToday');
    const list = document.getElementById('planTodayList');
    const dateEl = document.getElementById('planTodayDate');
    if(!container || !list) return;

    const todayISO = formatDateISO(today);
    const todayTasks = (allTasks || tachesData || []).filter(t => {
        if(!t.date) return false;
        return formatDateISO(new Date(t.date)) === todayISO;
    }).sort((a, b) => {
        const ha = a.heure || '99:99';
        const hb = b.heure || '99:99';
        return ha.localeCompare(hb);
    });

    if(todayTasks.length === 0){
        container.style.display = 'none';
        return;
    }

    container.style.display = 'block';
    if(dateEl){
        dateEl.textContent = today.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
    }

    list.innerHTML = todayTasks.map(t => {
        const isDone = t.done || t.statut === 'TERMINE';
        return '<div class="pt-item" onclick="showTacheDetail(' + t.id + ')" style="' + (isDone ? 'opacity:0.55;' : '') + '">'
            + '<div class="pt-item-time">' + (t.heure || '-') + '</div>'
            + '<div class="pt-item-content">'
            + '<div class="pt-item-title" style="' + (isDone ? 'text-decoration:line-through;' : '') + '">' + escapeHtml(t.titre || '') + '</div>'
            + '<div class="pt-item-meta">' + escapeHtml(t.employe || 'Non assigne') + (t.lieu ? ' - ' + escapeHtml(t.lieu) : '') + '</div>'
            + '</div>'
            + '<div style="color:' + (isDone ? 'var(--success)' : 'var(--text-dim)') + ';font-size:18px;">'
            + '<i class="bi bi-' + (isDone ? 'check-circle-fill' : 'circle') + '"></i>'
            + '</div>'
            + '</div>';
    }).join('');
}

// ============================================================
// ===== FILTRE KPI =====
// ============================================================
function filterByKpi(kpi){
    const statutSelect = document.getElementById('planningStatutFilter');
    const prioriteSelect = document.getElementById('planningPrioriteFilter');
    const employeSelect = document.getElementById('planningEmployeFilter');
    const searchInput = document.getElementById('planningSearch');
    if(statutSelect) statutSelect.value = '';
    if(prioriteSelect) prioriteSelect.value = '';
    if(employeSelect) employeSelect.value = '';
    if(searchInput) searchInput.value = '';
    planningSearchQuery = '';
    planningEmployeFilter = '';
    planningPrioriteFilter = '';
    planningStatutFilter = '';

    if(kpi === 'afaire'){
        if(statutSelect) statutSelect.value = 'A_FAIRE';
        planningStatutFilter = 'A_FAIRE';
    } else if(kpi === 'faites'){
        if(statutSelect) statutSelect.value = 'TERMINE';
        planningStatutFilter = 'TERMINE';
    } else if(kpi === 'retard'){
        planningStatutFilter = 'RETARD_INTERNE';
    }

    renderPlanning();
    showToast('Filtre applique : ' + kpi);
}

// ============================================================
// ===== MODAL =====
// ============================================================
function openTacheModal(tache){
    document.getElementById('tacheModalTitle').textContent = tache ? 'Modifier la tache' : 'Nouvelle tache';
    document.getElementById('tacheEditId').value = tache ? tache.id : '';
    document.getElementById('tacheTitre').value = tache?.titre || '';
    document.getElementById('tacheDescription').value = tache?.description || '';
    document.getElementById('tacheDate').value = tache?.date
        ? formatDateISO(new Date(tache.date))
        : formatDateISO(new Date());
    document.getElementById('tacheHeure').value = tache?.heure || '';
    document.getElementById('tachePriorite').value = tache?.priorite || 'normale';
    document.getElementById('tacheStatut').value = tache?.statut || 'A_FAIRE';
    document.getElementById('tacheEmploye').value = tache?.employe || 'Non assigne';
    document.getElementById('tacheLieu').value = tache?.lieu || '';
    document.getElementById('tacheCommande').value = tache?.commande_id || '';

    document.querySelectorAll('#tacheCoAssignes .co-assigne-btn').forEach(btn => {
        const name = btn.dataset.name;
        const isCo = Array.isArray(tache?.co_assignes) && tache.co_assignes.includes(name);
        btn.classList.toggle('active', isCo);
    });

    openModal('tacheModal');
}

function openTacheModalForDate(dateISO){
    openTacheModal();
    document.getElementById('tacheDate').value = dateISO;
}

function editTache(id){
    const t = tachesData.find(x => x.id === id);
    if(t) openTacheModal(t);
    else showToast('Tache introuvable', 'error');
}

async function saveTache(e){
    e.preventDefault();
    const id = document.getElementById('tacheEditId').value;

    const co = [];
    document.querySelectorAll('#tacheCoAssignes .co-assigne-btn.active').forEach(b => co.push(b.dataset.name));

    const data = {
        titre: document.getElementById('tacheTitre').value.trim(),
        description: document.getElementById('tacheDescription').value.trim() || null,
        date: document.getElementById('tacheDate').value,
        heure: document.getElementById('tacheHeure').value || null,
        priorite: document.getElementById('tachePriorite').value,
        statut: document.getElementById('tacheStatut').value,
        employe: document.getElementById('tacheEmploye').value || 'Non assigne',
        lieu: document.getElementById('tacheLieu').value.trim() || null,
        commande_id: document.getElementById('tacheCommande').value ? parseInt(document.getElementById('tacheCommande').value) : null,
        co_assignes: co,
        done: document.getElementById('tacheStatut').value === 'TERMINE'
    };

    if(!data.titre){ showToast('Le titre est obligatoire', 'error'); return; }
    if(!data.date){ showToast('La date est obligatoire', 'error'); return; }

    const submitBtn = e.target.querySelector('button[type="submit"]');
    const originalText = submitBtn.innerHTML;
    submitBtn.disabled = true;
    submitBtn.innerHTML = '<span class="spinner"></span> Enregistrement...';

    try{
        if(id){
            await updateTache(parseInt(id), data);
            showToast('Tache modifiee')
            // 🔄 Refresh badges
            if (window.Badges) window.Badges.refresh();;
            if (window.notify) window.notify('📋 Tâche modifiée', data.titre, 'commande', '/planning');
        } else {
            data.created_by = (typeof getMyName === 'function') ? getMyName() : 'Inconnu';
            await addTache(data);
            showToast('Tache creee')
            // 🔄 Refresh badges
            if (window.Badges) window.Badges.refresh();;
            if (window.notify) window.notify('📋 Nouvelle tâche', data.titre + ' — prévue le ' + data.date, 'commande', '/planning');
        }
        closeModal('tacheModal');
        await reloadTaches();
        renderPlanning();
    }catch(err){
        console.error('Erreur saveTache:', err);
        showToast('Erreur: ' + err.message, 'error');
    } finally {
        submitBtn.disabled = false;
        submitBtn.innerHTML = originalText;
    }
}

async function toggleTacheDone(id){
    const t = tachesData.find(x => x.id === id);
    if(!t) return;
    const newDone = !t.done;
    try{
        await updateTache(id, { done: newDone, statut: newDone ? 'TERMINE' : 'A_FAIRE' });
        t.done = newDone;
        t.statut = newDone ? 'TERMINE' : 'A_FAIRE';
        renderPlanning();
        showToast(newDone ? 'Tache terminee' : 'Tache rouverte');
    }catch(err){
        showToast('Erreur: ' + err.message, 'error');
    }
}

async function deleteTacheItem(id){
    const t = tachesData.find(x => x.id === id);
    if(!t){ showToast('Tache introuvable', 'error'); return; }
    showConfirm('Supprimer la tache "' + t.titre + '" ?', 'Confirmation', async () => {
        try{
            await deleteTache(id);
            showToast('Tache supprimee')
            // 🔄 Refresh badges
            if (window.Badges) window.Badges.refresh();;
            await reloadTaches();
            renderPlanning();
        }catch(err){
            showToast('Erreur: ' + err.message, 'error');
        }
    });
}

function showTacheDetail(id){
    const t = tachesData.find(x => x.id === id);
    if(!t){ showToast('Tache introuvable', 'error'); return; }

    const commande = (commandesData || []).find(c => c.id === t.commande_id);
    const priorite = t.priorite || 'normale';
    const isDone = t.done || t.statut === 'TERMINE';

    document.getElementById('detailTacheModalType').textContent = 'Detail de la tache';

    let html = '<div style="padding:16px;background:linear-gradient(135deg,rgba(139,92,246,0.1),rgba(56,189,248,0.05));border-radius:14px;margin-bottom:14px;border:1px solid var(--border-glass);">'
        + '<div style="font-size:18px;font-weight:800;color:var(--text);margin-bottom:6px;">' + escapeHtml(t.titre || '') + '</div>'
        + '<div style="display:flex;gap:6px;flex-wrap:wrap;">'
        + '<span class="badge-esm ' + getPrioriteClass(priorite) + '">' + priorite + '</span>'
        + '<span class="badge-esm ' + (isDone ? 'success' : 'warning') + '">' + (isDone ? 'TERMINE' : (t.statut || 'A_FAIRE')) + '</span>'
        + '</div>'
        + '</div>';

    html += '<div class="detail-row"><span class="label">Date</span><span class="value">' + formatDateFRLong(t.date) + '</span></div>';
    if(t.heure) html += '<div class="detail-row"><span class="label">Heure</span><span class="value">' + escapeHtml(t.heure) + '</span></div>';
    html += '<div class="detail-row"><span class="label">Employe</span><span class="value">' + escapeHtml(t.employe || 'Non assigne') + '</span></div>';
    if(Array.isArray(t.co_assignes) && t.co_assignes.length > 0){
        html += '<div class="detail-row"><span class="label">Co-assignes</span><span class="value">' + t.co_assignes.map(escapeHtml).join(', ') + '</span></div>';
    }
    if(t.lieu) html += '<div class="detail-row"><span class="label">Lieu</span><span class="value">' + escapeHtml(t.lieu) + '</span></div>';
    if(commande) html += '<div class="detail-row"><span class="label">Commande</span><span class="value">' + escapeHtml(commande.nom || '') + '</span></div>';
    if(t.description) html += '<div class="detail-row"><span class="label">Description</span><span class="value" style="white-space:pre-wrap;">' + escapeHtml(t.description) + '</span></div>';
    if(t.created_by) html += '<div class="detail-row"><span class="label">Creee par</span><span class="value">' + escapeHtml(t.created_by) + '</span></div>';

    document.getElementById('detailTacheModalBody').innerHTML = html;
    document.getElementById('detailTacheModalActions').innerHTML =
        '<button class="btn-esm" onclick="closeModal(\'detailTacheModal\');toggleTacheDone(' + id + ')"><i class="bi bi-' + (isDone ? 'arrow-counterclockwise' : 'check') + '"></i> ' + (isDone ? 'Rouvrir' : 'Marquer fait') + '</button>'
        + '<button class="btn-esm" onclick="closeModal(\'detailTacheModal\');editTache(' + id + ')"><i class="bi bi-pencil-fill"></i> Modifier</button>'
        + '<button class="btn-ghost" onclick="closeModal(\'detailTacheModal\');deleteTacheItem(' + id + ')"><i class="bi bi-trash-fill"></i> Supprimer</button>'
        + '<button class="btn-ghost" onclick="closeModal(\'detailTacheModal\')"><i class="bi bi-arrow-left"></i> Retour</button>';
    openModal('detailTacheModal');
}

// ============================================================
// ===== EXPORT EXCEL =====
// ============================================================
function exportPlanningExcel(){
    if(typeof XLSX === 'undefined'){ showToast('Excel non charge', 'error'); return; }
    try{
        const headers = ['Titre', 'Description', 'Date', 'Heure', 'Employe', 'Co-assignes', 'Lieu', 'Priorite', 'Statut', 'Fait', 'Commande'];
        const rows = [headers];
        planningFiltered.forEach(t => {
            const commande = (commandesData || []).find(c => c.id === t.commande_id);
            rows.push([
                t.titre || '', t.description || '',
                t.date ? formatDateFR(t.date) : '', t.heure || '',
                t.employe || '',
                Array.isArray(t.co_assignes) ? t.co_assignes.join(', ') : '',
                t.lieu || '', t.priorite || 'normale', t.statut || 'A_FAIRE',
                t.done ? 'Oui' : 'Non',
                commande ? commande.nom : ''
            ]);
        });
        const ws = XLSX.utils.aoa_to_sheet(rows);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'Planning');
        XLSX.writeFile(wb, 'Planning_' + new Date().toISOString().split('T')[0] + '.xlsx');
        showToast('Export Planning reussi');
    }catch(err){
        showToast('Erreur export: ' + err.message, 'error');
    }
}

// ============================================================
// ===== UTILITAIRES =====
// ============================================================
async function reloadTaches(){
    try{
        tachesData = await getTaches();
    }catch(e){ console.warn('Erreur reloadTaches:', e); }
}

// ============================================================
// ===== EXPOSITION GLOBALE =====
// ============================================================
window.switchPlanningView = switchPlanningView;
window.navigatePlanning = navigatePlanning;
window.filterPlanning = filterPlanning;
window.resetFiltersPlanning = resetFiltersPlanning;
window.openTacheModal = openTacheModal;
window.openTacheModalForDate = openTacheModalForDate;
window.editTache = editTache;
window.saveTache = saveTache;
window.toggleTacheDone = toggleTacheDone;
window.deleteTacheItem = deleteTacheItem;
window.showTacheDetail = showTacheDetail;
window.exportPlanningExcel = exportPlanningExcel;
window.toggleCoAssigne = toggleCoAssigne;
window.reloadTaches = reloadTaches;
window.filterByKpi = filterByKpi;
window.updatePlanningStats = updatePlanningStats;
window.toggleTacheSelection = toggleTacheSelection;
window.toggleSelectAllTaches = toggleSelectAllTaches;
window.clearSelectionPlanning = clearSelectionPlanning;
window.bulkDeleteTaches = bulkDeleteTaches;
window.bulkExportTaches = bulkExportTaches;
window.bulkMarkTachesDone = bulkMarkTachesDone;

console.log('📦 page-planning.js chargé (v3.0 — filtre tâches perso)');
