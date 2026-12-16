// ============================================================
// RASOA EVENTS — Client Supabase + CRUD
// Fichier : js/supabase.js
// Version : 2.1 (exposition globale du client + données)
// ============================================================

// ===== CONFIGURATION =====
const SUPABASE_URL = 'https://dxvuthmwduidpgxmaxby.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_QhsOOBRmeu5Chyj9qj3mGw_z0t7aEzG';

// ===== CLIENT SUPABASE =====
let supabaseClient = null;
try{
    if(typeof supabase === 'undefined'){
        console.error('❌ La librairie Supabase (CDN) n\'est pas chargée. Vérifiez que <script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2"></script> est dans le <head>.');
    } else {
        supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
        console.log('✅ Supabase initialisé');
    }
}catch(e){
    console.error('❌ Erreur Supabase:', e);
}

// ============================================================
// ===== VARIABLES GLOBALES =====
// ============================================================
let currentUser = null;
let currentFournisseur = null;

let clientsData = [];
let commandesData = [];
let devisData = [];
let facturesData = [];
let recettesData = [];
let tachesData = [];
let rappelsData = [];
let transactionsData = [];
let usersData = [];
let profilesData = [];
let ressourcesData = [];
let commandeFichesData = [];

// ============================================================
// ===== CRUD CLIENTS =====
// ============================================================
async function getClients(){
    if(!supabaseClient) return [];
    const { data, error } = await supabaseClient.from('clients').select('*').order('created_at',{ascending:false});
    if(error) throw error;
    return data || [];
}
async function addClient(c){
    if(!supabaseClient) throw Error('Supabase non initialisé');
    const { data, error } = await supabaseClient.from('clients').insert([c]).select();
    if(error) throw error;
    return data && data[0] ? data[0] : null;
}
async function updateClient(id, u){
    if(!supabaseClient) throw Error('Supabase non initialisé');
    const { data, error } = await supabaseClient.from('clients').update(u).eq('id', id).select();
    if(error) throw error;
    return data && data[0] ? data[0] : null;
}
async function deleteClient(id){
    if(!supabaseClient) throw Error('Supabase non initialisé');
    const { error } = await supabaseClient.from('clients').delete().eq('id', id);
    if(error) throw error;
}

// ============================================================
// ===== CRUD COMMANDES =====
// ============================================================
async function getCommandes(){
    if(!supabaseClient) return [];
    const { data, error } = await supabaseClient.from('commandes').select('*').order('created_at',{ascending:false});
    if(error) throw error;
    return data || [];
}
async function addCommande(c){
    if(!supabaseClient) throw Error('Supabase non initialisé');
    const { data, error } = await supabaseClient.from('commandes').insert([c]).select();
    if(error) throw error;
    return data && data[0] ? data[0] : null;
}
async function updateCommande(id, u){
    if(!supabaseClient) throw Error('Supabase non initialisé');
    const { data, error } = await supabaseClient.from('commandes').update(u).eq('id', id).select();
    if(error) throw error;
    return data && data[0] ? data[0] : null;
}
async function deleteCommande(id){
    if(!supabaseClient) throw Error('Supabase non initialisé');
    const { error } = await supabaseClient.from('commandes').delete().eq('id', id);
    if(error) throw error;
}

// ============================================================
// ===== CRUD DEVIS =====
// ============================================================
async function getDevis(){
    if(!supabaseClient) return [];
    const { data, error } = await supabaseClient.from('devis').select('*').order('created_at', { ascending: false });
    if(error) throw error;
    return data || [];
}
async function addDevis(d){
    if(!supabaseClient) throw Error('Supabase non initialisé');
    const { data, error } = await supabaseClient.from('devis').insert([d]).select();
    if(error) throw error;
    return data && data[0] ? data[0] : null;
}
async function updateDevis(id, updates){
    if(!supabaseClient) throw Error('Supabase non initialisé');
    const { data, error } = await supabaseClient.from('devis').update(updates).eq('id', id).select();
    if(error) throw error;
    return data && data[0] ? data[0] : null;
}
async function deleteDevis(id){
    if(!supabaseClient) throw Error('Supabase non initialisé');
    const { error } = await supabaseClient.from('devis').delete().eq('id', id);
    if(error) throw error;
}

// ============================================================
// ===== CRUD FACTURES =====
// ============================================================
async function getFactures(){
    if(!supabaseClient) return [];
    const { data, error } = await supabaseClient.from('factures').select('*').order('created_at',{ascending:false});
    if(error) throw error;
    return data || [];
}
async function addFacture(f){
    if(!supabaseClient) throw Error('Supabase non initialisé');
    const { data, error } = await supabaseClient.from('factures').insert([f]).select();
    if(error) throw error;
    return data && data[0] ? data[0] : null;
}
async function updateFacture(id, u){
    if(!supabaseClient) throw Error('Supabase non initialisé');
    const { data, error } = await supabaseClient.from('factures').update(u).eq('id', id).select();
    if(error) throw error;
    return data && data[0] ? data[0] : null;
}
async function deleteFacture(id){
    if(!supabaseClient) throw Error('Supabase non initialisé');
    const { error } = await supabaseClient.from('factures').delete().eq('id', id);
    if(error) throw error;
}

// ============================================================
// ===== CRUD RECETTES =====
// ============================================================
async function getRecettes(){
    if(!supabaseClient) return [];
    const { data, error } = await supabaseClient.from('recettes').select('*').order('created_at',{ascending:false});
    if(error) throw error;
    return data || [];
}
async function addRecette(r){
    if(!supabaseClient) throw Error('Supabase non initialisé');
    const { data, error } = await supabaseClient.from('recettes').insert([r]).select();
    if(error) throw error;
    return data && data[0] ? data[0] : null;
}
async function updateRecette(id, u){
    if(!supabaseClient) throw Error('Supabase non initialisé');
    const { data, error } = await supabaseClient.from('recettes').update(u).eq('id', id).select();
    if(error) throw error;
    return data && data[0] ? data[0] : null;
}
async function deleteRecette(id){
    if(!supabaseClient) throw Error('Supabase non initialisé');
    const { error } = await supabaseClient.from('recettes').delete().eq('id', id);
    if(error) throw error;
}

// ============================================================
// ===== CRUD TÂCHES =====
// ============================================================
async function getTaches(){
    if(!supabaseClient) return [];
    const { data, error } = await supabaseClient.from('taches').select('*').order('created_at',{ascending:false});
    if(error) throw error;
    return data || [];
}
async function addTache(t){
    if(!supabaseClient) throw Error('Supabase non initialisé');
    const { data, error } = await supabaseClient.from('taches').insert([t]).select();
    if(error) throw error;
    return data && data[0] ? data[0] : null;
}
async function updateTache(id, u){
    if(!supabaseClient) throw Error('Supabase non initialisé');
    const { data, error } = await supabaseClient.from('taches').update(u).eq('id', id).select();
    if(error) throw error;
    return data && data[0] ? data[0] : null;
}
async function deleteTache(id){
    if(!supabaseClient) throw Error('Supabase non initialisé');
    const { error } = await supabaseClient.from('taches').delete().eq('id', id);
    if(error) throw error;
}

// ============================================================
// ===== CRUD RAPPELS =====
// ============================================================
async function getRappels(){
    if(!supabaseClient) return [];
    const { data, error } = await supabaseClient.from('rappels').select('*').order('date',{ascending:true});
    if(error) throw error;
    return data || [];
}
async function addRappel(r){
    if(!supabaseClient) throw Error('Supabase non initialisé');
    const { data, error } = await supabaseClient.from('rappels').insert([r]).select();
    if(error) throw error;
    return data && data[0] ? data[0] : null;
}
async function updateRappel(id, u){
    if(!supabaseClient) throw Error('Supabase non initialisé');
    const { data, error } = await supabaseClient.from('rappels').update(u).eq('id', id).select();
    if(error) throw error;
    return data && data[0] ? data[0] : null;
}
async function deleteRappel(id){
    if(!supabaseClient) throw Error('Supabase non initialisé');
    const { error } = await supabaseClient.from('rappels').delete().eq('id', id);
    if(error) throw error;
}

// ============================================================
// ===== CRUD TRANSACTIONS =====
// ============================================================
async function getTransactions(){
    if(!supabaseClient) return [];
    const { data, error } = await supabaseClient.from('transactions').select('*').order('created_at',{ascending:false});
    if(error) throw error;
    return data || [];
}

// ============================================================
// ===== CRUD PROFILES =====
// ============================================================
async function getProfiles(){
    if(!supabaseClient) return [];
    const { data, error } = await supabaseClient.from('profiles').select('*');
    if(error) throw error;
    return data || [];
}
async function upsertProfile(p){
    if(!supabaseClient) throw Error('Supabase non initialisé');
    const { data, error } = await supabaseClient.from('profiles').upsert([p]).select();
    if(error) throw error;
    return data && data[0] ? data[0] : null;
}

// ============================================================
// ===== CRUD RESSOURCES =====
// ============================================================
async function getRessources(){
    if(!supabaseClient) return [];
    const { data, error } = await supabaseClient.from('commande_ressources').select('*').order('commande_id');
    if(error) throw error;
    return data || [];
}
async function addRessource(r){
    if(!supabaseClient) throw Error('Supabase non initialisé');
    const { data, error } = await supabaseClient.from('commande_ressources').insert([r]).select();
    if(error) throw error;
    return data && data[0] ? data[0] : null;
}
async function deleteRessourcesByCommande(id){
    if(!supabaseClient) throw Error('Supabase non initialisé');
    const { error } = await supabaseClient.from('commande_ressources').delete().eq('commande_id', id);
    if(error) throw error;
}

// ============================================================
// ===== CRUD COMMANDE_FICHES =====
// ============================================================
async function getCommandeFiches(){
    if(!supabaseClient) return [];
    const { data, error } = await supabaseClient.from('commande_fiche').select('*');
    if(error) throw error;
    return data || [];
}
async function upsertCommandeFiche(f){
    if(!supabaseClient) throw Error('Supabase non initialisé');
    const { data, error } = await supabaseClient.from('commande_fiche').upsert([f]).select();
    if(error) throw error;
    return data && data[0] ? data[0] : null;
}

// ============================================================
// ===== UTILISATEURS (Edge Functions) =====
// ============================================================
let _listUsersWarned = false;
async function getUsers(){
    if(!supabaseClient) return [];
    try{
        const session = (await supabaseClient.auth.getSession()).data.session;
        if(!session?.access_token) return [];
        const { data, error } = await supabaseClient.functions.invoke('list-users', {
            headers: { Authorization: 'Bearer ' + session.access_token }
        });
        if(error) throw error;
        if(data?.error) throw new Error(data.error);
        function extractArray(obj, depth=0){
            if(!obj || depth > 4) return null;
            if(Array.isArray(obj)) return obj;
            if(typeof obj !== 'object') return null;
            const keysToTry = ['users','data','items','results','records'];
            for(const k of keysToTry){ if(obj[k]){ const result = extractArray(obj[k], depth+1); if(result) return result; } }
            for(const v of Object.values(obj)){ const result = extractArray(v, depth+1); if(result) return result; }
            return null;
        }
        const users = extractArray(data);
        if(users) return users;
        return [];
    }catch(err){
        if(!_listUsersWarned){
            console.warn('ℹ️ list-users indisponible.');
            _listUsersWarned = true;
        }
        return [];
    }
}
async function createUser(email, password, role, fullName){
    if(!supabaseClient) throw Error('Supabase non initialisé');
    const session = (await supabaseClient.auth.getSession()).data.session;
    const { data, error } = await supabaseClient.functions.invoke('create-user', {
        body: { email, password, role, fullName },
        headers: { Authorization: 'Bearer ' + (session?.access_token||'') }
    });
    if(error) throw error;
    if(data?.error) throw new Error(data.error);
    return data;
}
async function deleteUser(id){
    if(!supabaseClient) throw Error('Supabase non initialisé');
    const session = (await supabaseClient.auth.getSession()).data.session;
    const { data, error } = await supabaseClient.functions.invoke('delete-user', {
        body: { userId: id },
        headers: { Authorization: 'Bearer ' + (session?.access_token||'') }
    });
    if(error) throw error;
    if(data?.error) throw new Error(data.error);
    return data;
}
async function updateUser(userId, email, password, role, fullName){
    if(!supabaseClient) throw Error('Supabase non initialisé');
    const session = (await supabaseClient.auth.getSession()).data.session;
    const { data, error } = await supabaseClient.functions.invoke('update-user', {
        body: { userId, email, password, role, fullName },
        headers: { Authorization: 'Bearer ' + (session?.access_token||'') }
    });
    if(error) throw error;
    if(data?.error) throw new Error(data.error);
    return data;
}

// ============================================================
// ===== FOURNISSEURS =====
// ============================================================
async function loadFournisseurs(){
    if(!supabaseClient) return [];
    try{
        const { data, error } = await supabaseClient.from('fournisseurs').select('*').order('created_at',{ascending:false});
        if(error) throw error;
        return data || [];
    }catch(e){
        console.warn('Erreur loadFournisseurs:', e);
        return [];
    }
}

// ============================================================
// ===== PARAMÈTRES GLOBAUX =====
// ============================================================
async function getAppSettings(){
    if(!supabaseClient) return null;
    try{
        const { data, error } = await supabaseClient.from('app_settings').select('settings').eq('id', 'global').single();
        if(error){ console.warn('getAppSettings:', error); return null; }
        return data?.settings || null;
    }catch(e){ console.warn('getAppSettings:', e); return null; }
}
async function saveAppSettings(settings){
    if(!supabaseClient) throw new Error('Supabase non initialisé');
    const { data, error } = await supabaseClient.from('app_settings').upsert({
        id: 'global',
        settings: settings,
        updated_at: new Date().toISOString()
    }).select().single();
    if(error) throw error;
    return data;
}

// ============================================================
// ===== LOAD ALL DATA =====
// ============================================================
async function loadAllData(){
    try{
        clientsData = await getClients();
        commandesData = await getCommandes();
        devisData = await getDevis();
        facturesData = await getFactures();
        recettesData = await getRecettes();
        tachesData = await getTaches();
        rappelsData = await getRappels();
        transactionsData = await getTransactions();
        ressourcesData = await getRessources();
        commandeFichesData = await getCommandeFiches();
        try{ profilesData = await getProfiles(); }catch(e){ profilesData = []; }
        try{ usersData = await getUsers(); }catch(e){ usersData = []; }
        if(!Array.isArray(usersData)) usersData = [];

        // Re-exposer les données sur window après chargement
        window.clientsData = clientsData;
        window.commandesData = commandesData;
        window.devisData = devisData;
        window.facturesData = facturesData;
        window.recettesData = recettesData;
        window.tachesData = tachesData;
        window.rappelsData = rappelsData;
        window.transactionsData = transactionsData;
        window.usersData = usersData;
        window.profilesData = profilesData;
        window.ressourcesData = ressourcesData;
        window.commandeFichesData = commandeFichesData;

        console.log('✅ Données chargées:', {
            clients: clientsData.length,
            commandes: commandesData.length,
            devis: devisData.length,
            factures: facturesData.length,
            taches: tachesData.length
        });
    }catch(e){
        console.error('Erreur chargement données:', e);
    }
}

// ============================================================
// SESSION READY — Attendre que Supabase charge la session
// ============================================================
window.SupabaseReady = (function() {
    let sessionPromise = null;

    function getSessionPromise() {
        if (!sessionPromise) {
            sessionPromise = (async () => {
                if (!supabaseClient) return null;
                
                // Boucle jusqu'à obtenir une session (max 5 sec)
                for (let i = 0; i < 50; i++) {
                    try {
                        const { data: { session } } = await supabaseClient.auth.getSession();
                        if (session) {
                            console.log('[SupabaseReady] ✅ Session chargée après', i * 100, 'ms');
                            return session;
                        }
                    } catch (e) {}
                    await new Promise(r => setTimeout(r, 100));
                }
                console.warn('[SupabaseReady] ⚠️ Aucune session après 5s');
                return null;
            })();
        }
        return sessionPromise;
    }

    return {
        session: getSessionPromise,
        // Force une nouvelle vérification
        reset: () => { sessionPromise = null; }
    };
})();

// ============================================================
// ===== EXPOSITION GLOBALE (fonctions CRUD) =====
// ============================================================
window.getAppSettings = getAppSettings;
window.saveAppSettings = saveAppSettings;

// ============================================================
// ===== EXPOSITION GLOBALE DU CLIENT SUPABASE =====
// ⚠️ INDISPENSABLE — notifications.js, prefs.js, bg-global.js
// en ont besoin, car une "let" n'est pas accessible en global
// ============================================================
window.supabaseClient = supabaseClient;
console.log('[supabase] ✅ Client exposé sur window.supabaseClient');

// Alias pratiques
window.SB = supabaseClient;

// Expose aussi les variables de données vides (avant chargement)
window.clientsData = clientsData;
window.commandesData = commandesData;
window.devisData = devisData;
window.facturesData = facturesData;
window.recettesData = recettesData;
window.tachesData = tachesData;
window.rappelsData = rappelsData;
window.transactionsData = transactionsData;
window.usersData = usersData;
window.profilesData = profilesData;
window.ressourcesData = ressourcesData;
window.commandeFichesData = commandeFichesData;

// Expose aussi les variables utilisateur
Object.defineProperty(window, 'currentUser', {
    get(){ return currentUser; },
    set(v){ currentUser = v; },
    configurable: true
});

Object.defineProperty(window, 'currentFournisseur', {
    get(){ return currentFournisseur; },
    set(v){ currentFournisseur = v; },
    configurable: true
});

console.log('[supabase] ✅ Variables globales exposées');
