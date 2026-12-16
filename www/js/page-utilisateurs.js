// ============================================================
// RASOA EVENTS — Page Utilisateurs (module)
// Fichier : js/page-utilisateurs.js
// Version : 2.0 — Recherche unifiée + auto-refresh
// ============================================================

let usersFiltered = [];
let usersSearchQuery = '';
let usersRoleFilter = '';

// ============================================================
// ===== INITIALISATION =====
// ============================================================
document.addEventListener('DOMContentLoaded', async () => {
    console.log('👥 Page Utilisateurs — initialisation');

    const ok = await initPage('utilisateurs');
    if(!ok) return;

    if(typeof currentRole !== 'undefined' && currentRole !== 'ADMIN'){
        showToast('🔒 Accès réservé aux administrateurs', 'error');
        setTimeout(() => { window.location.href = '/dashboard'; }, 1500);
        return;
    }

    const loader = document.getElementById('loader');
    if(loader) loader.classList.add('hidden');

    const app = document.getElementById('app');
    if(app) app.classList.add('active');

    await loadUsersData();

    renderUsers();
    updateUsersStats();

    console.log('✅ Page Utilisateurs prête');
});

// ============================================================
// ===== CHARGEMENT UTILISATEURS =====
// ============================================================
async function loadUsersData(){
    const container = document.getElementById('usersContainer');
    if(container){
        container.innerHTML = '<tr><td colspan="6" class="text-center text-faint" style="padding:24px;">'
            + '<span class="spinner" style="display:inline-block;width:20px;height:20px;border:2px solid rgba(255,255,255,0.25);border-top-color:#fff;border-radius:50%;animation:spin 0.7s linear infinite;"></span>'
            + '<div style="margin-top:10px;font-size:12px;">Chargement...</div>'
            + '</td></tr>';
    }

    try{
        const users = await getUsers();
        usersData = Array.isArray(users) ? users : [];
    }catch(e){
        console.error('Erreur loadUsersData:', e);
        usersData = [];
    }
}

// ============================================================
// ===== AFFICHAGE =====
// ============================================================
function renderUsers(){
    const container = document.getElementById('usersContainer');
    const countEl = document.getElementById('usersCount');
    const heroCount = document.getElementById('usersCountHero');
    if(!container) return;

    usersFiltered = filterUsersList(usersData);

    if(countEl) countEl.textContent = usersFiltered.length;
    if(heroCount) heroCount.textContent = usersFiltered.length;

    if(usersFiltered.length === 0){
        const message = (usersSearchQuery || usersRoleFilter)
            ? 'Aucun utilisateur ne correspond aux filtres'
            : 'Aucun utilisateur';
        container.innerHTML = '<tr><td colspan="6" class="text-center text-faint" style="padding:24px;">'
            + '<i class="bi bi-people" style="font-size:28px;display:block;margin-bottom:8px;opacity:0.3;"></i>'
            + '<span>' + message + '</span>'
            + '</td></tr>';
        return;
    }

    let html = '';
    usersFiltered.forEach(u => {
        const fullName = u.user_metadata?.full_name || u.full_name || u.name || 'Sans nom';
        const email = u.email || '-';
        const role = (u.user_metadata?.role || u.role || 'EMPLOYE').toUpperCase();
        const lastSignIn = u.last_sign_in_at ? new Date(u.last_sign_in_at).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'Jamais';
        const initials = fullName.split(' ').map(w => w.charAt(0)).join('').substring(0, 2).toUpperCase();
        const roleInfo = getRoleInfo(role);

        let statusClass = 'success';
        let statusLabel = 'Actif';
        if(u.last_sign_in_at){
            const daysSince = (Date.now() - new Date(u.last_sign_in_at).getTime()) / (1000 * 60 * 60 * 24);
            if(daysSince > 30){
                statusClass = 'warning';
                statusLabel = 'Inactif';
            }
        } else {
            statusClass = 'info';
            statusLabel = 'Nouveau';
        }

        html += '<tr onclick="showUserDetail(\'' + u.id + '\')">'
            + '<td data-label="Utilisateur">'
                + '<div style="display:flex;align-items:center;gap:10px;">'
                    + '<div class="user-avatar-mini ' + role.toLowerCase() + '">' + escapeHtml(initials) + '</div>'
                    + '<div>'
                        + '<div style="font-weight:700;color:var(--text);font-size:13px;">' + escapeHtml(fullName) + '</div>'
                        + '<div style="font-size:10px;color:var(--text-dim);font-family:monospace;">' + escapeHtml(u.id ? u.id.substring(0, 8) : '') + '…</div>'
                    + '</div>'
                + '</div>'
            + '</td>'
            + '<td data-label="Email"><span style="font-size:12px;color:var(--text-dim);">' + escapeHtml(email) + '</span></td>'
            + '<td data-label="Rôle"><span class="role-badge ' + role.toLowerCase() + '">' + roleInfo.icon + ' ' + roleInfo.label + '</span></td>'
            + '<td data-label="Dernière connexion"><span style="font-size:11px;color:var(--text-dim);">' + lastSignIn + '</span></td>'
            + '<td data-label="Statut"><span class="badge-esm ' + statusClass + '">' + statusLabel + '</span></td>'
            + '<td data-label="Actions">'
                + '<div class="actions-cell">'
                    + '<button class="btn-ghost" onclick="event.stopPropagation();editUserItem(\'' + u.id + '\')" title="Modifier"><i class="bi bi-pencil-fill"></i></button>'
                    + '<button class="btn-ghost" onclick="event.stopPropagation();deleteUserItem(\'' + u.id + '\')" title="Supprimer"><i class="bi bi-trash-fill"></i></button>'
                + '</div>'
            + '</td>'
            + '</tr>';
    });
    container.innerHTML = html;
}

function getRoleInfo(role){
    switch(role){
        case 'ADMIN': return { icon: '🛡️', label: 'Admin', cls: 'admin' };
        case 'MANAGER': return { icon: '💼', label: 'Manager', cls: 'manager' };
        case 'EMPLOYE': return { icon: '👤', label: 'Employé', cls: 'employe' };
        case 'FOURNISSEUR': return { icon: '🚚', label: 'Fournisseur', cls: 'fournisseur' };
        default: return { icon: '👤', label: role, cls: 'employe' };
    }
}

// ============================================================
// ===== FILTRES =====
// ============================================================
function filterUsersList(data){
    if(!Array.isArray(data)) return [];
    let result = data;

    if(usersRoleFilter){
        result = result.filter(u => {
            const role = (u.user_metadata?.role || u.role || 'EMPLOYE').toUpperCase();
            return role === usersRoleFilter;
        });
    }

    if(usersSearchQuery){
        const q = usersSearchQuery.toLowerCase();
        result = result.filter(u => {
            const fullName = (u.user_metadata?.full_name || u.full_name || u.name || '').toLowerCase();
            const email = (u.email || '').toLowerCase();
            return fullName.includes(q) || email.includes(q);
        });
    }

    return result;
}

function filterUsers(){
    const input = document.getElementById('usersSearch');
    const select = document.getElementById('usersRoleFilter');
    if(input) usersSearchQuery = (input.value || '').trim();
    if(select) usersRoleFilter = select.value;
    renderUsers();
}

function resetFiltersUsers(){
    const input = document.getElementById('usersSearch');
    const select = document.getElementById('usersRoleFilter');
    if(input) input.value = '';
    if(select) select.value = '';
    usersSearchQuery = '';
    usersRoleFilter = '';
    renderUsers();
}

function filterUsersByRole(role){
    usersRoleFilter = role;
    const select = document.getElementById('usersRoleFilter');
    if(select) select.value = role;
    renderUsers();
    showToast('🎭 Filtre : ' + getRoleInfo(role).label);
}

// ============================================================
// ===== STATS =====
// ============================================================
function updateUsersStats(){
    const all = usersData || [];
    const counts = { ADMIN: 0, MANAGER: 0, EMPLOYE: 0, FOURNISSEUR: 0 };
    all.forEach(u => {
        const role = (u.user_metadata?.role || u.role || 'EMPLOYE').toUpperCase();
        if(counts[role] !== undefined) counts[role]++;
    });

    const e1 = document.getElementById('usersAdminCount'); if(e1) e1.textContent = counts.ADMIN;
    const e2 = document.getElementById('usersManagerCount'); if(e2) e2.textContent = counts.MANAGER;
    const e3 = document.getElementById('usersEmployeCount'); if(e3) e3.textContent = counts.EMPLOYE;
    const e4 = document.getElementById('usersFournisseurCount'); if(e4) e4.textContent = counts.FOURNISSEUR;
}

// ============================================================
// ===== MODAL =====
// ============================================================
function openUserModal(user){
    document.getElementById('userModalTitle').textContent = user ? 'Modifier l\'utilisateur' : 'Nouvel utilisateur';
    document.getElementById('userEditId').value = user ? user.id : '';
    document.getElementById('userFullName').value = user ? (user.user_metadata?.full_name || user.full_name || user.name || '') : '';
    document.getElementById('userEmail').value = user ? (user.email || '') : '';
    document.getElementById('userRole').value = user ? ((user.user_metadata?.role || user.role || 'EMPLOYE').toUpperCase()) : 'EMPLOYE';
    document.getElementById('userPassword').value = '';

    const label = document.getElementById('userPasswordLabel');
    const hint = document.getElementById('userPasswordHint');
    if(user){
        if(label) label.innerHTML = 'Nouveau mot de passe <span style="color:var(--text-faint);font-size:10px;text-transform:none;letter-spacing:0;">(optionnel)</span>';
        if(hint) hint.textContent = 'Laissez vide pour conserver le mot de passe actuel';
    } else {
        if(label) label.textContent = 'Mot de passe *';
        if(hint) hint.textContent = 'Minimum 6 caractères';
    }

    openModal('userModal');
}

function editUserItem(id){
    const u = usersData.find(x => x.id === id);
    if(u) openUserModal(u);
    else showToast('❌ Utilisateur introuvable', 'error');
}

function toggleUserPassword(){
    const input = document.getElementById('userPassword');
    const icon = document.getElementById('userPasswordToggleIcon');
    if(!input || !icon) return;
    if(input.type === 'password'){
        input.type = 'text';
        icon.className = 'bi bi-eye-slash';
    } else {
        input.type = 'password';
        icon.className = 'bi bi-eye';
    }
}

// ============================================================
// ===== SAUVEGARDE =====
// ============================================================
async function saveUser(e){
    e.preventDefault();
    const id = document.getElementById('userEditId').value;
    const fullName = document.getElementById('userFullName').value.trim();
    const email = document.getElementById('userEmail').value.trim();
    const role = document.getElementById('userRole').value;
    const password = document.getElementById('userPassword').value;

    if(!fullName){ showToast('❌ Le nom est obligatoire', 'error'); return; }
    if(!email){ showToast('❌ L\'email est obligatoire', 'error'); return; }
    if(!id && !password){ showToast('❌ Le mot de passe est obligatoire pour un nouvel utilisateur', 'error'); return; }
    if(password && password.length < 6){ showToast('❌ Le mot de passe doit faire au moins 6 caractères', 'error'); return; }

    const submitBtn = e.target.querySelector('button[type="submit"]');
    const originalText = submitBtn.innerHTML;
    submitBtn.disabled = true;
    submitBtn.innerHTML = '<span class="spinner"></span> Enregistrement...';

    try{
        if(id){
            await updateUser(id, email, password || null, role, fullName);
            showToast('✅ Utilisateur modifié');
            if (window.Badges) window.Badges.refresh();
            addNotification('👤 Utilisateur modifié', fullName, 'success');
        } else {
            await createUser(email, password, role, fullName);
            showToast('✅ Utilisateur créé');
            if (window.Badges) window.Badges.refresh();
            addNotification('👤 Nouvel utilisateur', fullName + ' (' + role + ')', 'success');
        }
        closeModal('userModal');
        await reloadUsers();
    }catch(err){
        console.error('Erreur saveUser:', err);
        let msg = err.message || 'Erreur inconnue';
        if(msg.includes('already registered') || msg.includes('already exists')){
            msg = 'Cet email est déjà utilisé';
        }
        showToast('❌ Erreur: ' + msg, 'error');
    } finally {
        submitBtn.disabled = false;
        submitBtn.innerHTML = originalText;
    }
}

// ============================================================
// ===== SUPPRESSION =====
// ============================================================
async function deleteUserItem(id){
    const u = usersData.find(x => x.id === id);
    if(!u){ showToast('❌ Utilisateur introuvable', 'error'); return; }

    const fullName = u.user_metadata?.full_name || u.full_name || u.email;

    if(typeof currentUser !== 'undefined' && currentUser && currentUser.id === id){
        showToast('❌ Vous ne pouvez pas supprimer votre propre compte', 'error');
        return;
    }

    showConfirm('Supprimer définitivement l\'utilisateur "' + fullName + '" ?\n\nCette action est irréversible.', 'Attention', async () => {
        try{
            await deleteUser(id);
            showToast('✅ Utilisateur supprimé');
            if (window.Badges) window.Badges.refresh();
            addNotification('🗑️ Utilisateur supprimé', fullName, 'info');
            await reloadUsers();
        }catch(err){
            console.error('Erreur deleteUser:', err);
            showToast('❌ Erreur: ' + (err.message || 'Erreur inconnue'), 'error');
        }
    });
}

// ============================================================
// ===== DÉTAIL =====
// ============================================================
function showUserDetail(id){
    const u = usersData.find(x => x.id === id);
    if(!u){ showToast('❌ Utilisateur introuvable', 'error'); return; }

    const fullName = u.user_metadata?.full_name || u.full_name || u.name || 'Sans nom';
    const email = u.email || '-';
    const role = (u.user_metadata?.role || u.role || 'EMPLOYE').toUpperCase();
    const roleInfo = getRoleInfo(role);
    const initials = fullName.split(' ').map(w => w.charAt(0)).join('').substring(0, 2).toUpperCase();

    const createdAt = u.created_at ? new Date(u.created_at).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) : '-';
    const lastSignIn = u.last_sign_in_at ? new Date(u.last_sign_in_at).toLocaleString('fr-FR') : 'Jamais connecté';
    const emailConfirmed = u.email_confirmed_at ? '✅ Oui' : '⏳ Non';

    let html = '<div style="display:flex;align-items:center;gap:14px;padding:16px;background:linear-gradient(135deg,rgba(139,92,246,0.1),rgba(236,72,153,0.05));border-radius:14px;margin-bottom:14px;border:1px solid var(--border-glass);">'
        + '<div class="user-avatar-lg ' + role.toLowerCase() + '">' + escapeHtml(initials) + '</div>'
        + '<div style="flex:1;min-width:0;">'
        + '<div style="font-weight:800;color:var(--text);font-size:16px;margin-bottom:3px;">' + escapeHtml(fullName) + '</div>'
        + '<div style="font-size:12px;color:var(--text-dim);">' + escapeHtml(email) + '</div>'
        + '<div style="margin-top:8px;"><span class="role-badge ' + role.toLowerCase() + '">' + roleInfo.icon + ' ' + roleInfo.label + '</span></div>'
        + '</div>'
        + '</div>';

    html += '<div class="detail-row"><span class="label">ID</span><span class="value" style="font-family:monospace;font-size:11px;">' + escapeHtml(u.id || '-') + '</span></div>';
    html += '<div class="detail-row"><span class="label">Rôle</span><span class="value">' + roleInfo.icon + ' ' + roleInfo.label + '</span></div>';
    html += '<div class="detail-row"><span class="label">Email confirmé</span><span class="value">' + emailConfirmed + '</span></div>';
    html += '<div class="detail-row"><span class="label">Compte créé le</span><span class="value">' + createdAt + '</span></div>';
    html += '<div class="detail-row"><span class="label">Dernière connexion</span><span class="value">' + lastSignIn + '</span></div>';

    if(u.user_metadata){
        const metaKeys = Object.keys(u.user_metadata).filter(k => k !== 'role' && k !== 'full_name');
        if(metaKeys.length > 0){
            html += '<div style="margin-top:14px;padding-top:14px;border-top:1px solid var(--border-glass);">'
                + '<div style="font-weight:800;font-size:11px;color:var(--primary-light);margin-bottom:8px;text-transform:uppercase;letter-spacing:0.1em;">Métadonnées</div>';
            metaKeys.forEach(k => {
                html += '<div class="detail-row"><span class="label">' + escapeHtml(k) + '</span><span class="value">' + escapeHtml(String(u.user_metadata[k])) + '</span></div>';
            });
            html += '</div>';
        }
    }

    document.getElementById('detailUserModalBody').innerHTML = html;

    let actions = '<button class="btn-esm" onclick="closeModal(\'detailUserModal\');editUserItem(\'' + id + '\')"><i class="bi bi-pencil-fill"></i> Modifier</button>';

    const isSelf = typeof currentUser !== 'undefined' && currentUser && currentUser.id === id;
    if(!isSelf){
        actions += '<button class="btn-ghost" onclick="closeModal(\'detailUserModal\');deleteUserItem(\'' + id + '\')"><i class="bi bi-trash-fill"></i> Supprimer</button>';
    }

    actions += '<button class="btn-ghost" onclick="closeModal(\'detailUserModal\')"><i class="bi bi-arrow-left"></i> Retour</button>';

    document.getElementById('detailUserModalActions').innerHTML = actions;
    openModal('detailUserModal');
}

// ============================================================
// ===== UTILITAIRES =====
// ============================================================
async function reloadUsers(){
    await loadUsersData();
    renderUsers();
    updateUsersStats();
}

// ============================================================
// ===== EXPOSITION GLOBALE =====
// ============================================================
window.renderUsers = renderUsers;
window.filterUsers = filterUsers;
window.resetFiltersUsers = resetFiltersUsers;
window.filterUsersByRole = filterUsersByRole;
window.openUserModal = openUserModal;
window.editUserItem = editUserItem;
window.saveUser = saveUser;
window.deleteUserItem = deleteUserItem;
window.showUserDetail = showUserDetail;
window.reloadUsers = reloadUsers;
window.updateUsersStats = updateUsersStats;
window.toggleUserPassword = toggleUserPassword;

console.log('📦 page-utilisateurs.js chargé (v2.0)');
