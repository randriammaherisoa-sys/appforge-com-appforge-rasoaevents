# 🎉 Rasoa Events — ERP de Gestion d'Événements

> **Version :** 3.0
> **Stack :** HTML5 · CSS3 · JavaScript (vanilla) · Supabase (PostgreSQL + Auth)
> **Hébergement :** Render · **Pays :** Madagascar 🇲🇬

[![Version](https://img.shields.io/badge/version-3.0-blueviolet)]()
[![License](https://img.shields.io/badge/license-Private-red)]()
[![Made in Madagascar](https://img.shields.io/badge/Made%20in-Madagascar-green)]()

---

## 📋 Table des matières

1. [Présentation](#-présentation)
2. [Modules fonctionnels](#-modules-fonctionnels)
3. [Stack technique](#-stack-technique)
4. [Architecture du projet](#-architecture-du-projet)
5. [Installation](#-installation)
6. [Base de données](#-base-de-données)
7. [Authentification & rôles](#-authentification--rôles)
8. [Système de modales](#-système-de-modales)
9. [Système d'uniformisation](#-système-duniformisation)
10. [Conventions de développement](#-conventions-de-développement)
11. [Guide développeur](#-guide-développeur)
12. [Déploiement](#-déploiement)
13. [Maintenance](#-maintenance)
14. [Debug & pièges connus](#-debug--pièges-connus)
15. [Contact](#-contact)

---

## 🎯 Présentation

**Rasoa Events** est un **ERP spécialisé dans la gestion d'événements** (mariages, anniversaires, baptêmes, séminaires, traiteur, pâtisserie…). Il est conçu sur mesure pour l'entreprise malgache **Rasoa Events**.

### Caractéristiques principales

- 🎨 **Interface premium** — glassmorphism, dégradés animés, thèmes dark/light
- 📱 **Responsive mobile-first** — bottom sheets, FAB, gestes tactiles, scroll horizontal fluide
- 🌍 **Multilingue** — FR / EN / MG
- 🔐 **4 rôles utilisateurs** — permissions granulaires (full / read / none)
- 📊 **Tableaux de bord** — KPI cliquables, graphiques Chart.js, drill-down
- 📄 **Génération PDF** — devis, factures, acomptes, fiches client, listes de course
- 🔗 **Espaces externes** — client & fournisseur par lien unique (token)
- ✂️ **Crop d'avatar natif** — drag, pinch, rotation, zoom, confirmation
- ♿ **Accessible** — WCAG AA, focus visible, skip links, prefers-reduced-motion
- 🚀 **PWA-ready** — service worker, manifest, back button Android

---

## 🧩 Modules fonctionnels

### Pages internes (sidebar + topbar)

| Module | Rôle | Fichier |
|---|---|---|
| **Tableau de bord** | Vue d'ensemble, KPI, graphiques, drill-down | `dashboard.html` |
| **Aujourd'hui** | Vue actionnable du jour | `aujourdhui.html` |
| **Clients** | CRUD clientèle + CA + génération de liens client | `clients.html` |
| **Commandes** | Prestations, ressources, acomptes, devis | `commandes.html` |
| **Devis** | Création, suivi, PDF, conversion en facture | `devis.html` |
| **Factures** | Émission, encaissement, PDF | `factures.html` |
| **Finance** | Transactions, bilan, graphiques, périodes | `finance.html` |
| **Planning** | Tâches (semaine/mois/liste) + drag&drop | `planning.html` |
| **Calendrier** | Vue unifiée (commandes/tâches/devis/factures) | `calendrier.html` |
| **Recettes** | Fiches cuisine (ingrédients + étapes) | `recettes.html` |
| **Employés** | RH, contrats, salaires, CIN/CNAPS | `employes.html` |
| **Fournisseurs** | Partenaires + accès externes (token) | `fournisseurs.html` |
| **Utilisateurs** | Comptes + rôles (admin) | `utilisateurs.html` |
| **Paramètres** | Configuration ERP (10 sections) | `parametres.html` |
| **Profil** | Mon compte + crop avatar + préférences | `profil.html` |

### Espaces externes

| Espace | Accès | Rôle |
|---|---|---|
| **Espace client** | `client-acces.html?token=XXX` | Consulter commandes/devis/factures |
| **Espace fournisseur** | `fournisseur-acces.html?token=XXX` | Consulter missions assignées |

### Pages publiques

| Page | Rôle |
|---|---|
| `login.html` | Connexion |
| `index.html` | Redirection automatique → hub |
| `hub.html` | Accueil post-connexion (grille de modules) |
| `404.html` | Page introuvable |

---

## 🛠️ Stack technique

| Couche | Technologie | Version |
|---|---|---|
| **Frontend** | HTML5 / CSS3 / JavaScript vanilla | — |
| **Backend** | Supabase (PostgreSQL + Auth + Storage) | SDK JS v2 |
| **Hébergement** | Render (Static Site) | — |
| **Bibliothèques CDN** | Bootstrap Icons, Chart.js, html2canvas, jsPDF, XLSX | — |
| **Polices** | Montserrat, Anton, Playfair Display | Google Fonts |
| **CI/CD** | GitHub Actions (injection automatique CSS) | — |
| **PWA** | Service Worker + Manifest | — |

### ⚠️ Pas de framework frontend

Le projet est en **JavaScript vanilla**. Aucun React, Vue, Angular, Svelte…

**Conséquences** :
- Manipulation DOM directe via `document.getElementById()`, `innerHTML`
- Événements `onclick="..."` inline dans le HTML
- Rendu dynamique côté client

---

## 📁 Architecture du projet

```
rasoa-events/
│
├── index.html                     # Redirection → hub.html
├── login.html                     # Connexion (public)
├── hub.html                       # Accueil / sélection modules
├── 404.html                       # Page introuvable
│
├── dashboard.html                 # ─┐
├── aujourdhui.html                #  │
├── clients.html                   #  │
├── commandes.html                 #  │
├── devis.html                     #  │
├── factures.html                  #  ├── Pages internes
├── finance.html                   #  │   (sidebar + topbar)
├── planning.html                  #  │
├── calendrier.html                #  │
├── recettes.html                  #  │
├── employes.html                  #  │
├── fournisseurs.html              #  │
├── utilisateurs.html              #  │
├── parametres.html                #  │
├── profil.html                    # ─┘
│
├── client-acces.html              # Espace client (token)
├── fournisseur-acces.html         # Espace fournisseur (token)
│
├── manifest.json                  # PWA
├── sw.js                          # Service Worker
├── README.md                      # Ce fichier
│
├── 📁 css/
│   ├── design-tokens.css          # ⚠️ 1er CSS à charger
│   ├── styles.css                 # Styles globaux + composants
│   ├── bg-global.css              # Fond animé (particules)
│   ├── notifications.css          # Panneau notifications
│   ├── animations.css             # Micro-interactions
│   ├── navigation.css             # Breadcrumbs, onglets
│   ├── mobile.css                 # Bottom sheets, gestes
│   ├── accessibility.css          # Focus, SR, contraste
│   ├── premium.css                # Glass, gradients, tilt
│   ├── ux-innovations.css         # FAB, mode focus
│   ├── sidebar-new.css            # Sidebar v3
│   ├── hub.css                    # Page hub uniquement
│   ├── theme-fix.css              # ⚠️ Fix thème clair
│   ├── app-uniform.css            # ⚠️ Uniformisation globale
│   └── avatar-modal.css           # Modale avatar isolée
│
├── 📁 js/
│   ├── supabase.js                # Client Supabase + CRUD
│   ├── prefs.js                   # Préférences utilisateur
│   ├── inject-assets.js           # Injection assets dynamiques
│   ├── theme-logo.js              # Bascule logos selon thème
│   ├── utils.js                   # Helpers (toast, modales, formats)
│   ├── permissions.js             # 4 rôles + guard
│   ├── sidebar.js                 # Rendu sidebar
│   ├── auth.js                    # Session, login, logout
│   ├── bg-global.js               # Canvas particules
│   ├── notifications.js           # Notifications Supabase
│   ├── pdf-helpers.js             # Génération PDF
│   ├── badges.js                  # Compteurs sidebar/hub
│   ├── search-advanced.js         # Palette Ctrl+K
│   ├── search.js                  # Recherche globale
│   ├── ux-innovations.js          # FAB + assistant contextuel
│   ├── avatar-modal.js            # Modale avatar (3 étapes)
│   ├── hub.js                     # Logique hub
│   ├── page-dashboard.js          # ─┐
│   ├── page-aujourdhui.js         #  │
│   ├── page-clients.js            #  │
│   ├── page-commandes.js          #  │
│   ├── page-devis.js              #  │
│   ├── page-factures.js           #  ├── 1 fichier par page
│   ├── page-finance.js            #  │
│   ├── page-planning.js           #  │
│   ├── page-calendrier.js         #  │
│   ├── page-recettes.js           #  │
│   ├── page-employes.js           #  │
│   ├── page-fournisseurs.js       #  │
│   ├── page-utilisateurs.js       #  │
│   ├── page-parametres.js         #  │
│   ├── page-profil.js             #  │
│   ├── page-client-acces.js       #  │
│   └── page-fournisseur-acces.js  # ─┘
│
├── 📁 tools/                      # Scripts Python de maintenance
│   ├── inject-assets.py
│   ├── inject-app-uniform.py
│   ├── inject-badges-refresh.py
│   ├── apply-ux-sprint.py
│   └── apply-ux-innovations-css.py
│
└── 📁 .github/
    └── 📁 workflows/
        └── inject-app-uniform.yml   # Workflow GitHub Actions
```

---

## 🚀 Installation

### Prérequis

- Un compte **Supabase** (gratuit)
- Un hébergeur statique (**Render** recommandé)
- **Git** installé localement
- **Python 3.9+** (pour les scripts de maintenance)

### Étapes

```bash
# 1. Clone du repo
git clone https://github.com/TON-USER/rasoa-events.git
cd rasoa-events

# 2. Configuration Supabase
#    Éditer js/supabase.js avec tes credentials

# 3. Configuration du schéma Supabase (voir §Base de données)

# 4. Test en local
python3 -m http.server 8000
# → Ouvrir http://localhost:8000/login.html
```

### Configuration Supabase

Édite **`js/supabase.js`** :

```js
const SUPABASE_URL = 'https://xxxxx.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIs...';

let supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
```

> ⚠️ La clé `anon` est **publique** — la sécurité repose sur les **RLS (Row Level Security)** définies côté Supabase.

---

## 🗄️ Base de données

### Tables principales

| Table | Rôle |
|---|---|
| `clients` | Fiches clients + token espace client |
| `commandes` | Commandes / prestations événementielles |
| `devis` | Devis émis (lien avec commande) |
| `factures` | Factures + encaissements |
| `transactions` | Encaissements / décaissements |
| `recettes` | Fiches recettes (ingrédients + étapes JSON) |
| `taches` | Tâches planning (co-assignés, priorités) |
| `employes` | RH (CIN, CNAPS, contrats, salaires) |
| `fournisseurs` | Fournisseurs + token espace externe |
| `commande_ressources` | Matériel + ingrédients par commande |
| `commande_fournisseurs` | Liaisons missions (commande ↔ fournisseur) |
| `profiles` | Profil utilisateur + préférences + avatar |
| `notifications` | Notifications in-app |
| `login_history` | Historique des connexions |
| `action_log` | Journal des actions |
| `app_settings` | Paramètres globaux de l'ERP |

### Row Level Security (RLS)

**Chaque table doit avoir des policies RLS** — sinon les données sont publiques.

Exemple de policy :

```sql
-- Lecture : tout utilisateur authentifié
CREATE POLICY "select_authenticated" ON clients
  FOR SELECT USING (auth.role() = 'authenticated');

-- Écriture : réservé ADMIN/MANAGER
CREATE POLICY "write_admin_manager" ON clients
  FOR ALL USING (
    (auth.jwt() -> 'user_metadata' ->> 'role') IN ('ADMIN', 'MANAGER')
  );
```

### Edge Functions (Supabase Functions)

| Fonction | Rôle |
|---|---|
| `list-users` | Liste tous les utilisateurs (admin) |
| `create-user` | Crée un utilisateur (admin) |
| `update-user` | Modifie un utilisateur (admin) |
| `delete-user` | Supprime un utilisateur (admin) |

---

## 🔐 Authentification & rôles

### Flux de connexion

```
login.html
  ↓
supabaseClient.auth.signInWithPassword({ email, password })
  ↓
✅ Succès → localStorage.setItem('supabase_session', JSON.stringify(user))
         → window.location.href = '/hub.html'
  ↓
❌ Échec  → Affichage du message d'erreur inline
```

### 4 rôles utilisateurs

| Rôle | Accès | Droits |
|---|---|---|
| **ADMIN** | Tous les modules | Full + paramètres + utilisateurs |
| **MANAGER** | Modules opérationnels | Full sauf suppression |
| **EMPLOYE** | Dashboard, commandes, recettes, planning | Lecture seule + tâches perso |
| **FOURNISSEUR** | Espace fournisseur uniquement | Missions assignées |

### Permissions granulaires

Définies dans **`js/permissions.js`** :

```js
const PERMISSIONS = {
  ADMIN: {
    modules: {
      dashboard: 'full',
      clients: 'full',
      commandes: 'full',
      // ...
    },
    canCreate: true,
    canEdit: true,
    canDelete: true,
    canManageUsers: true,
    onlyOwnTasks: false
  },
  EMPLOYE: {
    modules: {
      dashboard: 'full',
      commandes: 'read',
      planning: 'full',
      // ...
    },
    canCreate: false,
    canEdit: false,
    onlyOwnTasks: true
  },
  // ...
};
```

**Niveaux d'accès** : `full` (tout) | `read` (lecture seule) | `none` (caché).

---

## 🪟 Système de modales

### Structure standard

```html
<div class="modal-ultra" id="maModal">
  <div class="modal-content">

    <div class="modal-title">
      <i class="bi bi-icon"></i>
      <span>Titre</span>
    </div>

    <form id="monForm" onsubmit="save(event)">
      <!-- contenu -->
      <div class="form-actions">
        <button type="submit" class="btn-esm">Enregistrer</button>
        <button type="button" class="btn-ghost" onclick="closeModal('maModal')">Annuler</button>
      </div>
    </form>

  </div>
</div>
```

### Règles importantes

1. **Le CSS ne touche JAMAIS à `display`** sur les étapes — c'est le **JS** qui contrôle
2. **Header opaque** — `background: var(--uniform-bg-light)` en light, `#1a1a28` en dark
3. **Footer opaque** — idem, avec ombre au-dessus
4. **Body scrollable** — `flex: 1 1 auto; min-height: 0; overflow-y: auto`
5. **Verrou body** — `document.body.classList.add('modal-open')` à l'ouverture

### Pattern JS robuste

```js
async function save(e) {
  e.preventDefault();
  if (S.isSaving) return;
  S.isSaving = true;
  showStep('uploading');

  const safetyTimeout = setTimeout(() => {
    S.isSaving = false;
    showStep('edit');
    showToast('❌ Délai dépassé', 'error');
  }, 15000);

  try {
    await supabaseClient.from('table').upsert(data);
    showToast('✅ Enregistré');
    closeModal('maModal');
  } catch (err) {
    showToast('❌ ' + err.message, 'error');
    showStep('edit');   // ✅ JAMAIS bloqué sur le loader
  } finally {
    clearTimeout(safetyTimeout);
    S.isSaving = false;
  }
}
```

### Modale Avatar — Cas spécial

La modale avatar (`#avatarModal`) a **3 étapes** :

| Étape | ID | Footer | Boutons |
|---|---|---|---|
| **Preview** | `#avatarStep1` | `#avatarFooterStep1` | Retour / Choisir une image |
| **Crop** | `#avatarStep2` | `#avatarFooterStep2` | Annuler / Continuer |
| **Confirmation** | `#avatarStep3` | `#avatarFooterStep3` | Modifier / Enregistrer |

Contrôlée par la fonction `showStep('preview' | 'crop' | 'confirm' | 'uploading')` dans `js/avatar-modal.js`.

---

## 🎨 Système d'uniformisation

### `css/app-uniform.css`

Fichier central qui uniformise **toute l'application** :

- Modales (structure, header, footer, contrastes)
- Cartes (radius, padding, ombres)
- KPI (grille 2×2 en mobile)
- Tableaux (compact mobile)
- Inputs (fond, bordure, focus)
- Sidebar (contraste texte)
- Planning (hero, grille, FAB)
- Confirm modal
- Responsive global

### Ordre de chargement CSS (critique)

```html
<!-- Ordre OBLIGATOIRE dans le <head> -->
<link rel="stylesheet" href="./css/styles.css">
<link rel="stylesheet" href="./css/bg-global.css">
<link rel="stylesheet" href="./css/notifications.css">
<link rel="stylesheet" href="./css/design-tokens.css">
<link rel="stylesheet" href="./css/animations.css">
<link rel="stylesheet" href="./css/navigation.css">
<link rel="stylesheet" href="./css/mobile.css">
<link rel="stylesheet" href="./css/accessibility.css">
<link rel="stylesheet" href="./css/premium.css">
<link rel="stylesheet" href="./css/ux-innovations.css">
<link rel="stylesheet" href="./css/sidebar-new.css">
<link rel="stylesheet" href="./css/theme-fix.css">
<link rel="stylesheet" href="./css/app-uniform.css">    <!-- ⚠️ AVANT-DERNIER -->
<link rel="stylesheet" href="./css/avatar-modal.css">   <!-- ⚠️ DERNIER -->
```

**Règle** : `theme-fix.css` → `app-uniform.css` → `avatar-modal.css` (dans cet ordre).

### Ordre de chargement JS (critique)

```html
<!-- Ordre OBLIGATOIRE en fin de <body> -->
<script src="./js/supabase.js"></script>       <!-- Client Supabase -->
<script src="./js/prefs.js"></script>          <!-- Préférences -->
<script src="./js/inject-assets.js"></script>  <!-- Injection CSS/JS dynamiques -->
<script src="./js/theme-logo.js"></script>     <!-- Bascule logos -->
<script src="./js/utils.js"></script>          <!-- Helpers globaux -->
<script src="./js/permissions.js"></script>    <!-- Rôles -->
<script src="./js/sidebar.js"></script>        <!-- Sidebar -->
<script src="./js/auth.js"></script>           <!-- Session -->
<script src="./js/bg-global.js"></script>      <!-- Fond animé -->
<script src="./js/notifications.js"></script>  <!-- Notifs -->
<script src="./js/avatar-modal.js"></script>   <!-- Modale avatar (optionnel) -->
<script src="./js/page-{module}.js"></script>  <!-- Logique de la page -->
```

---

## 📐 Conventions de développement

### Nommage

| Élément | Convention | Exemple |
|---|---|---|
| Fichiers HTML | kebab-case | `page-clients.html` |
| Fichiers CSS | kebab-case | `sidebar-new.css` |
| Fichiers JS page | `page-{module}.js` | `page-commandes.js` |
| Fonctions JS | camelCase | `saveCommande()` |
| Variables JS | camelCase | `currentUser` |
| Constantes JS | UPPER_SNAKE_CASE | `SUPABASE_URL` |
| Classes CSS | kebab-case + BEM-like | `.notif-item__title` |
| IDs HTML | camelCase préfixé | `#commandeModal` |
| Attributs data | kebab-case | `data-page="clients"` |

### Structure d'une page CRUD

```js
// 1. État
let items = [];
let filtered = [];

// 2. Init
document.addEventListener('DOMContentLoaded', async () => {
  const ok = await initPage('clients');
  if (!ok) return;
  await loadItems();
  renderItems();
});

// 3. Charger
async function loadItems() {
  const { data, error } = await supabaseClient.from('clients').select('*');
  if (error) { showToast('Erreur', 'error'); return; }
  items = data || [];
}

// 4. Rendre
function renderItems() { /* innerHTML */ }

// 5. CRUD
function openModal() { /* reset + open */ }
async function save(e) { e.preventDefault(); /* upsert */ }
function confirmDelete(id) { openConfirm(...); }

// 6. Filtres
function filter() { /* filtre + re-render */ }
```

### Échapper le HTML (anti-XSS)

```js
cell.innerHTML = escapeHtml(client.nom);   // ✅ Toujours
cell.innerHTML = client.nom;               // ❌ JAMAIS
```

### Éviter les boucles GitHub Actions

```yaml
if: github.actor != 'github-actions[bot]'
```

---

## 👨‍💻 Guide développeur

### Ajouter une nouvelle page

**1. Créer `ma-page.html`**
Copier la structure standard et adapter : `<title>`, `body[data-page]`, `#pageTitle`, `#pageSub`.

**2. Ajouter dans la sidebar** (`js/sidebar.js`)
```js
{ page: 'ma-page', icon: 'bi-xxx', label: 'Ma Page' }
```

**3. Ajouter dans le hub** (`hub.html`)
```html
<a href="/ma-page" class="hub-card" data-accent="cyan"
   data-page="ma-page" data-keywords="mots clés">
  <div class="hub-card-glow"></div>
  <div class="hub-card-icon"><i class="bi bi-xxx"></i></div>
  <div class="hub-card-body">
    <h3 class="hub-card-title">Ma Page</h3>
    <p class="hub-card-desc">Description</p>
  </div>
  <span class="hub-card-arrow"><i class="bi bi-arrow-right"></i></span>
</a>
```

**4. Ajouter la couleur du module** (`app-uniform.css`)
```css
:root { --c-ma-page: #xxxxxx; }
body[data-page="ma-page"] .topbar .page-title {
  background: linear-gradient(135deg, var(--text), var(--c-ma-page));
}
```

**5. Créer `js/page-ma-page.js`** (suivre le pattern CRUD)

**6. Ajouter `<script src="./js/page-ma-page.js"></script>`** dans le HTML

### Ajouter un CSS critique

1. Créer `css/mon-fix.css`
2. Ajouter **en dur** dans chaque HTML après `avatar-modal.css` :
   ```html
   <link rel="stylesheet" href="./css/mon-fix.css">
   ```

### Ajouter un CSS non-critique

Dans `js/inject-assets.js` :
```js
cssAssets: [
  './css/assistant-fix.css',
  './css/mon-module.css'   // ← Ajoute ici
]
```

Le CSS sera chargé **automatiquement** sur toutes les pages.

### Scripts Python de maintenance

```bash
# Injecter app-uniform.css dans tous les HTML
python3 tools/inject-app-uniform.py

# Injecter inject-assets.js + sidebar-new.css
python3 tools/inject-assets.py

# Ajouter Badges.refresh() après chaque CRUD
python3 tools/inject-badges-refresh.py
```

---

## 🌐 Déploiement

### Render (hébergeur actuel)

**URL** : `https://rasoa-events.onrender.com`

**Configuration** :
- Type : **Static Site**
- Build command : *(aucune)*
- Publish directory : `.` (racine)

**Déploiement** :
- ✅ **Auto** sur push vers `main`/`master`
- 🔧 **Manuel** : Render Dashboard → **Manual Deploy**

### Vérification post-déploiement

Ouvrir ces URLs dans le navigateur :

| Fichier | URL |
|---|---|
| CSS principal | `https://rasoa-events.onrender.com/css/styles.css` |
| CSS uniform | `https://rasoa-events.onrender.com/css/app-uniform.css` |
| JS principal | `https://rasoa-events.onrender.com/js/supabase.js` |
| Service Worker | `https://rasoa-events.onrender.com/sw.js` |

Si **404** → le fichier n'est pas dans le repo ou pas déployé.

### Cache navigateur

Après un push, **toujours** vider le cache :
- **Windows/Linux** : `Ctrl + Shift + R`
- **macOS** : `Cmd + Shift + R`
- Ou DevTools → Network → ✅ **Disable cache**

### Workflow GitHub Actions

**Fichier** : `.github/workflows/inject-app-uniform.yml`

**Déclenchement** :
- **Manuel** : onglet Actions → Run workflow
- **Auto** : push sur `main`/`master` modifiant un HTML

**Permissions requises** :
- Settings → Actions → General → **Read and write permissions** ✅

---

## 🔧 Maintenance

### Tâches régulières

| Fréquence | Tâche |
|---|---|
| **Chaque push HTML** | Vérifier que `app-uniform.css` est bien lié |
| **Chaque ajout de CSS** | L'ajouter dans les HTML (en dur) ou `inject-assets.js` |
| **Chaque modif de page** | Vérifier l'ordre CSS + JS |
| **Mensuel** | Nettoyer le cache Supabase (`localStorage`) |
| **Trimestriel** | Vérifier les RLS Supabase |
| **Annuel** | Mettre à jour les clés API |

### Fichiers obsolètes à supprimer

Une fois les remplacements confirmés :

```bash
# Supprimer les anciens modules
rm js/avatar-crop.js
rm css/avatar-crop.css
rm css/modal-fix.css
rm css/modal-v2.css
```

Vérifier avant de supprimer :
```bash
grep -r "avatar-crop" *.html js/ css/
```

### Logs de debugging

**Console navigateur (F12)** — Chaque module log avec préfixe :

| Préfixe | Module |
|---|---|
| `[avatar-modal]` | Modale avatar |
| `[badges]` | Compteurs |
| `[inject-assets]` | Injection |
| `[notifications]` | Notifs |
| `[permissions]` | Rôles |
| `[sidebar]` | Sidebar |
| `[ux]` | UX innovations |

**Debug rapide** :
```js
// Vérifier qu'un module est chargé
console.log(typeof window.AvatarModal);   // "object" attendu
console.log(typeof window.InjectAssets);  // "object"
console.log(typeof window.Badges);        // "object"
```

---

## 🐛 Debug & pièges connus

### 1. CSS non chargé via `inject-assets.js`

**Symptôme** : `cssInDom: false` dans la console.

**Solution** : Charger le CSS **en dur** dans le `<head>` plutôt que via JS.

### 2. Service Worker 404

**Symptôme** : `A bad HTTP response code (404) was received when fetching the script.`

**Solution** : Créer `sw.js` à la racine **OU** retirer `registerServiceWorker()` de `inject-assets.js`.

### 3. Thème clair cassé

**Cause** : La règle n'est pas dans `theme-fix.css`.

**Solution** : Ajouter la règle dans `theme-fix.css` **uniquement**.

### 4. Logo ne change pas

**Cause** : L'`<img>` n'a pas `data-logo="auto"`.

**Solution** : `<img src="..." data-logo="auto">`.

### 5. FOUC (flash blanc/gris)

**Cause** : Thème appliqué trop tard.

**Solution** : Conserver le script inline **anti-FOUC** dans le `<head>`.

### 6. Session perdue après refresh

**Cause** : `loadSession()` pas appelé.

**Solution** : Vérifier que `auth.js` est bien chargé.

### 7. Modale coincée sur "Chargement..."

**Cause** : `showUploading(false)` jamais appelé si erreur.

**Solution** : **Toujours** utiliser `try/catch/finally`.

### 8. Scroll horizontal sur mobile

**Debug** :
```js
[...document.querySelectorAll('*')].filter(el => el.offsetWidth > window.innerWidth);
```

**Solution** : `max-width: 100%; overflow-x: hidden;`.

### 9. Chart.js ne s'affiche pas

**Cause** : Canvas avec hauteur 0.

**Solution** : Forcer `height` sur le canvas (`<canvas height="90">`).

### 10. Workflow GitHub en boucle infinie

**Cause** : Le workflow se déclenche sur son propre push.

**Solution** :
```yaml
if: github.actor != 'github-actions[bot]'
```

### 11. Boutons blancs sur fond blanc

**Cause** : Pas de contraste dans `app-uniform.css`.

**Solution** : Vérifier les règles `[data-theme="light"] .btn-ghost`.

### 12. Avatar : les 2 footers s'affichent en même temps

**Cause** : CSS force `display: flex` sur les footers.

**Solution** : Utiliser des **classes** (`.is-active`) au lieu de `style.display` inline.

### 13. Bouton "Changer l'avatar" ovale

**Cause** : Le parent flex écrase les dimensions.

**Solution** : `flex: 0 0 36px` + `flex-basis: 36px` + `width/height` fixes.

---

## 📞 Contact

**Projet** : Rasoa Events ERP
**Auteur** : Randrianantoandro Maherisoa
**Email** : zrandrianantoandro427@gmail.com
**Téléphone** : +261 34 70 636 04
**Localisation** : Antananarivo, Madagascar 🇲🇬

---

## 📝 Changelog

### Version 3.0 (2026)
- ✨ Uniformisation globale via `app-uniform.css`
- ✂️ Modale avatar refondue (3 étapes : Preview → Crop → Confirmation)
- 🎨 Hero Planning premium (dégradés, étoiles animées)
- 🔧 Contraste des boutons corrigé partout (light + dark)
- 🎯 Bouton "Changer l'avatar" en cercle parfait
- 📱 Responsive mobile amélioré (FAB, grilles, KPI)
- 🐛 Fix : loader coincé, header transparent, footer chevauchant
- 🔐 Permissions granulaires 4 rôles
- 🤖 GitHub Actions pour injection automatique

### Version 2.0 (2026)
- 🎨 Design premium (glassmorphism, gradients)
- 📱 Responsive mobile-first complet
- 🌍 Multilingue FR/EN/MG
- 📊 Dashboard avec KPI cliquables (drill-down)
- ✂️ Crop avatar natif (drag, pinch, rotation)

### Version 1.0 (2025)
- 🎉 Version initiale
- 📋 Modules : clients, commandes, devis, factures
- 🔐 Auth Supabase

---

**© 2026 · Rasoa Events · Made with ♥ in Madagascar 🇲🇬**
