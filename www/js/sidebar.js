// ============================================================
// RASOA EVENTS — Sidebar
// Fichier : js/sidebar.js
// Version : 9.0 — Tiroirs accordéon (Modules + Messagerie)
// ============================================================

function renderSidebar(){
    var sidebar = document.getElementById('sidebar');
    if(!sidebar) return;

    var activePage = document.body.dataset.page || 'dashboard';

    var path = window.location.pathname.replace(/\/$/, '') || '/';
    var isAccueilActive = (path === '/' || path === '/hub' || path === '/hub.html' || path === '/index.html');

    var modules = (typeof getVisibleModules === 'function') ? getVisibleModules() : [];
    var options = (typeof getVisibleOptions === 'function') ? getVisibleOptions() : [];

    // Retirer 'profil' des options (accès via user dropdown)
    options = options.filter(function(o) { return o.page !== 'profil'; });

    // Séparer : Features (Calendrier + Fournisseurs) vs Options standard
    var FEATURE_PAGES = ['calendrier', 'fournisseurs'];
    var featureOptions = options.filter(function(o) { return FEATURE_PAGES.indexOf(o.page) !== -1; });
    var standardOptions = options.filter(function(o) { return FEATURE_PAGES.indexOf(o.page) === -1; });

    var isModuleActive = modules.some(function(m){ return m.page === activePage; });
    var isChatActive = (activePage === 'chat');

    // ============================================================
    // 1. BRAND
    // ============================================================
    var html = '<div class="brand">'
        + '<img src="https://i.ibb.co/JRRhhBh9/logo1.png" alt="Rasoa Events" data-logo="auto">'
        + '<div class="sub">Manager</div>'
        + '</div>';

    // ============================================================
    // 2. ACCUEIL (lien direct — inchangé)
    // ============================================================
    html += '<a href="/hub.html" class="sidebar-hub-btn' + (isAccueilActive ? ' is-active' : '') + '" '
        + 'id="sidebarHubBtn" aria-label="Accueil">'
        + '<span class="sidebar-hub-glow"></span>'
        + '<span class="sidebar-hub-icon"><i class="bi bi-house-door-fill"></i></span>'
        + '<span class="sidebar-hub-label"><strong>Accueil</strong></span>'
        + '</a>';

    // ============================================================
    // 3. MODULES — Tiroir accordéon
    // ============================================================
    html += '<div class="sidebar-modules-wrap" id="sidebarModulesWrap">';
    html += '<button type="button" class="sidebar-modules-btn' + (isModuleActive ? ' is-active' : '') + '" '
        + 'id="sidebarModulesBtn" aria-label="Modules" aria-expanded="false">'
        + '<span class="sidebar-modules-glow"></span>'
        + '<span class="sidebar-modules-icon"><i class="bi bi-grid-3x3-gap-fill"></i></span>'
        + '<span class="sidebar-modules-label"><strong>Modules</strong></span>'
        + '<span class="sidebar-modules-chevron"><i class="bi bi-chevron-down"></i></span>'
        + '</button>';

    html += '<div class="sidebar-modules-panel" id="sidebarModulesPanel" hidden>';
    if(modules.length === 0){
        html += '<div class="sidebar-modules-empty">Aucun module disponible</div>';
    } else {
        modules.forEach(function(m){
            var isActive = m.page === activePage;
            var badgeId = getBadgeIdForModule(m.page);
            var badgeHtml = badgeId ? '<span class="badge" id="' + badgeId + '">0</span>' : '';
            var readOnlyTag = (m.access === 'read')
                ? '<i class="bi bi-eye sidebar-module-readonly"></i>'
                : '';
            html += '<a href="/' + m.page + '.html" '
                + 'class="sidebar-module-item' + (isActive ? ' active' : '') + '" '
                + 'data-page="' + m.page + '" data-access="' + m.access + '">'
                + '<i class="bi ' + m.icon + '"></i>'
                + '<span>' + m.label + '</span>'
                + badgeHtml + readOnlyTag
                + '</a>';
        });
    }
    html += '</div></div>';

    // ============================================================
    // 4. MESSAGERIE — Tiroir accordéon
    // ============================================================
    html += '<div class="sidebar-chat-wrap" id="sidebarChatWrap">';
    html += '<button type="button" class="sidebar-chat-btn' + (isChatActive ? ' is-active' : '') + '" '
        + 'id="sidebarChatBtn" aria-label="Messagerie" aria-expanded="false">'
        + '<span class="sidebar-chat-glow"></span>'
        + '<span class="sidebar-chat-icon">'
        +   '<i class="bi bi-chat-dots-fill"></i>'
        +   '<span class="sidebar-chat-badge" id="sidebarChatBadge" hidden>0</span>'
        + '</span>'
        + '<span class="sidebar-chat-label">'
        +   '<strong>Messagerie</strong>'
        + '</span>'
        + '<span class="sidebar-chat-chevron"><i class="bi bi-chevron-down"></i></span>'
        + '</button>';

    // Panneau chat — rempli dynamiquement par refreshChatPanel()
    html += '<div class="sidebar-chat-panel" id="sidebarChatPanel" hidden>';
    html += '<div class="sidebar-chat-loading">Chargement…</div>';
    html += '</div></div>';

    // ============================================================
    // 5. FEATURES (Calendrier + Fournisseurs) — liens directs
    // ============================================================
    var FEATURE_META = {
        'calendrier':   { icon: 'bi-calendar3',  label: 'Calendrier' },
        'fournisseurs': { icon: 'bi-truck',      label: 'Fournisseurs' }
    };

    featureOptions.forEach(function(o){
        var meta = FEATURE_META[o.page] || { icon: o.icon || 'bi-circle', label: o.label };
        var isActive = (activePage === o.page);

        html += '<a href="/' + o.page + '.html" '
            + 'class="sidebar-feature-btn' + (isActive ? ' is-active' : '') + '" '
            + 'data-page="' + o.page + '" '
            + 'aria-label="' + meta.label + '">'
            + '<span class="sidebar-feature-glow"></span>'
            + '<span class="sidebar-feature-icon">'
            +   '<i class="bi ' + meta.icon + '"></i>'
            + '</span>'
            + '<span class="sidebar-feature-label">'
            +   '<strong>' + meta.label + '</strong>'
            + '</span>'
            + '<span class="sidebar-feature-arrow"><i class="bi bi-arrow-right"></i></span>'
            + '</a>';
    });

    // ============================================================
    // 6. OPTIONS STANDARD (Utilisateurs + Paramètres) — inchangés
    // ============================================================
    if(standardOptions.length > 0){
        html += '<div class="sidebar-options-section-v2">';
        html += '<div class="sidebar-options-title-v2">Options</div>';

        standardOptions.forEach(function(o){
            var isActive = (activePage === o.page);

            var iconMap = {
                'utilisateurs': 'bi-people-fill',
                'parametres':   'bi-gear-fill'
            };
            var icon = iconMap[o.page] || o.icon || 'bi-circle';

            var descMap = {
                'utilisateurs': 'Rôles & permissions',
                'parametres':   'Configuration ERP'
            };
            var desc = descMap[o.page] || o.label;

            html += '<a href="/' + o.page + '.html" '
                + 'class="sidebar-option-btn' + (isActive ? ' is-active' : '') + '" '
                + 'data-page="' + o.page + '">'
                + '<span class="sidebar-option-glow"></span>'
                + '<span class="sidebar-option-icon"><i class="bi ' + icon + '"></i></span>'
                + '<span class="sidebar-option-label-v2">'
                +   '<strong>' + o.label + '</strong>'
                +   '<small>' + desc + '</small>'
                + '</span>'
                + '<span class="sidebar-option-arrow"><i class="bi bi-arrow-right"></i></span>'
                + '</a>';
        });

        html += '</div>';
    }

    // ============================================================
    // 7. HINT
    // ============================================================
    html += '<div class="cmd-hint">Appuyez sur <kbd>Ctrl</kbd>+<kbd>K</kbd> pour rechercher</div>';

    // ============================================================
    // INJECTION
    // ============================================================
    while (sidebar.firstChild) sidebar.removeChild(sidebar.firstChild);
    sidebar.innerHTML = html;
    sidebar.dataset.permissionsRendered = '';

    bindHubButton();
    bindModulesAccordion();
    bindChatAccordion();
    bindFeatureButtons();

    if (window.Badges) setTimeout(function(){ window.Badges.refresh().catch(function(){}); }, 100);
    setTimeout(refreshChatBadge, 300);
}

// ============================================================
// HELPERS BADGES
// ============================================================
function getBadgeIdForModule(page){
    var map = {
        clients: 'clientsBadge', commandes: 'commandesBadge', devis: 'devisBadge',
        factures: 'facturesBadge', recettes: 'recettesBadge',
        employes: 'employesBadge', fournisseurs: 'fournisseursBadge'
    };
    return map[page] || null;
}

// ============================================================
// BIND — ACCUEIL
// ============================================================
function bindHubButton(){
    var btn = document.getElementById('sidebarHubBtn');
    if(!btn || btn.dataset.bound === '1') return;
    btn.dataset.bound = '1';
    btn.addEventListener('click', function(e){
        rippleEffect(btn, e);
    });
}

// ============================================================
// BIND — MODULES (tiroir accordéon)
// ============================================================
function bindModulesAccordion(){
    var btn   = document.getElementById('sidebarModulesBtn');
    var panel = document.getElementById('sidebarModulesPanel');
    if(!btn || !panel) return;

    var isOpen = localStorage.getItem('rasoa_sidebar_modules_open') === '1';
    if(panel.querySelector('.sidebar-module-item.active')) isOpen = true;
    setModulesOpen(isOpen, false);

    if(btn.dataset.bound === '1') return;
    btn.dataset.bound = '1';

    btn.addEventListener('click', function(e){
        e.preventDefault();
        rippleEffect(btn, e);
        setModulesOpen(!panel.classList.contains('is-open'), true);
    });
}

function setModulesOpen(open, save){
    var btn   = document.getElementById('sidebarModulesBtn');
    var panel = document.getElementById('sidebarModulesPanel');
    var wrap  = document.getElementById('sidebarModulesWrap');
    if(!btn || !panel || !wrap) return;

    if(open){
        panel.hidden = false;
        requestAnimationFrame(function(){
            panel.classList.add('is-open');
            btn.classList.add('is-open');
            wrap.classList.add('is-open');
        });
        btn.setAttribute('aria-expanded', 'true');
    } else {
        panel.classList.remove('is-open');
        btn.classList.remove('is-open');
        wrap.classList.remove('is-open');
        btn.setAttribute('aria-expanded', 'false');
        setTimeout(function(){
            if(!panel.classList.contains('is-open')) panel.hidden = true;
        }, 380);
    }

    if(save) localStorage.setItem('rasoa_sidebar_modules_open', open ? '1' : '0');
}

// ============================================================
// BIND — MESSAGERIE (tiroir accordéon)
// ============================================================
function bindChatAccordion(){
    var btn   = document.getElementById('sidebarChatBtn');
    var panel = document.getElementById('sidebarChatPanel');
    if(!btn || !panel) return;

    if(btn.dataset.bound === '1') return;
    btn.dataset.bound = '1';

    btn.addEventListener('click', function(e){
        e.preventDefault();
        rippleEffect(btn, e);
        var willOpen = !panel.classList.contains('is-open');
        setChatOpen(willOpen, true);
        if(willOpen) refreshChatPanel();
    });
}

function setChatOpen(open, save){
    var btn   = document.getElementById('sidebarChatBtn');
    var panel = document.getElementById('sidebarChatPanel');
    var wrap  = document.getElementById('sidebarChatWrap');
    if(!btn || !panel || !wrap) return;

    if(open){
        panel.hidden = false;
        requestAnimationFrame(function(){
            panel.classList.add('is-open');
            btn.classList.add('is-open');
            wrap.classList.add('is-open');
        });
        btn.setAttribute('aria-expanded', 'true');
    } else {
        panel.classList.remove('is-open');
        btn.classList.remove('is-open');
        wrap.classList.remove('is-open');
        btn.setAttribute('aria-expanded', 'false');
        setTimeout(function(){
            if(!panel.classList.contains('is-open')) panel.hidden = true;
        }, 380);
    }

    if(save) localStorage.setItem('rasoa_sidebar_chat_open', open ? '1' : '0');
}

/**
 * Charge et affiche les salons + DMs dans le panneau messagerie.
 */
async function refreshChatPanel(){
    var panel = document.getElementById('sidebarChatPanel');
    if(!panel) return;

    // Si on n'a pas Supabase, afficher un placeholder
    if(!window.supabaseClient){
        panel.innerHTML = '<div class="sidebar-chat-empty">Chat indisponible</div>';
        return;
    }

    try {
        // 1. Charger les salons
        var channels = [];
        try {
            var result = await window.supabaseClient
                .from('chat_channels')
                .select('id, nom, slug, type, ordre')
                .is('archived_at', null)
                .order('ordre', { ascending: true });
            if(result.data) channels = result.data;
        } catch(e){ console.warn('Channels error:', e); }

        // 2. Séparer public / private / dm
        var publics   = channels.filter(function(c){ return c.type === 'public'; });
        var privates  = channels.filter(function(c){ return c.type === 'private'; });
        var dms       = channels.filter(function(c){ return c.type === 'dm'; });

        // 3. Construire le HTML
        var html = '';

        if(publics.length > 0){
            html += '<div class="sidebar-chat-section-title">Salons publics</div>';
            publics.forEach(function(c){
                html += renderChatItem(c, 'hash');
            });
        }

        if(privates.length > 0){
            html += '<div class="sidebar-chat-section-title">Salons privés</div>';
            privates.forEach(function(c){
                html += renderChatItem(c, 'lock');
            });
        }

        if(dms.length > 0){
            html += '<div class="sidebar-chat-section-title">Messages directs</div>';
            dms.forEach(function(c){
                html += renderChatItem(c, 'dm');
            });
        }

        if(html === ''){
            html = '<div class="sidebar-chat-empty">Aucun salon</div>';
        }

        // Bouton "Ouvrir la messagerie"
        html += '<a href="/chat.html" class="sidebar-chat-open">'
            + '<i class="bi bi-box-arrow-up-right"></i>'
            + '<span>Ouvrir la messagerie</span>'
            + '</a>';

        panel.innerHTML = html;

    } catch(e){
        console.warn('refreshChatPanel:', e);
        panel.innerHTML = '<div class="sidebar-chat-empty">Erreur de chargement</div>';
    }
}

function renderChatItem(channel, type){
    var iconHtml = '';
    var initial = (channel.nom || 'U').charAt(0).toUpperCase();

    if(type === 'dm'){
        iconHtml = '<span class="sidebar-chat-item-avatar">' + initial + '</span>';
    } else if(type === 'lock'){
        iconHtml = '<i class="bi bi-lock-fill"></i>';
    } else {
        iconHtml = '<i class="bi bi-hash"></i>';
    }

    return '<a href="/chat.html#channel-' + channel.id + '" '
        + 'class="sidebar-chat-item" data-channel-id="' + channel.id + '">'
        + iconHtml
        + '<span class="sidebar-chat-item-name">' + escapeHtml(channel.nom || 'Salon') + '</span>'
        + '</a>';
}

function escapeHtml(s){
    if(s == null) return '';
    return String(s).replace(/[&<>"']/g, function(m){
        return ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[m];
    });
}

// ============================================================
// BIND — FEATURES (Calendrier + Fournisseurs)
// ============================================================
function bindFeatureButtons(){
    document.querySelectorAll('.sidebar-feature-btn').forEach(function(btn){
        if(btn.dataset.bound === '1') return;
        btn.dataset.bound = '1';
        btn.addEventListener('click', function(e){
            rippleEffect(btn, e);
        });
    });
}

// ============================================================
// EFFET RIPPLE générique
// ============================================================
function rippleEffect(btn, e){
    var r = btn.getBoundingClientRect();
    var ripple = document.createElement('span');
    ripple.className = 'sidebar-hub-ripple';
    var size = Math.max(r.width, r.height);
    ripple.style.width = ripple.style.height = size + 'px';
    ripple.style.left = (e.clientX - r.left - size / 2) + 'px';
    ripple.style.top  = (e.clientY - r.top  - size / 2) + 'px';
    btn.appendChild(ripple);
    setTimeout(function(){ ripple.remove(); }, 650);
}

// ============================================================
// BADGE MESSAGERIE (mentions non lues)
// ============================================================
async function refreshChatBadge(){
    var badge = document.getElementById('sidebarChatBadge');
    if(!badge || !window.supabaseClient) return;

    var user = window.currentUser;
    if(!user || !user.id){
        try {
            var cached = JSON.parse(localStorage.getItem('supabase_session') || 'null');
            if(cached && cached.id) user = cached;
        } catch(e) {}
    }
    if(!user || !user.id) return;

    try {
        var result = await window.supabaseClient
            .from('chat_mentions')
            .select('*', { count: 'exact', head: true })
            .eq('user_id', user.id)
            .is('read_at', null);
        if(result.error) return;
        var count = result.count || 0;
        if(count > 0){
            badge.textContent = count > 99 ? '99+' : String(count);
            badge.hidden = false;
        } else {
            badge.hidden = true;
        }
    } catch(e) {}
}

// ============================================================
// TOPBAR TABS
// ============================================================
function injectTopbarTabs(){
    var userArea = document.querySelector('.topbar .user-area');
    if(!userArea) return;
    if(userArea.querySelector('.topbar-tab')) return;
    var tab = document.createElement('a');
    tab.href = './aujourdhui.html';
    tab.className = 'topbar-tab';
    tab.title = "Aujourd'hui";
    tab.innerHTML = '<i class="bi bi-sun-fill"></i><span>Aujourd\'hui</span>';
    userArea.insertBefore(tab, userArea.firstChild);
}

// ============================================================
// MOBILE
// ============================================================
function toggleSidebar(){
    var s = document.getElementById('sidebar');
    var o = document.getElementById('sidebarOverlay');
    if(!s) return;
    if(s.classList.contains('open')){
        s.classList.remove('open');
        if(o) o.classList.remove('active');
        if(typeof unlockScroll === 'function') unlockScroll();
    } else {
        s.classList.add('open');
        if(o) o.classList.add('active');
        document.body.style.overflow = 'hidden';
    }
}

function closeSidebar(){
    var s = document.getElementById('sidebar');
    var o = document.getElementById('sidebarOverlay');
    if(s) s.classList.remove('open');
    if(o) o.classList.remove('active');
    if(typeof unlockScroll === 'function') unlockScroll();
}

// ============================================================
// INIT
// ============================================================
function initSidebarAndTopbar(){
    var attempts = 0;
    function tryRender() {
        attempts++;
        var bodyRole = document.body.getAttribute('data-user-role');
        var role = window.currentRole;
        if (bodyRole || (role && role !== 'EMPLOYE')) { doRender(); return; }
        if (attempts >= 40) { doRender(); return; }
        setTimeout(tryRender, 100);
    }
    function doRender(){
        renderSidebar();
        injectTopbarTabs();
    }
    tryRender();
}

document.addEventListener('DOMContentLoaded', function(){
    setTimeout(function(){ initSidebarAndTopbar(); }, 50);

    document.addEventListener('click', function(e){
        if(e.target.closest('.sidebar-module-item')){ closeSidebar(); }
        if(e.target.closest('.sidebar-option-btn')){ closeSidebar(); }
        if(e.target.closest('.sidebar-feature-btn')){ closeSidebar(); }
        if(e.target.closest('.sidebar-chat-item')){ closeSidebar(); }
    });

    document.addEventListener('keydown', function(e){
        if(e.key === 'Escape'){
            closeSidebar();
            if(typeof closeUserDropdown === 'function') closeUserDropdown();
        }
    });
});

// ============================================================
// EXPOSITION
// ============================================================
window.renderSidebar          = renderSidebar;
window.toggleSidebar          = toggleSidebar;
window.closeSidebar           = closeSidebar;
window.injectTopbarTabs       = injectTopbarTabs;
window.initSidebarAndTopbar   = initSidebarAndTopbar;
window.bindHubButton          = bindHubButton;
window.bindModulesAccordion   = bindModulesAccordion;
window.bindChatAccordion      = bindChatAccordion;
window.bindFeatureButtons     = bindFeatureButtons;
window.setModulesOpen         = setModulesOpen;
window.setChatOpen            = setChatOpen;
window.refreshChatBadge       = refreshChatBadge;
window.refreshChatPanel       = refreshChatPanel;

console.log('📦 sidebar.js chargé (v9.0 — Tiroirs accordéon)');
