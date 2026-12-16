// ============================================================
// RASOA EVENTS - Page Aujourd'hui
// Fichier : js/page-aujourdhui.js
// ============================================================

async function initAujourdhuiPage(){
    console.log("🚀 initAujourdhuiPage DÉMARRÉ");

    // 1. Masquer le loader TOUT DE SUITE (pour voir la page)
    var loader = document.getElementById('loader');
    if(loader) loader.classList.add('hidden');

    var app = document.getElementById('app');
    if(app) app.classList.add('active');

    console.log("🚀 Loader masqué, app activée");

    // 2. Init page (session + permissions)
    var ok = await initPage('aujourdhui');
    if(!ok){
        console.warn("⚠️ initPage a retourné false");
        return;
    }

    console.log("🚀 initPage OK");

    // 3. Attendre 500ms que tout soit chargé
    await new Promise(function(r){ setTimeout(r, 500); });

    // 4. Lire le rôle (depuis plusieurs sources)
    var roleFromBody = document.body.getAttribute('data-user-role') || '';
    var roleFromVar = (typeof currentRole !== 'undefined') ? currentRole : '';
    var roleFromUser = '';

    if(typeof currentUser !== 'undefined' && currentUser && currentUser.user_metadata){
        roleFromUser = currentUser.user_metadata.role || '';
    }

    console.log("🔍 roleFromBody =", roleFromBody);
    console.log("🔍 roleFromVar =", roleFromVar);
    console.log("🔍 roleFromUser =", roleFromUser);

    // 5. Prendre la première source non vide
    var role = roleFromBody || roleFromVar || roleFromUser || 'UNKNOWN';

    console.log("🔍 Rôle final détecté =", role);
        // ✅ Redirection pour les non-Admin/Manager
    if(role !== 'ADMIN' && role !== 'MANAGER'){
        console.warn('⛔ Accès refusé à aujourdhui. Rôle:', role);
        showToast('Accès réservé aux administrateurs et managers', 'error');
        setTimeout(function(){ window.location.href = '/dashboard'; }, 1500);
        return;
    }
    // 6. NE PAS REDIRIGER - On continue dans tous les cas pour voir la page
    // ⚠️ La redirection sera réactivée une fois qu'on aura identifié le bug

    // 7. Charger les données
    try {
        await loadAllData();
        console.log("🚀 Données chargées");
    } catch(e) {
        console.error("❌ Erreur loadAllData:", e);
    }

    // 8. Rendu
    try {
        renderAujourdhui();
        console.log("✅ Page Aujourd'hui rendue avec succès");
    } catch(e) {
        console.error("❌ Erreur renderAujourdhui:", e);
    }
}

/* ============================================================
   RENDU PRINCIPAL
   ============================================================ */
function renderAujourdhui(){
    var now = new Date();

    var dayNames = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'];
    var monthNames = ['janvier', 'fevrier', 'mars', 'avril', 'mai', 'juin', 'juillet', 'aout', 'septembre', 'octobre', 'novembre', 'decembre'];
    var dateStr = dayNames[now.getDay()] + ' ' + now.getDate() + ' ' + monthNames[now.getMonth()] + ' ' + now.getFullYear();

    var h = now.getHours();
    var greeting = 'Bonjour';
    if(h >= 12 && h < 18) greeting = 'Bon apres-midi';
    else if(h >= 18) greeting = 'Bonsoir';

    var userName = 'Utilisateur';
    if(typeof currentUser !== 'undefined' && currentUser){
        userName = (currentUser.user_metadata && currentUser.user_metadata.full_name)
            || (currentUser.email ? currentUser.email.split('@')[0] : 'Utilisateur');
        userName = userName.split(' ')[0];
    }

    var greetEl = document.getElementById('todayGreeting');
    var nameEl = document.getElementById('todayName');
    var dateEl = document.getElementById('todayDate');
    if(greetEl) greetEl.textContent = greeting;
    if(nameEl) nameEl.textContent = userName;
    if(dateEl) dateEl.textContent = dateStr;

    renderUrgent(now);
    renderAgenda(now);
    renderTasks(now);
    renderFinance(now);
    renderEvents(now);
}

/* ============================================================
   ACTIONS URGENTES
   ============================================================ */
function renderUrgent(now){
    var container = document.getElementById('todayUrgent');
    if(!container) return;

    var todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    var items = [];

    var lateTasks = (tachesData || []).filter(function(t){
        if(t.done || t.statut === 'TERMINE' || t.statut_validation === 'REFUSE') return false;
        if(!t.date) return false;
        return new Date(t.date) < todayStart;
    });
    if(lateTasks.length > 0){
        items.push({
            icon: '!',
            label: lateTasks.length + ' tache' + (lateTasks.length > 1 ? 's' : '') + ' en retard',
            detail: lateTasks.slice(0, 2).map(function(t){ return t.titre; }).join(', '),
            link: './planning.html',
            color: 'danger'
        });
    }

    var sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    var devisToRelance = (devisData || []).filter(function(d){
        if(d.statut !== 'ENVOYE') return false;
        if(!d.date) return false;
        return new Date(d.date) < sevenDaysAgo;
    });
    if(devisToRelance.length > 0){
        items.push({
            icon: '@',
            label: devisToRelance.length + ' devis a relancer',
            detail: 'Envoyes depuis +7 jours',
            link: './devis.html',
            color: 'warning'
        });
    }

    var facturesImpayees = (facturesData || []).filter(function(f){
        if(f.statut === 'PAYEE' || f.statut === 'ANNULEE') return false;
        if(!f.date_echeance) return false;
        return new Date(f.date_echeance) < todayStart;
    });
    if(facturesImpayees.length > 0){
        items.push({
            icon: '$',
            label: facturesImpayees.length + ' facture' + (facturesImpayees.length > 1 ? 's' : '') + ' impayee' + (facturesImpayees.length > 1 ? 's' : ''),
            detail: 'Echeance depassee',
            link: './factures.html',
            color: 'danger'
        });
    }

    if(items.length === 0){
        container.innerHTML = '';
        return;
    }

    container.innerHTML = '<div class="today-urgent-title">Action immediate (' + items.length + ')</div>'
        + '<div class="today-urgent-list">'
        + items.map(function(item){
            return '<a href="' + item.link + '" class="today-urgent-item ' + item.color + '">'
                + '<span class="tu-icon">' + item.icon + '</span>'
                + '<div class="tu-content">'
                + '<div class="tu-label">' + escapeHtml(item.label) + '</div>'
                + '<div class="tu-detail">' + escapeHtml(item.detail) + '</div>'
                + '</div>'
                + '<i class="bi bi-chevron-right tu-arrow"></i>'
                + '</a>';
        }).join('')
        + '</div>';
}

/* ============================================================
   AGENDA
   ============================================================ */
function renderAgenda(now){
    var container = document.getElementById('todayAgenda');
    var countEl = document.getElementById('todayAgendaCount');
    if(!container) return;

    var todayISO = now.toISOString().split('T')[0];

    var todayTasks = (tachesData || []).filter(function(t){
        if(!t.date) return false;
        return new Date(t.date).toISOString().split('T')[0] === todayISO;
    }).sort(function(a, b){
        return (a.heure || '99:99').localeCompare(b.heure || '99:99');
    });

    var todayEvents = (commandesData || []).filter(function(c){
        if(!c.date) return false;
        return new Date(c.date).toISOString().split('T')[0] === todayISO;
    });

    var total = todayTasks.length + todayEvents.length;
    if(countEl) countEl.textContent = total;

    if(total === 0){
        container.innerHTML = '<div class="empty-state-small">'
            + '<i class="bi bi-calendar-check"></i>'
            + '<p>Aucun evenement aujourd hui</p>'
            + '</div>';
        return;
    }

    var html = '';

    todayEvents.forEach(function(c){
        html += '<div class="today-agenda-item event">'
            + '<div class="tai-time"><i class="bi bi-calendar-event-fill"></i></div>'
            + '<div class="tai-content">'
            + '<div class="tai-title">' + escapeHtml(c.nom || 'Sans nom') + '</div>'
            + '<div class="tai-meta">Evenement - ' + (c.statut || 'EN_COURS') + '</div>'
            + '</div>'
            + '</div>';
    });

    todayTasks.forEach(function(t){
        var isDone = t.done || t.statut === 'TERMINE';
        var priority = t.priorite || 'normale';
        html += '<div class="today-agenda-item task' + (isDone ? ' done' : '') + ' ' + priority + '" onclick="showTacheDetail(' + t.id + ')">'
            + '<div class="tai-time">' + (t.heure || '-') + '</div>'
            + '<div class="tai-content">'
            + '<div class="tai-title">' + escapeHtml(t.titre || '') + '</div>'
            + '<div class="tai-meta">' + escapeHtml(t.employe || 'Non assigne') + (t.lieu ? ' - ' + escapeHtml(t.lieu) : '') + '</div>'
            + '</div>'
            + '<button class="tai-check" onclick="event.stopPropagation();toggleTacheDone(' + t.id + ')">'
            + '<i class="bi bi-' + (isDone ? 'check-circle-fill' : 'circle') + '"></i>'
            + '</button>'
            + '</div>';
    });

    container.innerHTML = html;
}

/* ============================================================
   TACHES DU JOUR
   ============================================================ */
function renderTasks(now){
    var container = document.getElementById('todayTasks');
    var countEl = document.getElementById('todayTasksCount');
    var statEl = document.getElementById('todayStatTasks');
    if(!container) return;

    var todayISO = now.toISOString().split('T')[0];

    var todayTasks = (tachesData || []).filter(function(t){
        if(!t.date) return false;
        return new Date(t.date).toISOString().split('T')[0] === todayISO;
    });

    if(countEl) countEl.textContent = todayTasks.length;
    if(statEl) statEl.textContent = todayTasks.length;

    if(todayTasks.length === 0){
        container.innerHTML = '<div class="empty-state-small">'
            + '<i class="bi bi-check2-circle"></i>'
            + '<p>Aucune tache prevue aujourd hui</p>'
            + '</div>';
        return;
    }

    container.innerHTML = todayTasks.slice(0, 8).map(function(t){
        var isDone = t.done || t.statut === 'TERMINE';
        return '<div class="today-task-item' + (isDone ? ' done' : '') + '" onclick="showTacheDetail(' + t.id + ')">'
            + '<button class="tti-check" onclick="event.stopPropagation();toggleTacheDone(' + t.id + ')">'
            + '<i class="bi bi-' + (isDone ? 'check-circle-fill' : 'circle') + '"></i>'
            + '</button>'
            + '<div class="tti-content">'
            + '<div class="tti-title">' + escapeHtml(t.titre || '') + '</div>'
            + '<div class="tti-meta">'
            + (t.heure ? '<span>' + t.heure + '</span>' : '')
            + (t.employe && t.employe !== 'Non assigne' ? '<span>' + escapeHtml(t.employe) + '</span>' : '')
            + '</div>'
            + '</div>'
            + '</div>';
    }).join('')
    + (todayTasks.length > 8 ? '<div class="today-more">+ ' + (todayTasks.length - 8) + ' autres taches</div>' : '');
}

/* ============================================================
   URGENCES FINANCIERES
   ============================================================ */
function renderFinance(now){
    var container = document.getElementById('todayFinance');
    var countEl = document.getElementById('todayFinanceCount');
    if(!container) return;

    var todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    var impayees = (facturesData || []).filter(function(f){
        if(f.statut === 'PAYEE' || f.statut === 'ANNULEE') return false;
        if(!f.date_echeance) return false;
        return new Date(f.date_echeance) < todayStart;
    });

    var nextWeek = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
    var devisExpirant = (devisData || []).filter(function(d){
        if(d.statut !== 'ENVOYE') return false;
        if(!d.date_validite) return false;
        var dv = new Date(d.date_validite);
        return dv >= todayStart && dv <= nextWeek;
    });

    var total = impayees.length + devisExpirant.length;
    if(countEl) countEl.textContent = total;

    if(total === 0){
        container.innerHTML = '<div class="empty-state-small">'
            + '<i class="bi bi-check2-circle"></i>'
            + '<p>Aucune urgence financiere</p>'
            + '</div>';
        return;
    }

    var html = '';

    impayees.slice(0, 4).forEach(function(f){
        var client = (clientsData || []).find(function(c){ return c.id === f.client_id; });
        html += '<div class="today-finance-item danger" onclick="window.location.href=\'./factures.html\'">'
            + '<span class="tfi-icon">$</span>'
            + '<div class="tfi-content">'
            + '<div class="tfi-title">FAC-' + String(f.id).padStart(5, '0') + '</div>'
            + '<div class="tfi-meta">' + escapeHtml(client ? client.nom : '-') + ' - ' + ((f.montant || 0).toLocaleString('fr-FR')) + ' Ar</div>'
            + '</div>'
            + '<i class="bi bi-chevron-right tfi-arrow"></i>'
            + '</div>';
    });

    devisExpirant.slice(0, 3).forEach(function(d){
        var client = (clientsData || []).find(function(c){ return c.id === d.client_id; });
        html += '<div class="today-finance-item warning" onclick="window.location.href=\'./devis.html\'">'
            + '<span class="tfi-icon">!</span>'
            + '<div class="tfi-content">'
            + '<div class="tfi-title">DEV-' + String(d.id).padStart(5, '0') + '</div>'
            + '<div class="tfi-meta">' + escapeHtml(client ? client.nom : '-') + ' - expire bientot</div>'
            + '</div>'
            + '<i class="bi bi-chevron-right tfi-arrow"></i>'
            + '</div>';
    });

    container.innerHTML = html;
}

/* ============================================================
   EVENEMENTS A VENIR (7 JOURS)
   ============================================================ */
function renderEvents(now){
    var container = document.getElementById('todayEvents');
    var countEl = document.getElementById('todayEventsCount');
    var statEl = document.getElementById('todayStatEvents');
    if(!container) return;

    var todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    var nextWeek = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

    var upcoming = (commandesData || []).filter(function(c){
        if(!c.date) return false;
        if(c.statut === 'TERMINE' || c.statut === 'ANNULE') return false;
        var d = new Date(c.date);
        return d >= todayStart && d <= nextWeek;
    }).sort(function(a, b){
        return new Date(a.date) - new Date(b.date);
    });

    if(countEl) countEl.textContent = upcoming.length;
    if(statEl) statEl.textContent = upcoming.length;

    if(upcoming.length === 0){
        container.innerHTML = '<div class="empty-state-small">'
            + '<i class="bi bi-calendar-x"></i>'
            + '<p>Aucun evenement dans les 7 prochains jours</p>'
            + '</div>';
        return;
    }

    container.innerHTML = upcoming.slice(0, 5).map(function(c){
        var client = (clientsData || []).find(function(x){ return x.id === c.client_id; });
        var d = new Date(c.date);
        var day = String(d.getDate()).padStart(2, '0');
        var mon = d.toLocaleDateString('fr-FR', { month: 'short' }).toUpperCase();
        var daysLeft = Math.ceil((d - todayStart) / (1000 * 60 * 60 * 24));

        return '<div class="today-event-item" onclick="window.location.href=\'./commandes.html\'">'
            + '<div class="tei-date">'
            + '<div class="tei-day">' + day + '</div>'
            + '<div class="tei-mon">' + mon + '</div>'
            + '</div>'
            + '<div class="tei-content">'
            + '<div class="tei-title">' + escapeHtml(c.nom || 'Sans nom') + '</div>'
            + '<div class="tei-meta">' + escapeHtml(client ? client.nom : '-') + '</div>'
            + '</div>'
            + '<span class="tei-badge">J-' + daysLeft + '</span>'
            + '</div>';
    }).join('');
}

// Exposition globale
window.initAujourdhuiPage = initAujourdhuiPage;
window.renderAujourdhui = renderAujourdhui;
