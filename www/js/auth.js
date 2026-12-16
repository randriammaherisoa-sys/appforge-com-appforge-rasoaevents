// ============================================================
// RASOA EVENTS - Auth + Guard + Listeners globaux
// Fichier : js/auth.js
// Version : 3.2 (toasts déconnexion visibles)
// ============================================================

// ============================================================
// ===== CHARGER LA SESSION =====
// ============================================================
async function loadSession(){
    try{
        if(typeof supabaseClient === 'undefined' || !supabaseClient){
            console.warn('Supabase non initialise');
            return false;
        }
        const { data: { session } } = await supabaseClient.auth.getSession();
        if(session && session.user){
            currentUser = session.user;
            localStorage.setItem('supabase_session', JSON.stringify(session.user));

            if(window.Prefs && typeof window.Prefs.init === 'function'){
                try{ await window.Prefs.init(session.user.id); }
                catch(e){ console.warn('[auth] Prefs.init error:', e); }
            }
            return true;
        }
        const saved = localStorage.getItem('supabase_session');
        if(saved){
            try{ currentUser = JSON.parse(saved); return true; }catch(e){}
        }
        return false;
    }catch(e){
        console.error('Erreur loadSession:', e);
        return false;
    }
}

// ============================================================
// ===== DECONNEXION (Bug 1 : toast visible) =====
// ============================================================
async function logoutUser(){
    showConfirm('Etes-vous sur de vouloir vous deconnecter ?', 'Deconnexion', async () => {
        try{
            // ✅ 1. Affiche le toast immédiatement
            if(typeof showToast === 'function'){
                showToast('👋 Déconnexion en cours...', 'info');
            }

            // ✅ 2. Log + signOut
            if(typeof currentUser !== 'undefined' && currentUser && currentUser.email){
                if(typeof logConnexion === 'function'){
                    try{ logConnexion(currentUser.email, 'logout'); }catch(e){}
                }
            }
            if(typeof supabaseClient !== 'undefined' && supabaseClient){
                await supabaseClient.auth.signOut();
            }

            // ✅ 3. Nettoyage localStorage
            ['supabase_session','rasoa_avatar','rasoa_profil','rasoa_params',
             'rasoa_theme','rasoa_lang','rasoa_notifications'
            ].forEach(function(k){ localStorage.removeItem(k); });

            currentUser = null;

            // ✅ 4. ATTENDRE la fin du toast avant de rediriger
            await new Promise(function(r){ setTimeout(r, 900); });

            window.location.href = '/login.html';
        }catch(e){
            console.error('[auth] logout error:', e);
            if(typeof showToast === 'function'){
                showToast('Erreur lors de la deconnexion', 'error');
            }
        }
    });
}

// ============================================================
// ===== CHANGER D'UTILISATEUR (Bug 1) =====
// ============================================================
async function switchUser(){
    try{
        if(typeof showToast === 'function'){
            showToast("🔄 Changement d'utilisateur...", 'info');
        }

        if(typeof supabaseClient !== 'undefined' && supabaseClient){
            await supabaseClient.auth.signOut();
        }

        ['supabase_session','rasoa_avatar','rasoa_profil','rasoa_params',
         'rasoa_theme','rasoa_lang','rasoa_notifications'
        ].forEach(function(k){ localStorage.removeItem(k); });

        currentUser = null;

        await new Promise(function(r){ setTimeout(r, 900); });

        window.location.href = '/login.html';
    }catch(e){
        console.error('[auth] switchUser error:', e);
        if(typeof showToast === 'function'){
            showToast('Erreur lors du changement', 'error');
        }
    }
}

// ============================================================
// ===== USER MENU (via <dialog> natif) =====
// ============================================================
function injectUserDropdown(){
    const existing = document.getElementById('userDropdown');
    if(existing){
        if(existing.tagName === 'DIALOG' && typeof existing.showModal === 'function'){
            return;
        }
        console.log('[user-dropdown] ancien élément supprimé:', existing.tagName);
        existing.remove();
    }

    const dialog = document.createElement('dialog');
    dialog.id = 'userDropdown';
    dialog.className = 'user-dialog';
    dialog.innerHTML = `
    <div class="user-dialog__card">
        <div class="user-dialog__header">
            <div class="dd-avatar" id="ddAvatar">R</div>
            <div class="dd-info">
                <div class="dd-name" id="ddName">Utilisateur</div>
                <div class="dd-role" id="ddRole">Administrateur</div>
            </div>
        </div>
        <div class="user-dialog__section">
            <a href="./profil.html" class="user-dialog__item">
                <i class="bi bi-person-circle"></i>
                <span>
                    <strong>Mon Profil</strong>
                    <small>Informations personnelles</small>
                </span>
            </a>
        </div>
        <div class="user-dialog__divider"></div>
        <div class="user-dialog__section">
            <button type="button" class="user-dialog__item" onclick="switchUser()">
                <i class="bi bi-arrow-left-right"></i>
                <span><strong>Changer d'utilisateur</strong></span>
            </button>
        </div>
        <div class="user-dialog__divider"></div>
        <div class="user-dialog__section">
            <button type="button" class="user-dialog__item user-dialog__item--danger" onclick="logoutUser()">
                <i class="bi bi-box-arrow-right"></i>
                <span><strong>Déconnexion</strong></span>
            </button>
        </div>
    </div>
`;

    document.body.appendChild(dialog);

    dialog.addEventListener('click', function(e){
        const rect = dialog.getBoundingClientRect();
        const isInDialog = (
            e.clientX >= rect.left &&
            e.clientX <= rect.right &&
            e.clientY >= rect.top &&
            e.clientY <= rect.bottom
        );
        if(!isInDialog) dialog.close();
    });

    console.log('[user-dropdown] <dialog> injecté');
}

function toggleUserDropdown(){
    let dialog = document.getElementById('userDropdown');

    if(!dialog || dialog.tagName !== 'DIALOG' || typeof dialog.showModal !== 'function'){
        injectUserDropdown();
        dialog = document.getElementById('userDropdown');
    }
    if(!dialog) return;

    if(dialog.open){
        dialog.close();
    } else {
        dialog.showModal();
    }
}

function closeUserDropdown(){
    const dialog = document.getElementById('userDropdown');
    if(dialog && dialog.open) dialog.close();
}

// ============================================================
// ===== DÉLÉGATION DE CLIC (capture) =====
// ============================================================
(function installUserDropdownDelegate(){
    if(window.__userDropdownDelegateInstalled) return;
    window.__userDropdownDelegateInstalled = true;

    document.addEventListener('click', function(e){
        const chip = e.target.closest('.user-chip');
        if(chip){
            e.preventDefault();
            e.stopPropagation();
            toggleUserDropdown();
            return;
        }
    }, true);

    console.log('[user-dropdown] délégation installée');
})();

// ============================================================
// ===== TOPBAR =====
// ============================================================
async function updateTopbar(u){
    if(!u) return;

    let profile = null;
    if(typeof supabaseClient !== 'undefined' && supabaseClient){
        try{
            const { data } = await supabaseClient
                .from('profiles')
                .select('full_name, avatar_url, role')
                .eq('id', u.id)
                .maybeSingle();
            profile = data;
        }catch(e){}
    }

    const n = (profile && profile.full_name)
        || (u.user_metadata && u.user_metadata.full_name)
        || (u.email ? u.email.split('@')[0] : null)
        || 'Utilisateur';
    const r = (profile && profile.role)
        || (u.user_metadata && u.user_metadata.role)
        || 'Administrateur';

    ['topUserName','ddName'].forEach(function(id){
        const el = document.getElementById(id);
        if(el) el.textContent = n;
    });
    ['topUserRole','ddRole'].forEach(function(id){
        const el = document.getElementById(id);
        if(el) el.textContent = r;
    });

    const avatarUrl = profile && profile.avatar_url;
    const a = document.getElementById('topAvatar');
    const dd = document.getElementById('ddAvatar');

    [a, dd].forEach(function(el){
        if(!el) return;
        if(avatarUrl){
            el.style.backgroundImage = 'url(' + avatarUrl + ')';
            el.style.backgroundSize = 'cover';
            el.style.backgroundPosition = 'center';
            el.textContent = '';
        } else {
            el.textContent = n.charAt(0).toUpperCase();
            el.style.backgroundImage = '';
        }
    });
}

// ============================================================
// ===== INIT PAGE =====
// ============================================================
async function initPage(pageName){
    console.log('initPage:', pageName);

    try{
        const v = localStorage.getItem('rasoa_v3');
        if(v !== 'done'){
            const keep = ['supabase_session','rasoa_v3','rasoa:prefs'];
            Object.keys(localStorage).forEach(function(k){
                if(keep.indexOf(k) === -1 && !k.startsWith('sb-')){
                    localStorage.removeItem(k);
                }
            });
            localStorage.setItem('rasoa_v3', 'done');
            console.log('localStorage nettoye (migration v3)');
        }
    }catch(e){}

    try{
        if(typeof loadAppSettings === 'function'){
            await loadAppSettings();
            console.log('Parametres globaux charges');
        }
    }catch(e){ console.error('loadAppSettings:', e); }

    const connected = await loadSession();
    if(!connected){
        console.warn('Non connecte - redirection vers /login');
        window.location.href = '/login';
        return false;
    }

    try{
        await new Promise(function(r){ setTimeout(r, 50); });
        if(typeof applyPermissions === 'function') applyPermissions();
        console.log('Role apres applyPermissions:', currentRole);
    }catch(e){ console.error('applyPermissions:', e); }

    try{
        if(typeof guardPage === 'function' && !guardPage(pageName)){
            return false;
        }
    }catch(e){ console.error('guardPage:', e); }

    try{ await updateTopbar(currentUser); }catch(e){ console.error('updateTopbar:', e); }

    try{
        if(currentUser && typeof logConnexion === 'function'){
            const lastLog = sessionStorage.getItem('rasoa_logged');
            if(!lastLog){
                await logConnexion(currentUser.email, 'login');
                sessionStorage.setItem('rasoa_logged', '1');
            }
        }
    }catch(e){}

    try{
        const skeletonMap = {
            'aujourdhui':   { id: 'todayAgenda',           type: 'card',  count: 2,  text: 'Chargement...' },
            'clients':      { id: 'clientsContainer',      type: 'table', count: 5,  text: 'Chargement des clients...' },
            'commandes':    { id: 'commandesContainer',    type: 'table', count: 6,  text: 'Chargement des commandes...' },
            'devis':        { id: 'devisContainer',        type: 'table', count: 5,  text: 'Chargement des devis...' },
            'factures':     { id: 'facturesContainer',     type: 'table', count: 5,  text: 'Chargement des factures...' },
            'recettes':     { id: 'recettesContainer',     type: 'grid',  count: 6,  text: 'Chargement des recettes...' },
            'finance':      { id: 'financeContainer',      type: 'table', count: 6,  text: 'Chargement des transactions...' },
            'utilisateurs': { id: 'usersContainer',        type: 'table', count: 5,  text: 'Chargement des utilisateurs...' },
            'fournisseurs': { id: 'fournisseursContainer', type: 'grid',  count: 6,  text: 'Chargement des fournisseurs...' },
            'profil':       { id: 'loginHistoryList',      type: 'list',  count: 3,  text: 'Chargement du profil...' },
            'parametres':   { id: 'paramsSections',        type: 'card',  count: 4,  text: 'Chargement des parametres...' }
        };

        const cfg = skeletonMap[pageName];
        if(cfg && typeof showSkeleton === 'function'){
            showSkeleton(cfg.id, cfg.count, cfg.type, cfg.text);

            if(pageName === 'aujourdhui'){
                showSkeleton('todayTasks', 3, 'list');
                showSkeleton('todayFinance', 2, 'card');
                showSkeleton('todayEvents', 2, 'card');
            }
            if(pageName === 'factures'){
                showSkeleton('facTotalFacture', 1, 'kpi');
                showSkeleton('facTotalEncaisse', 1, 'kpi');
            }
            if(pageName === 'dashboard'){
                showSkeleton('urgentCommandesContainer', 3, 'card');
                showSkeleton('upcomingEventsContainer', 3, 'card');
            }

            console.log('Skeleton active pour page:', pageName);
        }
    }catch(e){
        console.warn('Erreur skeleton:', e);
    }

    try{ initGlobalListeners(); }catch(e){ console.error('initGlobalListeners:', e); }

    try{
        if(typeof loadUserPreferences === 'function'){
            await loadUserPreferences();
        }
        if(typeof applyAppSettings === 'function'){
            applyAppSettings();
        }
        if(typeof loadAvatar === 'function') await loadAvatar();
        if(typeof loadNotifications === 'function') await loadNotifications();
        if(typeof setLanguage === 'function'){
            const lang = (window.APP_SETTINGS && window.APP_SETTINGS.langue && window.APP_SETTINGS.langue.langue) || 'fr';
            setLanguage(lang);
        }
    }catch(e){ console.error('Erreur initPage etape 9:', e); }

    try{
        const justLogged = sessionStorage.getItem('rasoa_just_logged') === '1';

        if(justLogged){
            sessionStorage.removeItem('rasoa_just_logged');
            if(pageName === 'dashboard'){
                console.log('Redirection post-login vers /hub.html');
                setTimeout(function(){ window.location.href = '/hub.html'; }, 150);
                return true;
            }
        }

        const s = window.APP_SETTINGS;
        if(s && s.comportement && s.comportement.pageDemarrage && pageName === 'dashboard'){
            const target = s.comportement.pageDemarrage.replace(/^\//, '').replace(/\.html$/, '');
            if(target && target !== 'dashboard' && target !== pageName){
                console.log('Redirection vers page daccueil :', target);
                setTimeout(function(){ window.location.href = '/' + target; }, 100);
                return true;
            }
        }
    }catch(e){}

    try{
        if(typeof checkAlertes === 'function'){
            setTimeout(checkAlertes, 500);
        }
    }catch(e){}

    try{
        setTimeout(function(){
            const ids = [
                'clientsContainer', 'commandesContainer',
                'devisContainer', 'facturesContainer', 'recettesContainer',
                'planningGridSemaine', 'planningKpis', 'financeContainer',
                'usersContainer', 'fournisseursContainer', 'loginHistoryList',
                'paramsSections', 'todayAgenda', 'todayTasks', 'todayFinance',
                'todayEvents', 'urgentCommandesContainer', 'upcomingEventsContainer',
                'facTotalFacture', 'facTotalEncaisse'
            ];
            ids.forEach(function(id){
                if(typeof hideSkeleton === 'function') hideSkeleton(id);
            });
            console.log('Skeletons retires');
        }, 1500);
    }catch(e){ console.warn('Erreur hideSkeleton:', e); }

    return true;
}

// ============================================================
// ===== LOGIN =====
// ============================================================
async function loginUser(email, password){
    try{
        if(typeof supabaseClient === 'undefined' || !supabaseClient){
            throw new Error('Supabase non initialise');
        }
        const { data, error } = await supabaseClient.auth.signInWithPassword({ email, password });
        if(error) throw error;

        sessionStorage.setItem('rasoa_just_logged', '1');

        if(window.Prefs && data && data.user){
            try{ await window.Prefs.init(data.user.id); }
            catch(e){ console.warn('[auth] Prefs.init after login:', e); }
        }
        return { success: true, user: data.user };
    }catch(e){
        console.error('[auth] login error:', e);
        return { success: false, error: e.message || 'Erreur de connexion' };
    }
}

// ============================================================
// ===== LISTENERS GLOBAUX =====
// ============================================================
function initGlobalListeners(){
    console.log('initGlobalListeners...');

    injectUserDropdown();

    if(typeof ensureNotifPanel === 'function'){
        ensureNotifPanel();
    }

    if(typeof window.searchScriptLoaded === 'undefined'){
        window.searchScriptLoaded = true;
        const script = document.createElement('script');
        script.src = './js/search.js';
        script.onload = function(){
            console.log('search.js injecte dynamiquement');
        };
        script.onerror = function(){
            console.warn('Impossible de charger search.js');
        };
        document.head.appendChild(script);
    }

    const notifBtn = document.getElementById('notifBtn');
    if(notifBtn && !notifBtn.dataset.listenerAttached){
        notifBtn.addEventListener('click', function(e){
            e.preventDefault();
            e.stopPropagation();
            if(typeof toggleNotifPanel === 'function') toggleNotifPanel();
        });
        notifBtn.dataset.listenerAttached = '1';
    }

    const menuToggle = document.getElementById('menuToggle');
    if(menuToggle && !menuToggle.dataset.listenerAttached){
        menuToggle.addEventListener('click', function(e){
            e.preventDefault();
            if(typeof toggleSidebar === 'function') toggleSidebar();
        });
        menuToggle.dataset.listenerAttached = '1';
    }

    const overlay = document.getElementById('sidebarOverlay');
    if(overlay && !overlay.dataset.listenerAttached){
        overlay.addEventListener('click', function(){
            if(typeof closeSidebar === 'function') closeSidebar();
        });
        overlay.dataset.listenerAttached = '1';
    }

    const searchTrigger = document.querySelector('.search-trigger');
    if(searchTrigger && !searchTrigger.dataset.listenerAttached){
        searchTrigger.addEventListener('click', function(e){
            e.preventDefault();
            e.stopPropagation();
            if(typeof openCmdPalette === 'function') openCmdPalette();
        });
        searchTrigger.dataset.listenerAttached = '1';
    }

    const confirmBtn = document.getElementById('confirmBtn');
    if(confirmBtn && !confirmBtn.dataset.listenerAttached){
        confirmBtn.addEventListener('click', function(){
            if(confirmCallback){ confirmCallback(); closeConfirm(); }
        });
        confirmBtn.dataset.listenerAttached = '1';
    }

    document.addEventListener('click', function(e){
        const palette = document.getElementById('cmdPalette');
        if(palette && e.target === palette && typeof closeCmdPalette === 'function') closeCmdPalette();
    });

    document.addEventListener('keydown', function(e){
        const s = window.APP_SETTINGS || {};
        const shortcutsActive = s.comportement && s.comportement.raccourcisActifs !== false;
        if(!shortcutsActive) return;

        if(e.key === 'Escape'){
            if(typeof closeCmdPalette === 'function') closeCmdPalette();
            if(typeof closeSidebar === 'function') closeSidebar();
            closeUserDropdown();
        }
        if((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k'){
            e.preventDefault();
            if(typeof openCmdPalette === 'function') openCmdPalette();
        }
    });
}

// ============================================================
// ===== COMMAND PALETTE =====
// ============================================================
function openCmdPalette(){
    let palette = document.getElementById('cmdPalette');
    if(!palette){
        palette = document.createElement('div');
        palette.id = 'cmdPalette';
        palette.className = 'cmd-palette';
        palette.innerHTML = '<div class="cmd-box">'
            + '<div class="cmd-search">'
            + '<i class="bi bi-search"></i>'
            + '<input type="text" id="cmdInput" placeholder="Rechercher pages, clients, commandes...">'
            + '<kbd>ESC</kbd>'
            + '</div>'
            + '<div class="cmd-results" id="cmdResults"></div>'
            + '</div>';
        document.body.appendChild(palette);
    }
    palette.classList.add('open');
    document.body.style.overflow = 'hidden';

    const input = document.getElementById('cmdInput');
    if(input){
        input.value = '';
        setTimeout(function(){
            input.focus();
            input.oninput = function(){ performCmdSearch(input.value); };
            performCmdSearch('');
        }, 50);
    }
}

function closeCmdPalette(){
    const palette = document.getElementById('cmdPalette');
    if(!palette) return;
    palette.classList.remove('open');
    const input = document.getElementById('cmdInput');
    if(input) input.value = '';
    if(typeof unlockScroll === 'function') unlockScroll();
}

function performCmdSearch(query){
    const results = document.getElementById('cmdResults');
    if(!results) return;
    const q = (query || '').toLowerCase().trim();

    const pages = [
        { icon: 'bi-house-door-fill', label: 'Hub / Accueil', href: '/hub.html' },
        { icon: 'bi-sun-fill', label: "Aujourd'hui", href: '/aujourdhui' },
        { icon: 'bi-speedometer2', label: 'Tableau de bord', href: '/dashboard' },
        { icon: 'bi-people', label: 'Clients', href: '/clients' },
        { icon: 'bi-folder', label: 'Commandes', href: '/commandes' },
        { icon: 'bi-file-earmark-richtext', label: 'Devis', href: '/devis' },
        { icon: 'bi-receipt', label: 'Factures', href: '/factures' },
        { icon: 'bi-calendar2-week', label: 'Planning', href: '/planning' },
        { icon: 'bi-calendar3', label: 'Calendrier', href: '/calendrier' },
        { icon: 'bi-journal-bookmark', label: 'Fiches Recettes', href: '/recettes' },
        { icon: 'bi-graph-up-arrow', label: 'Bilan Financier', href: '/finance' },
        { icon: 'bi-people-fill', label: 'Utilisateurs', href: '/utilisateurs', onlyAdmin: true },
        { icon: 'bi-person-badge-fill', label: 'Employes (RH)', href: '/employes', onlyAdmin: true },
        { icon: 'bi-truck', label: 'Fournisseurs', href: '/fournisseurs', onlyAdmin: true },
        { icon: 'bi-gear', label: 'Parametres', href: '/parametres', onlyAdmin: true },
        { icon: 'bi-person-circle', label: 'Mon Profil', href: '/profil' }
    ];

    const isAdmin = typeof currentRole !== 'undefined' && currentRole === 'ADMIN';
    const visiblePages = pages.filter(function(p){ return !p.onlyAdmin || isAdmin; });
    const matchedPages = q
        ? visiblePages.filter(function(p){ return p.label.toLowerCase().indexOf(q) !== -1; })
        : visiblePages;

    let dataResults = [];
    if(q){
        if(typeof clientsData !== 'undefined' && clientsData && Array.isArray(clientsData)){
            clientsData
                .filter(function(c){ return (c.nom || '').toLowerCase().indexOf(q) !== -1; })
                .slice(0, 5)
                .forEach(function(c){
                    dataResults.push({ icon: 'bi-person', label: c.nom, desc: c.telephone || '', href: '/clients' });
                });
        }
        if(typeof commandesData !== 'undefined' && commandesData && Array.isArray(commandesData)){
            commandesData
                .filter(function(c){
                    return (c.nom || '').toLowerCase().indexOf(q) !== -1
                        || (c.numero || '').toLowerCase().indexOf(q) !== -1;
                })
                .slice(0, 5)
                .forEach(function(c){
                    dataResults.push({ icon: 'bi-folder', label: c.nom || c.numero, desc: c.statut || '', href: '/commandes' });
                });
        }
        if(typeof facturesData !== 'undefined' && facturesData && Array.isArray(facturesData)){
            facturesData
                .filter(function(f){
                    return (f.numero || '').toLowerCase().indexOf(q) !== -1
                        || (f.client || '').toLowerCase().indexOf(q) !== -1;
                })
                .slice(0, 5)
                .forEach(function(f){
                    dataResults.push({ icon: 'bi-receipt', label: f.numero || f.client, desc: f.statut || '', href: '/factures' });
                });
        }
    }

    let html = '';

    if(matchedPages.length){
        html += '<div class="cmd-group">Navigation</div>';
        matchedPages.forEach(function(p){
            html += '<a href="' + p.href + '" class="cmd-item">'
                + '<i class="bi ' + p.icon + '"></i>'
                + '<span>' + p.label + '</span>'
                + '</a>';
        });
    }

    if(dataResults.length){
        html += '<div class="cmd-group">Resultats</div>';
        dataResults.forEach(function(r){
            html += '<a href="' + r.href + '" class="cmd-item">'
                + '<i class="bi ' + r.icon + '"></i>'
                + '<span>' + r.label + '</span>'
                + (r.desc ? '<small>' + r.desc + '</small>' : '')
                + '</a>';
        });
    }

    if(!html){
        html = '<div class="cmd-empty">Aucun resultat pour "' + q + '"</div>';
    }

    results.innerHTML = html;

    results.querySelectorAll('.cmd-item').forEach(function(item){
        item.addEventListener('click', function(){
            closeCmdPalette();
        });
    });
}

// ============================================================
// ===== AUTO-RUN =====
// ============================================================
(function autoRunDropdownSystem(){
    'use strict';
    function setup(){
        if(typeof injectUserDropdown === 'function'){
            try { injectUserDropdown(); } catch(e){ console.warn('inject fail:', e); }
        }
    }
    if(document.readyState === 'loading'){
        document.addEventListener('DOMContentLoaded', setup);
    } else {
        setup();
    }
    setTimeout(setup, 300);
    setTimeout(setup, 1200);
})();

// ============================================================
// ===== EXPOSITION GLOBALE =====
// ============================================================
window.loadSession          = loadSession;
window.logoutUser           = logoutUser;
window.switchUser           = switchUser;
window.toggleUserDropdown   = toggleUserDropdown;
window.closeUserDropdown    = closeUserDropdown;
window.injectUserDropdown   = injectUserDropdown;
window.updateTopbar         = updateTopbar;
window.initPage             = initPage;
window.initGlobalListeners  = initGlobalListeners;
window.openCmdPalette       = openCmdPalette;
window.closeCmdPalette      = closeCmdPalette;
window.performCmdSearch     = performCmdSearch;
window.loginUser            = loginUser;

console.log('auth.js charge (v3.2 - toasts deconnexion)');// ============================================================
// RASOA EVENTS - Auth + Guard + Listeners globaux
// Fichier : js/auth.js
// Version : 3.3 (timeouts anti-blocage)
// ============================================================

// ============================================================
// ===== CHARGER LA SESSION =====
// ============================================================
async function loadSession(){
    try{
        if(typeof supabaseClient === 'undefined' || !supabaseClient){
            console.warn('Supabase non initialise');
            return false;
        }
        const { data: { session } } = await supabaseClient.auth.getSession();
        if(session && session.user){
            currentUser = session.user;
            localStorage.setItem('supabase_session', JSON.stringify(session.user));

            if(window.Prefs && typeof window.Prefs.init === 'function'){
                try{ 
                    // ⏱️ TIMEOUT de 2s sur Prefs.init
                    await Promise.race([
                        window.Prefs.init(session.user.id),
                        new Promise((_, reject) => setTimeout(() => reject(new Error('Timeout Prefs.init')), 2000))
                    ]);
                }
                catch(e){ console.warn('[auth] Prefs.init timeout/error:', e.message); }
            }
            return true;
        }
        const saved = localStorage.getItem('supabase_session');
        if(saved){
            try{ currentUser = JSON.parse(saved); return true; }catch(e){}
        }
        return false;
    }catch(e){
        console.error('Erreur loadSession:', e);
        return false;
    }
}

// ============================================================
// ===== DECONNEXION =====
// ============================================================
async function logoutUser(){
    showConfirm('Etes-vous sur de vouloir vous deconnecter ?', 'Deconnexion', async () => {
        try{
            if(typeof showToast === 'function'){
                showToast('👋 Déconnexion en cours...', 'info');
            }

            if(typeof currentUser !== 'undefined' && currentUser && currentUser.email){
                if(typeof logConnexion === 'function'){
                    try{ logConnexion(currentUser.email, 'logout'); }catch(e){}
                }
            }
            if(typeof supabaseClient !== 'undefined' && supabaseClient){
                await supabaseClient.auth.signOut();
            }

            ['supabase_session','rasoa_avatar','rasoa_profil','rasoa_params',
             'rasoa_theme','rasoa_lang','rasoa_notifications'
            ].forEach(function(k){ localStorage.removeItem(k); });

            currentUser = null;

            await new Promise(function(r){ setTimeout(r, 900); });
            window.location.href = '/login.html';
        }catch(e){
            console.error('[auth] logout error:', e);
            if(typeof showToast === 'function'){
                showToast('Erreur lors de la deconnexion', 'error');
            }
        }
    });
}

// ============================================================
// ===== CHANGER D'UTILISATEUR =====
// ============================================================
async function switchUser(){
    try{
        if(typeof showToast === 'function'){
            showToast("🔄 Changement d'utilisateur...", 'info');
        }

        if(typeof supabaseClient !== 'undefined' && supabaseClient){
            await supabaseClient.auth.signOut();
        }

        ['supabase_session','rasoa_avatar','rasoa_profil','rasoa_params',
         'rasoa_theme','rasoa_lang','rasoa_notifications'
        ].forEach(function(k){ localStorage.removeItem(k); });

        currentUser = null;

        await new Promise(function(r){ setTimeout(r, 900); });
        window.location.href = '/login.html';
    }catch(e){
        console.error('[auth] switchUser error:', e);
        if(typeof showToast === 'function'){
            showToast('Erreur lors du changement', 'error');
        }
    }
}

// ============================================================
// ===== USER MENU =====
// ============================================================
function injectUserDropdown(){
    const existing = document.getElementById('userDropdown');
    if(existing){
        if(existing.tagName === 'DIALOG' && typeof existing.showModal === 'function'){
            return;
        }
        existing.remove();
    }

    const dialog = document.createElement('dialog');
    dialog.id = 'userDropdown';
    dialog.className = 'user-dialog';
    dialog.innerHTML = `
    <div class="user-dialog__card">
        <div class="user-dialog__header">
            <div class="dd-avatar" id="ddAvatar">R</div>
            <div class="dd-info">
                <div class="dd-name" id="ddName">Utilisateur</div>
                <div class="dd-role" id="ddRole">Administrateur</div>
            </div>
        </div>
        <div class="user-dialog__section">
            <a href="./profil.html" class="user-dialog__item">
                <i class="bi bi-person-circle"></i>
                <span>
                    <strong>Mon Profil</strong>
                    <small>Informations personnelles</small>
                </span>
            </a>
        </div>
        <div class="user-dialog__divider"></div>
        <div class="user-dialog__section">
            <button type="button" class="user-dialog__item" onclick="switchUser()">
                <i class="bi bi-arrow-left-right"></i>
                <span><strong>Changer d'utilisateur</strong></span>
            </button>
        </div>
        <div class="user-dialog__divider"></div>
        <div class="user-dialog__section">
            <button type="button" class="user-dialog__item user-dialog__item--danger" onclick="logoutUser()">
                <i class="bi bi-box-arrow-right"></i>
                <span><strong>Déconnexion</strong></span>
            </button>
        </div>
    </div>
`;

    document.body.appendChild(dialog);

    dialog.addEventListener('click', function(e){
        const rect = dialog.getBoundingClientRect();
        const isInDialog = (
            e.clientX >= rect.left &&
            e.clientX <= rect.right &&
            e.clientY >= rect.top &&
            e.clientY <= rect.bottom
        );
        if(!isInDialog) dialog.close();
    });
}

function toggleUserDropdown(){
    let dialog = document.getElementById('userDropdown');
    if(!dialog || dialog.tagName !== 'DIALOG' || typeof dialog.showModal !== 'function'){
        injectUserDropdown();
        dialog = document.getElementById('userDropdown');
    }
    if(!dialog) return;

    if(dialog.open){ dialog.close(); } else { dialog.showModal(); }
}

function closeUserDropdown(){
    const dialog = document.getElementById('userDropdown');
    if(dialog && dialog.open) dialog.close();
}

// ============================================================
// ===== DÉLÉGATION DE CLIC =====
// ============================================================
(function installUserDropdownDelegate(){
    if(window.__userDropdownDelegateInstalled) return;
    window.__userDropdownDelegateInstalled = true;

    document.addEventListener('click', function(e){
        const chip = e.target.closest('.user-chip');
        if(chip){
            e.preventDefault();
            e.stopPropagation();
            toggleUserDropdown();
            return;
        }
    }, true);
})();

// ============================================================
// ===== TOPBAR =====
// ============================================================
async function updateTopbar(u){
    if(!u) return;

    let profile = null;
    if(typeof supabaseClient !== 'undefined' && supabaseClient){
        try{
            const { data } = await supabaseClient
                .from('profiles')
                .select('full_name, avatar_url, role')
                .eq('id', u.id)
                .maybeSingle();
            profile = data;
        }catch(e){}
    }

    const n = (profile && profile.full_name)
        || (u.user_metadata && u.user_metadata.full_name)
        || (u.email ? u.email.split('@')[0] : null)
        || 'Utilisateur';
    const r = (profile && profile.role)
        || (u.user_metadata && u.user_metadata.role)
        || 'Administrateur';

    ['topUserName','ddName'].forEach(function(id){
        const el = document.getElementById(id);
        if(el) el.textContent = n;
    });
    ['topUserRole','ddRole'].forEach(function(id){
        const el = document.getElementById(id);
        if(el) el.textContent = r;
    });

    const avatarUrl = profile && profile.avatar_url;
    const a = document.getElementById('topAvatar');
    const dd = document.getElementById('ddAvatar');

    [a, dd].forEach(function(el){
        if(!el) return;
        if(avatarUrl){
            el.style.backgroundImage = 'url(' + avatarUrl + ')';
            el.style.backgroundSize = 'cover';
            el.style.backgroundPosition = 'center';
            el.textContent = '';
        } else {
            el.textContent = n.charAt(0).toUpperCase();
            el.style.backgroundImage = '';
        }
    });
}

// ============================================================
// ===== INIT PAGE =====
// ============================================================
async function initPage(pageName){
    console.log('initPage:', pageName);

    try{
        const v = localStorage.getItem('rasoa_v3');
        if(v !== 'done'){
            const keep = ['supabase_session','rasoa_v3','rasoa:prefs'];
            Object.keys(localStorage).forEach(function(k){
                if(keep.indexOf(k) === -1 && !k.startsWith('sb-')){
                    localStorage.removeItem(k);
                }
            });
            localStorage.setItem('rasoa_v3', 'done');
            console.log('localStorage nettoye (migration v3)');
        }
    }catch(e){}

    try{
        if(typeof loadAppSettings === 'function'){
            // ⏱️ TIMEOUT de 2s sur loadAppSettings
            await Promise.race([
                loadAppSettings(),
                new Promise((_, reject) => setTimeout(() => reject(new Error('Timeout loadAppSettings')), 2000))
            ]);
            console.log('Parametres globaux charges');
        }
    }catch(e){ console.warn('loadAppSettings timeout/error:', e.message); }

    const connected = await loadSession();
    if(!connected){
        console.warn('Non connecte - redirection vers /login');
        window.location.href = '/login';
        return false;
    }

    try{
        await new Promise(function(r){ setTimeout(r, 50); });
        if(typeof applyPermissions === 'function') applyPermissions();
        console.log('Role apres applyPermissions:', currentRole);
    }catch(e){ console.error('applyPermissions:', e); }

    try{
        if(typeof guardPage === 'function' && !guardPage(pageName)){
            return false;
        }
    }catch(e){ console.error('guardPage:', e); }

    try{ await updateTopbar(currentUser); }catch(e){ console.error('updateTopbar:', e); }

    try{
        if(currentUser && typeof logConnexion === 'function'){
            const lastLog = sessionStorage.getItem('rasoa_logged');
            if(!lastLog){
                await logConnexion(currentUser.email, 'login');
                sessionStorage.setItem('rasoa_logged', '1');
            }
        }
    }catch(e){}

    try{
        const skeletonMap = {
            'aujourdhui':   { id: 'todayAgenda',           type: 'card',  count: 2,  text: 'Chargement...' },
            'clients':      { id: 'clientsContainer',      type: 'table', count: 5,  text: 'Chargement des clients...' },
            'commandes':    { id: 'commandesContainer',    type: 'table', count: 6,  text: 'Chargement des commandes...' },
            'devis':        { id: 'devisContainer',        type: 'table', count: 5,  text: 'Chargement des devis...' },
            'factures':     { id: 'facturesContainer',     type: 'table', count: 5,  text: 'Chargement des factures...' },
            'recettes':     { id: 'recettesContainer',     type: 'grid',  count: 6,  text: 'Chargement des recettes...' },
            'finance':      { id: 'financeContainer',      type: 'table', count: 6,  text: 'Chargement des transactions...' },
            'utilisateurs': { id: 'usersContainer',        type: 'table', count: 5,  text: 'Chargement des utilisateurs...' },
            'fournisseurs': { id: 'fournisseursContainer', type: 'grid',  count: 6,  text: 'Chargement des fournisseurs...' },
            'profil':       { id: 'loginHistoryList',      type: 'list',  count: 3,  text: 'Chargement du profil...' },
            'parametres':   { id: 'paramsSections',        type: 'card',  count: 4,  text: 'Chargement des parametres...' }
        };

        const cfg = skeletonMap[pageName];
        if(cfg && typeof showSkeleton === 'function'){
            showSkeleton(cfg.id, cfg.count, cfg.type, cfg.text);

            if(pageName === 'aujourdhui'){
                showSkeleton('todayTasks', 3, 'list');
                showSkeleton('todayFinance', 2, 'card');
                showSkeleton('todayEvents', 2, 'card');
            }
            if(pageName === 'factures'){
                showSkeleton('facTotalFacture', 1, 'kpi');
                showSkeleton('facTotalEncaisse', 1, 'kpi');
            }
            if(pageName === 'dashboard'){
                showSkeleton('urgentCommandesContainer', 3, 'card');
                showSkeleton('upcomingEventsContainer', 3, 'card');
            }
            console.log('Skeleton active pour page:', pageName);
        }
    }catch(e){ console.warn('Erreur skeleton:', e); }

    try{ initGlobalListeners(); }catch(e){ console.error('initGlobalListeners:', e); }

    try{
        if(typeof loadUserPreferences === 'function'){ await loadUserPreferences(); }
        if(typeof applyAppSettings === 'function'){ applyAppSettings(); }
        if(typeof loadAvatar === 'function') await loadAvatar();
        if(typeof loadNotifications === 'function') await loadNotifications();
        if(typeof setLanguage === 'function'){
            const lang = (window.APP_SETTINGS && window.APP_SETTINGS.langue && window.APP_SETTINGS.langue.langue) || 'fr';
            setLanguage(lang);
        }
    }catch(e){ console.error('Erreur initPage etape 9:', e); }

    try{
        const justLogged = sessionStorage.getItem('rasoa_just_logged') === '1';
        if(justLogged){
            sessionStorage.removeItem('rasoa_just_logged');
            if(pageName === 'dashboard'){
                console.log('Redirection post-login vers /hub.html');
                setTimeout(function(){ window.location.href = '/hub.html'; }, 150);
                return true;
            }
        }

        const s = window.APP_SETTINGS;
        if(s && s.comportement && s.comportement.pageDemarrage && pageName === 'dashboard'){
            const target = s.comportement.pageDemarrage.replace(/^\//, '').replace(/\.html$/, '');
            if(target && target !== 'dashboard' && target !== pageName){
                console.log('Redirection vers page daccueil :', target);
                setTimeout(function(){ window.location.href = '/' + target; }, 100);
                return true;
            }
        }
    }catch(e){}

    try{
        if(typeof checkAlertes === 'function'){ setTimeout(checkAlertes, 500); }
    }catch(e){}

    try{
        setTimeout(function(){
            const ids = [
                'clientsContainer', 'commandesContainer', 'devisContainer', 'facturesContainer', 'recettesContainer',
                'planningGridSemaine', 'planningKpis', 'financeContainer', 'usersContainer', 'fournisseursContainer',
                'loginHistoryList', 'paramsSections', 'todayAgenda', 'todayTasks', 'todayFinance', 'todayEvents',
                'urgentCommandesContainer', 'upcomingEventsContainer', 'facTotalFacture', 'facTotalEncaisse'
            ];
            ids.forEach(function(id){
                if(typeof hideSkeleton === 'function') hideSkeleton(id);
            });
            console.log('Skeletons retires');
        }, 1500);
    }catch(e){ console.warn('Erreur hideSkeleton:', e); }

    return true;
}

// ============================================================
// ===== LOGIN =====
// ============================================================
async function loginUser(email, password){
    try{
        if(typeof supabaseClient === 'undefined' || !supabaseClient){
            throw new Error('Supabase non initialise');
        }
        const { data, error } = await supabaseClient.auth.signInWithPassword({ email, password });
        if(error) throw error;

        sessionStorage.setItem('rasoa_just_logged', '1');

        if(window.Prefs && data && data.user){
            try{ await window.Prefs.init(data.user.id); }
            catch(e){ console.warn('[auth] Prefs.init after login:', e); }
        }
        return { success: true, user: data.user };
    }catch(e){
        console.error('[auth] login error:', e);
        return { success: false, error: e.message || 'Erreur de connexion' };
    }
}

// ============================================================
// ===== LISTENERS GLOBAUX =====
// ============================================================
function initGlobalListeners(){
    console.log('initGlobalListeners...');

    injectUserDropdown();

    if(typeof ensureNotifPanel === 'function'){ ensureNotifPanel(); }

    if(typeof window.searchScriptLoaded === 'undefined'){
        window.searchScriptLoaded = true;
        const script = document.createElement('script');
        script.src = './js/search.js';
        script.onload = function(){ console.log('search.js injecte dynamiquement'); };
        script.onerror = function(){ console.warn('Impossible de charger search.js'); };
        document.head.appendChild(script);
    }

    const notifBtn = document.getElementById('notifBtn');
    if(notifBtn && !notifBtn.dataset.listenerAttached){
        notifBtn.addEventListener('click', function(e){
            e.preventDefault();
            e.stopPropagation();
            if(typeof toggleNotifPanel === 'function') toggleNotifPanel();
        });
        notifBtn.dataset.listenerAttached = '1';
    }

    const menuToggle = document.getElementById('menuToggle');
    if(menuToggle && !menuToggle.dataset.listenerAttached){
        menuToggle.addEventListener('click', function(e){
            e.preventDefault();
            if(typeof toggleSidebar === 'function') toggleSidebar();
        });
        menuToggle.dataset.listenerAttached = '1';
    }

    const overlay = document.getElementById('sidebarOverlay');
    if(overlay && !overlay.dataset.listenerAttached){
        overlay.addEventListener('click', function(){
            if(typeof closeSidebar === 'function') closeSidebar();
        });
        overlay.dataset.listenerAttached = '1';
    }

    const searchTrigger = document.querySelector('.search-trigger');
    if(searchTrigger && !searchTrigger.dataset.listenerAttached){
        searchTrigger.addEventListener('click', function(e){
            e.preventDefault();
            e.stopPropagation();
            if(typeof openCmdPalette === 'function') openCmdPalette();
        });
        searchTrigger.dataset.listenerAttached = '1';
    }

    const confirmBtn = document.getElementById('confirmBtn');
    if(confirmBtn && !confirmBtn.dataset.listenerAttached){
        confirmBtn.addEventListener('click', function(){
            if(confirmCallback){ confirmCallback(); closeConfirm(); }
        });
        confirmBtn.dataset.listenerAttached = '1';
    }

    document.addEventListener('click', function(e){
        const palette = document.getElementById('cmdPalette');
        if(palette && e.target === palette && typeof closeCmdPalette === 'function') closeCmdPalette();
    });

    document.addEventListener('keydown', function(e){
        const s = window.APP_SETTINGS || {};
        const shortcutsActive = s.comportement && s.comportement.raccourcisActifs !== false;
        if(!shortcutsActive) return;

        if(e.key === 'Escape'){
            if(typeof closeCmdPalette === 'function') closeCmdPalette();
            if(typeof closeSidebar === 'function') closeSidebar();
            closeUserDropdown();
        }
        if((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k'){
            e.preventDefault();
            if(typeof openCmdPalette === 'function') openCmdPalette();
        }
    });
}

// ============================================================
// ===== COMMAND PALETTE =====
// ============================================================
function openCmdPalette(){
    let palette = document.getElementById('cmdPalette');
    if(!palette){
        palette = document.createElement('div');
        palette.id = 'cmdPalette';
        palette.className = 'cmd-palette';
        palette.innerHTML = '<div class="cmd-box">'
            + '<div class="cmd-search">'
            + '<i class="bi bi-search"></i>'
            + '<input type="text" id="cmdInput" placeholder="Rechercher pages, clients, commandes...">'
            + '<kbd>ESC</kbd>'
            + '</div>'
            + '<div class="cmd-results" id="cmdResults"></div>'
            + '</div>';
        document.body.appendChild(palette);
    }
    palette.classList.add('open');
    document.body.style.overflow = 'hidden';

    const input = document.getElementById('cmdInput');
    if(input){
        input.value = '';
        setTimeout(function(){
            input.focus();
            input.oninput = function(){ performCmdSearch(input.value); };
            performCmdSearch('');
        }, 50);
    }
}

function closeCmdPalette(){
    const palette = document.getElementById('cmdPalette');
    if(!palette) return;
    palette.classList.remove('open');
    const input = document.getElementById('cmdInput');
    if(input) input.value = '';
    if(typeof unlockScroll === 'function') unlockScroll();
}

function performCmdSearch(query){
    const results = document.getElementById('cmdResults');
    if(!results) return;
    const q = (query || '').toLowerCase().trim();

    const pages = [
        { icon: 'bi-house-door-fill', label: 'Hub / Accueil', href: '/hub.html' },
        { icon: 'bi-sun-fill', label: "Aujourd'hui", href: '/aujourdhui' },
        { icon: 'bi-speedometer2', label: 'Tableau de bord', href: '/dashboard' },
        { icon: 'bi-people', label: 'Clients', href: '/clients' },
        { icon: 'bi-folder', label: 'Commandes', href: '/commandes' },
        { icon: 'bi-file-earmark-richtext', label: 'Devis', href: '/devis' },
        { icon: 'bi-receipt', label: 'Factures', href: '/factures' },
        { icon: 'bi-calendar2-week', label: 'Planning', href: '/planning' },
        { icon: 'bi-calendar3', label: 'Calendrier', href: '/calendrier' },
        { icon: 'bi-journal-bookmark', label: 'Fiches Recettes', href: '/recettes' },
        { icon: 'bi-graph-up-arrow', label: 'Bilan Financier', href: '/finance' },
        { icon: 'bi-people-fill', label: 'Utilisateurs', href: '/utilisateurs', onlyAdmin: true },
        { icon: 'bi-person-badge-fill', label: 'Employes (RH)', href: '/employes', onlyAdmin: true },
        { icon: 'bi-truck', label: 'Fournisseurs', href: '/fournisseurs', onlyAdmin: true },
        { icon: 'bi-gear', label: 'Parametres', href: '/parametres', onlyAdmin: true },
        { icon: 'bi-person-circle', label: 'Mon Profil', href: '/profil' }
    ];

    const isAdmin = typeof currentRole !== 'undefined' && currentRole === 'ADMIN';
    const visiblePages = pages.filter(function(p){ return !p.onlyAdmin || isAdmin; });
    const matchedPages = q
        ? visiblePages.filter(function(p){ return p.label.toLowerCase().indexOf(q) !== -1; })
        : visiblePages;

    let dataResults = [];
    if(q){
        if(typeof clientsData !== 'undefined' && clientsData && Array.isArray(clientsData)){
            clientsData.filter(function(c){ return (c.nom || '').toLowerCase().indexOf(q) !== -1; })
                .slice(0, 5)
                .forEach(function(c){ dataResults.push({ icon: 'bi-person', label: c.nom, desc: c.telephone || '', href: '/clients' }); });
        }
        if(typeof commandesData !== 'undefined' && commandesData && Array.isArray(commandesData)){
            commandesData.filter(function(c){ return (c.nom || '').toLowerCase().indexOf(q) !== -1 || (c.numero || '').toLowerCase().indexOf(q) !== -1; })
                .slice(0, 5)
                .forEach(function(c){ dataResults.push({ icon: 'bi-folder', label: c.nom || c.numero, desc: c.statut || '', href: '/commandes' }); });
        }
        if(typeof facturesData !== 'undefined' && facturesData && Array.isArray(facturesData)){
            facturesData.filter(function(f){ return (f.numero || '').toLowerCase().indexOf(q) !== -1 || (f.client || '').toLowerCase().indexOf(q) !== -1; })
                .slice(0, 5)
                .forEach(function(f){ dataResults.push({ icon: 'bi-receipt', label: f.numero || f.client, desc: f.statut || '', href: '/factures' }); });
        }
    }

    let html = '';

    if(matchedPages.length){
        html += '<div class="cmd-group">Navigation</div>';
        matchedPages.forEach(function(p){
            html += '<a href="' + p.href + '" class="cmd-item">' + '<i class="bi ' + p.icon + '"></i>' + '<span>' + p.label + '</span>' + '</a>';
        });
    }

    if(dataResults.length){
        html += '<div class="cmd-group">Resultats</div>';
        dataResults.forEach(function(r){
            html += '<a href="' + r.href + '" class="cmd-item">' + '<i class="bi ' + r.icon + '"></i>' + '<span>' + r.label + '</span>' + (r.desc ? '<small>' + r.desc + '</small>' : '') + '</a>';
        });
    }

    if(!html){ html = '<div class="cmd-empty">Aucun resultat pour "' + q + '"</div>'; }

    results.innerHTML = html;

    results.querySelectorAll('.cmd-item').forEach(function(item){
        item.addEventListener('click', function(){ closeCmdPalette(); });
    });
}

// ============================================================
// ===== AUTO-RUN =====
// ============================================================
(function autoRunDropdownSystem(){
    'use strict';
    function setup(){
        if(typeof injectUserDropdown === 'function'){
            try { injectUserDropdown(); } catch(e){ console.warn('inject fail:', e); }
        }
    }
    if(document.readyState === 'loading'){
        document.addEventListener('DOMContentLoaded', setup);
    } else { setup(); }
    setTimeout(setup, 300);
    setTimeout(setup, 1200);
})();

// ============================================================
// ===== EXPOSITION GLOBALE =====
// ============================================================
window.loadSession          = loadSession;
window.logoutUser           = logoutUser;
window.switchUser           = switchUser;
window.toggleUserDropdown   = toggleUserDropdown;
window.closeUserDropdown    = closeUserDropdown;
window.injectUserDropdown   = injectUserDropdown;
window.updateTopbar         = updateTopbar;
window.initPage             = initPage;
window.initGlobalListeners  = initGlobalListeners;
window.openCmdPalette       = openCmdPalette;
window.closeCmdPalette      = closeCmdPalette;
window.performCmdSearch     = performCmdSearch;
window.loginUser            = loginUser;

console.log('auth.js charge (v3.3 - timeouts anti-blocage)');
