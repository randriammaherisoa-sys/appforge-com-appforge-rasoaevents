# 📜 Changelog — Rasoa Events ERP

Toutes les modifications notables de ce projet sont documentées dans ce fichier.

Le format est basé sur [Keep a Changelog](https://keepachangelog.com/fr/1.1.0/),
et ce projet adhère au [Semantic Versioning](https://semver.org/lang/fr/).

---

## 📖 Légende

| Symbole | Signification |
|---|---|
| ✨ `Ajouté` | Nouvelles fonctionnalités |
| 🔧 `Modifié` | Changements dans le comportement existant |
| 🐛 `Corrigé` | Corrections de bugs |
| 🗑️ `Supprimé` | Fonctionnalités retirées |
| 🔒 `Sécurité` | Corrections de vulnérabilités |
| ⚠️ `Déprécié` | Fonctionnalités obsolètes (à retirer bientôt) |
| 📚 `Documentation` | Changements dans la doc |
| 🎨 `Design` | Changements visuels (UI/UX) |
| ⚡ `Performance` | Améliorations de performance |
| 🧪 `Tests` | Ajout ou modification de tests |

---

## [Non publié]

### À venir
- 🧪 Suite de tests automatisés (Vitest / Playwright)
- 📱 Application mobile native (React Native / Capacitor)
- 🔒 Authentification à 2 facteurs (2FA)
- 📊 Rapports financiers avancés (exports comptables)
- 🌍 Traduction complète EN/MG
- 📴 Mode hors-ligne (PWA avancée avec IndexedDB)

---

## [3.0.0] — 2026-10-01

### 🎉 Refonte majeure — Uniformisation globale et nouvelle modale avatar

Cette version majeure introduit une **uniformisation complète du design** sur tous les modules, une **refonte de la modale avatar en 3 étapes**, et corrige de nombreux bugs de contraste et de layout.

---

### ✨ Ajouté

#### Uniformisation globale
- **`css/app-uniform.css`** — Fichier central d'uniformisation de tous les modules
  - Structure de modales uniforme (header opaque, body scrollable, footer fixe)
  - Contrastes adaptés en light ET dark
  - KPI en grille 2×2 sur mobile
  - Tableaux compacts en mobile
  - Hero compactés sur mobile
  - FAB toujours positionné en bas à droite
  - Boutons de footer uniformes

#### Modale Avatar V3
- **3 étapes** : Preview → Crop → Confirmation
  - Étape 1 : aperçu de l'avatar actuel + boutons Retour/Choisir
  - Étape 2 : crop interactif (drag, pinch, zoom, rotation)
  - Étape 3 : carte de confirmation avec aperçu final animé
- **Bouton "Changer l'avatar"** en cercle parfait (fix ovale)
- **Input file invisible** (technique SR-only) — empêche le repaint du bouton
- **Timeout de sécurité 15s** — jamais bloqué sur le loader
- **Flag `isSaving`** — empêche le double-clic

#### Hero Planning premium
- Dégradé violet → cyan → rose animé
- **Étoiles scintillantes** en arrière-plan
- Bord lumineux animé
- Greeting en **pill glassmorphism**
- Titre en dégradé
- Barre de progression avec **effet shine**
- Bouton "Nouvelle tâche" en 3D

#### Documentation
- **`README.md`** — Documentation complète du projet (15 sections)
- **`CHANGELOG.md`** — Ce fichier
- **Scripts Python** dans `tools/` pour la maintenance automatisée

#### CI/CD
- **Workflow GitHub Actions** : `.github/workflows/inject-app-uniform.yml`
  - Injection automatique de `app-uniform.css` dans tous les HTML
  - Anti-boucle via `if: github.actor != 'github-actions[bot]'`

---

### 🔧 Modifié

#### CSS
- **`css/avatar-modal.css`** — Réécriture complète (V4.0)
  - Structure isolée avec `#avatarModal` pour éviter les conflits
  - 3 étapes + 3 footers gérés par JS
  - Bouton caméra forcé en cercle parfait
- **`css/theme-fix.css`** — Corrections de contraste renforcées
- **Ordre de chargement CSS** documenté (critique pour le fonctionnement)

#### JavaScript
- **`js/avatar-modal.js`** — Réécriture complète (V4.0)
  - Contrôleur unique `showStep()` pour toutes les étapes
  - Gestion `try/catch/finally` systématique
  - Timeout de sécurité sur toutes les opérations Supabase
  - Gestion propre des footers via classes `.is-active`
- **`js/inject-assets.js`** — Ajout de `fixStuckLoadingStates()` pour corriger les "Chargement..." bloqués
- **`js/sidebar.js`** — Meilleure gestion du re-render après `applyPermissions()`
- **`js/permissions.js`** — Restructuration des permissions 4 rôles

#### HTML
- **`profil.html`** — Modale avatar refondue en 3 étapes
- **`hub.html`** — Section Options repositionnée
- **Tous les HTML** — Ajout de `app-uniform.css` après `theme-fix.css`

---

### 🐛 Corrigé

#### Modales
- **Header transparent** — le contenu du dessus passait derrière le titre
- **Footer chevauchant** — "Prestations" et "Commandes" étaient recouverts
- **Textes blancs sur fonds blancs** — boutons MODIFIER/SUPPRIMER/RETOUR invisibles
- **Scroll cassé sur mobile** — le body de la modale ne scrollait pas
- **Modales non uniformes** — chaque module avait son propre style
- **Padding serré** — labels collés aux bords

#### Avatar
- **Bouton ovale** — le bouton "Changer l'avatar" était écrasé horizontalement
- **Upload qui s'agrandit** — le bouton s'étirait plein écran sur mobile
- **Loader coincé** — impossible de sortir après une erreur Supabase
- **2 footers visibles** — les étapes Preview et Crop s'affichaient simultanément
- **Cercle d'aperçu ovale** — `aspect-ratio` ignoré en flex column

#### Planning
- **Hero trop haut** sur mobile (300px au lieu de 150px)
- **KPI en 1 colonne** au lieu de 2×2
- **"AJOUTE" ×5 débordant** de la grille semaine
- **"Chargement..." bloqué** — `planHeroSub` restait bloqué à l'infini
- **FAB mal positionné** — apparaissait en haut à gauche

#### Sidebar
- **"Accueil" / "Modules" illisibles** — texte blanc sur fond clair en light
- **Badges étirés** — les compteurs prenaient toute la largeur

#### Global
- **Thème clair cassé** sur certains éléments (règles manquantes dans `theme-fix.css`)
- **FOUC** (flash blanc/gris) au chargement — thème appliqué trop tard
- **Session perdue** après refresh — `loadSession()` non appelé
- **Scroll horizontal** sur mobile — éléments dépassant 100%

---

### 🗑️ Supprimé

- **`css/modal-fix.css`** — Remplacé par `app-uniform.css`
- **`css/modal-v2.css`** — Remplacé par `app-uniform.css`
- **`js/avatar-crop.js`** — Remplacé par `avatar-modal.js`
- **`css/avatar-crop.css`** — Remplacé par `avatar-modal.css`
- **Anciens workflows** qui bouclaient à l'infini

---

### 🔒 Sécurité

- **Échappement HTML** systématique via `escapeHtml()` sur toutes les données utilisateur
- **RLS Supabase** obligatoire sur toutes les tables (documentation renforcée)
- **Token externe** — rotation et expiration des liens client/fournisseur
- **Logs d'actions** — traçabilité complète (login, CRUD, préférences)

---

### ⚡ Performance

- **Skeleton loading** sur toutes les pages lors des fetch longs
- **Lazy loading** des images et du contenu non-critique
- **Debounce** sur les recherches
- **Cache local** des données Supabase
- **Injection dynamique** des CSS/JS non-critiques via `inject-assets.js`

---

### 📚 Documentation

- **`README.md`** complet (15 sections, ~600 lignes)
- **`CHANGELOG.md`** (ce fichier)
- **Commentaires JSDoc** dans tous les fichiers JS
- **Section "Debug & pièges connus"** avec 13 cas documentés
- **Guide développeur** pour ajouter une page/CSS/module

---

### 🎨 Design

#### Nouvelle identité visuelle
- **Charte chromatique par module** :
  - Dashboard : pourpre `#A855F7`
  - Clients : bleu océan `#0EA5E9`
  - Commandes : violet royal `#8B5CF6`
  - Devis : orange ambre `#F59E0B`
  - Factures : vert émeraude `#10B981`
  - Recettes : rose framboise `#EC4899`
  - Planning : cyan lumineux `#06B6D4`
  - Finance : or royal `#D4AF37`
  - Utilisateurs : indigo profond `#6366F1`
  - Fournisseurs : rouge corail `#EF4444`

#### Effets premium
- Glassmorphism (backdrop-filter blur + saturate)
- Gradients animés (bordure lumineuse en haut des modales)
- Micro-interactions (hover scale, rotation)
- Halos rotatifs (avatars, boutons premium)
- Particles canvas (fond global)

---

## [2.0.0] — 2026-06-15

### 🎨 Refonte design et responsive

### ✨ Ajouté

- **Thème clair / sombre** avec bascule dynamique
- **Multilingue** FR / EN / MG
- **Dashboard interactif** avec KPI cliquables (drill-down)
- **Crop avatar natif** (drag, pinch, rotation, zoom)
- **Génération PDF** (devis, factures, acomptes, fiches client)
- **Palette de commandes** (Ctrl+K)
- **Notifications in-app** (Supabase)
- **PWA** (manifest + service worker)
- **Espaces externes** (client + fournisseur par token)

### 🔧 Modifié

- **Refonte mobile-first** de toutes les pages
- **Sidebar v3** avec modules déroulants + options
- **Système de permissions** à 4 rôles
- **Badges dynamiques** dans la sidebar

### 🐛 Corrigé

- Scroll horizontal sur plusieurs pages
- Modales qui débordaient sur mobile
- Contraste insuffisant en thème clair
- Bugs d'affichage des KPI

### 🎨 Design

- **Glassmorphism** sur les cartes
- **Gradients** sur les boutons principaux
- **Animations** d'entrée sur les cartes
- **Fond animé** avec particules canvas

---

## [1.5.0] — 2026-03-20

### 📊 Ajout du module Finance

### ✨ Ajouté

- **Module Finance** avec transactions
- **Graphiques** d'évolution et de répartition (Chart.js)
- **Filtres par période** (mois, trimestre, année, custom)
- **Export Excel** des transactions
- **Rapport PDF** mensuel

### 🔧 Modifié

- Meilleure gestion des dates (fuseau Madagascar)
- Amélioration des formats de montants (Ariary)

### 🐛 Corrigé

- Bug de calcul de la marge
- Tri des transactions par date

---

## [1.4.0] — 2026-02-10

### 📅 Ajout du module Planning

### ✨ Ajouté

- **Module Planning** avec 3 vues (semaine / mois / liste)
- **Drag & drop** des tâches
- **Co-assignés** sur les tâches
- **Priorités** (urgent, haute, normale, basse)
- **Validation** des tâches (admin/manager)

### 🔧 Modifié

- Refonte de la page dashboard pour intégrer les tâches
- Amélioration du calendrier unifié

### 🐛 Corrigé

- Tâches non affichées après changement de vue
- Filtres qui ne se réinitialisaient pas

---

## [1.3.0] — 2026-01-15

### 💰 Ajout du module Recettes

### ✨ Ajouté

- **Module Recettes** (fiches cuisine)
- **Ingrédients** dynamiques
- **Étapes** de préparation dynamiques
- **Coût de revient** calculé
- **Impression PDF** des recettes

### 🐛 Corrigé

- Sauvegarde des listes dynamiques
- Affichage des ingrédients dans les modales

---

## [1.2.0] — 2025-12-20

### 📄 Ajout des devis et factures

### ✨ Ajouté

- **Module Devis** (création, envoi, suivi)
- **Module Factures** (émission, encaissement)
- **Conversion** devis → facture en 1 clic
- **Lignes de prestations** dynamiques
- **Calculs** TVA, remise, acompte

### 🐛 Corrigé

- Bug d'arrondi sur les montants
- Recalcul du total après modification

---

## [1.1.0] — 2025-11-10

### 👥 Ajout des commandes

### ✨ Ajouté

- **Module Commandes** avec prestations
- **Lignes dynamiques** (prestations, ressources)
- **Acompte** et reste à payer
- **Export Excel**

### 🐛 Corrigé

- Perte de données en cas de refresh
- Bug de sauvegarde des ressources

---

## [1.0.0] — 2025-10-01

### 🎉 Version initiale

### ✨ Ajouté

- **Authentification** (Supabase)
- **Module Clients** (CRUD basique)
- **Dashboard** simple
- **Page login** avec animations
- **Thème sombre** par défaut

### 🏗️ Infrastructure

- **Supabase** comme backend (PostgreSQL + Auth)
- **HTML/CSS/JS vanilla** (pas de framework)
- **Déploiement** sur Render

---

## 🔗 Liens utiles

- **Site en production** : [https://rasoa-events.onrender.com](https://rasoa-events.onrender.com)
- **Repo GitHub** : [https://github.com/TON-USER/rasoa-events](https://github.com/TON-USER/rasoa-events)
- **Dashboard Supabase** : [https://supabase.com/dashboard](https://supabase.com/dashboard)
- **Render Dashboard** : [https://dashboard.render.com](https://dashboard.render.com)

---

## 📞 Contact

**Auteur** : Randrianantoandro Maherisoa
**Email** : zrandrianantoandro427@gmail.com
**Téléphone** : +261 34 70 636 04
**Localisation** : Antananarivo, Madagascar 🇲🇬

---

## 📝 Comment contribuer

1. **Fork** le repo
2. **Créer une branche** : `git checkout -b feature/ma-fonctionnalite`
3. **Commit** : `git commit -m "feat: ajout de ma fonctionnalité"`
4. **Push** : `git push origin feature/ma-fonctionnalite`
5. **Créer une Pull Request**

### Convention de commit

```
feat: nouvelle fonctionnalité
fix: correction de bug
docs: documentation uniquement
style: formatage, point-virgule manquant
refactor: refactorisation du code
perf: amélioration de performance
test: ajout de tests
chore: maintenance (build, deps, etc.)
```

---

**© 2026 · Rasoa Events · Made with ♥ in Madagascar 🇲🇬**
