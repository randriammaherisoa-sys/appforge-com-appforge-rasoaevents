// ============================================================
// RASOA EVENTS — Dashboard (page /dashboard)
// Fichier : js/page-dashboard.js
// Version : 4.0 — Logique financière corrigée
//  - CA encaissé réel (basé sur les factures)
//  - Dépenses (basé sur les ressources des commandes)
//  - Bénéfice = Encaissé - Dépenses
//  - Marge = Bénéfice / Encaissé × 100
// ============================================================

// ============================================================
// ===== INITIALISATION DE LA PAGE =====
// ============================================================
document.addEventListener('DOMContentLoaded', async () => {
    console.log('📊 Dashboard — initialisation');

    const ok = await initPage('dashboard');
    if(!ok) return;

    // EMPLOYE : redirection vers aujourdhui (fusion dashboard = aujourd'hui)
    if (typeof currentRole !== 'undefined' && currentRole === 'EMPLOYE') {
        console.log('[dashboard] Rôle EMPLOYE → redirection vers aujourdhui.html');
        window.location.replace('./aujourdhui.html');
        return;
    }

    const loader = document.getElementById('loader');
    if(loader) loader.classList.add('hidden');

    const app = document.getElementById('app');
    if(app) app.classList.add('active');

    await loadAllData();

    updateDashboard();
    initCharts();

    console.log('✅ Dashboard prêt');
});

// ============================================================
// ===== HELPERS =====
// ============================================================
function fmt(v){
    return (typeof fmtMoney === 'function')
        ? fmtMoney(v)
        : (parseFloat(v) || 0).toLocaleString('fr-FR') + ' Ar';
}

function fmtDate(d){
    if(!d) return '—';
    return (typeof formatDateBySettings === 'function')
        ? formatDateBySettings(d)
        : new Date(d).toLocaleDateString('fr-FR');
}

function fFmtDashboard(v){
    if (typeof fmtMoney === 'function') return fmtMoney(v);
    return (parseFloat(v) || 0).toLocaleString('fr-FR') + ' Ar';
}

function toNum(v){
    if (v === null || v === undefined || v === '') return 0;
    const n = parseFloat(v);
    return isNaN(n) || !isFinite(n) ? 0 : n;
}

// ============================================================
// ===== CALCUL CENTRALISÉ DES KPI FINANCIERS =====
// Logique métier :
//   - CA encaissé = Σ factures payées + Σ acomptes sur factures non payées
//   - Dépenses    = Σ ressources des commandes (non annulées)
//   - Bénéfice    = Encaissé - Dépenses
//   - Marge       = Bénéfice / Encaissé × 100
// ============================================================
function computeDepensesBenefice(){
    // ---------- 1. ENCAISSEMENTS RÉELS (via factures) ----------
    let totalEncaisse = 0;
    let totalFacture = 0;
    let totalImpaye = 0;
    let nbFactures = 0;
    let nbFacturesPayees = 0;

    (facturesData || []).forEach(function(f){
        if (f.statut === 'ANNULEE') return;
        nbFactures++;

        const ttc = toNum(f.total_ttc || f.montant);
        const acompte = toNum(f.acompte);

        totalFacture += ttc;

        if (f.statut === 'PAYEE') {
            totalEncaisse += ttc;
            nbFacturesPayees++;
        } else {
            totalEncaisse += acompte;
            totalImpaye += Math.max(0, ttc - acompte);
        }
    });

    // ---------- 2. DÉPENSES (ressources des commandes) ----------
    let totalDepenses = 0;
    let totalDepensesTerminees = 0;
    const detailParCommande = [];

    (commandesData || []).forEach(function(c){
        if (c.statut === 'ANNULE') return;

        // Dépenses = somme des ressources
        const ressources = (ressourcesData || []).filter(r =>
            Number(r.commande_id) === Number(c.id)
        );
        const depenses = ressources.reduce(function(sum, r){
            const totalR = toNum(r.total)
                || (toNum(r.quantite) * toNum(r.cout_unitaire));
            return sum + totalR;
        }, 0);

        totalDepenses += depenses;
        if (c.statut === 'TERMINE') {
            totalDepensesTerminees += depenses;
        }

        // CA encaissé sur cette commande (via ses factures liées)
        const facturesLiees = (facturesData || []).filter(f =>
            Number(f.commande_id) === Number(c.id) && f.statut !== 'ANNULEE'
        );

        let caEncaisse = 0;
        let caFacture = 0;
        facturesLiees.forEach(function(f){
            const ttc = toNum(f.total_ttc || f.montant);
            const ac = toNum(f.acompte);
            caFacture += ttc;
            caEncaisse += (f.statut === 'PAYEE' ? ttc : ac);
        });

        const benefice = caEncaisse - depenses;
        const marge = caEncaisse > 0 ? Math.round((benefice / caEncaisse) * 100) : 0;

        detailParCommande.push({
            id: c.id,
            nom: c.nom || 'Sans nom',
            statut: c.statut || 'EN_COURS',
            date: c.date,
            montant: caEncaisse,                          // CA encaissé (réel)
            montantCommande: toNum(c.montant),            // Montant théorique de la commande
            caFacture: caFacture,                         // CA facturé
            depenses: depenses,
            benefice: benefice,
            marge: marge,
            nbRessources: ressources.length,
            nbFactures: facturesLiees.length
        });
    });

    // Trier par bénéfice décroissant
    detailParCommande.sort(function(a, b){ return b.benefice - a.benefice; });

    // ---------- 3. CALCUL GLOBAL ----------
    const totalBenefice = totalEncaisse - totalDepenses;
    const margeGlobale = totalEncaisse > 0
        ? Math.round((totalBenefice / totalEncaisse) * 100)
        : 0;

    return {
        totalVentes: totalEncaisse,          // compatibilité
        totalEncaisse: totalEncaisse,
        totalFacture: totalFacture,
        totalImpaye: totalImpaye,
        totalDepenses: totalDepenses,
        totalDepensesTerminees: totalDepensesTerminees,
        totalBenefice: totalBenefice,
        margeGlobale: margeGlobale,
        nbFactures: nbFactures,
        nbFacturesPayees: nbFacturesPayees,
        nbCommandes: detailParCommande.length,
        detailParCommande: detailParCommande
    };
}

// ============================================================
// ===== ANIMATION DES NOMBRES =====
// ============================================================
function animateNumber(el, target, opts){
    opts = opts || {};
    if(!el) return;
    const duration = opts.duration || 900;
    const suffix = opts.suffix || '';
    const isMoney = opts.money || false;
    const start = parseFloat((el.textContent || '0').replace(/[^0-9.-]/g, '')) || 0;
    const startTime = performance.now();

    const kpiCard = el.closest('.kpi-premium');
    if(kpiCard){
        kpiCard.classList.remove('updated');
        void kpiCard.offsetWidth;
        kpiCard.classList.add('updated');
    }

    function tick(t){
        const p = Math.min(1, (t - startTime) / duration);
        const eased = 1 - Math.pow(1 - p, 3);
        const current = Math.round(start + (target - start) * eased);
        el.textContent = current.toLocaleString('fr-FR') + (isMoney ? ' Ar' : '') + suffix;
        if(p < 1) requestAnimationFrame(tick);
        else el.textContent = target.toLocaleString('fr-FR') + (isMoney ? ' Ar' : '') + suffix;
    }
    requestAnimationFrame(tick);
}

// ============================================================
// ===== SPARKLINE =====
// ============================================================
function drawSparkline(svgEl, values, color){
    if(!svgEl || !values || values.length < 2){ if(svgEl) svgEl.innerHTML = ''; return; }
    const w = 56, h = 24, pad = 2;
    const max = Math.max.apply(null, values.concat([1]));
    const min = Math.min.apply(null, values.concat([0]));
    const range = max - min || 1;
    const stepX = (w - pad*2) / (values.length - 1);
    const points = values.map((v, i) => {
        const x = pad + i * stepX;
        const y = h - pad - ((v - min) / range) * (h - pad*2);
        return [x, y];
    });
    const linePath = points.map((p, i) => (i === 0 ? 'M' : 'L') + p[0].toFixed(2) + ' ' + p[1].toFixed(2)).join(' ');
    const areaPath = linePath + ' L ' + points[points.length-1][0].toFixed(2) + ' ' + h + ' L ' + points[0][0].toFixed(2) + ' ' + h + ' Z';
    const gradId = 'g_' + Math.random().toString(36).slice(2, 8);
    svgEl.innerHTML = '<defs>'
        + '<linearGradient id="' + gradId + '" x1="0" y1="0" x2="0" y2="1">'
        + '<stop offset="0%" stop-color="' + color + '" stop-opacity="0.45"/>'
        + '<stop offset="100%" stop-color="' + color + '" stop-opacity="0"/>'
        + '</linearGradient></defs>'
        + '<path d="' + areaPath + '" fill="url(#' + gradId + ')"/>'
        + '<path d="' + linePath + '" fill="none" stroke="' + color + '" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>'
        + '<circle cx="' + points[points.length-1][0].toFixed(2) + '" cy="' + points[points.length-1][1].toFixed(2) + '" r="2" fill="' + color + '"/>';
}

// ============================================================
// ===== HERO =====
// ============================================================
function renderHeroGreeting(){
    const h = new Date().getHours();
    let greet = '✦ Bonjour';
    if(h >= 12 && h < 18) greet = '☀ Bon après-midi';
    else if(h >= 18) greet = '✦ Bonsoir';
    const gEl = document.getElementById('dashGreeting');
    if(gEl) gEl.textContent = greet;
    const tEl = document.getElementById('dashHeroTitle');
    if(tEl){
        let nom = null;
        try{
            const p = localStorage.getItem('rasoa_profil');
            if(p) nom = JSON.parse(p).nom || null;
        }catch(e){}
        if(!nom && currentUser?.user_metadata?.full_name) nom = currentUser.user_metadata.full_name;
        const prenom = nom ? nom.split(' ')[0] : 'à vous';
        tEl.textContent = 'Ravi de vous revoir, ' + prenom + ' 👋';
    }
}

// ============================================================
// ===== BOUTONS PREMIUM =====
// ============================================================
function btnDetails(onclick, label){
    label = label || 'Détails';
    return '<button type="button" class="btn-card-details" onclick="' + onclick + '">'
        + '<i class="bi bi-arrows-angle-expand"></i> ' + label
        + '</button>';
}

function btnSeeAll(onclick, label, icon){
    label = label || 'Tout voir';
    icon = icon || 'bi-grid-3x3-gap-fill';
    return '<button type="button" class="btn-see-all" onclick="' + onclick + '">'
        + '<i class="bi ' + icon + '"></i>'
        + '<span>' + label + '</span>'
        + '<i class="bi bi-arrow-right"></i>'
        + '</button>';
}

// ============================================================
// ===== UPDATE DASHBOARD =====
// ============================================================
function updateDashboard(){
    renderHeroGreeting();

    const now = new Date();
    const debutMois = new Date(now.getFullYear(), now.getMonth(), 1);

    // ---- HERO SUB ----
    const subEl = document.getElementById('dashHeroSub');
    if(subEl){
        const nbActives = commandesData.filter(p => p.statut === 'EN_COURS' || p.statut === 'PLANIFIE').length;
        const nbEvents7j = commandesData.filter(p => p.date
            && new Date(p.date) >= new Date()
            && new Date(p.date) <= new Date(Date.now() + 7*24*60*60*1000)
            && p.statut !== 'TERMINE' && p.statut !== 'ANNULE').length;
        subEl.textContent = nbActives + ' commande' + (nbActives > 1 ? 's' : '') + ' active' + (nbActives > 1 ? 's' : '')
            + ' · ' + nbEvents7j + ' événement' + (nbEvents7j > 1 ? 's' : '') + ' cette semaine';
    }

    // ============================================================
    // CALCUL CENTRALISÉ
    // ============================================================
    const finStats = computeDepensesBenefice();

    // ---- KPI CA (encaissé réel) ----
    const caEl = document.getElementById('kpiCA');
    if(caEl){
        const prev = toNum((caEl.textContent || '0').replace(/[^0-9.-]/g, ''));
        if(prev !== finStats.totalEncaisse) {
            animateNumber(caEl, finStats.totalEncaisse, { money: true, duration: 1000 });
        } else {
            caEl.textContent = fmt(finStats.totalEncaisse);
        }
    }

    // ---- CA du MOIS (encaissé réel sur le mois) ----
    let encaisseMois = 0;
    (facturesData || []).forEach(function(f){
        if (f.statut === 'ANNULEE') return;
        const dateF = f.date ? new Date(f.date) : null;
        if (!dateF || dateF < debutMois) return;

        const ttc = toNum(f.total_ttc || f.montant);
        const acompte = toNum(f.acompte);
        encaisseMois += (f.statut === 'PAYEE' ? ttc : acompte);
    });

    const caMoisEl = document.getElementById('kpiCAMois');
    if(caMoisEl) caMoisEl.textContent = fmt(encaisseMois);

    // ---- SPARK CA (6 derniers mois : encaissé par mois) ----
    const sparkCA = document.getElementById('sparkCA');
    if(sparkCA){
        const mois = [];
        for(let i = 5; i >= 0; i--){
            const m = new Date(now.getFullYear(), now.getMonth() - i, 1);
            const mFin = new Date(now.getFullYear(), now.getMonth() - i + 1, 1);
            let enc = 0;
            (facturesData || []).forEach(function(f){
                if (f.statut === 'ANNULEE') return;
                const d = f.date ? new Date(f.date) : null;
                if (!d || d < m || d >= mFin) return;
                const ttc = toNum(f.total_ttc || f.montant);
                const ac = toNum(f.acompte);
                enc += (f.statut === 'PAYEE' ? ttc : ac);
            });
            mois.push(enc);
        }
        drawSparkline(sparkCA, mois, '#10B981');
    }

    // ---- KPI COMMANDES ----
    const actives = commandesData.filter(p => p.statut === 'EN_COURS' || p.statut === 'PLANIFIE');
    const kcEl = document.getElementById('kpiCommandes');
    if(kcEl){
        const prev = parseInt((kcEl.textContent || '0').replace(/[^0-9]/g, '')) || 0;
        if(prev !== actives.length) animateNumber(kcEl, actives.length, { duration: 700 });
        else kcEl.textContent = actives.length;
    }
    const kceEl = document.getElementById('kpiCommandesEnCours');
    if(kceEl) kceEl.textContent = commandesData.filter(p => p.statut === 'EN_COURS').length;
    const kctEl = document.getElementById('kpiCommandesTermines');
    if(kctEl) kctEl.textContent = commandesData.filter(p => p.statut === 'TERMINE').length;

    const sparkCMD = document.getElementById('sparkCMD');
    if(sparkCMD){
        const mois = [];
        for(let i = 5; i >= 0; i--){
            const m = new Date(now.getFullYear(), now.getMonth() - i, 1);
            const md = commandesData.filter(p => p.date
                && new Date(p.date).getMonth() === m.getMonth()
                && new Date(p.date).getFullYear() === m.getFullYear());
            mois.push(md.length);
        }
        drawSparkline(sparkCMD, mois, '#8B5CF6');
    }

    // ---- KPI DEVIS ----
    const attente = devisData.filter(d => d.statut === 'ENVOYE' || d.statut === 'BROUILLON').length;
    const kaEl = document.getElementById('kpiAttente');
    if(kaEl){
        const prev = parseInt((kaEl.textContent || '0').replace(/[^0-9]/g, '')) || 0;
        if(prev !== attente) animateNumber(kaEl, attente, { duration: 700 });
        else kaEl.textContent = attente;
    }
    const sparkDEV = document.getElementById('sparkDEV');
    if(sparkDEV){
        const mois = [];
        for(let i = 5; i >= 0; i--){
            const m = new Date(now.getFullYear(), now.getMonth() - i, 1);
            const md = devisData.filter(d => d.date
                && new Date(d.date).getMonth() === m.getMonth()
                && new Date(d.date).getFullYear() === m.getFullYear());
            mois.push(md.length);
        }
        drawSparkline(sparkDEV, mois, '#F59E0B');
    }

    // ---- KPI EVENTS ----
    const events = commandesData.filter(p => p.date && new Date(p.date) >= new Date() && p.statut !== 'TERMINE' && p.statut !== 'ANNULE');
    const keEl = document.getElementById('kpiEvents');
    if(keEl){
        const prev = parseInt((keEl.textContent || '0').replace(/[^0-9]/g, '')) || 0;
        if(prev !== events.length) animateNumber(keEl, events.length, { duration: 700 });
        else keEl.textContent = events.length;
    }
    const sparkEVT = document.getElementById('sparkEVT');
    if(sparkEVT){
        const mois = [];
        for(let i = 0; i < 6; i++){
            const m = new Date(now.getFullYear(), now.getMonth() + i, 1);
            const md = commandesData.filter(p => p.date
                && new Date(p.date).getMonth() === m.getMonth()
                && new Date(p.date).getFullYear() === m.getFullYear()
                && p.statut !== 'ANNULE');
            mois.push(md.length);
        }
        drawSparkline(sparkEVT, mois, '#38BDF8');
    }

    // ---- KPI DÉPENSES + MARGE ----
    try {
        const kpiDep = document.getElementById('kpiDepenses');
        if (kpiDep) {
            const prev = toNum((kpiDep.textContent || '0').replace(/[^0-9.-]/g, ''));
            if (prev !== finStats.totalDepenses) {
                animateNumber(kpiDep, finStats.totalDepenses, { money: true, duration: 900 });
            } else {
                kpiDep.textContent = fmt(finStats.totalDepenses);
            }
        }

        const kpiMarge = document.getElementById('kpiMarge');
        if (kpiMarge) {
            kpiMarge.textContent = finStats.margeGlobale + '%';
            kpiMarge.style.color = finStats.margeGlobale >= 30 ? 'var(--success)'
                : finStats.margeGlobale >= 0 ? 'var(--warning)'
                : 'var(--danger)';
        }

        const kpiBenefice = document.getElementById('kpiBenefice');
        if (kpiBenefice) {
            kpiBenefice.textContent = (finStats.totalBenefice >= 0 ? '+' : '') + fmt(finStats.totalBenefice);
            kpiBenefice.style.color = finStats.totalBenefice >= 0 ? 'var(--success)' : 'var(--danger)';
        }

        const kpiCard = document.querySelector('[data-kpi="depenses"]');
        if (kpiCard) {
            kpiCard.classList.toggle('kpi-positive', finStats.totalBenefice >= 0);
        }
    } catch(e) {
        console.warn('[dashboard] Erreur KPI dépenses:', e);
    }

    // ---- COMMANDES URGENTES ----
    const urgentContainer = document.getElementById('urgentCommandesContainer');
    if(urgentContainer){
        const urgent = commandesData
            .filter(p => p.date
                && new Date(p.date) < new Date(Date.now() + 7*24*60*60*1000)
                && new Date(p.date) >= new Date()
                && p.statut !== 'TERMINE' && p.statut !== 'ANNULE')
            .map(p => ({ ...p, _jours: Math.ceil((new Date(p.date) - new Date()) / (1000*60*60*24)) }))
            .sort((a, b) => a._jours - b._jours);

        if(urgent.length === 0){
            urgentContainer.innerHTML = '<div class="empty-premium">'
                + '<div class="empty-icn" style="background:linear-gradient(135deg,rgba(16,185,129,0.15),rgba(16,185,129,0.05));color:var(--success);"><i class="bi bi-check2-circle"></i></div>'
                + '<div class="empty-title">Aucune urgence</div>'
                + '<div class="empty-sub">Tout est sous contrôle pour les 7 prochains jours</div>'
                + '</div>'
                + btnSeeAll("window.location.href='commandes.html'", 'Voir les commandes', 'bi-folder');
        } else {
            urgentContainer.innerHTML = urgent.slice(0, 5).map(p => {
                const client = clientsData.find(c => c.id === p.client_id);
                return '<div class="urg-item" onclick="window.location.href=\'commandes.html\'">'
                    + '<div class="urg-j">'
                    + '<div class="urg-j-num">' + (p._jours <= 0 ? '⚡' : p._jours) + '</div>'
                    + '<div class="urg-j-lbl">' + (p._jours <= 0 ? 'TODAY' : 'jours') + '</div>'
                    + '</div>'
                    + '<div class="urg-info">'
                    + '<div class="urg-name">' + escapeHtml(p.nom || 'Sans nom') + '</div>'
                    + '<div class="urg-meta">'
                    + '<span><i class="bi bi-person"></i> ' + escapeHtml(client?.nom || '—') + '</span>'
                    + '<span><i class="bi bi-calendar3"></i> ' + fmtDate(p.date) + '</span>'
                    + '</div>'
                    + '</div>'
                    + '<i class="bi bi-chevron-right urg-arrow"></i>'
                    + '</div>';
            }).join('')
            + btnSeeAll("window.location.href='commandes.html'", 'Tout voir', 'bi-folder');
        }
    }

    // ---- ÉVÉNEMENTS À VENIR ----
    const eventsContainer = document.getElementById('upcomingEventsContainer');
    if(eventsContainer){
        const upcoming = commandesData
            .filter(p => p.date && new Date(p.date) >= new Date() && p.statut !== 'TERMINE' && p.statut !== 'ANNULE')
            .sort((a, b) => new Date(a.date) - new Date(b.date));

        if(upcoming.length === 0){
            eventsContainer.innerHTML = '<div class="empty-premium">'
                + '<div class="empty-icn" style="background:linear-gradient(135deg,rgba(56,189,248,0.15),rgba(139,92,246,0.08));color:var(--ocean);"><i class="bi bi-calendar-x"></i></div>'
                + '<div class="empty-title">Aucun événement</div>'
                + '<div class="empty-sub">Créez votre première commande pour commencer</div>'
                + '</div>'
                + btnSeeAll("window.location.href='commandes.html'", 'Voir les événements', 'bi-calendar-event');
        } else {
            eventsContainer.innerHTML = upcoming.slice(0, 5).map(p => {
                const client = clientsData.find(c => c.id === p.client_id);
                const d = new Date(p.date);
                const day = d.getDate().toString().padStart(2, '0');
                const mon = d.toLocaleDateString('fr-FR', { month: 'short' }).replace('.', '').toUpperCase();
                return '<div class="evt-item" onclick="window.location.href=\'commandes.html\'">'
                    + '<div class="evt-date">'
                    + '<div class="evt-day">' + day + '</div>'
                    + '<div class="evt-mon">' + mon + '</div>'
                    + '</div>'
                    + '<div class="evt-info">'
                    + '<div class="evt-name">' + escapeHtml(p.nom || 'Sans nom') + '</div>'
                    + '<div class="evt-meta">'
                    + '<span><i class="bi bi-person"></i>' + escapeHtml(client?.nom || '—') + '</span>'
                    + '<span><i class="bi bi-tag"></i>' + (p.type || 'AUTRE') + '</span>'
                    + '</div>'
                    + '</div>'
                    + '<i class="bi bi-chevron-right urg-arrow"></i>'
                    + '</div>';
            }).join('')
            + btnSeeAll("window.location.href='commandes.html'", 'Tout voir', 'bi-calendar-event');
        }
    }

    // ---- PANNEAU VALIDATION ----
    try{ renderPendingValidations(); }catch(e){}

    // Retirer le skeleton
    if(typeof hideSkeleton === 'function'){
        hideSkeleton('kpiRow');
        hideSkeleton('urgentCommandesContainer');
        hideSkeleton('upcomingEventsContainer');
    }
}

// ============================================================
// ===== INITIALISATION DES GRAPHIQUES =====
// ============================================================
let chartInstances = {};

function initCharts(){
    const isLight = document.documentElement.getAttribute('data-theme') === 'light';
    const gridColor = isLight ? 'rgba(0,0,0,0.06)' : 'rgba(255,255,255,0.04)';
    const textColor = isLight ? 'rgba(0,0,0,0.4)' : 'rgba(255,255,255,0.35)';
    const now = new Date();

    // ---- Chart CA (encaissé par mois sur 6 mois) ----
    const caCtx = document.getElementById('chartCA');
    if(caCtx){
        if(chartInstances.ca) chartInstances.ca.destroy();
        const moisLabels = ['Jan','Fév','Mar','Avr','Mai','Juin','Juil','Aoû','Sep','Oct','Nov','Déc'];
        const labels = [];
        const data = [];
        for(let i = 5; i >= 0; i--){
            const m = new Date(now.getFullYear(), now.getMonth() - i, 1);
            const mFin = new Date(now.getFullYear(), now.getMonth() - i + 1, 1);
            labels.push(moisLabels[m.getMonth()]);
            let enc = 0;
            (facturesData || []).forEach(function(f){
                if (f.statut === 'ANNULEE') return;
                const d = f.date ? new Date(f.date) : null;
                if (!d || d < m || d >= mFin) return;
                const ttc = toNum(f.total_ttc || f.montant);
                const ac = toNum(f.acompte);
                enc += (f.statut === 'PAYEE' ? ttc : ac);
            });
            data.push(enc);
        }
        chartInstances.ca = new Chart(caCtx.getContext('2d'), {
            type: 'line',
            data: {
                labels,
                datasets: [{
                    label: 'CA encaissé',
                    data,
                    borderColor: '#8B5CF6',
                    backgroundColor: 'rgba(139,92,246,0.1)',
                    fill: true,
                    tension: 0.4,
                    pointBackgroundColor: '#8B5CF6',
                    pointBorderColor: '#fff',
                    pointBorderWidth: 2,
                    pointRadius: 3
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: false } },
                scales: {
                    y: { grid: { color: gridColor }, ticks: { color: textColor, font: { size: 9 } } },
                    x: { grid: { display: false }, ticks: { color: textColor, font: { size: 9 } } }
                }
            }
        });
    }

    // ---- Chart Commandes (répartition par type) ----
    const typesCtx = document.getElementById('chartCommandes');
    if(typesCtx){
        if(chartInstances.commandes) chartInstances.commandes.destroy();
        const typeCount = {};
        commandesData.forEach(p => {
            const type = p.type || 'AUTRE';
            if(!typeCount[type]) typeCount[type] = 0;
            typeCount[type]++;
        });
        const labels = Object.keys(typeCount);
        const data = Object.values(typeCount);
        const colors = ['#8B5CF6','#EC4899','#10B981','#F59E0B','#3B82F6','#D4A373','#EF4444','#F472B6','#FBBF24'];
        chartInstances.commandes = new Chart(typesCtx.getContext('2d'), {
            type: 'doughnut',
            data: {
                labels,
                datasets: [{
                    data,
                    backgroundColor: colors.slice(0, labels.length),
                    borderColor: 'transparent',
                    hoverOffset: 7
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        position: 'bottom',
                        labels: {
                            color: textColor,
                            padding: 10,
                            usePointStyle: true,
                            pointStyle: 'circle',
                            font: { size: 10 }
                        }
                    }
                },
                cutout: '70%'
            }
        });
    }
}

// ============================================================
// ===== DRILL-DOWN =====
// ============================================================
let drillCurrentKey = 'ca';
const DRILL_ORDER = ['ca','commandes','devis','events','finance-enc','finance-dec','finance-result'];
let drillChartInstance = null;

function openDrill(key){
    if(DRILL_ORDER.indexOf(key) === -1) return;
    drillCurrentKey = key;
    renderDrill();
    const panel = document.getElementById('drillPanel');
    if(panel) panel.classList.add('open');
    document.body.style.overflow = 'hidden';
}

function closeDrill(){
    const panel = document.getElementById('drillPanel');
    if(panel) panel.classList.remove('open');
    if(drillChartInstance){ try{ drillChartInstance.destroy(); }catch(e){} drillChartInstance = null; }
    if(typeof unlockScroll === 'function') unlockScroll();
}

function drillPrev(){
    const i = DRILL_ORDER.indexOf(drillCurrentKey);
    drillCurrentKey = DRILL_ORDER[(i - 1 + DRILL_ORDER.length) % DRILL_ORDER.length];
    renderDrill();
}

function drillNext(){
    const i = DRILL_ORDER.indexOf(drillCurrentKey);
    drillCurrentKey = DRILL_ORDER[(i + 1) % DRILL_ORDER.length];
    renderDrill();
}

function renderDrill(){
    const icon = document.getElementById('drillIcon');
    const title = document.getElementById('drillTitle');
    const subtitle = document.getElementById('drillSubtitle');
    const totalEl = document.getElementById('drillTotal');
    const body = document.getElementById('drillBody');
    if(!body) return;

    body.innerHTML = '';
    if(drillChartInstance){ try{ drillChartInstance.destroy(); }catch(e){} drillChartInstance = null; }

    icon.style.background = 'linear-gradient(135deg,var(--primary),var(--secondary))';
    icon.innerHTML = '<i class="bi bi-graph-up"></i>';

    function setHeader(iconHtml, iconColor, t, sub, total){
        icon.innerHTML = iconHtml;
        icon.style.background = iconColor;
        title.textContent = t;
        subtitle.textContent = sub;
        totalEl.textContent = total;
    }

    switch(drillCurrentKey){
        case 'ca': renderDrillCA(); break;
        case 'commandes': renderDrillCommandes(); break;
        case 'devis': renderDrillDevis(); break;
        case 'events': renderDrillEvents(); break;
        case 'finance-enc': renderDrillFinance('ENCAISSEMENT'); break;
        case 'finance-dec': renderDrillFinance('DECAISSEMENT'); break;
        case 'finance-result': renderDrillFinanceResult(); break;
    }

    // ---------- CA ----------
    function renderDrillCA(){
        const stats = computeDepensesBenefice();
        const totalCA = stats.totalEncaisse;
        const totalFacture = stats.totalFacture;
        const totalImpaye = stats.totalImpaye;

        setHeader('<i class="bi bi-cash-stack"></i>',
            'linear-gradient(135deg,#10B981,#059669)',
            'Chiffre d\'affaires encaissé',
            stats.nbFacturesPayees + '/' + stats.nbFactures + ' facture(s) payée(s)',
            fmt(totalCA));

        const now = new Date();
        const debutMois = new Date(now.getFullYear(), now.getMonth(), 1);
        let caMois = 0;
        (facturesData || []).forEach(function(f){
            if (f.statut === 'ANNULEE') return;
            const d = f.date ? new Date(f.date) : null;
            if (!d || d < debutMois) return;
            const ttc = toNum(f.total_ttc || f.montant);
            const ac = toNum(f.acompte);
            caMois += (f.statut === 'PAYEE' ? ttc : ac);
        });

        const panierMoyen = stats.nbFactures > 0 ? Math.round(totalFacture / stats.nbFactures) : 0;

        body.insertAdjacentHTML('beforeend',
            '<div class="drill-cards">'
            + '<div class="drill-card"><div class="dc-label">Encaissé du mois</div><div class="dc-value" style="color:var(--ocean)">' + fmt(caMois) + '</div></div>'
            + '<div class="drill-card"><div class="dc-label">Total facturé</div><div class="dc-value" style="color:var(--success)">' + fmt(totalFacture) + '</div><div class="dc-sub">' + (totalFacture>0?Math.round(totalCA/totalFacture*100):0) + '% encaissé</div></div>'
            + '<div class="drill-card"><div class="dc-label">Reste à encaisser</div><div class="dc-value" style="color:var(--danger)">' + fmt(totalImpaye) + '</div></div>'
            + '<div class="drill-card"><div class="dc-label">Panier moyen</div><div class="dc-value" style="color:var(--primary-light)">' + fmt(panierMoyen) + '</div></div>'
            + '</div>');

        body.insertAdjacentHTML('beforeend',
            '<div class="drill-section">'
            + '<div class="drill-section-title"><i class="bi bi-bar-chart-fill"></i> Encaissements mensuels (6 derniers mois)</div>'
            + '<div class="drill-chart-wrap"><canvas id="drillChartCA"></canvas></div>'
            + '</div>');

        const moisLabels = ['Jan','Fév','Mar','Avr','Mai','Juin','Juil','Aoû','Sep','Oct','Nov','Déc'];
        const labels = [];
        const data = [];
        for(let i = 5; i >= 0; i--){
            const m = new Date(now.getFullYear(), now.getMonth() - i, 1);
            const mFin = new Date(now.getFullYear(), now.getMonth() - i + 1, 1);
            labels.push(moisLabels[m.getMonth()]);
            let enc = 0;
            (facturesData || []).forEach(function(f){
                if (f.statut === 'ANNULEE') return;
                const d = f.date ? new Date(f.date) : null;
                if (!d || d < m || d >= mFin) return;
                const ttc = toNum(f.total_ttc || f.montant);
                const ac = toNum(f.acompte);
                enc += (f.statut === 'PAYEE' ? ttc : ac);
            });
            data.push(enc);
        }
        setTimeout(() => {
            const ctx = document.getElementById('drillChartCA')?.getContext('2d');
            if(!ctx) return;
            drillChartInstance = new Chart(ctx, {
                type: 'bar',
                data: { labels, datasets: [{ label: 'Encaissé', data, backgroundColor: 'rgba(16,185,129,0.65)', borderColor: '#10B981', borderWidth: 2, borderRadius: 8 }] },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: { legend: { display: false } },
                    scales: {
                        y: { grid: { color: 'rgba(255,255,255,0.05)' }, ticks: { color: 'rgba(240,240,255,0.6)', font: { size: 10 }, callback: v => (v/1000)+'k' } },
                        x: { grid: { display: false }, ticks: { color: 'rgba(240,240,255,0.6)', font: { size: 10 } } }
                    }
                }
            });
        }, 60);

        // Tableau détaillé par facture
        let tableHtml = '<div class="drill-section">'
            + '<div class="drill-section-title"><i class="bi bi-table"></i> Détail par facture'
            + '<button class="btn-mini gold" onclick="exportDrillCA()" style="margin-left:auto;"><i class="bi bi-file-earmark-excel"></i> Excel</button>'
            + '</div>'
            + '<div class="drill-table-wrap"><table class="drill-table">'
            + '<thead><tr><th>Référence</th><th>Client</th><th>Date</th><th style="text-align:right">Total TTC</th><th style="text-align:right">Encaissé</th><th>Statut</th></tr></thead><tbody>';

        const facturesSorted = [...(facturesData || [])]
            .filter(f => f.statut !== 'ANNULEE')
            .sort((a,b) => new Date(b.date||0) - new Date(a.date||0));

        facturesSorted.forEach(f => {
            const c = clientsData.find(x => x.id === f.client_id);
            const ttc = toNum(f.total_ttc || f.montant);
            const ac = toNum(f.acompte);
            const encaisse = (f.statut === 'PAYEE') ? ttc : ac;
            const cls = f.statut === 'PAYEE' ? 'success' : f.statut === 'PARTIEL' ? 'info' : f.statut === 'IMPAYEE' ? 'danger' : 'warning';
            tableHtml += '<tr onclick="closeDrill();setTimeout(()=>window.location.href=\'factures.html\',300)">'
                + '<td><code style="color:var(--primary-light);font-weight:700">FAC-' + String(f.id).padStart(5,'0') + '</code></td>'
                + '<td>' + escapeHtml(f.client_nom || (c ? c.nom : '—')) + '</td>'
                + '<td>' + fmtDate(f.date) + '</td>'
                + '<td class="amount">' + fmt(ttc) + '</td>'
                + '<td class="amount success">' + fmt(encaisse) + '</td>'
                + '<td><span class="badge-esm ' + cls + '">' + (f.statut||'EN_ATTENTE') + '</span></td>'
                + '</tr>';
        });
        if (facturesSorted.length === 0) {
            tableHtml += '<tr><td colspan="6" class="drill-empty"><i class="bi bi-inbox"></i>Aucune facture</td></tr>';
        }
        tableHtml += '</tbody></table></div></div>';
        body.insertAdjacentHTML('beforeend', tableHtml);
    }

    // ---------- COMMANDES ----------
    function renderDrillCommandes(){
        const enCours = commandesData.filter(p => p.statut === 'EN_COURS');
        const planifiees = commandesData.filter(p => p.statut === 'PLANIFIE');
        const terminees = commandesData.filter(p => p.statut === 'TERMINE');
        const annulees = commandesData.filter(p => p.statut === 'ANNULE');
        const actives = commandesData.filter(p => p.statut === 'EN_COURS' || p.statut === 'PLANIFIE');
        const caActif = actives.reduce((s,p)=>s+toNum(p.montant),0);

        setHeader('<i class="bi bi-folder-fill"></i>',
            'linear-gradient(135deg,var(--primary),var(--secondary))',
            'Commandes actives',
            actives.length + ' commandes · ' + terminees.length + ' terminées',
            actives.length + ' / ' + commandesData.length);

        body.insertAdjacentHTML('beforeend',
            '<div class="drill-cards">'
            + '<div class="drill-card"><div class="dc-label">En cours</div><div class="dc-value" style="color:var(--warning)">' + enCours.length + '</div></div>'
            + '<div class="drill-card"><div class="dc-label">Planifiées</div><div class="dc-value" style="color:var(--info)">' + planifiees.length + '</div></div>'
            + '<div class="drill-card"><div class="dc-label">Terminées</div><div class="dc-value" style="color:var(--success)">' + terminees.length + '</div></div>'
            + '<div class="drill-card"><div class="dc-label">Annulées</div><div class="dc-value" style="color:var(--danger)">' + annulees.length + '</div></div>'
            + '<div class="drill-card"><div class="dc-label">CA en jeu</div><div class="dc-value" style="color:var(--primary-light)">' + fmt(caActif) + '</div></div>'
            + '</div>');

        let tableHtml = '<div class="drill-section">'
            + '<div class="drill-section-title"><i class="bi bi-table"></i> Toutes les commandes (' + commandesData.length + ')'
            + '<button class="btn-mini gold" onclick="exportDrillCommandes()" style="margin-left:auto;"><i class="bi bi-file-earmark-excel"></i> Excel</button>'
            + '</div>'
            + '<div class="drill-table-wrap"><table class="drill-table">'
            + '<thead><tr><th>Commande</th><th>Client</th><th>Type</th><th>Période</th><th style="text-align:right">Montant</th><th>Statut</th></tr></thead><tbody>';
        [...commandesData].sort((a,b)=>(b.date||'').localeCompare(a.date||'')).forEach(p => {
            const c = clientsData.find(x => x.id === p.client_id);
            const cls = p.statut === 'TERMINE' ? 'success' : p.statut === 'ANNULE' ? 'danger' : p.statut === 'PLANIFIE' ? 'info' : 'warning';
            tableHtml += '<tr onclick="closeDrill();setTimeout(()=>window.location.href=\'commandes.html\',300)">'
                + '<td><strong>' + escapeHtml(p.nom||'Sans nom') + '</strong></td>'
                + '<td>' + escapeHtml(c ? c.nom : '—') + '</td>'
                + '<td><span class="event-tag ' + ((p.type||'autre')+'').toLowerCase() + '">' + (p.type||'AUTRE') + '</span></td>'
                + '<td>' + formatPeriode(p.date, p.date_fin) + '</td>'
                + '<td class="amount success">' + fmt(p.montant) + '</td>'
                + '<td><span class="badge-esm ' + cls + '">' + (p.statut||'EN_COURS') + '</span></td>'
                + '</tr>';
        });
        tableHtml += '</tbody></table></div></div>';
        body.insertAdjacentHTML('beforeend', tableHtml);
    }

    // ---------- DEVIS ----------
    function renderDrillDevis(){
        const attente = devisData.filter(d => d.statut === 'ENVOYE' || d.statut === 'BROUILLON');
        const montantTotal = attente.reduce((s,d)=>s+toNum(d.total_ttc || d.montant),0);
        const acceptes = devisData.filter(d => d.statut === 'ACCEPTE');
        const taux = devisData.length > 0 ? Math.round(acceptes.length/devisData.length*100) : 0;

        setHeader('<i class="bi bi-hourglass-split"></i>',
            'linear-gradient(135deg,#F59E0B,#EF4444)',
            'Devis en attente',
            attente.length + ' devis · ' + fmt(montantTotal) + ' potentiels',
            attente.length + ' devis');

        const now = new Date();
        const enriched = attente.map(d => {
            const dDate = d.date ? new Date(d.date) : new Date();
            const jours = Math.floor((now - dDate) / (1000*60*60*24));
            const c = clientsData.find(x => x.id === d.client_id);
            return { ...d, _jours: jours, _client: c };
        }).sort((a,b)=>b._jours-a._jours);

        const urgent = enriched.filter(d => d._jours >= 7).length;
        const moyen = enriched.filter(d => d._jours >= 3 && d._jours < 7).length;

        body.insertAdjacentHTML('beforeend',
            '<div class="drill-cards">'
            + '<div class="drill-card"><div class="dc-label">Montant en jeu</div><div class="dc-value" style="color:var(--warning)">' + fmt(montantTotal) + '</div></div>'
            + '<div class="drill-card"><div class="dc-label">Devis acceptés</div><div class="dc-value" style="color:var(--success)">' + acceptes.length + '</div></div>'
            + '<div class="drill-card"><div class="dc-label">Taux conversion</div><div class="dc-value" style="color:var(--primary-light)">' + taux + '%</div></div>'
            + '<div class="drill-card"><div class="dc-label">À relancer (J+7)</div><div class="dc-value" style="color:var(--danger)">' + urgent + '</div><div class="dc-sub">' + moyen + ' à surveiller</div></div>'
            + '</div>');

        let tableHtml = '<div class="drill-section">'
            + '<div class="drill-section-title"><i class="bi bi-table"></i> Devis à relancer (' + enriched.length + ')'
            + '<button class="btn-mini gold" onclick="exportDrillDevis()" style="margin-left:auto;"><i class="bi bi-file-earmark-excel"></i> Excel</button>'
            + '</div>'
            + '<div class="drill-table-wrap"><table class="drill-table">'
            + '<thead><tr><th>N°</th><th>Client</th><th>Téléphone</th><th>Date</th><th>Délai</th><th style="text-align:right">Montant</th></tr></thead><tbody>';
        enriched.forEach(d => {
            const urgency = d._jours >= 7 ? 'danger' : d._jours >= 3 ? 'warning' : 'info';
            tableHtml += '<tr onclick="closeDrill();setTimeout(()=>window.location.href=\'devis.html\',300)">'
                + '<td><code style="color:var(--primary-light);font-weight:700">DEV-' + String(d.id).padStart(5,'0') + '</code></td>'
                + '<td><strong>' + escapeHtml(d._client?.nom||'—') + '</strong></td>'
                + '<td>' + escapeHtml(d._client?.telephone||'—') + '</td>'
                + '<td>' + fmtDate(d.date) + '</td>'
                + '<td><span class="badge-esm ' + urgency + '">J+' + d._jours + '</span></td>'
                + '<td class="amount gold">' + fmt(d.total_ttc || d.montant) + '</td>'
                + '</tr>';
        });
        tableHtml += '</tbody></table></div></div>';
        body.insertAdjacentHTML('beforeend', tableHtml);
    }

    // ---------- EVENTS ----------
    function renderDrillEvents(){
        const now = new Date(); now.setHours(0,0,0,0);
        const upcoming = commandesData
            .filter(p => p.date && new Date(p.date) >= now && p.statut !== 'TERMINE' && p.statut !== 'ANNULE')
            .map(p => {
                const d = new Date(p.date);
                const jours = Math.ceil((d - now) / (1000*60*60*24));
                const c = clientsData.find(x => x.id === p.client_id);
                return { ...p, _jours: jours, _client: c };
            })
            .sort((a,b)=>a._jours-b._jours);

        const dans7 = upcoming.filter(p => p._jours <= 7).length;
        const dans30 = upcoming.filter(p => p._jours <= 30).length;
        const caPrevu = upcoming.reduce((s,p)=>s+toNum(p.montant),0);

        setHeader('<i class="bi bi-calendar-event-fill"></i>',
            'linear-gradient(135deg,#38BDF8,#6C2BD9)',
            'Événements à venir',
            upcoming.length + ' événements · ' + dans7 + ' dans les 7 prochains jours',
            upcoming.length + ' à venir');

        body.insertAdjacentHTML('beforeend',
            '<div class="drill-cards">'
            + '<div class="drill-card"><div class="dc-label">Cette semaine</div><div class="dc-value" style="color:var(--danger)">' + dans7 + '</div></div>'
            + '<div class="drill-card"><div class="dc-label">30 jours</div><div class="dc-value" style="color:var(--warning)">' + dans30 + '</div></div>'
            + '<div class="drill-card"><div class="dc-label">CA prévisionnel</div><div class="dc-value" style="color:var(--success)">' + fmt(caPrevu) + '</div></div>'
            + '<div class="drill-card"><div class="dc-label">Total à venir</div><div class="dc-value" style="color:var(--primary-light)">' + upcoming.length + '</div></div>'
            + '</div>');

        let html = '<div class="drill-section"><div class="drill-section-title"><i class="bi bi-clock-history"></i> Timeline</div>';
        if(upcoming.length === 0){
            html += '<div class="drill-empty"><i class="bi bi-calendar-x"></i>Aucun événement à venir</div>';
        } else {
            upcoming.forEach(p => {
                const urg = p._jours <= 3 ? 'danger' : p._jours <= 7 ? 'warning' : 'info';
                html += '<div style="display:flex;align-items:center;gap:12px;padding:12px 14px;background:var(--bg-card);border:1px solid var(--border-glass);border-left:3px solid var(--' + urg + ');border-radius:10px;margin-bottom:8px;cursor:pointer;" onclick="closeDrill();setTimeout(()=>window.location.href=\'commandes.html\',300)">'
                    + '<div style="text-align:center;min-width:56px;padding:6px 4px;background:rgba(56,189,248,0.1);border-radius:8px;">'
                    + '<div style="font-family:var(--font-number);font-size:22px;color:var(--ocean);line-height:1">' + p._jours + '</div>'
                    + '<div style="font-size:8px;text-transform:uppercase;letter-spacing:0.1em;color:var(--text-dim);margin-top:2px;">jours</div>'
                    + '</div>'
                    + '<div style="flex:1;min-width:0;">'
                    + '<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:4px;">'
                    + '<strong style="color:var(--text);font-size:13px;">' + escapeHtml(p.nom||'Sans nom') + '</strong>'
                    + '<span class="badge-esm ' + urg + '">J-' + p._jours + '</span>'
                    + '</div>'
                    + '<div style="font-size:11px;color:var(--text-dim);display:flex;gap:12px;flex-wrap:wrap;">'
                    + '<span><i class="bi bi-person"></i> ' + escapeHtml(p._client?.nom||'—') + '</span>'
                    + '<span><i class="bi bi-calendar3"></i> ' + fmtDate(p.date) + '</span>'
                    + '</div>'
                    + '</div>'
                    + '<div style="text-align:right;min-width:130px;">'
                    + '<div style="font-family:var(--font-number);font-size:15px;color:var(--success);">' + fmt(p.montant) + '</div>'
                    + '</div>'
                    + '</div>';
            });
        }
        html += '</div>';
        body.insertAdjacentHTML('beforeend', html);
    }

    // ---------- FINANCE ----------
    function renderDrillFinance(type){
        const isEnc = type === 'ENCAISSEMENT';
        const items = (transactionsData || []).filter(t => t.type === type).sort((a,b)=>new Date(b.created_at||b.date||0)-new Date(a.created_at||a.date||0));
        const total = items.reduce((s,t)=>s+toNum(t.montant),0);

        setHeader(
            isEnc ? '<i class="bi bi-arrow-down-circle-fill"></i>' : '<i class="bi bi-arrow-up-circle-fill"></i>',
            isEnc ? 'linear-gradient(135deg,#10B981,#059669)' : 'linear-gradient(135deg,#EF4444,#DC2626)',
            isEnc ? 'Encaissements (transactions)' : 'Décaissements (transactions)',
            items.length + ' transaction(s) manuelle(s)',
            fmt(total));

        const now = new Date();
        const debutMois = new Date(now.getFullYear(), now.getMonth(), 1);
        const mois = items.filter(t => { const d = t.created_at||t.date; return d && new Date(d) >= debutMois; }).reduce((s,t)=>s+toNum(t.montant),0);
        const moy = items.length > 0 ? Math.round(total/items.length) : 0;
        const max = items.length > 0 ? Math.max.apply(null, items.map(t=>toNum(t.montant))) : 0;

        body.insertAdjacentHTML('beforeend',
            '<div class="drill-cards">'
            + '<div class="drill-card"><div class="dc-label">Ce mois</div><div class="dc-value" style="color:' + (isEnc?'var(--success)':'var(--danger)') + '">' + fmt(mois) + '</div></div>'
            + '<div class="drill-card"><div class="dc-label">Moyenne</div><div class="dc-value" style="color:var(--primary-light)">' + fmt(moy) + '</div></div>'
            + '<div class="drill-card"><div class="dc-label">Plus élevé</div><div class="dc-value" style="color:var(--gold)">' + fmt(max) + '</div></div>'
            + '<div class="drill-card"><div class="dc-label">Transactions</div><div class="dc-value" style="color:var(--ocean)">' + items.length + '</div></div>'
            + '</div>');

        let html = '<div class="drill-section"><div class="drill-section-title"><i class="bi bi-table"></i> Détail des transactions (' + items.length + ')</div>'
            + '<div class="drill-table-wrap"><table class="drill-table">'
            + '<thead><tr><th>Date</th><th>Libellé</th><th>Référence</th><th style="text-align:right">Montant</th></tr></thead><tbody>';
        items.forEach(t => {
            const d = t.created_at || t.date;
            html += '<tr>'
                + '<td>' + fmtDate(d) + '</td>'
                + '<td><strong>' + escapeHtml(t.libelle || t.description || '—') + '</strong></td>'
                + '<td>' + escapeHtml(t.reference || '—') + '</td>'
                + '<td class="amount ' + (isEnc?'success':'danger') + '">' + fmt(t.montant) + '</td>'
                + '</tr>';
        });
        if(items.length === 0) html += '<tr><td colspan="4" class="drill-empty"><i class="bi bi-inbox"></i>Aucune transaction manuelle</td></tr>';
        html += '</tbody></table></div></div>';
        body.insertAdjacentHTML('beforeend', html);
    }

    function renderDrillFinanceResult(){
        const stats = computeDepensesBenefice();
        const marge = stats.margeGlobale;

        setHeader('<i class="bi bi-piggy-bank-fill"></i>',
            'linear-gradient(135deg,#8B5CF6,#EC4899)',
            'Résultat net',
            'Encaissé réel − Dépenses',
            (stats.totalBenefice >= 0 ? '+' : '') + fmt(stats.totalBenefice));

        body.insertAdjacentHTML('beforeend',
            '<div class="drill-cards">'
            + '<div class="drill-card"><div class="dc-label">Encaissé</div><div class="dc-value" style="color:var(--success)">' + fmt(stats.totalEncaisse) + '</div></div>'
            + '<div class="drill-card"><div class="dc-label">Dépenses</div><div class="dc-value" style="color:var(--danger)">' + fmt(stats.totalDepenses) + '</div></div>'
            + '<div class="drill-card"><div class="dc-label">Reste à encaisser</div><div class="dc-value" style="color:var(--warning)">' + fmt(stats.totalImpaye) + '</div></div>'
            + '<div class="drill-card"><div class="dc-label">Marge nette</div><div class="dc-value" style="color:' + (marge>=0?'var(--success)':'var(--danger)') + '">' + marge + '%</div></div>'
            + '</div>');
    }
}

// ============================================================
// ===== EXPORTS DRILL =====
// ============================================================
function exportToExcel(data, headers, filename){
    if(typeof XLSX === 'undefined'){ showToast('❌ Excel non chargé', 'error'); return; }
    try{
        const rows = [headers.map(h => h.label)];
        data.forEach(item => {
            rows.push(headers.map(h => item[h.key] !== undefined ? item[h.key] : ''));
        });
        const ws = XLSX.utils.aoa_to_sheet(rows);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'Export');
        XLSX.writeFile(wb, filename);
        showToast('✅ Export réussi');
    }catch(e){
        showToast('❌ Erreur export: ' + e.message, 'error');
    }
}

function exportDrillCA(){
    const headers = [
        {key:'id',label:'ID'},{key:'client',label:'Client'},{key:'date',label:'Date'},
        {key:'ttc',label:'Total TTC (Ar)'},{key:'encaisse',label:'Encaissé (Ar)'},
        {key:'reste',label:'Reste (Ar)'},{key:'statut',label:'Statut'}
    ];
    const data = (facturesData || [])
        .filter(f => f.statut !== 'ANNULEE')
        .map(f => {
            const c = clientsData.find(x => x.id === f.client_id);
            const ttc = toNum(f.total_ttc || f.montant);
            const ac = toNum(f.acompte);
            const enc = (f.statut === 'PAYEE') ? ttc : ac;
            return {
                id: 'FAC-' + String(f.id).padStart(5, '0'),
                client: f.client_nom || (c ? c.nom : 'N/A'),
                date: fmtDate(f.date),
                ttc, encaisse: enc, reste: Math.max(0, ttc - enc),
                statut: f.statut || 'EN_ATTENTE'
            };
        });
    exportToExcel(data, headers, 'CA_Detail.xlsx');
}

function exportDrillCommandes(){
    const headers = [
        {key:'id',label:'ID'},{key:'nom',label:'Commande'},{key:'client',label:'Client'},
        {key:'type',label:'Type'},{key:'debut',label:'Début'},{key:'fin',label:'Fin'},
        {key:'montant',label:'Montant (Ar)'},{key:'statut',label:'Statut'}
    ];
    const data = commandesData.map(p => {
        const c = clientsData.find(x => x.id === p.client_id);
        return {
            id: p.id, nom: p.nom||'', client: c ? c.nom : 'N/A', type: p.type||'AUTRE',
            debut: fmtDate(p.date), fin: fmtDate(p.date_fin),
            montant: toNum(p.montant), statut: p.statut||'EN_COURS'
        };
    });
    exportToExcel(data, headers, 'Commandes_Detail.xlsx');
}

function exportDrillDevis(){
    const attente = devisData.filter(d => d.statut === 'ENVOYE' || d.statut === 'BROUILLON');
    const headers = [
        {key:'id',label:'N°'},{key:'client',label:'Client'},{key:'telephone',label:'Téléphone'},
        {key:'date',label:'Date'},{key:'jours',label:'Jours depuis envoi'},
        {key:'montant',label:'Montant (Ar)'},{key:'statut',label:'Statut'}
    ];
    const now = new Date();
    const data = attente.map(d => {
        const c = clientsData.find(x => x.id === d.client_id);
        const jours = d.date ? Math.floor((now - new Date(d.date)) / (1000*60*60*24)) : 0;
        return {
            id: 'DEV-'+String(d.id).padStart(5,'0'), client: c ? c.nom : 'N/A',
            telephone: c ? c.telephone : '', date: fmtDate(d.date),
            jours, montant: toNum(d.total_ttc || d.montant), statut: d.statut||'BROUILLON'
        };
    });
    exportToExcel(data, headers, 'Devis_En_Attente.xlsx');
}

// ============================================================
// ===== VALIDATION TÂCHES =====
// ============================================================
function renderPendingValidations(){
    if(typeof currentPermissions === 'undefined' || !currentPermissions.canValidateTaches) return;
    const pending = tachesData.filter(t => t.statut_validation === 'EN_ATTENTE');
    if(pending.length === 0){
        const existing = document.getElementById('pendingValidationsContainer');
        if(existing) existing.innerHTML = '';
        return;
    }
    let container = document.getElementById('pendingValidationsContainer');
    if(!container){
        container = document.createElement('div');
        container.id = 'pendingValidationsContainer';
        const kpiRow = document.getElementById('kpiRow');
        if(kpiRow && kpiRow.parentNode) kpiRow.parentNode.insertBefore(container, kpiRow);
    }
    container.innerHTML = '<div class="validation-panel">'
        + '<div class="vp-head"><span class="vp-icon"><i class="bi bi-clipboard-check"></i></span> Demandes en attente de validation (' + pending.length + ')</div>'
        + pending.map(t => '<div class="vp-item">'
            + '<div class="vp-info">'
            + '<div class="vp-title">' + escapeHtml(t.titre || '') + '</div>'
            + '<div class="vp-meta">👤 ' + escapeHtml(t.created_by || t.employe || '—') + ' · ⚠️ ' + (t.priorite || 'normale') + (t.description ? ' · ' + escapeHtml(t.description) : '') + '</div>'
            + '</div>'
            + '<div class="vp-actions">'
            + '<button class="btn-esm" style="padding:8px 12px;min-height:36px;background:linear-gradient(135deg,#10B981,#059669);" onclick="validateTask(' + t.id + ', \'APPROUVE\')"><i class="bi bi-check-lg"></i></button>'
            + '<button class="btn-ghost" style="padding:8px 12px;min-height:36px;color:var(--danger);" onclick="validateTask(' + t.id + ', \'REFUSE\')"><i class="bi bi-x-lg"></i></button>'
            + '</div>'
            + '</div>').join('')
        + '</div>';
}

async function validateTask(id, decision){
    try{
        const tache = tachesData.find(t => t.id === id);
        if(!tache){ showToast('❌ Tâche introuvable', 'error'); return; }
        const me = currentUser?.user_metadata?.full_name || currentUser?.email?.split('@')[0] || 'Admin';
        if(decision === 'APPROUVE'){
            await updateTache(id, { statut_validation: 'VALIDE', validee_par: me, date_validation: new Date().toISOString() });
            showToast('✅ Tâche approuvée');
            if (window.notify) window.notify('✅ Tâche validée', tache.titre + ' — approuvée par ' + me, 'success');
        } else {
            const motif = prompt('Motif du refus (optionnel) :');
            await updateTache(id, { statut_validation: 'REFUSE', validee_par: me, date_validation: new Date().toISOString(), motif_refus: motif||'' });
            showToast('❌ Tâche refusée');
            if (window.notify) window.notify('❌ Tâche refusée', tache.titre + (motif ? ' — ' + motif : ''), 'danger');
        }
        tachesData = await getTaches();
        renderPendingValidations();
    }catch(e){ showToast('❌ Erreur: ' + e.message, 'error'); }
}

// ============================================================
// ===== DASHBOARD EMPLOYÉ =====
// ============================================================
function getMyTaskName(){
    return currentUser?.user_metadata?.full_name || currentUser?.email?.split('@')[0] || '';
}

function isMyTask(t){
    const me = getMyTaskName();
    const assigne = t.employe === me;
    const co = Array.isArray(t.co_assignes) && t.co_assignes.includes(me);
    return assigne || co;
}

function getTaskRealDate(t){
    if(t.date) return new Date(t.date);
    const jours = Array.isArray(t.jours) ? t.jours : (t.jour !== undefined ? [t.jour] : [0]);
    const dayIdx = jours[0] || 0;
    const offset = t.semaine_offset || 0;
    const baseMonday = new Date();
    baseMonday.setDate(baseMonday.getDate() + offset*7 - baseMonday.getDay() + 1);
    baseMonday.setHours(0,0,0,0);
    const realDate = new Date(baseMonday);
    realDate.setDate(baseMonday.getDate() + dayIdx);
    return realDate;
}

function renderStaffDashboard(){
    const me = getMyTaskName();
    const now = new Date();
    const todayStart = new Date(now); todayStart.setHours(0,0,0,0);
    const todayEnd = new Date(now); todayEnd.setHours(23,59,59,999);
    const weekStart = new Date(now); weekStart.setDate(now.getDate() - now.getDay() + 1); weekStart.setHours(0,0,0,0);
    const weekEnd = new Date(weekStart); weekEnd.setDate(weekStart.getDate() + 6); weekEnd.setHours(23,59,59,999);
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

    const myTasks = tachesData.filter(isMyTask);
    const tasksToday = myTasks.filter(t => { const d = getTaskRealDate(t); return d >= todayStart && d <= todayEnd; });
    const tasksLate = myTasks.filter(t => { const d = getTaskRealDate(t); return d < todayStart && !t.done && t.statut_validation !== 'REFUSE'; });
    const tasksDoneMonth = myTasks.filter(t => { const d = getTaskRealDate(t); return t.done && d >= monthStart; });
    const tasksWeek = myTasks.filter(t => { const d = getTaskRealDate(t); return d >= weekStart && d <= weekEnd; });

    const h = now.getHours();
    let greet = '✦ Bonjour';
    if(h >= 12 && h < 18) greet = '☀ Bon après-midi';
    else if(h >= 18) greet = '✦ Bonsoir';
    const gEl = document.getElementById('dashGreeting');
    if(gEl) gEl.textContent = greet;
    const tEl = document.getElementById('dashHeroTitle');
    if(tEl) tEl.textContent = 'Ravi de vous revoir, ' + (me.split(' ')[0] || 'toi') + ' 👋';
    const subEl = document.getElementById('dashHeroSub');
    if(subEl){
        const late = tasksLate.length;
        subEl.textContent = tasksToday.length + ' tâche' + (tasksToday.length>1?'s':'') + ' aujourd\'hui' + (late > 0 ? ' · ' + late + ' en retard' : '');
    }
}

// ============================================================
// ===== RENDU DU BLOC DÉPENSES & BÉNÉFICES =====
// ============================================================
function renderDepensesBenefices(){
    if (document.getElementById('depensesBeneficesBlock')) return;

    const stats = computeDepensesBenefice();
    const kpiRow = document.getElementById('kpiRow');
    if (!kpiRow) return;

    const block = document.createElement('div');
    block.id = 'depensesBeneficesBlock';
    block.className = 'row row-2 gap-3 mb-4';
    block.style.marginTop = '18px';

    // ---------- Card 1 : Encaissements & Dépenses ----------
    const card1 = `
        <div class="card-premium" style="--cp-c1:#EF4444;--cp-c2:#F59E0B">
            <div class="card-premium-head">
                <div class="card-premium-title">
                    <span class="cp-icn"><i class="bi bi-wallet2"></i></span>
                    Encaissements & Dépenses
                </div>
                <div class="card-premium-actions">
                    <button class="btn-card-details" onclick="window.location.href='finance.html'">
                        <i class="bi bi-arrows-angle-expand"></i> Finance
                    </button>
                </div>
            </div>
            <div class="card-premium-body" style="padding:16px;">
                <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:16px;">
                    <div style="padding:14px;background:rgba(16,185,129,0.08);border:1px solid rgba(16,185,129,0.25);border-radius:12px;">
                        <div style="font-size:10px;font-weight:800;text-transform:uppercase;letter-spacing:0.12em;color:var(--text-dim);margin-bottom:6px;">💰 Encaissé réel</div>
                        <div style="font-family:var(--font-number);font-size:22px;color:var(--success);">${fFmtDashboard(stats.totalEncaisse)}</div>
                        <div style="font-size:10px;color:var(--text-dim);margin-top:4px;">${stats.nbFacturesPayees}/${stats.nbFactures} facture(s) payée(s)</div>
                    </div>
                    <div style="padding:14px;background:rgba(239,68,68,0.08);border:1px solid rgba(239,68,68,0.25);border-radius:12px;">
                        <div style="font-size:10px;font-weight:800;text-transform:uppercase;letter-spacing:0.12em;color:var(--text-dim);margin-bottom:6px;">💸 Dépenses</div>
                        <div style="font-family:var(--font-number);font-size:22px;color:var(--danger);">${fFmtDashboard(stats.totalDepenses)}</div>
                        <div style="font-size:10px;color:var(--text-dim);margin-top:4px;">${stats.nbCommandes} commande(s)</div>
                    </div>
                    <div style="padding:14px;background:rgba(139,92,246,0.08);border:1px solid rgba(139,92,246,0.25);border-radius:12px;">
                        <div style="font-size:10px;font-weight:800;text-transform:uppercase;letter-spacing:0.12em;color:var(--text-dim);margin-bottom:6px;">💎 Bénéfice net</div>
                        <div style="font-family:var(--font-number);font-size:22px;color:${stats.totalBenefice >= 0 ? 'var(--success)' : 'var(--danger)'};">${(stats.totalBenefice >= 0 ? '+' : '') + fFmtDashboard(stats.totalBenefice)}</div>
                        <div style="font-size:10px;color:var(--text-dim);margin-top:4px;">Encaissé − Dépenses</div>
                    </div>
                    <div style="padding:14px;background:rgba(212,175,55,0.08);border:1px solid rgba(212,175,55,0.25);border-radius:12px;">
                        <div style="font-size:10px;font-weight:800;text-transform:uppercase;letter-spacing:0.12em;color:var(--text-dim);margin-bottom:6px;">📊 Marge</div>
                        <div style="font-family:var(--font-number);font-size:22px;color:var(--gold);">${stats.margeGlobale}%</div>
                        <div style="font-size:10px;color:var(--text-dim);margin-top:4px;">Bénéfice / Encaissé</div>
                    </div>
                </div>

                ${stats.totalImpaye > 0 ? `
                <div style="padding:10px 12px;background:rgba(245,158,11,0.08);border:1px solid rgba(245,158,11,0.25);border-radius:10px;margin-bottom:14px;display:flex;gap:10px;align-items:center;">
                    <i class="bi bi-info-circle-fill" style="color:var(--warning);font-size:16px;"></i>
                    <div style="flex:1;font-size:11px;color:var(--text);">
                        <strong>Reste à encaisser : ${fFmtDashboard(stats.totalImpaye)}</strong>
                    </div>
                </div>` : ''}

                <div style="font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:0.12em;color:var(--text-dim);margin-bottom:10px;">Top 5 commandes rentables</div>
                ${stats.detailParCommande.filter(c => c.benefice > 0).slice(0, 5).map(c => `
                    <div style="display:flex;justify-content:space-between;align-items:center;padding:10px 12px;background:var(--bg-input);border-radius:10px;margin-bottom:6px;gap:10px;cursor:pointer;" onclick="window.location.href='commandes.html'">
                        <div style="min-width:0;flex:1;">
                            <div style="font-size:12px;font-weight:700;color:var(--text);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(c.nom)}</div>
                            <div style="font-size:10px;color:var(--text-dim);margin-top:2px;">Encaissé ${fFmtDashboard(c.montant)} · Dépenses ${fFmtDashboard(c.depenses)}</div>
                        </div>
                        <div style="text-align:right;flex-shrink:0;">
                            <div style="font-family:var(--font-number);font-size:13px;color:var(--success);">+${fFmtDashboard(c.benefice)}</div>
                            <div style="font-size:10px;color:var(--text-dim);margin-top:2px;">Marge ${c.marge}%</div>
                        </div>
                    </div>
                `).join('') || '<div style="padding:16px;text-align:center;color:var(--text-dim);font-size:12px;font-style:italic;">Aucune commande rentable pour le moment</div>'}

                <div style="margin-top:14px;text-align:center;">
                    <button class="btn-ghost" style="width:100%;justify-content:center;" onclick="openDepensesDetail()">
                        <i class="bi bi-list-ul"></i> Voir le détail complet
                    </button>
                </div>
            </div>
        </div>
    `;

    // ---------- Card 2 : À surveiller ----------
    const card2 = `
        <div class="card-premium" style="--cp-c1:#EF4444;--cp-c2:#6C2BD9">
            <div class="card-premium-head">
                <div class="card-premium-title">
                    <span class="cp-icn"><i class="bi bi-exclamation-triangle-fill"></i></span>
                    Commandes à surveiller
                </div>
                <div class="card-premium-actions">
                    <button class="btn-card-details" onclick="openDepensesDetail()">
                        <i class="bi bi-arrows-angle-expand"></i> Détails
                    </button>
                </div>
            </div>
            <div class="card-premium-body" style="padding:16px;">
                ${stats.detailParCommande.filter(c => c.benefice < 0 || c.marge < 20).slice(0, 5).map(c => `
                    <div style="display:flex;justify-content:space-between;align-items:center;padding:10px 12px;background:rgba(239,68,68,0.04);border-radius:10px;margin-bottom:6px;border-left:3px solid var(--danger);gap:10px;cursor:pointer;" onclick="window.location.href='commandes.html'">
                        <div style="min-width:0;flex:1;">
                            <div style="font-size:12px;font-weight:700;color:var(--text);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(c.nom)}</div>
                            <div style="font-size:10px;color:var(--text-dim);margin-top:2px;">${fFmtDashboard(c.depenses)} de dépenses · Statut ${c.statut}</div>
                        </div>
                        <div style="text-align:right;flex-shrink:0;">
                            <div style="font-family:var(--font-number);font-size:13px;color:${c.benefice >= 0 ? 'var(--warning)' : 'var(--danger)'};">${(c.benefice >= 0 ? '+' : '') + fFmtDashboard(c.benefice)}</div>
                            <div style="font-size:10px;color:var(--text-dim);margin-top:2px;">Marge ${c.marge}%</div>
                        </div>
                    </div>
                `).join('') || '<div style="padding:16px;text-align:center;color:var(--text-dim);font-size:12px;font-style:italic;">Toutes les commandes sont rentables ✅</div>'}
            </div>
        </div>
    `;

    block.innerHTML = card1 + card2;
    kpiRow.parentNode.insertBefore(block, kpiRow.nextSibling);
}

// ============================================================
// ===== DRILL DÉPENSES DÉTAILLÉ =====
// ============================================================
function openDepensesDetail(){
    const stats = computeDepensesBenefice();

    let html = '<div class="drill-cards">'
        + '<div class="drill-card"><div class="dc-label">Encaissé</div><div class="dc-value" style="color:var(--success)">' + fFmtDashboard(stats.totalEncaisse) + '</div></div>'
        + '<div class="drill-card"><div class="dc-label">Dépenses</div><div class="dc-value" style="color:var(--danger)">' + fFmtDashboard(stats.totalDepenses) + '</div></div>'
        + '<div class="drill-card"><div class="dc-label">Bénéfice</div><div class="dc-value" style="color:' + (stats.totalBenefice >= 0 ? 'var(--success)' : 'var(--danger)') + '">' + (stats.totalBenefice >= 0 ? '+' : '') + fFmtDashboard(stats.totalBenefice) + '</div></div>'
        + '<div class="drill-card"><div class="dc-label">Marge</div><div class="dc-value" style="color:var(--gold)">' + stats.margeGlobale + '%</div></div>'
        + '</div>';

    if (stats.totalImpaye > 0) {
        html += '<div style="padding:12px 16px;background:rgba(245,158,11,0.1);border:1px solid rgba(245,158,11,0.3);border-radius:10px;margin-bottom:14px;display:flex;gap:10px;align-items:center;">'
            + '<i class="bi bi-info-circle-fill" style="color:var(--warning);font-size:18px;"></i>'
            + '<div style="flex:1;font-size:12px;color:var(--text);">'
            + '<strong>Reste à encaisser : ' + fFmtDashboard(stats.totalImpaye) + '</strong>'
            + '<div style="font-size:11px;color:var(--text-dim);margin-top:2px;">Ces montants ne sont pas comptés dans l\'encaissé réel.</div>'
            + '</div></div>';
    }

    html += '<div class="drill-section">'
        + '<div class="drill-section-title"><i class="bi bi-table"></i> Détail par commande (' + stats.detailParCommande.length + ')</div>'
        + '<div class="drill-table-wrap"><table class="drill-table">'
        + '<thead><tr><th>Commande</th><th>Statut</th><th style="text-align:right">Encaissé</th><th style="text-align:right">Dépenses</th><th style="text-align:right">Bénéfice</th><th>Marge</th></tr></thead><tbody>';

    stats.detailParCommande.forEach(c => {
        const cls = c.statut === 'TERMINE' ? 'success' : c.statut === 'ANNULE' ? 'danger' : c.statut === 'PLANIFIE' ? 'info' : 'warning';
        html += '<tr onclick="closeDrill();setTimeout(()=>window.location.href=\'commandes.html\',300)">'
            + '<td><strong>' + escapeHtml(c.nom) + '</strong></td>'
            + '<td><span class="badge-esm ' + cls + '">' + c.statut + '</span></td>'
            + '<td class="amount success">' + fFmtDashboard(c.montant) + '</td>'
            + '<td class="amount danger">' + fFmtDashboard(c.depenses) + '</td>'
            + '<td class="amount ' + (c.benefice >= 0 ? 'success' : 'danger') + '">' + (c.benefice >= 0 ? '+' : '') + fFmtDashboard(c.benefice) + '</td>'
            + '<td><span class="badge-esm ' + (c.marge >= 30 ? 'success' : c.marge >= 0 ? 'warning' : 'danger') + '">' + c.marge + '%</span></td>'
            + '</tr>';
    });

    html += '</tbody></table></div></div>';

    const drillTitle = document.getElementById('drillTitle');
    const drillSubtitle = document.getElementById('drillSubtitle');
    const drillTotal = document.getElementById('drillTotal');
    const drillBody = document.getElementById('drillBody');
    const drillPanel = document.getElementById('drillPanel');

    if (drillTitle) drillTitle.textContent = 'Encaissements & Bénéfices';
    if (drillSubtitle) drillSubtitle.textContent = 'Encaissé réel (factures) − Dépenses (ressources)';
    if (drillTotal) drillTotal.textContent = (stats.totalBenefice >= 0 ? '+' : '') + fFmtDashboard(stats.totalBenefice);
    if (drillBody) drillBody.innerHTML = html;

    if (drillPanel) {
        drillPanel.classList.add('open');
        document.body.style.overflow = 'hidden';
    }
}

// ============================================================
// ===== ÉCOUTE DES SYNCHRONISATIONS =====
// ============================================================
window.addEventListener('app:data-changed', () => {
    console.log('[dashboard] Sync reçue → refresh');
    updateDashboard();
    initCharts();
    const oldBlock = document.getElementById('depensesBeneficesBlock');
    if (oldBlock) oldBlock.remove();
    setTimeout(() => renderDepensesBenefices(), 100);
});

// Hook automatique après updateDashboard
(function(){
    const original = window.updateDashboard;
    if (typeof original === 'function') {
        window.updateDashboard = function() {
            original.apply(this, arguments);
            setTimeout(renderDepensesBenefices, 100);
        };
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => {
            setTimeout(renderDepensesBenefices, 1500);
        });
    } else {
        setTimeout(renderDepensesBenefices, 1500);
    }
})();

// ============================================================
// ===== EXPOSITION GLOBALE =====
// ============================================================
window.computeDepensesBenefice = computeDepensesBenefice;
window.renderDepensesBenefices = renderDepensesBenefices;
window.openDepensesDetail = openDepensesDetail;
window.updateDashboard = updateDashboard;
window.initCharts = initCharts;
window.animateNumber = animateNumber;
window.drawSparkline = drawSparkline;
window.openDrill = openDrill;
window.closeDrill = closeDrill;
window.drillPrev = drillPrev;
window.drillNext = drillNext;
window.exportDrillCA = exportDrillCA;
window.exportDrillCommandes = exportDrillCommandes;
window.exportDrillDevis = exportDrillDevis;
window.renderPendingValidations = renderPendingValidations;
window.validateTask = validateTask;
window.renderStaffDashboard = renderStaffDashboard;
window.getMyTaskName = getMyTaskName;
window.isMyTask = isMyTask;
window.getTaskRealDate = getTaskRealDate;
window.fmt = fmt;
window.fmtDate = fmtDate;
window.btnDetails = btnDetails;
window.btnSeeAll = btnSeeAll;
window.exportToExcel = exportToExcel;

console.log('📦 page-dashboard.js chargé (v4.0 — Logique financière corrigée)');