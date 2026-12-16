// ============================================================
// RASOA EVENTS — Système de permissions 4 rôles
// Fichier : js/permissions.js
// Version : 3.2 — Ajout page 'chat'
// ============================================================

const PERMISSIONS = {
    ADMIN: {
        pages: ['dashboard','clients','commandes','devis','factures','recettes',
                'planning','finance','utilisateurs','employes',
                'fournisseurs','parametres','profil','aujourdhui','chat',
                'calendrier'],

        modules: {
            dashboard:    'full',
            clients:      'full',
            commandes:    'full',
            devis:        'full',
            factures:     'full',
            recettes:     'full',
            planning:     'full',
            calendrier:   'full',
            finance:      'full',
            employes:     'full',
            fournisseurs: 'full'
        },

        options: {
            utilisateurs:  'full',
            parametres:    'full',
            calendrier:    'full',
            fournisseurs:  'full',
            profil:        'full'
        },

        canSeeFinance: true,
        canSeeAmounts: true,
        canCreate: true,
        canEdit: true,
        canDelete: true,
        canManageUsers: true,
        canManageFournisseurs: true,
        canValidateTaches: true,
        canEditSettings: true,
        canDragAll: true,
        onlyOwnTasks: false,
        canCreateOwnTask: true,
        canCheckTasks: true,
        dashboardMode: 'full'
    },

    MANAGER: {
        pages: ['dashboard','clients','commandes','devis','factures','recettes',
                'planning','finance','employes',
                'parametres','profil','aujourdhui','chat',
                'calendrier','fournisseurs'],

        modules: {
            dashboard:    'full',
            clients:      'full',
            commandes:    'full',
            devis:        'full',
            factures:     'full',
            recettes:     'full',
            planning:     'full',
            calendrier:   'full',
            finance:      'full',
            employes:     'full',
            fournisseurs: 'read'
        },

        options: {
            utilisateurs:  'none',
            parametres:    'full',
            calendrier:    'full',
            fournisseurs:  'read',
            profil:        'full'
        },

        canSeeFinance: true,
        canSeeAmounts: true,
        canCreate: true,
        canEdit: true,
        canDelete: false,
        canManageUsers: false,
        canManageFournisseurs: false,
        canValidateTaches: true,
        canEditSettings: true,
        canDragAll: true,
        onlyOwnTasks: false,
        canCreateOwnTask: true,
        canCheckTasks: true,
        dashboardMode: 'full'
    },

    EMPLOYE: {
        pages: ['dashboard','commandes','recettes','planning',
                'profil','aujourdhui','chat',
                'calendrier'],

        modules: {
            dashboard:    'full',
            clients:      'none',
            commandes:    'read',
            devis:        'none',
            factures:     'none',
            recettes:     'full',
            planning:     'full',
            calendrier:   'read',
            finance:      'none',
            employes:     'none',
            fournisseurs: 'none'
        },

        options: {
            utilisateurs:  'none',
            parametres:    'none',
            calendrier:    'read',
            fournisseurs:  'none',
            profil:        'full'
        },

        canSeeFinance: false,
        canSeeAmounts: false,
        canCreate: false,
        canEdit: false,
        canDelete: false,
        canManageUsers: false,
        canManageFournisseurs: false,
        canValidateTaches: false,
        canEditSettings: false,
        canDragAll: false,
        onlyOwnTasks: true,
        canCreateOwnTask: true,
        canCheckTasks: true,
        dashboardMode: 'staff'
    },

    FOURNISSEUR: {
        pages: ['fournisseur'],
        modules: {},
        options: {},
        canSeeFinance: false,
        canSeeAmounts: false,
        canCreate: false,
        canEdit: false,
        canDelete: false,
        canManageUsers: false,
        canManageFournisseurs: false,
        canValidateTaches: false,
        canEditSettings: false,
        canDragAll: false,
        onlyOwnTasks: false,
        dashboardMode: 'fournisseur'
    }
};

const MODULE_META = {
    dashboard:    { icon: 'bi-speedometer2',           label: 'Tableau de bord',  labelStaff: 'Mon espace' },
    clients:      { icon: 'bi-people',                 label: 'Clients' },
    commandes:    { icon: 'bi-folder',                 label: 'Commandes' },
    devis:        { icon: 'bi-file-earmark-richtext',  label: 'Devis' },
    factures:     { icon: 'bi-receipt',                label: 'Factures' },
    recettes:     { icon: 'bi-journal-bookmark',       label: 'Recettes' },
    planning:     { icon: 'bi-calendar2-week',         label: 'Planning' },
    finance:      { icon: 'bi-graph-up-arrow',         label: 'Finance' },
    employes:     { icon: 'bi-person-badge-fill',      label: 'Employés' }
};

const OPTION_META = {
    calendrier:   { icon: 'bi-calendar3',      label: 'Calendrier' },
    fournisseurs: { icon: 'bi-truck',          label: 'Fournisseurs' },
    utilisateurs: { icon: 'bi-people-fill',    label: 'Utilisateurs' },
    parametres:   { icon: 'bi-gear-fill',      label: 'Paramètres' },
    profil:       { icon: 'bi-person-circle',  label: 'Mon Profil' }
};

let currentRole = 'EMPLOYE';
let currentPermissions = PERMISSIONS.EMPLOYE;

function getCurrentRole(){
    if(typeof currentFournisseur !== 'undefined' && currentFournisseur) return 'FOURNISSEUR';
    const role = currentUser?.user_metadata?.role;
    if(['ADMIN','MANAGER','EMPLOYE'].includes(role)) return role;
    try {
        const cached = JSON.parse(localStorage.getItem('supabase_session') || 'null');
        const cachedRole = cached?.user_metadata?.role;
        if(['ADMIN','MANAGER','EMPLOYE'].includes(cachedRole)) return cachedRole;
    } catch (e) {}
    return 'EMPLOYE';
}

function applyPermissions(){
    currentRole = getCurrentRole();
    currentPermissions = PERMISSIONS[currentRole];
    console.log('[permissions] Application du rôle:', currentRole);

    document.body.setAttribute('data-user-role', currentRole);
    document.body.classList.toggle('hide-amount', !currentPermissions.canSeeAmounts);

    document.querySelectorAll('.btn-delete-only, [data-requires="delete"]').forEach(el => {
        el.style.display = currentPermissions.canDelete ? '' : 'none';
    });
    document.querySelectorAll('[data-requires="create"]').forEach(el => {
        el.style.display = currentPermissions.canCreate ? '' : 'none';
    });
    document.querySelectorAll('[data-requires="edit"]').forEach(el => {
        el.style.display = currentPermissions.canEdit ? '' : 'none';
    });
    if(!currentPermissions.canSeeFinance){
        document.querySelectorAll('[data-requires="finance"]').forEach(el => el.style.display = 'none');
    }

    adaptDashboardToRole();
    reRenderSidebar();
    reFilterHub();

    console.log('[permissions] ✅ Rôle appliqué :', currentRole);
}

function reRenderSidebar(){
    if (typeof window.renderSidebar !== 'function') return;
    const sidebar = document.getElementById('sidebar');
    if (!sidebar || sidebar.children.length === 0) return;
    try { window.renderSidebar(); } catch (e) { console.warn('[permissions]', e); }
}

function reFilterHub(){
    if (typeof window.HubFilters?.filterHubCards !== 'function') return;
    if (!document.getElementById('hubGrid')) return;
    try { window.HubFilters.filterHubCards(); } catch (e) {}
}

function getModuleAccess(moduleName){
    return (currentPermissions.modules && currentPermissions.modules[moduleName]) || 'none';
}

function getOptionAccess(optionName){
    return (currentPermissions.options && currentPermissions.options[optionName]) || 'none';
}

function getVisibleModules(){
    const list = [];
    Object.keys(MODULE_META).forEach(key => {
        const access = getModuleAccess(key);
        if(access === 'none') return;
        const meta = MODULE_META[key];
        let pageUrl = key;
        if(currentRole === 'EMPLOYE' && key === 'dashboard') pageUrl = 'aujourdhui';
        list.push({
            page: pageUrl,
            icon: meta.icon,
            label: (currentRole === 'EMPLOYE' && meta.labelStaff) ? meta.labelStaff : meta.label,
            access: access
        });
    });
    return list;
}

function getVisibleOptions(){
    const list = [];
    Object.keys(OPTION_META).forEach(key => {
        const access = getOptionAccess(key);
        if(access === 'none') return;
        const meta = OPTION_META[key];
        list.push({ page: key, icon: meta.icon, label: meta.label, access: access });
    });
    return list;
}

function adaptDashboardToRole(){
    if(currentPermissions.dashboardMode === 'staff' && typeof renderStaffDashboard === 'function'){
        try{ renderStaffDashboard(); }catch(e){}
    }
}

function can(permission){ return !!currentPermissions[permission]; }

function filterDataForRole(type, data){
    if(!currentPermissions.onlyOwnTasks) return data;
    const myName = currentUser?.user_metadata?.full_name || currentUser?.email?.split('@')[0];
    if(type === 'taches'){
        return data.filter(t => {
            const assigne = t.employe === myName;
            const co = Array.isArray(t.co_assignes) && t.co_assignes.includes(myName);
            return assigne || co;
        });
    }
    return data;
}

function guardPage(pageName){
    if(!currentUser && !currentFournisseur){
        window.location.href = '/login';
        return false;
    }
    if(!currentPermissions.pages.includes(pageName)){
        console.warn('⛔ Accès non autorisé à', pageName);
        window.location.href = '/dashboard';
        return false;
    }
    return true;
}

function isReadOnly(moduleName){
    return getModuleAccess(moduleName) === 'read';
}

window.PERMISSIONS           = PERMISSIONS;
window.MODULE_META           = MODULE_META;
window.OPTION_META           = OPTION_META;
window.getCurrentRole        = getCurrentRole;
window.applyPermissions      = applyPermissions;
window.getModuleAccess       = getModuleAccess;
window.getOptionAccess       = getOptionAccess;
window.getVisibleModules     = getVisibleModules;
window.getVisibleOptions     = getVisibleOptions;
window.adaptDashboardToRole  = adaptDashboardToRole;
window.can                   = can;
window.filterDataForRole     = filterDataForRole;
window.guardPage             = guardPage;
window.isReadOnly            = isReadOnly;
window.reRenderSidebar       = reRenderSidebar;
window.reFilterHub           = reFilterHub;

Object.defineProperty(window, 'currentRole', {
    get: () => currentRole,
    configurable: true
});

Object.defineProperty(window, 'currentPermissions', {
    get: () => currentPermissions,
    configurable: true
});

console.log('📦 permissions.js chargé (v3.2 — ajout chat)');
