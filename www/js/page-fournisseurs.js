// ============================================================
// RASOA EVENTS — Page Fournisseurs
// Fichier : js/page-fournisseurs.js
// Version : 3.0
// - Lecture seule pour MANAGER
// - CRUD complet pour ADMIN
// ============================================================

let fournisseursData = [];
let fournFiltered = [];
let fournSearchQuery = '';
let fournTypeFilter = '';
let fournStatutFilter = '';

// ============================================================
// ===== HELPERS PERMISSIONS =====
// ============================================================
function isFournReadOnly(){
    if (typeof window.isReadOnly === 'function') {
        return window.isReadOnly('fournisseurs');
    }
    return false;
}

// ============================================================
// ===== HELPERS =====
// ============================================================
function fEsc(s){ return (typeof escapeHtml === 'function') ? escapeHtml(s) : String(s || ''); }
function fDate(v){ return (typeof formatDateBySettings === 'function') ? formatDateBySettings(v) : (v ? new Date(v).toLocaleDateString('fr-FR') : '—'); }

function typeInfo(t){
    const map = {
        TRAITEUR: { icon: '🍽️', label: 'Traiteur', cls: 'warning' },
        PATISSIER: { icon: '🧁', label: 'Pâtissier', cls: 'info' },
        DECORATEUR: { icon: '🎨', label: 'Décorateur', cls: 'info' },
        PHOTOGRAPHE: { icon: '📷', label: 'Photographe', cls: 'success' },
        DJ: { icon: '🎵', label: 'DJ', cls: 'info' },
        FLEURISTE: { icon: '💐', label: 'Fleuriste', cls: 'success' },
        SALLE: { icon: '🏛️', label: 'Salle', cls: 'warning' },
        TRANSPORT: { icon: '🚚', label: 'Transport', cls: 'info' },
        AUTRE: { icon: '🎯', label: 'Autre', cls: 'info' }
    };
    return map[t] || map.AUTRE;
}

function isExpired(f){
    if(!f.expires_at) return false;
    return new Date(f.expires_at) < new Date();
}

function getFournStatus(f){
    if(!f.actif) return { cls: 'danger', label: '⏸️ Inactif' };
    if(isExpired(f)) return { cls: 'warning', label: '⚠️ Expiré' };
    return { cls: 'success', label: '✅ Actif' };
}

function generateToken(){
    const chars = 'abcdef0123456789';
    let t = '';
    for(let i = 0; i < 32; i++) t += chars.charAt(Math.floor(Math.random() * chars.length));
    return t;
}

// ============================================================
// ===== CHARGEMENT =====
// ============================================================
async function loadFournisseursData(){
    if(typeof supabaseClient === 'undefined' || !supabaseClient) return [];
    try{
        const { data, error } = await supabaseClient
            .from('fournisseurs')
            .select('*')
            .order('created_at', { ascending: false });
        if(error) throw error;
        return data || [];
    }catch(e){
        console.warn('Erreur loadFournisseurs:', e);
        return [];
    }
}

// ============================================================
// ===== INITIALISATION =====
// ============================================================
document.addEventListener('DOMContentLoaded', async () => {
    console.log('🚚 Page Fournisseurs — initialisation');

    const ok = await initPage('fournisseurs');
    if(!ok) return;

    const loader = document.getElementById('loader');
    if(loader) loader.classList.add('hidden');
    const app = document.getElementById('app');
    if(app) app.classList.add('active');

    await loadAllData();

    fournisseursData = await loadFournisseursData();

    // ✅ Adapter l'UI selon le rôle
    applyFournisseurRoleUI();

    renderFournisseurs();
    updateFournisseursStats();

    console.log('✅ Page Fournisseurs prête', isFournReadOnly() ? '(lecture seule)' : '');
});

/**
 * Adapte l'UI pour manager (lecture seule)
 */
function applyFournisseurRoleUI(){
    if(!isFournReadOnly()) return;

    // Masquer les boutons "Nouveau" dans le hero
    document.querySelectorAll('.dash-hero-actions .hero-btn.primary').forEach(btn => {
        if(btn.textContent.toLowerCase().includes('nouveau')){
            btn.style.display = 'none';
        }
    });

    // Masquer le bouton "Nouveau" dans la card header
    document.querySelectorAll('.card-soft .head .btn-esm').forEach(btn => {
        if(btn.textContent.toLowerCase().includes('nouveau')){
            btn.style.display = 'none';
        }
    });

    // Ajouter un badge "lecture seule"
    const heroTitle = document.querySelector('.dash-hero-title');
    if(heroTitle && !heroTitle.parentNode.querySelector('.readonly-badge')){
        const badge = document.createElement('div');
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
            'background:rgba(139,92,246,0.15)',
            'color:#c4b5fd',
            'border:1px solid rgba(139,92,246,0.3)',
            'margin-top:8px'
        ].join(';');
        heroTitle.parentNode.appendChild(badge);
    }
}

// ============================================================
// ===== STATS =====
// ============================================================
function updateFournisseursStats(){
    const total = fournisseursData.length;
    const actifs = fournisseursData.filter(f => f.actif && !isExpired(f)).length;
    const expires = fournisseursData.filter(f => isExpired(f)).length;
    const types = new Set(fournisseursData.map(f => f.type || 'AUTRE')).size;

    const set = (id, val) => { const el = document.getElementById(id); if(el) el.textContent = val; };
    set('fournTotal', total);
    set('fournActifs', actifs);
    set('fournExpires', expires);
    set('fournTypes', types);
}

// ============================================================
// ===== GRILLE =====
// ============================================================
function renderFournisseurs(){
    const container = document.getElementById('fournisseursContainer');
    const countEl = document.getElementById('fournCount');
    if(!container) return;

    fournFiltered = filterFournisseursList(fournisseursData);
    if(countEl) countEl.textContent = fournFiltered.length;

    const readOnly = isFournReadOnly();

    if(fournFiltered.length === 0){
        const msg = (fournSearchQuery || fournTypeFilter || fournStatutFilter)
            ? 'Aucun fournisseur ne correspond aux filtres'
            : 'Aucun fournisseur — cliquez sur "Nouveau" pour commencer';
        container.innerHTML = '<div class="empty-premium" style="grid-column:1/-1;">'
            + '<div class="empty-icn"><i class="bi bi-truck"></i></div>'
            + '<div class="empty-title">Rien à afficher</div>'
            + '<div class="empty-sub">' + msg + '</div>'
            + '</div>';
        return;
    }

    let html = '';
    fournFiltered.forEach(f => {
        const type = typeInfo(f.type);
        const statut = getFournStatus(f);
        const tokenShort = (f.token || '').substring(0, 8) + '…';

        // Actions : cachées en mode lecture seule
        let actionsHtml = '';
        if(readOnly){
            actionsHtml = '<button class="btn-card-details compact icon-only" onclick="copyFournisseurLink(\'' + f.id + '\')" title="Copier le lien"><i class="bi bi-link-45deg"></i></button>';
        } else {
            actionsHtml = '<button class="btn-card-details compact icon-only" onclick="copyFournisseurLink(\'' + f.id + '\')" title="Copier le lien"><i class="bi bi-link-45deg"></i></button>'
                + '<button class="btn-card-details compact icon-only" onclick="toggleFournisseurActif(\'' + f.id + '\')" title="' + (f.actif ? 'Désactiver' : 'Activer') + '"><i class="bi bi-' + (f.actif ? 'pause-fill' : 'play-fill') + '"></i></button>'
                + '<button class="btn-card-details compact icon-only" onclick="editFournisseur(\'' + f.id + '\')" title="Modifier"><i class="bi bi-pencil-fill"></i></button>'
                + '<button class="btn-card-details compact icon-only" onclick="deleteFournisseurItem(\'' + f.id + '\')" title="Supprimer" style="color:var(--danger);border-color:rgba(239,68,68,0.3);"><i class="bi bi-trash-fill"></i></button>';
        }

        html += '<div class="fournisseur-card ' + (f.actif && !isExpired(f) ? '' : 'inactive') + '" onclick="showFournisseurDetail(\'' + f.id + '\')">'
            + '<div class="fc-header">'
                + '<div class="fc-type-icon">' + type.icon + '</div>'
                + '<div class="fc-type-label">' + type.label + '</div>'
                + '<span class="badge-esm ' + statut.cls + '" style="margin-left:auto;">' + statut.label + '</span>'
            + '</div>'
            + '<div class="fc-title">' + fEsc(f.nom) + '</div>'
            + (f.specialite ? '<div class="fc-specialite">✨ ' + fEsc(f.specialite) + '</div>' : '')
            + '<div class="fc-meta">'
                + (f.contact ? '<div class="fc-meta-item"><i class="bi bi-person-fill"></i> ' + fEsc(f.contact) + '</div>' : '')
                + (f.telephone ? '<div class="fc-meta-item"><i class="bi bi-telephone-fill"></i> ' + fEsc(f.telephone) + '</div>' : '')
                + (f.ville ? '<div class="fc-meta-item"><i class="bi bi-geo-alt-fill"></i> ' + fEsc(f.ville) + '</div>' : '')
            + '</div>'
            + '<div class="fc-token-box" onclick="event.stopPropagation();copyFournisseurLink(\'' + f.id + '\')">'
                + '<div class="ftb-icon"><i class="bi bi-key-fill"></i></div>'
                + '<div class="ftb-info">'
                + '<div class="ftb-label">Lien d\'accès</div>'
                + '<div class="ftb-token">' + tokenShort + '</div>'
                + '</div>'
                + '<div class="ftb-copy"><i class="bi bi-clipboard"></i></div>'
            + '</div>'
            + '<div class="fc-actions" onclick="event.stopPropagation()">'
                + actionsHtml
            + '</div>'
            + '</div>';
    });
    container.innerHTML = html;
}

// ============================================================
// ===== FILTRES =====
// ============================================================
function filterFournisseursList(data){
    if(!Array.isArray(data)) return [];
    let result = data;

    if(fournTypeFilter){
        result = result.filter(f => (f.type || 'AUTRE') === fournTypeFilter);
    }
    if(fournStatutFilter){
        result = result.filter(f => {
            if(fournStatutFilter === 'actif') return f.actif && !isExpired(f);
            if(fournStatutFilter === 'inactif') return !f.actif;
            if(fournStatutFilter === 'expire') return isExpired(f);
            return true;
        });
    }
    if(fournSearchQuery){
        const q = fournSearchQuery.toLowerCase();
        result = result.filter(f => {
            return (f.nom || '').toLowerCase().includes(q)
                || (f.contact || '').toLowerCase().includes(q)
                || (f.telephone || '').toLowerCase().includes(q)
                || (f.email || '').toLowerCase().includes(q)
                || (f.ville || '').toLowerCase().includes(q)
                || (f.specialite || '').toLowerCase().includes(q);
        });
    }
    return result;
}

function filterFournisseurs(){
    const input = document.getElementById('fournSearch');
    const tF = document.getElementById('fournTypeFilter');
    const sF = document.getElementById('fournStatutFilter');
    if(input) fournSearchQuery = (input.value || '').trim();
    if(tF) fournTypeFilter = tF.value;
    if(sF) fournStatutFilter = sF.value;
    renderFournisseurs();
}

function resetFiltersFournisseurs(){
    ['fournSearch','fournTypeFilter','fournStatutFilter'].forEach(id => {
        const el = document.getElementById(id);
        if(el) el.value = '';
    });
    fournSearchQuery = '';
    fournTypeFilter = '';
    fournStatutFilter = '';
    renderFournisseurs();
}

// ============================================================
// ===== MODAL =====
// ============================================================
function openFournisseurModal(f){
    if(isFournReadOnly()){
        showToast('🔒 Mode lecture seule — action non autorisée', 'warning');
        return;
    }

    document.getElementById('fournisseurModalTitle').textContent = f ? 'Modifier le fournisseur' : 'Nouveau fournisseur';
    document.getElementById('fournEditId').value = f ? f.id : '';
    document.getElementById('fournNom').value = f?.nom || '';
    document.getElementById('fournType').value = f?.type || 'TRAITEUR';
    document.getElementById('fournContact').value = f?.contact || '';
    document.getElementById('fournTelephone').value = f?.telephone || '';
    document.getElementById('fournEmail').value = f?.email || '';
    document.getElementById('fournVille').value = f?.ville || '';
    document.getElementById('fournAdresse').value = f?.adresse || '';
    document.getElementById('fournSpecialite').value = f?.specialite || '';
    document.getElementById('fournActif').value = String(f ? (f.actif !== false) : true);
    document.getElementById('fournExpires').value = f?.expires_at
        ? new Date(f.expires_at).toISOString().split('T')[0]
        : '';
    document.getElementById('fournNotes').value = f?.notes || '';
    openModal('fournisseurModal');
}

function editFournisseur(id){
    if(isFournReadOnly()){
        showToast('🔒 Mode lecture seule', 'warning');
        return;
    }
    const f = fournisseursData.find(x => x.id === id);
    if(f) openFournisseurModal(f);
    else showToast('❌ Fournisseur introuvable', 'error');
}

// ============================================================
// ===== SAUVEGARDE =====
// ============================================================
async function saveFournisseur(e){
    e.preventDefault();
    if(isFournReadOnly()){
        showToast('🔒 Mode lecture seule', 'warning');
        return;
    }

    const id = document.getElementById('fournEditId').value;

    const data = {
        nom: document.getElementById('fournNom').value.trim(),
        type: document.getElementById('fournType').value,
        contact: document.getElementById('fournContact').value.trim() || null,
        telephone: document.getElementById('fournTelephone').value.trim() || null,
        email: document.getElementById('fournEmail').value.trim() || null,
        ville: document.getElementById('fournVille').value.trim() || null,
        adresse: document.getElementById('fournAdresse').value.trim() || null,
        specialite: document.getElementById('fournSpecialite').value.trim() || null,
        actif: document.getElementById('fournActif').value === 'true',
        expires_at: document.getElementById('fournExpires').value || null,
        notes: document.getElementById('fournNotes').value.trim() || null,
        updated_at: new Date().toISOString()
    };

    if(!data.nom){ showToast('❌ Le nom est obligatoire', 'error'); return; }

    if(!id) data.token = generateToken();

    const btn = e.target.querySelector('button[type="submit"]');
    const orig = btn.innerHTML;
    btn.disabled = true;
    btn.innerHTML = '<span class="spinner"></span> Enregistrement...';

    try{
        if(id){
            const { error } = await supabaseClient.from('fournisseurs').update(data).eq('id', id);
            if(error) throw error;
            showToast('✅ Fournisseur modifié')
            // 🔄 Refresh badges
            if (window.Badges) window.Badges.refresh();;
            if (window.notify) window.notify('🚚 Fournisseur modifié', data.nom, 'info', '/fournisseurs');
        } else {
            const { data: created, error } = await supabaseClient.from('fournisseurs').insert([data]).select().single();
            if(error) throw error;
            showToast('✅ Fournisseur créé')
            // 🔄 Refresh badges
            if (window.Badges) window.Badges.refresh();;
            if (window.notify) window.notify('🚚 Nouveau fournisseur', data.nom, 'info', '/fournisseurs');
        }
        closeModal('fournisseurModal');
        await reloadFournisseurs();
    }catch(err){
        console.error('Erreur saveFournisseur:', err);
        showToast('❌ Erreur: ' + err.message, 'error');
    } finally {
        btn.disabled = false;
        btn.innerHTML = orig;
    }
}

// ============================================================
// ===== SUPPRESSION =====
// ============================================================
async function deleteFournisseurItem(id){
    if(isFournReadOnly()){
        showToast('🔒 Mode lecture seule', 'warning');
        return;
    }
    const f = fournisseursData.find(x => x.id === id);
    if(!f){ showToast('❌ Introuvable', 'error'); return; }
    showConfirm('Supprimer le fournisseur "' + f.nom + '" ?\n\nSon lien d\'accès sera désactivé.', 'Confirmation', async () => {
        try{
            const { error } = await supabaseClient.from('fournisseurs').delete().eq('id', id);
            if(error) throw error;
            showToast('✅ Fournisseur supprimé')
            // 🔄 Refresh badges
            if (window.Badges) window.Badges.refresh();;
            if (window.notify) window.notify('🗑️ Fournisseur supprimé', f.nom, 'info', '/fournisseurs');
            await reloadFournisseurs();
        }catch(err){
            showToast('❌ Erreur: ' + err.message, 'error');
        }
    });
}

// ============================================================
// ===== TOGGLE =====
// ============================================================
async function toggleFournisseurActif(id){
    if(isFournReadOnly()){
        showToast('🔒 Mode lecture seule', 'warning');
        return;
    }
    const f = fournisseursData.find(x => x.id === id);
    if(!f) return;
    try{
        const newState = !f.actif;
        const { error } = await supabaseClient.from('fournisseurs').update({ actif: newState }).eq('id', id);
        if(error) throw error;
        showToast(newState ? '✅ Fournisseur activé' : '⏸️ Fournisseur désactivé');
        await reloadFournisseurs();
    }catch(err){
        showToast('❌ Erreur: ' + err.message, 'error');
    }
}

// ============================================================
// ===== COPIER LE LIEN =====
// ============================================================
function copyFournisseurLink(id){
    const f = fournisseursData.find(x => x.id === id);
    if(!f){ showToast('❌ Introuvable', 'error'); return; }

    const baseUrl = window.location.origin;
    const link = baseUrl + '/fournisseur-acces.html?token=' + f.token;

    if(navigator.clipboard && navigator.clipboard.writeText){
        navigator.clipboard.writeText(link).then(() => {
            showToast('🔗 Lien copié ! Envoyez-le à ' + f.nom);
        }).catch(() => {
            prompt('Copiez ce lien et envoyez-le au fournisseur :', link);
        });
    } else {
        prompt('Copiez ce lien et envoyez-le au fournisseur :', link);
    }
}

// ============================================================
// ===== DÉTAIL =====
// ============================================================
function showFournisseurDetail(id){
    const f = fournisseursData.find(x => x.id === id);
    if(!f){ showToast('❌ Introuvable', 'error'); return; }

    const type = typeInfo(f.type);
    const statut = getFournStatus(f);
    const link = window.location.origin + '/fournisseur-acces.html?token=' + f.token;
    const readOnly = isFournReadOnly();

    document.getElementById('detailFournisseurModalType').textContent = '🚚 Détail du fournisseur';

    let html = '<div class="fournisseur-detail-hero">'
        + '<div class="fdh-icon">' + type.icon + '</div>'
        + '<div class="fdh-info">'
        + '<div class="fdh-title">' + fEsc(f.nom) + '</div>'
        + '<div class="fdh-meta">'
        + '<span class="badge-esm ' + type.cls + '">' + type.label + '</span>'
        + '<span class="badge-esm ' + statut.cls + '">' + statut.label + '</span>'
        + (readOnly ? '<span class="badge-esm info"><i class="bi bi-eye"></i> Lecture seule</span>' : '')
        + '</div></div></div>';

    html += '<div class="detail-token-box">'
        + '<div class="dtb-label"><i class="bi bi-key-fill"></i> Lien d\'accès fournisseur</div>'
        + '<div class="dtb-link">' + fEsc(link) + '</div>'
        + '<div class="dtb-actions">'
        + '<button class="btn-esm" onclick="copyFournisseurLink(\'' + id + '\')"><i class="bi bi-clipboard"></i> Copier</button>'
        + '<button class="btn-ghost" onclick="openWhatsApp(\'' + id + '\')"><i class="bi bi-whatsapp"></i> WhatsApp</button>'
        + '<button class="btn-ghost" onclick="openMail(\'' + id + '\')"><i class="bi bi-envelope-fill"></i> Email</button>'
        + '</div>'
        + '</div>';

    if(f.contact) html += '<div class="detail-row"><span class="label">Contact</span><span class="value">' + fEsc(f.contact) + '</span></div>';
    if(f.telephone) html += '<div class="detail-row"><span class="label">Téléphone</span><span class="value">' + fEsc(f.telephone) + '</span></div>';
    if(f.email) html += '<div class="detail-row"><span class="label">Email</span><span class="value">' + fEsc(f.email) + '</span></div>';
    if(f.ville) html += '<div class="detail-row"><span class="label">Ville</span><span class="value">' + fEsc(f.ville) + '</span></div>';
    if(f.adresse) html += '<div class="detail-row"><span class="label">Adresse</span><span class="value">' + fEsc(f.adresse) + '</span></div>';
    if(f.specialite) html += '<div class="detail-row"><span class="label">Spécialité</span><span class="value">' + fEsc(f.specialite) + '</span></div>';
    if(f.expires_at) html += '<div class="detail-row"><span class="label">Expire le</span><span class="value" style="color:' + (isExpired(f) ? 'var(--danger)' : 'var(--warning)') + ';">' + fDate(f.expires_at) + '</span></div>';
    if(f.notes) html += '<div class="detail-row"><span class="label">Notes</span><span class="value" style="white-space:pre-wrap;">' + fEsc(f.notes) + '</span></div>';
    if(f.created_at) html += '<div class="detail-row"><span class="label">Créé le</span><span class="value">' + fDate(f.created_at) + '</span></div>';

    document.getElementById('detailFournisseurModalBody').innerHTML = html;

    // Actions : cachées en mode lecture
    let actionsHtml = '';
    if(readOnly){
        actionsHtml = '<button class="btn-ghost" onclick="closeModal(\'detailFournisseurModal\')"><i class="bi bi-arrow-left"></i> Retour</button>';
    } else {
        actionsHtml = '<button class="btn-esm" onclick="closeModal(\'detailFournisseurModal\');editFournisseur(\'' + id + '\')"><i class="bi bi-pencil-fill"></i> Modifier</button>'
            + '<button class="btn-ghost" onclick="closeModal(\'detailFournisseurModal\')"><i class="bi bi-arrow-left"></i> Retour</button>';
    }
    document.getElementById('detailFournisseurModalActions').innerHTML = actionsHtml;
    openModal('detailFournisseurModal');
}

function openWhatsApp(id){
    const f = fournisseursData.find(x => x.id === id);
    if(!f){ return; }
    if(!f.telephone){ showToast('❌ Pas de téléphone', 'error'); return; }
    const link = window.location.origin + '/fournisseur-acces.html?token=' + f.token;
    const text = encodeURIComponent('Bonjour ' + (f.contact || f.nom) + ', voici votre lien d\'accès Rasoa Events : ' + link);
    const phone = f.telephone.replace(/\D/g, '');
    window.open('https://wa.me/' + phone + '?text=' + text, '_blank');
}

function openMail(id){
    const f = fournisseursData.find(x => x.id === id);
    if(!f || !f.email){ showToast('❌ Pas d\'email', 'error'); return; }
    const link = window.location.origin + '/fournisseur-acces.html?token=' + f.token;
    const subject = encodeURIComponent('Accès Rasoa Events — ' + f.nom);
    const body = encodeURIComponent('Bonjour,\n\nVoici votre lien d\'accès : ' + link + '\n\nCordialement');
    window.open('mailto:' + f.email + '?subject=' + subject + '&body=' + body);
}

// ============================================================
// ===== EXPORT EXCEL =====
// ============================================================
function exportFournisseursExcel(){
    if(typeof XLSX === 'undefined'){ showToast('❌ Excel non chargé', 'error'); return; }
    try{
        const headers = ['Nom', 'Type', 'Contact', 'Téléphone', 'Email', 'Ville', 'Spécialité', 'Statut', 'Expire le', 'Lien'];
        const rows = [headers];
        fournFiltered.forEach(f => {
            const statut = getFournStatus(f);
            rows.push([
                f.nom || '',
                typeInfo(f.type).label,
                f.contact || '',
                f.telephone || '',
                f.email || '',
                f.ville || '',
                f.specialite || '',
                statut.label.replace(/[^\w]/g, '').trim(),
                f.expires_at ? fDate(f.expires_at) : '',
                window.location.origin + '/fournisseur-acces.html?token=' + f.token
            ]);
        });
        const ws = XLSX.utils.aoa_to_sheet(rows);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'Fournisseurs');
        XLSX.writeFile(wb, 'Fournisseurs_' + new Date().toISOString().split('T')[0] + '.xlsx');
        showToast('✅ Export réussi');
    }catch(err){ showToast('❌ Erreur: ' + err.message, 'error'); }
}

// ============================================================
// ===== UTILITAIRES =====
// ============================================================
async function reloadFournisseurs(){
    fournisseursData = await loadFournisseursData();
    renderFournisseurs();
    updateFournisseursStats();
}

// ============================================================
// ===== EXPOSITION GLOBALE =====
// ============================================================
window.renderFournisseurs = renderFournisseurs;
window.filterFournisseurs = filterFournisseurs;
window.resetFiltersFournisseurs = resetFiltersFournisseurs;
window.openFournisseurModal = openFournisseurModal;
window.editFournisseur = editFournisseur;
window.saveFournisseur = saveFournisseur;
window.deleteFournisseurItem = deleteFournisseurItem;
window.toggleFournisseurActif = toggleFournisseurActif;
window.copyFournisseurLink = copyFournisseurLink;
window.showFournisseurDetail = showFournisseurDetail;
window.openWhatsApp = openWhatsApp;
window.openMail = openMail;
window.exportFournisseursExcel = exportFournisseursExcel;
window.reloadFournisseurs = reloadFournisseurs;

console.log('📦 page-fournisseurs.js chargé (v3.0 — lecture seule manager)');
