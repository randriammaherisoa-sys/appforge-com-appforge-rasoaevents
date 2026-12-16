// ============================================================
// RASOA EVENTS - Recherche globale enrichie (Ctrl+K)
// Fichier : js/search.js
// Version : 2.1
// ============================================================

var _cmdHistory = [];
var _cmdHistoryLoaded = false;
var _cmdSelectedIndex = 0;
var _cmdCurrentResults = [];

/* ============================================================
   CHARGEMENT DE L'HISTORIQUE (Supabase)
   ============================================================ */
async function loadSearchHistory(){
    if(_cmdHistoryLoaded) return _cmdHistory;
    _cmdHistoryLoaded = true;

    if(typeof currentUser === 'undefined' || !currentUser) return [];
    if(typeof supabaseClient === 'undefined' || !supabaseClient) return [];

    try{
        const { data } = await supabaseClient
            .from('profiles')
            .select('preferences')
            .eq('id', currentUser.id)
            .maybeSingle();

        if(data && data.preferences && Array.isArray(data.preferences.searchHistory)){
            _cmdHistory = data.preferences.searchHistory.slice(0, 10);
        }
    }catch(e){
        console.warn('Erreur loadSearchHistory:', e);
    }
    return _cmdHistory;
}

async function saveSearchHistory(query){
    if(!query || query.trim().length < 2) return;
    query = query.trim();

    // Retirer les doublons
    _cmdHistory = _cmdHistory.filter(function(q){ return q !== query; });

    // Ajouter en premier
    _cmdHistory.unshift(query);

    // Limiter a 10
    _cmdHistory = _cmdHistory.slice(0, 10);

    // Sauvegarder dans Supabase
    if(typeof currentUser === 'undefined' || !currentUser) return;
    if(typeof supabaseClient === 'undefined' || !supabaseClient) return;

    try{
        // Recuperer les preferences existantes
        const { data } = await supabaseClient
            .from('profiles')
            .select('preferences')
            .eq('id', currentUser.id)
            .maybeSingle();

        const prefs = (data && data.preferences) || {};
        prefs.searchHistory = _cmdHistory;

        await supabaseClient
            .from('profiles')
            .update({ preferences: prefs, updated_at: new Date().toISOString() })
            .eq('id', currentUser.id);
    }catch(e){
        console.warn('Erreur saveSearchHistory:', e);
    }
}

async function clearSearchHistory(){
    _cmdHistory = [];

    if(typeof currentUser === 'undefined' || !currentUser) return;
    if(typeof supabaseClient === 'undefined' || !supabaseClient) return;

    try{
        const { data } = await supabaseClient
            .from('profiles')
            .select('preferences')
            .eq('id', currentUser.id)
            .maybeSingle();

        const prefs = (data && data.preferences) || {};
        prefs.searchHistory = [];

        await supabaseClient
            .from('profiles')
            .update({ preferences: prefs, updated_at: new Date().toISOString() })
            .eq('id', currentUser.id);
    }catch(e){}
}

/* ============================================================
   OUVRIR LA PALETTE
   ============================================================ */
async function openCmdPalette(){
    let palette = document.getElementById('cmdPalette');
    if(!palette){
        palette = document.createElement('div');
        palette.id = 'cmdPalette';
        palette.className = 'cmd-palette';
        palette.innerHTML = '<div class="cmd-box">'
            + '<div class="cmd-search">'
            + '<i class="bi bi-search"></i>'
            + '<input type="text" id="cmdInput" placeholder="Rechercher clients, commandes, devis, factures..." autocomplete="off">'
            + '<kbd>ESC</kbd>'
            + '</div>'
            + '<div class="cmd-results" id="cmdResults"></div>'
            + '</div>';
        document.body.appendChild(palette);
    }
    palette.classList.add('open');
    document.body.style.overflow = 'hidden';

    // Charger l'historique
    await loadSearchHistory();

    const input = document.getElementById('cmdInput');
    if(input){
        input.value = '';
        input.oninput = function(){ performCmdSearch(input.value); };
        input.onkeydown = handleCmdKeydown;

        setTimeout(function(){
            input.focus();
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
    _cmdSelectedIndex = 0;
    _cmdCurrentResults = [];
    if(typeof unlockScroll === 'function') unlockScroll();
}

/* ============================================================
   NAVIGATION CLAVIER
   ============================================================ */
function handleCmdKeydown(e){
    if(e.key === 'Escape'){
        closeCmdPalette();
        return;
    }
    if(e.key === 'ArrowDown'){
        e.preventDefault();
        _cmdSelectedIndex = Math.min(_cmdSelectedIndex + 1, _cmdCurrentResults.length - 1);
        updateCmdSelection();
        return;
    }
    if(e.key === 'ArrowUp'){
        e.preventDefault();
        _cmdSelectedIndex = Math.max(_cmdSelectedIndex - 1, 0);
        updateCmdSelection();
        return;
    }
    if(e.key === 'Enter'){
        e.preventDefault();
        const selected = _cmdCurrentResults[_cmdSelectedIndex];
        if(selected){
            // Sauvegarder la recherche si c'est un vrai terme
            const input = document.getElementById('cmdInput');
            if(input && input.value.trim().length >= 2){
                saveSearchHistory(input.value.trim());
            }
            cmdNavigate(selected.href, selected.dataId);
        }
        return;
    }
}

function updateCmdSelection(){
    document.querySelectorAll('.cmd-item').forEach(function(el, i){
        el.classList.toggle('active', i === _cmdSelectedIndex);
    });
    const active = document.querySelectorAll('.cmd-item')[_cmdSelectedIndex];
    if(active) active.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}

/* ============================================================
   RECHERCHE ENRICHIE
   ============================================================ */
function performCmdSearch(query){
    const results = document.getElementById('cmdResults');
    if(!results) return;

    const q = (query || '').toLowerCase().trim();
    let html = '';
    _cmdCurrentResults = [];
    _cmdSelectedIndex = 0;

    // ============ CAS 1 : PAS DE RECHERCHE ============
    if(!q){
        // Historique
        if(_cmdHistory.length > 0){
            html += '<div class="cmd-section">'
                + 'Recherches recentes'
                + '<button class="cmd-clear-history" onclick="event.stopPropagation();clearSearchHistory();performCmdSearch(\'\')" title="Effacer">'
                + '<i class="bi bi-trash3"></i>'
                + '</button>'
                + '</div>';
            _cmdHistory.forEach(function(h){
                const idx = _cmdCurrentResults.length;
                _cmdCurrentResults.push({ type: 'history', value: h, href: null });
                html += '<div class="cmd-item cmd-history-item" data-index="' + idx + '" onclick="useHistoryItem(\'' + escapeHtml(h).replace(/'/g, "\\'") + '\')">'
                    + '<i class="bi bi-clock-history"></i>'
                    + '<span class="cmd-label">' + escapeHtml(h) + '</span>'
                    + '<span class="cmd-type">Recherche</span>'
                    + '</div>';
            });
        }

        // Navigation rapide
        html += '<div class="cmd-section">Navigation</div>';
        const pages = getPagesForNav();
        pages.forEach(function(p){
            const idx = _cmdCurrentResults.length;
            _cmdCurrentResults.push({ type: 'page', href: p.href });
            html += '<div class="cmd-item" data-index="' + idx + '" onclick="cmdNavigate(\'' + p.href + '\')">'
                + '<i class="bi ' + p.icon + '"></i>'
                + '<span class="cmd-label">' + escapeHtml(p.label) + '</span>'
                + '<span class="cmd-type">Page</span>'
                + '</div>';
        });

        results.innerHTML = html;
        return;
    }

    // ============ CAS 2 : RECHERCHE ============
    const matches = {
        clients: [],
        commandes: [],
        devis: [],
        factures: [],
        recettes: [],
        fournisseurs: [],
        taches: []
    };

    // ---- CLIENTS ----
    if(typeof clientsData !== 'undefined' && clientsData){
        clientsData.forEach(function(c){
            const nom = (c.nom || '').toLowerCase();
            const tel = (c.telephone || '').toLowerCase();
            const ville = (c.ville || '').toLowerCase();
            if(nom.indexOf(q) !== -1 || tel.indexOf(q) !== -1 || ville.indexOf(q) !== -1){
                matches.clients.push(c);
            }
        });
    }

    // ---- COMMANDES ----
    if(typeof commandesData !== 'undefined' && commandesData){
        commandesData.forEach(function(c){
            const nom = (c.nom || '').toLowerCase();
            const type = (c.type || '').toLowerCase();
            if(nom.indexOf(q) !== -1 || type.indexOf(q) !== -1){
                matches.commandes.push(c);
            }
        });
    }

    // ---- DEVIS ----
    if(typeof devisData !== 'undefined' && devisData){
        devisData.forEach(function(d){
            const ref = 'dev-' + String(d.id).padStart(5, '0');
            const notes = (d.notes || '').toLowerCase();
            if(ref.indexOf(q) !== -1 || notes.indexOf(q) !== -1){
                matches.devis.push(d);
            }
        });
    }

    // ---- FACTURES ----
    if(typeof facturesData !== 'undefined' && facturesData){
        facturesData.forEach(function(f){
            const ref = 'fac-' + String(f.id).padStart(5, '0');
            const notes = (f.notes || '').toLowerCase();
            if(ref.indexOf(q) !== -1 || notes.indexOf(q) !== -1){
                matches.factures.push(f);
            }
        });
    }

    // ---- RECETTES ----
    if(typeof recettesData !== 'undefined' && recettesData){
        recettesData.forEach(function(r){
            const nom = (r.nom || '').toLowerCase();
            const desc = (r.description || '').toLowerCase();
            if(nom.indexOf(q) !== -1 || desc.indexOf(q) !== -1){
                matches.recettes.push(r);
            }
        });
    }

    // ---- FOURNISSEURS ----
    if(typeof fournisseursData !== 'undefined' && fournisseursData){
        fournisseursData.forEach(function(f){
            const nom = (f.nom || '').toLowerCase();
            const contact = (f.contact || '').toLowerCase();
            if(nom.indexOf(q) !== -1 || contact.indexOf(q) !== -1){
                matches.fournisseurs.push(f);
            }
        });
    }

    // ---- TACHES ----
    if(typeof tachesData !== 'undefined' && tachesData){
        tachesData.forEach(function(t){
            const titre = (t.titre || '').toLowerCase();
            const employe = (t.employe || '').toLowerCase();
            if(titre.indexOf(q) !== -1 || employe.indexOf(q) !== -1){
                matches.taches.push(t);
            }
        });
    }

    // ============ RENDU ============
    let totalResults = 0;
    ['clients', 'commandes', 'devis', 'factures', 'recettes', 'fournisseurs', 'taches'].forEach(function(cat){
        totalResults += matches[cat].length;
    });

    if(totalResults === 0){
        html = '<div class="cmd-empty">'
            + '<i class="bi bi-search"></i>'
            + '<p>Aucun resultat pour "' + escapeHtml(q) + '"</p>'
            + '</div>';
        results.innerHTML = html;
        return;
    }

    // CLIENTS
    if(matches.clients.length > 0){
        html += '<div class="cmd-section">Clients (' + matches.clients.length + ')</div>';
        matches.clients.slice(0, 4).forEach(function(c){
            const idx = _cmdCurrentResults.length;
            _cmdCurrentResults.push({ type: 'client', href: '/clients', dataId: c.id });
            html += '<div class="cmd-item" data-index="' + idx + '" onclick="cmdNavigate(\'/clients\', ' + c.id + ')">'
                + '<i class="bi bi-person-fill"></i>'
                + '<span class="cmd-label">' + escapeHtml(c.nom || 'Sans nom') + '</span>'
                + '<span class="cmd-type">' + escapeHtml(c.ville || c.telephone || '') + '</span>'
                + '</div>';
        });
    }

    // COMMANDES
    if(matches.commandes.length > 0){
        html += '<div class="cmd-section">Commandes (' + matches.commandes.length + ')</div>';
        matches.commandes.slice(0, 4).forEach(function(c){
            const idx = _cmdCurrentResults.length;
            _cmdCurrentResults.push({ type: 'commande', href: '/commandes', dataId: c.id });
            html += '<div class="cmd-item" data-index="' + idx + '" onclick="cmdNavigate(\'/commandes\', ' + c.id + ')">'
                + '<i class="bi bi-folder-fill"></i>'
                + '<span class="cmd-label">' + escapeHtml(c.nom || 'Sans nom') + '</span>'
                + '<span class="cmd-type">' + (c.montant ? (c.montant).toLocaleString('fr-FR') + ' Ar' : '') + '</span>'
                + '</div>';
        });
    }

    // DEVIS
    if(matches.devis.length > 0){
        html += '<div class="cmd-section">Devis (' + matches.devis.length + ')</div>';
        matches.devis.slice(0, 4).forEach(function(d){
            const idx = _cmdCurrentResults.length;
            _cmdCurrentResults.push({ type: 'devis', href: '/devis', dataId: d.id });
            html += '<div class="cmd-item" data-index="' + idx + '" onclick="cmdNavigate(\'/devis\', ' + d.id + ')">'
                + '<i class="bi bi-file-earmark-text-fill"></i>'
                + '<span class="cmd-label">DEV-' + String(d.id).padStart(5, '0') + '</span>'
                + '<span class="cmd-type">' + (d.montant ? (d.montant).toLocaleString('fr-FR') + ' Ar' : '') + '</span>'
                + '</div>';
        });
    }

    // FACTURES
    if(matches.factures.length > 0){
        html += '<div class="cmd-section">Factures (' + matches.factures.length + ')</div>';
        matches.factures.slice(0, 4).forEach(function(f){
            const idx = _cmdCurrentResults.length;
            _cmdCurrentResults.push({ type: 'facture', href: '/factures', dataId: f.id });
            html += '<div class="cmd-item" data-index="' + idx + '" onclick="cmdNavigate(\'/factures\', ' + f.id + ')">'
                + '<i class="bi bi-receipt"></i>'
                + '<span class="cmd-label">FAC-' + String(f.id).padStart(5, '0') + '</span>'
                + '<span class="cmd-type">' + (f.montant ? (f.montant).toLocaleString('fr-FR') + ' Ar' : '') + '</span>'
                + '</div>';
        });
    }

    // RECETTES
    if(matches.recettes.length > 0){
        html += '<div class="cmd-section">Recettes (' + matches.recettes.length + ')</div>';
        matches.recettes.slice(0, 4).forEach(function(r){
            const idx = _cmdCurrentResults.length;
            _cmdCurrentResults.push({ type: 'recette', href: '/recettes', dataId: r.id });
            html += '<div class="cmd-item" data-index="' + idx + '" onclick="cmdNavigate(\'/recettes\', ' + r.id + ')">'
                + '<i class="bi bi-journal-bookmark-fill"></i>'
                + '<span class="cmd-label">' + escapeHtml(r.nom || 'Sans nom') + '</span>'
                + '<span class="cmd-type">' + escapeHtml(r.categorie || '') + '</span>'
                + '</div>';
        });
    }

    // FOURNISSEURS
    if(matches.fournisseurs.length > 0){
        html += '<div class="cmd-section">Fournisseurs (' + matches.fournisseurs.length + ')</div>';
        matches.fournisseurs.slice(0, 4).forEach(function(f){
            const idx = _cmdCurrentResults.length;
            _cmdCurrentResults.push({ type: 'fournisseur', href: '/fournisseurs', dataId: f.id });
            html += '<div class="cmd-item" data-index="' + idx + '" onclick="cmdNavigate(\'/fournisseurs\', \'' + f.id + '\')">'
                + '<i class="bi bi-truck"></i>'
                + '<span class="cmd-label">' + escapeHtml(f.nom || 'Sans nom') + '</span>'
                + '<span class="cmd-type">' + escapeHtml(f.type || '') + '</span>'
                + '</div>';
        });
    }

    // TACHES
    if(matches.taches.length > 0){
        html += '<div class="cmd-section">Taches (' + matches.taches.length + ')</div>';
        matches.taches.slice(0, 4).forEach(function(t){
            const idx = _cmdCurrentResults.length;
            _cmdCurrentResults.push({ type: 'tache', href: '/planning', dataId: t.id });
            html += '<div class="cmd-item" data-index="' + idx + '" onclick="cmdNavigate(\'/planning\', ' + t.id + ')">'
                + '<i class="bi bi-check2-square"></i>'
                + '<span class="cmd-label">' + escapeHtml(t.titre || 'Sans titre') + '</span>'
                + '<span class="cmd-type">' + escapeHtml(t.employe || '') + '</span>'
                + '</div>';
        });
    }

    results.innerHTML = html;
}

/* ============================================================
   NAVIGATION
   ============================================================ */
function cmdNavigate(href, dataId){
    // Sauvegarder la recherche en cours
    const input = document.getElementById('cmdInput');
    if(input && input.value.trim().length >= 2){
        saveSearchHistory(input.value.trim());
    }

    closeCmdPalette();

    // Ouvrir la page avec filtre sur l'ID
    if(dataId){
        sessionStorage.setItem('openDetailId', dataId);
        sessionStorage.setItem('openDetailType', href.replace('/', ''));
    }

    window.location.href = href;
}

function useHistoryItem(query){
    const input = document.getElementById('cmdInput');
    if(input){
        input.value = query;
        performCmdSearch(query);
        input.focus();
    }
}

function getPagesForNav(){
    const pages = [
        { icon: 'bi-sun-fill', label: "Aujourd'hui", href: '/aujourdhui' },
        { icon: 'bi-speedometer2', label: 'Tableau de bord', href: '/dashboard' },
        { icon: 'bi-people', label: 'Clients', href: '/clients' },
        { icon: 'bi-folder', label: 'Commandes', href: '/commandes' },
        { icon: 'bi-file-earmark-richtext', label: 'Devis', href: '/devis' },
        { icon: 'bi-receipt', label: 'Factures', href: '/factures' },
        { icon: 'bi-calendar2-week', label: 'Planning', href: '/planning' },
        { icon: 'bi-journal-bookmark', label: 'Fiches Recettes', href: '/recettes' },
        { icon: 'bi-graph-up-arrow', label: 'Bilan Financier', href: '/finance' },
        { icon: 'bi-people-fill', label: 'Utilisateurs', href: '/utilisateurs', onlyAdmin: true },
        { icon: 'bi-truck', label: 'Fournisseurs', href: '/fournisseurs', onlyAdmin: true },
        { icon: 'bi-gear', label: 'Parametres', href: '/parametres', onlyAdmin: true },
        { icon: 'bi-person-circle', label: 'Mon Profil', href: '/profil' }
    ];

    const isAdmin = typeof currentRole !== 'undefined' && currentRole === 'ADMIN';
    return pages.filter(function(p){ return !p.onlyAdmin || isAdmin; });
}

// Exposition globale
window.openCmdPalette = openCmdPalette;
window.closeCmdPalette = closeCmdPalette;
window.performCmdSearch = performCmdSearch;
window.cmdNavigate = cmdNavigate;
window.useHistoryItem = useHistoryItem;
window.clearSearchHistory = clearSearchHistory;
window.loadSearchHistory = loadSearchHistory;

console.log('search.js charge');
