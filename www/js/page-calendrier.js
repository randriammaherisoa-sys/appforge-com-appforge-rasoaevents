// ============================================================
// RASOA EVENTS - Page Calendrier unifie
// Fichier : js/page-calendrier.js
// Version : 3.0
// - Filtre selon le rôle (employé ne voit que commandes + tâches)
// ============================================================

var calView = 'mois';
var calDateRef = new Date();
var calFilter = 'all';

// ============================================================
// ===== HELPERS PERMISSIONS =====
// ============================================================
function isEmployeeRole(){
    if (typeof currentRole === 'undefined') return false;
    return currentRole === 'EMPLOYE';
}

// ============================================================
// ===== INITIALISATION =====
// ============================================================
document.addEventListener('DOMContentLoaded', async function(){
    console.log('Page Calendrier - initialisation');

    var ok = await initPage('calendrier');
    if(!ok) return;

    var loader = document.getElementById('loader');
    if(loader) loader.classList.add('hidden');
    var app = document.getElementById('app');
    if(app) app.classList.add('active');

    await loadAllData();

    // ✅ Adapter les filtres selon le rôle
    applyCalendrierRoleUI();

    renderCalendrier();

    console.log('Page Calendrier prete', isEmployeeRole() ? '(filtré employé)' : '');
});

/**
 * Adapte l'UI selon le rôle
 */
function applyCalendrierRoleUI(){
    if(!isEmployeeRole()) return;

    // Masquer les filtres Devis + Factures (employé ne les voit pas)
    document.querySelectorAll('.cal-filter[data-type="devis"], .cal-filter[data-type="factures"]').forEach(btn => {
        btn.style.display = 'none';
    });

    // Masquer les légendes correspondantes
    document.querySelectorAll('.cal-legend-item').forEach(item => {
        const txt = (item.textContent || '').toLowerCase();
        if(txt.includes('devis') || txt.includes('factures')){
            item.style.display = 'none';
        }
    });

    // Ajouter un badge
    const heroLeft = document.querySelector('.cal-hero-left');
    if(heroLeft && !heroLeft.querySelector('.cal-role-badge')){
        const badge = document.createElement('div');
        badge.className = 'cal-role-badge';
        badge.innerHTML = '<i class="bi bi-person-check-fill"></i> Vue employé';
        badge.style.cssText = [
            'display:inline-flex',
            'align-items:center',
            'gap:6px',
            'font-size:10px',
            'font-weight:800',
            'text-transform:uppercase',
            'letter-spacing:0.08em',
            'padding:4px 10px',
            'border-radius:999px',
            'background:rgba(6,182,212,0.15)',
            'color:#67e8f9',
            'border:1px solid rgba(6,182,212,0.3)',
            'margin-top:6px'
        ].join(';');
        heroLeft.appendChild(badge);
    }
}

// ============================================================
// ===== HELPERS DATE =====
// ============================================================
function calGetMonday(date){
    var d = new Date(date);
    var day = d.getDay();
    var diff = (day === 0 ? -6 : 1 - day);
    d.setDate(d.getDate() + diff);
    d.setHours(0,0,0,0);
    return d;
}
function calFormatISO(d){ return d.toISOString().split('T')[0]; }

// ============================================================
// ===== NAVIGATION =====
// ============================================================
function calNavigate(dir){
    var d = new Date(calDateRef);
    if(calView === 'mois'){
        d.setMonth(d.getMonth() + dir);
    } else {
        d.setDate(d.getDate() + (dir * 7));
    }
    calDateRef = d;
    renderCalendrier();
}

function calToday(){
    calDateRef = new Date();
    renderCalendrier();
}

function calSetView(v){
    calView = v;
    document.querySelectorAll('.cal-view-btn').forEach(function(b){
        b.classList.toggle('active', b.dataset.view === v);
    });
    renderCalendrier();
}

function calSetFilter(f){
    calFilter = f;
    document.querySelectorAll('.cal-filter').forEach(function(b){
        b.classList.toggle('active', b.dataset.type === f);
    });
    renderCalendrier();
}

// ============================================================
// ===== COLLECTE DES EVENEMENTS =====
// ============================================================
function calCollectEvents(){
    var events = [];
    var employee = isEmployeeRole();
    var myName = '';
    if(employee && typeof getMyName === 'function'){
        myName = getMyName().toLowerCase();
    }

    // --- COMMANDES (toujours visible) ---
    if(calFilter === 'all' || calFilter === 'commandes'){
        (commandesData || []).forEach(function(c){
            if(!c.date) return;
            var d = new Date(c.date);
            if(isNaN(d.getTime())) return;
            events.push({
                date: d,
                type: 'commandes',
                color: '#8B5CF6',
                icon: 'bi-folder-fill',
                label: c.nom || 'Commande',
                sub: (c.statut || 'EN_COURS'),
                id: c.id,
                link: './commandes.html'
            });
        });
    }

    // --- TACHES (filtré pour employé) ---
    if(calFilter === 'all' || calFilter === 'taches'){
        (tachesData || []).forEach(function(t){
            if(!t.date) return;
            var d = new Date(t.date);
            if(isNaN(d.getTime())) return;

            // ✅ Filtre employé : uniquement ses tâches
            if(employee && myName){
                var emp = (t.employe || '').toLowerCase();
                var co = Array.isArray(t.co_assignes) ? t.co_assignes.map(x => String(x).toLowerCase()) : [];
                if(emp !== myName && !co.includes(myName)) return;
            }

            var isLate = !t.done && d < new Date(new Date().setHours(0,0,0,0));
            events.push({
                date: d,
                type: 'taches',
                color: isLate ? '#EF4444' : '#06B6D4',
                icon: 'bi-check2-square',
                label: t.titre || 'Tache',
                sub: (t.employe || 'Non assigne'),
                id: t.id,
                link: './planning.html'
            });
        });
    }

    // --- DEVIS (masqué pour employé) ---
    if(!employee && (calFilter === 'all' || calFilter === 'devis')){
        (devisData || []).forEach(function(d){
            if(!d.date_validite) return;
            var dv = new Date(d.date_validite);
            if(isNaN(dv.getTime())) return;
            events.push({
                date: dv,
                type: 'devis',
                color: '#F59E0B',
                icon: 'bi-file-earmark-text-fill',
                label: 'DEV-' + String(d.id).padStart(5, '0'),
                sub: d.statut || 'BROUILLON',
                id: d.id,
                link: './devis.html'
            });
        });
    }

    // --- FACTURES (masqué pour employé) ---
    if(!employee && (calFilter === 'all' || calFilter === 'factures')){
        (facturesData || []).forEach(function(f){
            if(!f.date_echeance) return;
            var de = new Date(f.date_echeance);
            if(isNaN(de.getTime())) return;
            events.push({
                date: de,
                type: 'factures',
                color: '#10B981',
                icon: 'bi-receipt',
                label: 'FAC-' + String(f.id).padStart(5, '0'),
                sub: f.statut || 'EN_ATTENTE',
                id: f.id,
                link: './factures.html'
            });
        });
    }

    return events;
}

// ============================================================
// ===== RENDU =====
// ============================================================
function renderCalendrier(){
    var container = document.getElementById('calContainer');
    if(!container) return;

    // Titre du mois/semaine
    var titleEl = document.getElementById('calMonthTitle');
    if(titleEl){
        if(calView === 'mois'){
            titleEl.textContent = calDateRef.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
        } else {
            var monday = calGetMonday(calDateRef);
            var sunday = new Date(monday); sunday.setDate(sunday.getDate() + 6);
            titleEl.textContent = 'Semaine du ' + monday.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }) + ' au ' + sunday.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });
        }
    }

    var events = calCollectEvents();

    if(calView === 'mois'){
        renderCalMois(container, events);
    } else {
        renderCalSemaine(container, events);
    }
}

// ============================================================
// ===== VUE MOIS =====
// ============================================================
function renderCalMois(container, events){
    var year = calDateRef.getFullYear();
    var month = calDateRef.getMonth();
    var firstDay = new Date(year, month, 1);
    var lastDay = new Date(year, month + 1, 0);
    var startDay = (firstDay.getDay() === 0 ? 6 : firstDay.getDay() - 1);

    var jours = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];
    var todayISO = calFormatISO(new Date());
    var html = '<div class="cal-grid">';

    jours.forEach(function(j){
        html += '<div class="cal-day-header">' + j + '</div>';
    });

    for(var i = 0; i < startDay; i++){
        html += '<div class="cal-day-cell empty"></div>';
    }

    for(var day = 1; day <= lastDay.getDate(); day++){
        var d = new Date(year, month, day);
        var dISO = calFormatISO(d);
        var isToday = dISO === todayISO;
        var dayEvents = events.filter(function(e){ return calFormatISO(e.date) === dISO; });

        html += '<div class="cal-day-cell' + (isToday ? ' today' : '') + '">';
        html += '<div class="cal-day-num">' + day + '</div>';

        if(dayEvents.length > 0){
            html += '<div class="cal-events">';
            dayEvents.slice(0, 3).forEach(function(e){
                html += '<div class="cal-event" style="--evt-color:' + e.color + ';" onclick="calOpenEvent(\'' + e.link + '\')" title="' + escapeHtml(e.label) + '">'
                    + '<i class="bi ' + e.icon + '"></i>'
                    + '<span class="cal-event-label">' + escapeHtml(e.label) + '</span>'
                    + '</div>';
            });
            if(dayEvents.length > 3){
                html += '<div class="cal-event-more">+' + (dayEvents.length - 3) + '</div>';
            }
            html += '</div>';
        }

        html += '</div>';
    }

    html += '</div>';
    container.innerHTML = html;
}

// ============================================================
// ===== VUE SEMAINE =====
// ============================================================
function renderCalSemaine(container, events){
    var monday = calGetMonday(calDateRef);
    var jours = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];
    var todayISO = calFormatISO(new Date());
    var html = '<div class="cal-week-view">';

    for(var i = 0; i < 7; i++){
        var d = new Date(monday); d.setDate(d.getDate() + i);
        var dISO = calFormatISO(d);
        var isToday = dISO === todayISO;
        var dayEvents = events.filter(function(e){ return calFormatISO(e.date) === dISO; });

        html += '<div class="cal-week-day' + (isToday ? ' today' : '') + '">';
        html += '<div class="cal-week-day-header">'
            + '<div class="cal-week-day-name">' + jours[i] + '</div>'
            + '<div class="cal-week-day-num">' + d.getDate() + ' ' + d.toLocaleDateString('fr-FR', { month: 'short' }) + '</div>'
            + '</div>';

        if(dayEvents.length === 0){
            html += '<div class="cal-week-empty">Libre</div>';
        } else {
            dayEvents.forEach(function(e){
                html += '<div class="cal-event" style="--evt-color:' + e.color + ';" onclick="calOpenEvent(\'' + e.link + '\')">'
                    + '<i class="bi ' + e.icon + '"></i>'
                    + '<div class="cal-event-body">'
                    + '<div class="cal-event-label">' + escapeHtml(e.label) + '</div>'
                    + '<div class="cal-event-sub">' + escapeHtml(e.sub) + '</div>'
                    + '</div>'
                    + '</div>';
            });
        }

        html += '</div>';
    }

    html += '</div>';
    container.innerHTML = html;
}

// ============================================================
// ===== ACTIONS =====
// ============================================================
function calOpenEvent(link){
    if(link) window.location.href = link;
}

// Exposition
window.calNavigate = calNavigate;
window.calToday = calToday;
window.calSetView = calSetView;
window.calSetFilter = calSetFilter;
window.calOpenEvent = calOpenEvent;
window.renderCalendrier = renderCalendrier;

console.log('📦 page-calendrier.js chargé (v3.0 — filtre employé)');
