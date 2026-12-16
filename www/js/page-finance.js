// ============================================================
// RASOA EVENTS — Page Finance
// Fichier : js/page-finance.js
// Version : 3.0 — Agrégation automatique multi-sources
//  - Encaissements : factures payées/partielles + acomptes commandes + transactions
//  - Décaissements : ressources commandes + transactions
//  - Tableau unifié : mélange les vraies transactions et les auto-générées
// ============================================================

let financeFiltered = [];
let financeSearchQuery = '';
let financeTypeFilter = '';
let financeCategorieFilter = '';
let financeModeFilter = '';
let financePeriod = 'all';
let financeCustomStart = null;
let financeCustomEnd = null;
let financeCharts = { evo: null, cat: null };
let financeAllItems = []; // ✅ Cache des items agrégés

// ===== HELPERS =====
function fFmt(v){ return (typeof fmtMoney === 'function') ? fmtMoney(v) : (parseFloat(v)||0).toLocaleString('fr-FR') + ' Ar'; }
function fDate(v){ return (typeof formatDateBySettings === 'function') ? formatDateBySettings(v) : (v ? new Date(v).toLocaleDateString('fr-FR') : '—'); }
function fEsc(s){ return (typeof escapeHtml === 'function') ? escapeHtml(s) : String(s || ''); }

function trTypeInfo(t){
    if(t === 'ENCAISSEMENT') return { icon: '📥', label: 'Encaissement', cls: 'success' };
    return { icon: '📤', label: 'Décaissement', cls: 'danger' };
}
function modeInfo(m){
    return ({ ESPECES: '💵 Espèces', VIREMENT: '🏦 Virement', MOBILE_MONEY: '📱 Mobile Money', CHEQUE: '📝 Chèque', CARTE: '💳 Carte' })[m] || m || '—';
}

// ============================================================
// ===== AGREGRATION MULTI-SOURCES (le cœur du fix) =====
// ============================================================
/**
 * Construit la liste unifiée des mouvements financiers en agrégeant :
 *  1. Les transactions manuelles (table `transactions`)
 *  2. Les factures (encaissements : acomptes + paiements complets)
 *  3. Les commandes avec acompte (si non facturées)
 *  4. Les ressources des commandes (décaissements)
 *
 * @returns {Array} Liste d'items { id, _source, _virtual, date, type, libelle, categorie, mode_paiement, montant, reference, tiers, description }
 */
function buildFinanceItems(){
    const items = [];
    const _seenFactureIds = new Set();
    const _seenCommandeIds = new Set();

    // ---------------------------------------------------------
    // 1. TRANSACTIONS MANUELLES (table transactions)
    // ---------------------------------------------------------
    (transactionsData || []).forEach(t => {
        items.push({
            id: 'tr_' + t.id,
            _realId: t.id,
            _source: 'transaction',
            _virtual: false,
            date: t.date,
            created_at: t.created_at,
            type: t.type || 'ENCAISSEMENT',
            libelle: t.libelle || '—',
            categorie: t.categorie || '—',
            mode_paiement: t.mode_paiement || 'ESPECES',
            montant: parseFloat(t.montant) || 0,
            reference: t.reference || '',
            tiers: t.tiers || '',
            description: t.description || '',
            created_by: t.created_by || '',
            _editable: true,
            _deletable: true,
            _original: t
        });
    });

    // ---------------------------------------------------------
    // 2. FACTURES → ENCAISSEMENTS
    // ---------------------------------------------------------
    (facturesData || []).forEach(f => {
        const montantTTC = parseFloat(f.montant || f.total_ttc || 0) || 0;
        const acompte = parseFloat(f.acompte || 0) || 0;
        const statut = f.statut || 'EN_ATTENTE';
        const client = (clientsData || []).find(c => c.id === f.client_id);
        const ref = 'FAC-' + String(f.id).padStart(5, '0');

        // Acompte payé (même partiel)
        if (acompte > 0 && statut !== 'ANNULEE') {
            items.push({
                id: 'fac_ac_' + f.id,
                _realId: f.id,
                _source: 'facture_acompte',
                _virtual: true,
                date: f.date,
                created_at: f.created_at,
                type: 'ENCAISSEMENT',
                libelle: 'Acompte facture ' + ref,
                categorie: 'ACOMPTE',
                mode_paiement: 'ESPECES',
                montant: acompte,
                reference: ref,
                tiers: f.client_nom || (client ? client.nom : ''),
                description: 'Acompte payé sur facture',
                _editable: false,
                _deletable: false,
                _linkTo: 'facture',
                _linkId: f.id
            });
        }

        // Solde payé (si PAYEE et acompte < TTC)
        if (statut === 'PAYEE' && montantTTC > acompte) {
            items.push({
                id: 'fac_solde_' + f.id,
                _realId: f.id,
                _source: 'facture_solde',
                _virtual: true,
                date: f.date_echeance || f.date,
                created_at: f.created_at,
                type: 'ENCAISSEMENT',
                libelle: 'Solde facture ' + ref,
                categorie: 'SOLDE',
                mode_paiement: 'ESPECES',
                montant: montantTTC - acompte,
                reference: ref,
                tiers: f.client_nom || (client ? client.nom : ''),
                description: 'Solde payé sur facture',
                _editable: false,
                _deletable: false,
                _linkTo: 'facture',
                _linkId: f.id
            });
        }

        // Cas particulier : PAYEE mais acompte = 0 et montant TTC > 0
        if (statut === 'PAYEE' && acompte === 0 && montantTTC > 0) {
            items.push({
                id: 'fac_full_' + f.id,
                _realId: f.id,
                _source: 'facture_full',
                _virtual: true,
                date: f.date,
                created_at: f.created_at,
                type: 'ENCAISSEMENT',
                libelle: 'Paiement facture ' + ref,
                categorie: 'VENTE',
                mode_paiement: 'ESPECES',
                montant: montantTTC,
                reference: ref,
                tiers: f.client_nom || (client ? client.nom : ''),
                description: 'Facture payée intégralement',
                _editable: false,
                _deletable: false,
                _linkTo: 'facture',
                _linkId: f.id
            });
        }

        _seenFactureIds.add(f.id);
    });

    // ---------------------------------------------------------
    // 3. COMMANDES → ACOMPTES (si pas déjà facturés)
    // ---------------------------------------------------------
    (commandesData || []).forEach(c => {
        if (c.statut === 'ANNULE') return;

        const acompte = parseFloat(c.acompte || 0) || 0;

        // Vérifier si une facture existe pour cette commande
        const factureLiee = (facturesData || []).find(f => Number(f.commande_id) === Number(c.id));

        // Si pas de facture liée ET acompte > 0 → encaissement
        if (!factureLiee && acompte > 0) {
            const client = (clientsData || []).find(cl => cl.id === c.client_id);
            items.push({
                id: 'cmd_ac_' + c.id,
                _realId: c.id,
                _source: 'commande_acompte',
                _virtual: true,
                date: c.date,
                created_at: c.created_at,
                type: 'ENCAISSEMENT',
                libelle: 'Acompte commande ' + (c.nom || ''),
                categorie: 'ACOMPTE',
                mode_paiement: 'ESPECES',
                montant: acompte,
                reference: 'CMD-' + String(c.id).padStart(5, '0'),
                tiers: client ? client.nom : '',
                description: 'Acompte versé sur commande',
                _editable: false,
                _deletable: false,
                _linkTo: 'commande',
                _linkId: c.id
            });
        }

        _seenCommandeIds.add(c.id);
    });

    // ---------------------------------------------------------
    // 4. RESSOURCES DES COMMANDES → DÉCAISSEMENTS
    // ---------------------------------------------------------
    (ressourcesData || []).forEach(r => {
        const commande = (commandesData || []).find(c => c.id === r.commande_id);
        if (commande && commande.statut === 'ANNULE') return;

        const total = parseFloat(r.total) || ((parseFloat(r.quantite) || 0) * (parseFloat(r.cout_unitaire) || 0));
        if (total <= 0) return;

        const typeRessource = r.type === 'INGREDIENT' ? 'Ingrédient' : 'Matériel';
        items.push({
            id: 'res_' + r.id,
            _realId: r.id,
            _source: 'ressource',
            _virtual: true,
            date: commande?.date || r.created_at,
            created_at: r.created_at,
            type: 'DECAISSEMENT',
            libelle: typeRessource + ' : ' + (r.nom || '—'),
            categorie: r.type || 'MATERIEL',
            mode_paiement: 'ESPECES',
            montant: total,
            reference: 'CMD-' + String(r.commande_id).padStart(5, '0'),
            tiers: commande ? (commande.nom || '') : '',
            description: (r.quantite || 0) + ' ' + (r.unite || '') + ' × ' + (parseFloat(r.cout_unitaire) || 0).toLocaleString('fr-FR') + ' Ar',
            _editable: false,
            _deletable: false,
            _linkTo: 'commande',
            _linkId: r.commande_id
        });
    });

    // ---------------------------------------------------------
    // 5. TRI FINAL (date décroissante)
    // ---------------------------------------------------------
    items.sort((a, b) => {
        const da = a.date ? new Date(a.date).getTime() : (a.created_at ? new Date(a.created_at).getTime() : 0);
        const db = b.date ? new Date(b.date).getTime() : (b.created_at ? new Date(b.created_at).getTime() : 0);
        return db - da;
    });

    return items;
}

// ===== INITIALISATION =====
document.addEventListener('DOMContentLoaded', async () => {
    console.log('💰 Page Finance — initialisation');

    const ok = await initPage('finance');
    if(!ok) return;

    const loader = document.getElementById('loader');
    if(loader) loader.classList.add('hidden');
    const app = document.getElementById('app');
    if(app) app.classList.add('active');

    await loadAllData();

    document.getElementById('trDate').value = new Date().toISOString().split('T')[0];

    // ✅ Construire les items agrégés
    financeAllItems = buildFinanceItems();
    console.log('[Finance] Items agrégés:', financeAllItems.length, {
        transactions: (transactionsData || []).length,
        factures: (facturesData || []).length,
        commandes: (commandesData || []).length,
        ressources: (ressourcesData || []).length
    });

    populateFinanceCategorieFilter();
    renderFinance();
    updateFinanceStats();
    initFinanceCharts();

    console.log('✅ Page Finance prête');
});

// ===== PÉRIODE =====
function setFinancePeriod(p){
    financePeriod = p;
    financeCustomStart = null;
    financeCustomEnd = null;
    document.querySelectorAll('.fpb-btn').forEach(b => {
        b.classList.toggle('active', b.dataset.period === p);
    });
    updateFpbCurrent();
    renderFinance();
    updateFinanceStats();
    refreshFinanceCharts();
}

function openCustomPeriod(){ openModal('customPeriodModal'); }

function applyCustomPeriod(){
    const s = document.getElementById('customPeriodStart').value;
    const e = document.getElementById('customPeriodEnd').value;
    if(!s || !e){ showToast('❌ Sélectionnez les deux dates', 'error'); return; }
    if(new Date(s) > new Date(e)){ showToast('❌ Date de début > date de fin', 'error'); return; }
    financeCustomStart = s;
    financeCustomEnd = e;
    financePeriod = 'custom';
    document.querySelectorAll('.fpb-btn').forEach(b => {
        b.classList.toggle('active', b.dataset.period === 'custom');
    });
    closeModal('customPeriodModal');
    updateFpbCurrent();
    renderFinance();
    updateFinanceStats();
    refreshFinanceCharts();
}

function updateFpbCurrent(){
    const el = document.getElementById('fpbCurrent');
    if(!el) return;
    const labels = { all: 'Tout l\'historique', month: 'Mois en cours', quarter: 'Trimestre en cours', year: 'Année en cours' };
    if(financePeriod === 'custom' && financeCustomStart && financeCustomEnd){
        el.textContent = 'Du ' + fDate(financeCustomStart) + ' au ' + fDate(financeCustomEnd);
    } else {
        el.textContent = labels[financePeriod] || 'Tout';
    }
}

function getPeriodDates(){
    const now = new Date();
    now.setHours(0,0,0,0);
    switch(financePeriod){
        case 'month': {
            return { start: new Date(now.getFullYear(), now.getMonth(), 1), end: new Date(now.getFullYear(), now.getMonth() + 1, 0) };
        }
        case 'quarter': {
            const q = Math.floor(now.getMonth() / 3);
            return { start: new Date(now.getFullYear(), q * 3, 1), end: new Date(now.getFullYear(), q * 3 + 3, 0) };
        }
        case 'year': {
            return { start: new Date(now.getFullYear(), 0, 1), end: new Date(now.getFullYear(), 11, 31) };
        }
        case 'custom': {
            return {
                start: financeCustomStart ? new Date(financeCustomStart) : null,
                end: financeCustomEnd ? new Date(financeCustomEnd) : null
            };
        }
        default: return { start: null, end: null };
    }
}

function isInPeriod(dateStr){
    if(!dateStr) return financePeriod === 'all';
    if(financePeriod === 'all') return true;
    const dates = getPeriodDates();
    const d = new Date(dateStr); d.setHours(0,0,0,0);
    if(dates.start && d < dates.start) return false;
    if(dates.end && d > dates.end) return false;
    return true;
}

// ===== STATS =====
function computeFinanceTotals(){
    let enc = 0, dec = 0, countEnc = 0, countDec = 0;
    (financeAllItems || []).forEach(t => {
        if(!isInPeriod(t.date)) return;
        const m = parseFloat(t.montant) || 0;
        if(t.type === 'ENCAISSEMENT'){ enc += m; countEnc++; }
        else if(t.type === 'DECAISSEMENT'){ dec += m; countDec++; }
    });
    return { enc, dec, countEnc, countDec, result: enc - dec };
}

function updateFinanceStats(){
    const { enc, dec, countEnc, countDec, result } = computeFinanceTotals();
    const marge = enc > 0 ? Math.round(result / enc * 100) : 0;

    document.getElementById('finTotalEnc').textContent = fFmt(enc);
    document.getElementById('finTotalDec').textContent = fFmt(dec);
    document.getElementById('finResult').textContent = (result >= 0 ? '+' : '') + fFmt(result);
    document.getElementById('finResult').style.color = result >= 0 ? 'var(--success)' : 'var(--danger)';
    document.getElementById('finResultSub').textContent = result >= 0 ? '💰 Bénéfice' : '⚠️ Perte';
    document.getElementById('finMarge').textContent = marge + '%';
    document.getElementById('finCountEnc').textContent = countEnc + ' mouvement(s)';
    document.getElementById('finCountDec').textContent = countDec + ' mouvement(s)';
}

// ===== TABLEAU =====
function renderFinance(){
    const container = document.getElementById('financeContainer');
    const countEl = document.getElementById('financeCount');
    if(!container) return;

    financeFiltered = filterFinanceList(financeAllItems);
    if(countEl) countEl.textContent = financeFiltered.length;

    if(financeFiltered.length === 0){
        const msg = (financeSearchQuery || financeTypeFilter || financeCategorieFilter || financeModeFilter || financePeriod !== 'all')
            ? 'Aucun mouvement ne correspond aux filtres'
            : 'Aucun mouvement — créez une commande, une facture ou une transaction';
        container.innerHTML = '<tr><td colspan="7" class="text-center text-faint" style="padding:24px;">'
            + '<i class="bi bi-cash-stack" style="font-size:28px;display:block;margin-bottom:8px;opacity:0.3;"></i>'
            + '<span>' + msg + '</span>'
            + '</td></tr>';
        return;
    }

    let html = '';
    financeFiltered.forEach(t => {
        const info = trTypeInfo(t.type);
        const montant = parseFloat(t.montant) || 0;
        const sign = t.type === 'ENCAISSEMENT' ? '+' : '−';
        const amountColor = t.type === 'ENCAISSEMENT' ? 'var(--success)' : 'var(--danger)';

        // ✅ Badge auto si virtuel
        const badgeAuto = t._virtual
            ? '<span style="display:inline-block;margin-left:6px;font-size:9px;padding:2px 6px;background:rgba(139,92,246,0.15);color:var(--primary-light);border-radius:6px;font-weight:800;letter-spacing:0.05em;text-transform:uppercase;">auto</span>'
            : '';

        // ✅ Ligne cliquable → ouvrir la source
        const clickAction = t._linkTo === 'facture'
            ? 'onclick="openFinanceSource(\'facture\',' + t._linkId + ')"'
            : t._linkTo === 'commande'
                ? 'onclick="openFinanceSource(\'commande\',' + t._linkId + ')"'
                : t._editable
                    ? 'onclick="showTransactionDetail(' + t._realId + ')"'
                    : '';

        const cursorStyle = (t._linkTo || t._editable) ? 'cursor:pointer;' : 'cursor:default;';

        // Actions : modifier/supprimer uniquement pour les vraies transactions
        const actionsHtml = t._editable
            ? '<div class="actions-cell">'
                + '<button class="btn-card-details compact icon-only" onclick="event.stopPropagation();editTransaction(' + t._realId + ')" title="Modifier"><i class="bi bi-pencil-fill"></i></button>'
                + '<button class="btn-card-details compact icon-only" onclick="event.stopPropagation();duplicateTransaction(' + t._realId + ')" title="Dupliquer"><i class="bi bi-files"></i></button>'
                + '<button class="btn-card-details compact icon-only" onclick="event.stopPropagation();deleteTransactionItem(' + t._realId + ')" title="Supprimer" style="color:var(--danger);border-color:rgba(239,68,68,0.3);"><i class="bi bi-trash-fill"></i></button>'
                + '</div>'
            : '<div class="actions-cell">'
                + '<button class="btn-card-details compact icon-only" onclick="event.stopPropagation();' + clickAction + '" title="Voir la source"><i class="bi bi-box-arrow-up-right"></i></button>'
                + '</div>';

        html += '<tr style="' + cursorStyle + '" ' + clickAction + '>'
            + '<td data-label="Date"><span style="font-size:12px;color:var(--text-dim);">' + fDate(t.date) + '</span></td>'
            + '<td data-label="Type"><span class="badge-esm ' + info.cls + '">' + info.icon + ' ' + info.label + '</span></td>'
            + '<td data-label="Libellé"><strong style="color:var(--text);">' + fEsc(t.libelle || '—') + '</strong>' + badgeAuto + '</td>'
            + '<td data-label="Catégorie"><span style="font-size:11px;color:var(--text-dim);">' + fEsc(t.categorie || '—') + '</span></td>'
            + '<td data-label="Mode"><span style="font-size:11px;color:var(--text-dim);">' + modeInfo(t.mode_paiement) + '</span></td>'
            + '<td data-label="Montant" class="amount-cell" style="color:' + amountColor + ';font-weight:700;">' + sign + ' ' + fFmt(montant) + '</td>'
            + '<td data-label="Actions">' + actionsHtml + '</td>'
            + '</tr>';
    });
    container.innerHTML = html;
}

// ✅ Ouvrir la source (facture ou commande)
function openFinanceSource(type, id){
    if(type === 'facture'){
        window.location.href = 'factures.html?open=' + id;
    } else if(type === 'commande'){
        window.location.href = 'commandes.html?open=' + id;
    }
}

// ===== FILTRES =====
function filterFinanceList(data){
    if(!Array.isArray(data)) return [];
    let result = data;
    result = result.filter(t => isInPeriod(t.date));
    if(financeTypeFilter){ result = result.filter(t => (t.type || '') === financeTypeFilter); }
    if(financeCategorieFilter){ result = result.filter(t => (t.categorie || '') === financeCategorieFilter); }
    if(financeModeFilter){ result = result.filter(t => (t.mode_paiement || '') === financeModeFilter); }
    if(financeSearchQuery){
        const q = financeSearchQuery.toLowerCase();
        result = result.filter(t => {
            const lib = (t.libelle || '').toLowerCase();
            const cat = (t.categorie || '').toLowerCase();
            const ref = (t.reference || '').toLowerCase();
            const desc = (t.description || '').toLowerCase();
            const tiers = (t.tiers || '').toLowerCase();
            return lib.includes(q) || cat.includes(q) || ref.includes(q) || desc.includes(q) || tiers.includes(q);
        });
    }
    return result;
}

function filterFinance(){
    const input = document.getElementById('financeSearch');
    const tF = document.getElementById('financeTypeFilter');
    const cF = document.getElementById('financeCategorieFilter');
    const mF = document.getElementById('financeModeFilter');
    if(input) financeSearchQuery = (input.value || '').trim();
    if(tF) financeTypeFilter = tF.value;
    if(cF) financeCategorieFilter = cF.value;
    if(mF) financeModeFilter = mF.value;
    renderFinance();
}

function resetFiltersFinance(){
    ['financeSearch','financeTypeFilter','financeCategorieFilter','financeModeFilter'].forEach(id => {
        const el = document.getElementById(id);
        if(el) el.value = '';
    });
    financeSearchQuery = '';
    financeTypeFilter = '';
    financeCategorieFilter = '';
    financeModeFilter = '';
    renderFinance();
}

function populateFinanceCategorieFilter(){
    const select = document.getElementById('financeCategorieFilter');
    if(!select) return;
    const cats = new Set();
    (financeAllItems || []).forEach(t => { if(t.categorie && t.categorie !== '—') cats.add(t.categorie); });
    const sorted = Array.from(cats).sort();
    select.innerHTML = '<option value="">Toutes catégories</option>'
        + sorted.map(c => '<option value="' + fEsc(c) + '">' + fEsc(c) + '</option>').join('');
}

// ===== MODAL =====
function openTransactionModal(transaction){
    document.getElementById('transactionModalTitle').textContent = transaction ? 'Modifier la transaction' : 'Nouvelle transaction';
    document.getElementById('transactionEditId').value = transaction ? transaction.id : '';

    const type = transaction?.type || 'ENCAISSEMENT';
    document.querySelectorAll('input[name="trType"]').forEach(r => { r.checked = r.value === type; });

    document.getElementById('trLibelle').value = transaction?.libelle || '';
    document.getElementById('trMontant').value = transaction?.montant || '';
    document.getElementById('trDate').value = transaction?.date
        ? new Date(transaction.date).toISOString().split('T')[0]
        : new Date().toISOString().split('T')[0];
    document.getElementById('trCategorie').value = transaction?.categorie || '';
    document.getElementById('trMode').value = transaction?.mode_paiement || 'ESPECES';
    document.getElementById('trCompte').value = transaction?.compte || '';
    document.getElementById('trTiers').value = transaction?.tiers || '';
    document.getElementById('trReference').value = transaction?.reference || '';
    document.getElementById('trDescription').value = transaction?.description || '';

    openModal('transactionModal');
}

function editTransaction(id){
    const t = transactionsData.find(x => x.id === id);
    if(t) openTransactionModal(t);
    else showToast('❌ Transaction introuvable', 'error');
}

// ===== SAUVEGARDE =====
async function saveTransaction(e){
    e.preventDefault();
    const id = document.getElementById('transactionEditId').value;

    const typeEl = document.querySelector('input[name="trType"]:checked');
    const type = typeEl ? typeEl.value : 'ENCAISSEMENT';

    const data = {
        type: type,
        libelle: document.getElementById('trLibelle').value.trim(),
        montant: parseFloat(document.getElementById('trMontant').value) || 0,
        date: document.getElementById('trDate').value || null,
        categorie: document.getElementById('trCategorie').value.trim() || null,
        mode_paiement: document.getElementById('trMode').value,
        compte: document.getElementById('trCompte').value.trim() || null,
        tiers: document.getElementById('trTiers').value.trim() || null,
        reference: document.getElementById('trReference').value.trim() || null,
        description: document.getElementById('trDescription').value.trim() || null,
        created_by: currentUser?.user_metadata?.full_name || currentUser?.email?.split('@')[0] || 'system',
        updated_at: new Date().toISOString()
    };

    if(!data.libelle){ showToast('❌ Le libellé est obligatoire', 'error'); return; }
    if(data.montant <= 0){ showToast('❌ Le montant doit être > 0', 'error'); return; }

    const btn = e.target.querySelector('button[type="submit"]');
    const orig = btn.innerHTML;
    btn.disabled = true;
    btn.innerHTML = '<span class="spinner"></span> Enregistrement...';

    try{
        if(id){
            await updateTransaction(parseInt(id), data);
            showToast('✅ Transaction modifiée');
            if (window.Badges) window.Badges.refresh();
            if (window.notify) window.notify('💰 Transaction modifiée', data.libelle, 'facture', '/finance');
        } else {
            await addTransaction(data);
            showToast('✅ Transaction créée');
            if (window.Badges) window.Badges.refresh();
            if (window.notify) window.notify(
                data.type === 'ENCAISSEMENT' ? '💵 Encaissement' : '📤 Décaissement',
                data.libelle + ' — ' + fFmt(data.montant),
                'facture',
                '/finance'
            );
        }
        closeModal('transactionModal');
        await reloadTransactions();
        populateFinanceCategorieFilter();
    }catch(err){
        console.error('Erreur saveTransaction:', err);
        showToast('❌ Erreur: ' + err.message, 'error');
    } finally {
        btn.disabled = false;
        btn.innerHTML = orig;
    }
}

// ===== DUPLIQUER =====
function duplicateTransaction(id){
    const t = transactionsData.find(x => x.id === id);
    if(!t){ showToast('❌ Introuvable', 'error'); return; }
    const copie = Object.assign({}, t);
    delete copie.id;
    delete copie.created_at;
    copie.date = new Date().toISOString().split('T')[0];
    copie.libelle = (t.libelle || '') + ' (copie)';
    openTransactionModal(copie);
    document.getElementById('transactionEditId').value = '';
}

// ===== SUPPRESSION =====
async function deleteTransactionItem(id){
    const t = transactionsData.find(x => x.id === id);
    if(!t){ showToast('❌ Introuvable', 'error'); return; }
    showConfirm('Supprimer la transaction "' + t.libelle + '" ?\n\nMontant : ' + fFmt(t.montant), 'Confirmation', async () => {
        try{
            await deleteTransaction(id);
            showToast('✅ Transaction supprimée');
            if (window.Badges) window.Badges.refresh();
            if (window.notify) window.notify('🗑️ Transaction supprimée', t.libelle, 'facture', '/finance');
            await reloadTransactions();
        }catch(err){
            showToast('❌ Erreur: ' + err.message, 'error');
        }
    });
}

// ===== DETAIL =====
function showTransactionDetail(id){
    const t = transactionsData.find(x => x.id === id);
    if(!t){ showToast('❌ Introuvable', 'error'); return; }

    const info = trTypeInfo(t.type);
    const isEnc = t.type === 'ENCAISSEMENT';

    document.getElementById('detailTransactionModalType').textContent = '💰 Détail de la transaction';

    let html = '<div class="transaction-detail-hero ' + (isEnc ? 'enc' : 'dec') + '">'
        + '<div class="tdh-icon">' + info.icon + '</div>'
        + '<div class="tdh-info">'
        + '<div class="tdh-type">' + info.label + '</div>'
        + '<div class="tdh-amount" style="color:' + (isEnc ? 'var(--success)' : 'var(--danger)') + ';">' + (isEnc ? '+' : '−') + ' ' + fFmt(t.montant) + '</div>'
        + '</div></div>';

    html += '<div class="detail-row"><span class="label">Libellé</span><span class="value">' + fEsc(t.libelle || '—') + '</span></div>';
    html += '<div class="detail-row"><span class="label">Date</span><span class="value">' + fDate(t.date) + '</span></div>';
    if(t.categorie) html += '<div class="detail-row"><span class="label">Catégorie</span><span class="value">' + fEsc(t.categorie) + '</span></div>';
    if(t.mode_paiement) html += '<div class="detail-row"><span class="label">Mode de paiement</span><span class="value">' + modeInfo(t.mode_paiement) + '</span></div>';
    if(t.compte) html += '<div class="detail-row"><span class="label">Compte</span><span class="value">' + fEsc(t.compte) + '</span></div>';
    if(t.tiers) html += '<div class="detail-row"><span class="label">Tiers</span><span class="value">' + fEsc(t.tiers) + '</span></div>';
    if(t.reference) html += '<div class="detail-row"><span class="label">Référence</span><span class="value">' + fEsc(t.reference) + '</span></div>';
    if(t.description) html += '<div class="detail-row"><span class="label">Description</span><span class="value" style="white-space:pre-wrap;">' + fEsc(t.description) + '</span></div>';
    if(t.created_by) html += '<div class="detail-row"><span class="label">Créée par</span><span class="value">' + fEsc(t.created_by) + '</span></div>';
    if(t.created_at) html += '<div class="detail-row"><span class="label">Créée le</span><span class="value">' + fDate(t.created_at) + '</span></div>';

    document.getElementById('detailTransactionModalBody').innerHTML = html;
    document.getElementById('detailTransactionModalActions').innerHTML =
        '<button class="btn-esm" onclick="closeModal(\'detailTransactionModal\');editTransaction(' + id + ')"><i class="bi bi-pencil-fill"></i> Modifier</button>'
        + '<button class="btn-ghost" onclick="closeModal(\'detailTransactionModal\');duplicateTransaction(' + id + ')"><i class="bi bi-files"></i> Dupliquer</button>'
        + '<button class="btn-ghost" onclick="closeModal(\'detailTransactionModal\')"><i class="bi bi-arrow-left"></i> Retour</button>';

    openModal('detailTransactionModal');
}

// ===== GRAPHIQUES =====
function initFinanceCharts(){ refreshFinanceCharts(); }

function refreshFinanceCharts(){
    const isLight = document.documentElement.getAttribute('data-theme') === 'light';
    const gridColor = isLight ? 'rgba(0,0,0,0.06)' : 'rgba(255,255,255,0.05)';
    const textColor = isLight ? 'rgba(0,0,0,0.55)' : 'rgba(240,240,255,0.55)';

    const ctx1 = document.getElementById('chartFinanceEvo');
    if(ctx1){
        if(financeCharts.evo) financeCharts.evo.destroy();

        const months = ['Jan','Fév','Mar','Avr','Mai','Juin','Juil','Aoû','Sep','Oct','Nov','Déc'];
        const now = new Date();
        const labels = [];
        const dataEnc = [];
        const dataDec = [];
        for(let i = 11; i >= 0; i--){
            const m = new Date(now.getFullYear(), now.getMonth() - i, 1);
            labels.push(months[m.getMonth()] + ' ' + String(m.getFullYear()).slice(2));
            let enc = 0, dec = 0;
            (financeAllItems || []).forEach(t => {
                if(!t.date) return;
                const d = new Date(t.date);
                if(d.getMonth() === m.getMonth() && d.getFullYear() === m.getFullYear()){
                    const v = parseFloat(t.montant) || 0;
                    if(t.type === 'ENCAISSEMENT') enc += v;
                    else dec += v;
                }
            });
            dataEnc.push(enc);
            dataDec.push(dec);
        }

        financeCharts.evo = new Chart(ctx1.getContext('2d'), {
            type: 'line',
            data: {
                labels: labels,
                datasets: [
                    { label: 'Encaissements', data: dataEnc, borderColor: '#10B981', backgroundColor: 'rgba(16,185,129,0.1)', fill: true, tension: 0.4, pointBackgroundColor: '#10B981', pointRadius: 3 },
                    { label: 'Décaissements', data: dataDec, borderColor: '#EF4444', backgroundColor: 'rgba(239,68,68,0.1)', fill: true, tension: 0.4, pointBackgroundColor: '#EF4444', pointRadius: 3 }
                ]
            },
            options: {
                responsive: true, maintainAspectRatio: false,
                plugins: { legend: { labels: { color: textColor, font: { size: 10 } } } },
                scales: {
                    y: { grid: { color: gridColor }, ticks: { color: textColor, font: { size: 9 }, callback: v => (v/1000)+'k' } },
                    x: { grid: { display: false }, ticks: { color: textColor, font: { size: 9 } } }
                }
            }
        });
    }

    const ctx2 = document.getElementById('chartFinanceCat');
    if(ctx2){
        if(financeCharts.cat) financeCharts.cat.destroy();

        const catTotals = {};
        (financeAllItems || []).forEach(t => {
            if(!isInPeriod(t.date)) return;
            if(t.type !== 'DECAISSEMENT') return;
            const c = t.categorie || 'Autre';
            catTotals[c] = (catTotals[c] || 0) + (parseFloat(t.montant) || 0);
        });

        const sorted = Object.entries(catTotals).sort((a, b) => b[1] - a[1]).slice(0, 6);
        const labels = sorted.map(s => s[0]);
        const data = sorted.map(s => s[1]);
        const colors = ['#8B5CF6', '#EC4899', '#10B981', '#F59E0B', '#3B82F6', '#EF4444'];

        financeCharts.cat = new Chart(ctx2.getContext('2d'), {
            type: 'doughnut',
            data: {
                labels: labels.length ? labels : ['Aucune donnée'],
                datasets: [{
                    data: data.length ? data : [1],
                    backgroundColor: labels.length ? colors.slice(0, labels.length) : ['rgba(255,255,255,0.1)'],
                    borderColor: 'transparent', hoverOffset: 7
                }]
            },
            options: {
                responsive: true, maintainAspectRatio: false,
                plugins: {
                    legend: { position: 'bottom', labels: { color: textColor, padding: 10, usePointStyle: true, pointStyle: 'circle', font: { size: 10 } } }
                },
                cutout: '65%'
            }
        });
    }
}

// ===== EXPORT EXCEL =====
function exportFinanceExcel(){
    if(typeof XLSX === 'undefined'){ showToast('❌ Excel non chargé', 'error'); return; }
    try{
        const headers = ['Date', 'Type', 'Libellé', 'Catégorie', 'Mode', 'Tiers', 'Référence', 'Source', 'Montant'];
        const rows = [headers];
        financeFiltered.forEach(t => {
            rows.push([
                fDate(t.date), trTypeInfo(t.type).label, t.libelle || '', t.categorie || '',
                modeInfo(t.mode_paiement), t.tiers || '', t.reference || '',
                t._source || 'transaction',
                parseFloat(t.montant) || 0
            ]);
        });

        const { enc, dec, result } = computeFinanceTotals();
        rows.push([]);
        rows.push(['', '', '', '', '', '', '', 'TOTAL ENCAISSEMENTS', enc]);
        rows.push(['', '', '', '', '', '', '', 'TOTAL DECAISSEMENTS', dec]);
        rows.push(['', '', '', '', '', '', '', 'RÉSULTAT NET', result]);

        const ws = XLSX.utils.aoa_to_sheet(rows);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'Finance');
        XLSX.writeFile(wb, 'Finance_' + new Date().toISOString().split('T')[0] + '.xlsx');
        showToast('✅ Export réussi');
    }catch(err){ showToast('❌ Erreur: ' + err.message, 'error'); }
}

// ===== EXPORT PDF =====
function printFinancePDF(){
    const e = (typeof getEntrepriseInfo === 'function') ? getEntrepriseInfo() : {};
    const { enc, dec, countEnc, countDec, result } = computeFinanceTotals();
    const marge = enc > 0 ? Math.round(result / enc * 100) : 0;
    const today = new Date().toLocaleDateString('fr-FR');
    const periodLabel = document.getElementById('fpbCurrent')?.textContent || 'Tout';

    let rows = '';
    financeFiltered.slice(0, 50).forEach(t => {
        const isEnc = t.type === 'ENCAISSEMENT';
        rows += '<tr style="background:' + (isEnc ? '#f0fdf4' : '#fef2f2') + ';">'
            + '<td style="padding:6px 8px;border-bottom:1px solid #e6dfd4;font-size:10px;">' + fDate(t.date) + '</td>'
            + '<td style="padding:6px 8px;border-bottom:1px solid #e6dfd4;font-size:10px;text-align:center;">' + (isEnc ? '📥' : '📤') + '</td>'
            + '<td style="padding:6px 8px;border-bottom:1px solid #e6dfd4;font-size:10px;font-weight:600;">' + fEsc(t.libelle || '—') + '</td>'
            + '<td style="padding:6px 8px;border-bottom:1px solid #e6dfd4;font-size:10px;">' + fEsc(t.categorie || '—') + '</td>'
            + '<td style="padding:6px 8px;border-bottom:1px solid #e6dfd4;font-size:10px;text-align:right;font-family:Impact,Anton,sans-serif;color:' + (isEnc ? '#059669' : '#dc2626') + ';">' + (isEnc ? '+' : '−') + ' ' + (parseFloat(t.montant)||0).toLocaleString('fr-FR') + ' Ar</td>'
            + '</tr>';
    });

    const html = '<!DOCTYPE html><html><head><meta charset="UTF-8"><title>Rapport financier</title>'
        + '<link href="https://fonts.googleapis.com/css2?family=Montserrat:wght@400;700;900&family=Anton&display=swap" rel="stylesheet">'
        + '<style>'
        + 'body{font-family:Montserrat,sans-serif;padding:30px;color:#0a0810;max-width:900px;margin:0 auto;}'
        + '.header{text-align:center;border-bottom:4px double #C9A24F;padding-bottom:16px;margin-bottom:20px;}'
        + '.header h1{font-size:24px;font-weight:900;letter-spacing:3px;text-transform:uppercase;color:#1a1030;margin-bottom:4px;}'
        + '.header .sub{font-size:10px;color:#8f8896;letter-spacing:2px;}'
        + '.header .period{margin-top:8px;font-size:11px;color:#4a4354;font-weight:600;}'
        + '.kpis{display:grid;grid-template-columns:1fr 1fr 1fr 1fr;gap:10px;margin-bottom:20px;}'
        + '.kpi{padding:14px;background:#fbf8f2;border:1px solid #ebe4d8;border-radius:10px;text-align:center;}'
        + '.kpi .lbl{font-size:8px;text-transform:uppercase;letter-spacing:1.5px;color:#8f8896;font-weight:800;}'
        + '.kpi .num{font-family:Impact,Anton,sans-serif;font-size:16px;margin-top:6px;letter-spacing:0.03em;}'
        + '.kpi .num.green{color:#059669;}.kpi .num.red{color:#dc2626;}.kpi .num.gold{color:#a67c2e;}.kpi .num.violet{color:#6C2BD9;}'
        + 'table{width:100%;border-collapse:collapse;border-radius:8px;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,0.05);}'
        + 'thead th{background:linear-gradient(135deg,#1a1030,#0a0810);color:#fff;padding:9px 10px;font-size:9px;text-transform:uppercase;letter-spacing:1.5px;text-align:left;}'
        + 'thead th:nth-child(5){text-align:right;}'
        + '.footer{margin-top:24px;padding-top:12px;border-top:2px solid #C9A24F;text-align:center;font-size:9px;color:#8f8896;}'
        + '@media print{body{padding:0;}.no-print{display:none;}}'
        + '</style></head><body>'
        + '<div class="header">'
        + '<h1>💰 Rapport financier</h1>'
        + '<div class="sub">' + (e.nom || 'RASOA EVENTS') + ' · ' + today + '</div>'
        + '<div class="period">Période : ' + periodLabel + '</div>'
        + '</div>'
        + '<div class="kpis">'
        + '<div class="kpi"><div class="lbl">Encaissements</div><div class="num green">' + (enc/1000).toFixed(0) + 'k Ar</div></div>'
        + '<div class="kpi"><div class="lbl">Décaissements</div><div class="num red">' + (dec/1000).toFixed(0) + 'k Ar</div></div>'
        + '<div class="kpi"><div class="lbl">Résultat net</div><div class="num ' + (result >= 0 ? 'green' : 'red') + '">' + (result >= 0 ? '+' : '') + (result/1000).toFixed(0) + 'k Ar</div></div>'
        + '<div class="kpi"><div class="lbl">Marge</div><div class="num violet">' + marge + '%</div></div>'
        + '</div>'
        + '<table><thead><tr><th>Date</th><th>Type</th><th>Libellé</th><th>Catégorie</th><th style="text-align:right;">Montant</th></tr></thead><tbody>'
        + (rows || '<tr><td colspan="5" style="padding:20px;text-align:center;color:#8f8896;font-style:italic;">Aucun mouvement</td></tr>')
        + '</tbody></table>'
        + '<div class="footer">Document généré le ' + today + ' — ' + (e.nom || 'RASOA EVENTS') + '</div>'
        + '<div class="no-print" style="text-align:center;margin-top:20px;">'
        + '<button onclick="window.print()" style="padding:10px 24px;background:#1a1030;color:#fff;border:none;border-radius:8px;font-weight:700;cursor:pointer;font-family:Montserrat,sans-serif;">🖨️ Imprimer</button>'
        + '</div>'
        + '</body></html>';

    const w = window.open('', '_blank');
    if(!w){ showToast('❌ Popup bloquée', 'error'); return; }
    w.document.open();
    w.document.write(html);
    w.document.close();
    showToast('📊 Rapport ouvert');
}

// ===== KPI DRILL =====
function openFinanceKpi(kind){
    let msg = '';
    if(kind === 'enc') msg = 'Détail des encaissements';
    else if(kind === 'dec') msg = 'Détail des décaissements';
    else if(kind === 'result') msg = 'Calcul du résultat net';
    else if(kind === 'marge') msg = 'Calcul de la marge';
    showToast('📊 ' + msg, 'info');
}

// ===== UTILITAIRES =====
async function reloadTransactions(){
    try{
        transactionsData = await getTransactions();
        // ✅ Reconstruire les items agrégés
        financeAllItems = buildFinanceItems();
        renderFinance();
        updateFinanceStats();
        refreshFinanceCharts();
    }catch(e){ console.warn('Erreur reloadTransactions:', e); }
}

// ===== EXPOSITION GLOBALE =====
window.renderFinance = renderFinance;
window.filterFinance = filterFinance;
window.resetFiltersFinance = resetFiltersFinance;
window.openTransactionModal = openTransactionModal;
window.editTransaction = editTransaction;
window.saveTransaction = saveTransaction;
window.deleteTransactionItem = deleteTransactionItem;
window.duplicateTransaction = duplicateTransaction;
window.showTransactionDetail = showTransactionDetail;
window.exportFinanceExcel = exportFinanceExcel;
window.printFinancePDF = printFinancePDF;
window.setFinancePeriod = setFinancePeriod;
window.openCustomPeriod = openCustomPeriod;
window.applyCustomPeriod = applyCustomPeriod;
window.openFinanceKpi = openFinanceKpi;
window.reloadTransactions = reloadTransactions;
window.buildFinanceItems = buildFinanceItems;
window.openFinanceSource = openFinanceSource;

console.log('📦 page-finance.js chargé (v3.0 — Agrégation multi-sources)');
