/* ============================================================
   RASOA EVENTS — UX INNOVATIONS
   Fichier : js/ux-innovations.js
   Version : 3.0 — Aides contextuelles par page
   ============================================================ */
(function () {
  'use strict';

  let focusModeActive = false;

  // ============================================================
  // AIDE CONTEXTUELLE PAR PAGE (contenu enrichi)
  // ============================================================
  const PAGE_HELP = {
    dashboard: {
      title: '📊 Tableau de bord',
      intro: 'Vue d\'ensemble de votre activité avec indicateurs clés et raccourcis.',
      sections: [
        { icon: '🎯', title: 'KPI cliquables', text: 'Cliquez sur n\'importe quel indicateur (CA, Commandes, Devis, Événements) pour ouvrir un panneau de détails complet avec graphiques et listes.' },
        { icon: '📈', title: 'Graphiques', text: 'Évolution du CA sur 6 mois et répartition des commandes par type. Idéal pour détecter les tendances.' },
        { icon: '💰', title: 'Dépenses & Bénéfices', text: 'Suivez votre marge réelle : Ventes − Dépenses (ressources, ingrédients, matériel). Les commandes à surveiller apparaissent en rouge.' },
        { icon: '⚡', title: 'Actions urgentes', text: 'Les commandes à moins de 7 jours apparaissent en haut avec un badge J-X.' },
      ],
      tips: [
        'Ctrl+K → recherche globale',
        'Ctrl+Shift+F → mode focus (cache le menu)'
      ]
    },
    aujourdhui: {
      title: '☀️ Aujourd\'hui',
      intro: 'Votre journée en un coup d\'œil : agenda, tâches, urgences.',
      sections: [
        { icon: '📅', title: 'Agenda du jour', text: 'Toutes les tâches et événements prévus aujourd\'hui, triés par heure.' },
        { icon: '🔥', title: 'Actions immédiates', text: 'Tâches en retard, devis à relancer, factures impayées — tout ce qui demande votre attention.' },
        { icon: '📊', title: 'Compteurs', text: 'Nombre de tâches et d\'événements de la journée affichés en haut.' },
      ],
      tips: ['Cochez une tâche depuis cette page directement']
    },
    clients: {
      title: '👥 Clients',
      intro: 'Gérez votre clientèle et générez des liens d\'accès sécurisés.',
      sections: [
        { icon: '➕', title: 'Ajouter un client', text: 'Cliquez sur "Nouveau" pour créer une fiche client avec nom, téléphone, ville, adresse et notes.' },
        { icon: '🔗', title: 'Lien client', text: 'Depuis la fiche d\'un client, générez un lien d\'accès unique. Le client pourra consulter ses commandes/devis/factures sans compte.' },
        { icon: '📊', title: 'CA par client', text: 'Le tableau affiche le nombre de commandes et le chiffre d\'affaires généré par chaque client.' },
        { icon: '🔍', title: 'Recherche', text: 'Recherchez par nom, téléphone, ville ou adresse. Utilisez la palette Ctrl+K pour une recherche globale.' },
      ],
      tips: [
        'Sélectionnez plusieurs clients pour les supprimer/exporter en une fois',
        'Cliquez sur une ligne pour voir la fiche détaillée'
      ]
    },
    commandes: {
      title: '📦 Commandes',
      intro: 'Suivez vos commandes événementielles avec prestations, ressources et acomptes.',
      sections: [
        { icon: '🎨', title: 'Types d\'événement', text: 'Mariage, anniversaire, baptême, séminaire, traiteur, candy bar… Chaque type a sa couleur pour un repérage rapide.' },
        { icon: '💰', title: 'Prestations & Montants', text: 'Ajoutez plusieurs lignes de prestations. Le total est calculé automatiquement.' },
        { icon: '📋', title: 'Ressources', text: 'Ajoutez le matériel et les ingrédients nécessaires. Le coût total impacte votre marge.' },
        { icon: '🔄', title: 'Workflow', text: 'Commande → Devis → Facture : convertissez en 1 clic depuis la fiche détaillée.' },
      ],
      tips: [
        'Filtrez par statut (En cours, Planifié, Terminé, Annulé)',
        'Le bouton "Liste de course PDF" liste toutes les ressources'
      ]
    },
    devis: {
      title: '📄 Devis',
      intro: 'Créez des devis professionnels avec conversion automatique.',
      sections: [
        { icon: '✨', title: 'Auto-remplissage intelligent', text: 'Sélectionnez un client → les commandes s\'affichent. Sélectionnez une commande → les prestations, l\'acompte et les notes sont remplis automatiquement.' },
        { icon: '📊', title: 'Statuts', text: 'Brouillon → Envoyé → Accepté → Refusé. Les devis acceptés peuvent être convertis en facture.' },
        { icon: '🖨️', title: 'PDF & signature', text: 'Générez le PDF du devis avec logo, prestations et zone de signature client.' },
        { icon: '💡', title: 'Astuce', text: 'Un devis ACCEPTÉ = 1 clic pour créer la facture correspondante.' },
      ],
      tips: [
        'Le taux d\'acceptation s\'affiche dans les KPI',
        'Utilisez les filtres par statut et par client'
      ]
    },
    factures: {
      title: '🧾 Factures',
      intro: 'Émettez vos factures et suivez les encaissements.',
      sections: [
        { icon: '💰', title: 'Statuts de paiement', text: 'En attente, Partiel, Payée, Impayée, Annulée. Les factures PAYÉES alimentent le CA encaissé.' },
        { icon: '🔄', title: 'Conversion Devis → Facture', text: 'Depuis un devis accepté, cliquez sur "Convertir en facture". Toutes les données sont recopiées automatiquement.' },
        { icon: '📅', title: 'Échéances', text: 'Définissez une date d\'échéance pour recevoir des alertes sur les factures impayées.' },
        { icon: '✓', title: 'Marquer payée', text: 'Bouton vert ✓ dans la colonne Actions pour marquer une facture comme réglée.' },
      ],
      tips: [
        'KPI en haut : Total facturé, Encaissé, En attente, Impayées',
        'Générez le PDF avec ou sans signature'
      ]
    },
    planning: {
      title: '📅 Planning',
      intro: 'Organisez toutes vos tâches en vues Semaine / Mois / Liste.',
      sections: [
        { icon: '📋', title: '3 vues', text: 'Semaine (grille), Mois (calendrier), Liste (par date). Choisissez selon le contexte.' },
        { icon: '🖱️', title: 'Drag & drop', text: 'Glissez une tâche d\'un jour à un autre pour la replanifier instantanément.' },
        { icon: '👥', title: 'Co-assignés', text: 'Assignez plusieurs employés à une même tâche. Utile pour les événements importants.' },
        { icon: '🎯', title: 'Priorités', text: 'Urgent / Haute / Normale / Basse. La barre de couleur à gauche indique la priorité.' },
      ],
      tips: [
        'Cliquez sur un KPI (Total/A faire/Terminées/En retard) pour filtrer',
        'FAB en bas à droite pour créer une tâche rapide'
      ]
    },
    calendrier: {
      title: '📅 Calendrier unifié',
      intro: 'Toutes vos échéances sur un seul calendrier.',
      sections: [
        { icon: '🎨', title: 'Types d\'événements', text: 'Commandes (violet), Tâches (cyan), Devis (orange), Factures (vert). Chaque type a sa couleur.' },
        { icon: '📆', title: 'Vue Mois ou Semaine', text: 'Basculez entre vue mensuelle complète ou vue semaine détaillée.' },
        { icon: '🔍', title: 'Filtres', text: 'Affichez uniquement un type d\'événement pour un focus maximal.' },
      ],
      tips: [
        'Cliquez sur un événement pour ouvrir la page correspondante',
        'Bouton "Aujourd\'hui" pour revenir à la date du jour'
      ]
    },
    finance: {
      title: '💰 Finance',
      intro: 'Suivez vos encaissements, décaissements et résultats nets.',
      sections: [
        { icon: '📥', title: 'Encaissements', text: 'Toutes les rentrées d\'argent : ventes, acomptes, soldes.' },
        { icon: '📤', title: 'Décaissements', text: 'Toutes les sorties : achats, salaires, loyers, ingrédients.' },
        { icon: '📊', title: 'Périodes', text: 'Mois, Trimestre, Année, personnalisée, ou tout l\'historique.' },
        { icon: '📈', title: 'Graphiques', text: 'Évolution mensuelle sur 12 mois + répartition par catégorie.' },
      ],
      tips: [
        'Export Excel avec tous les totaux',
        'Rapport PDF prêt à imprimer'
      ]
    },
    recettes: {
      title: '📖 Recettes',
      intro: 'Votre livre de recettes avec ingrédients et étapes.',
      sections: [
        { icon: '📝', title: 'Fiches complètes', text: 'Nom, catégorie, difficulté, temps, coût de revient, ingrédients et étapes.' },
        { icon: '🎨', title: '7 catégories', text: 'Entrée, Plat, Dessert, Pâtisserie, Boisson, Cocktail, Autre.' },
        { icon: '🖨️', title: 'Impression', text: 'Générez un PDF de la recette pour le chef ou l\'équipe cuisine.' },
      ],
      tips: ['Utilisez les ingrédients pour créer la liste de courses']
    },
    employes: {
      title: '👔 Employés',
      intro: 'Ressources humaines : contrats, salaires, CIN, CNAPS.',
      sections: [
        { icon: '📋', title: 'Fiches complètes', text: 'Nom, poste, contact urgence, adresse, CIN, CNAPS, banque, contrat, salaire.' },
        { icon: '💰', title: 'Masse salariale', text: 'Le KPI en haut affiche la masse salariale mensuelle totale.' },
        { icon: '📊', title: 'Statuts', text: 'Actif, En congé, Suspendu, Parti. Repérez d\'un coup d\'œil les absents.' },
      ],
      tips: [
        'Fiche PDF employé pour les dossiers RH',
        'Filtrez par poste et par statut'
      ]
    },
    fournisseurs: {
      title: '🚚 Fournisseurs',
      intro: 'Gérez vos partenaires externes et leurs accès sécurisés.',
      sections: [
        { icon: '🔗', title: 'Liens d\'accès', text: 'Chaque fournisseur a un lien unique. Envoyez-le par WhatsApp ou Email en 1 clic.' },
        { icon: '📱', title: 'Espace fournisseur', text: 'Le fournisseur voit uniquement ses missions assignées, sans accès au reste de l\'ERP.' },
        { icon: '⏳', title: 'Expiration', text: 'Définissez une date d\'expiration pour les liens. Désactivez manuellement à tout moment.' },
      ],
      tips: [
        'Boutons WhatsApp et Email dans la fiche détaillée',
        'Filtrez par type (traiteur, décorateur, DJ…)'
      ]
    },
    utilisateurs: {
      title: '👥 Utilisateurs',
      intro: 'Gérez les comptes internes de votre équipe.',
      sections: [
        { icon: '🎭', title: '4 rôles', text: 'ADMIN (tout), MANAGER (opérationnel), EMPLOYÉ (limité), FOURNISSEUR (accès externe uniquement).' },
        { icon: '🔐', title: 'Permissions', text: 'Chaque rôle a des droits spécifiques. Les modules s\'adaptent automatiquement.' },
        { icon: '✏️', title: 'Modification', text: 'Changez le nom, l\'email, le rôle ou le mot de passe à tout moment.' },
      ],
      tips: [
        'Cliquez sur un KPI (Admin/Manager/Employé) pour filtrer',
        'Vous ne pouvez pas supprimer votre propre compte'
      ]
    },
    parametres: {
      title: '⚙️ Paramètres',
      intro: 'Configuration complète de votre ERP.',
      sections: [
        { icon: '🏢', title: 'Identité', text: 'Nom, logo, slogan, coordonnées, mentions légales — apparaissent sur tous les PDF.' },
        { icon: '🎨', title: 'Apparence', text: 'Thème sombre/clair, couleurs, animations, densité.' },
        { icon: '🌍', title: 'Langue & Région', text: 'FR/EN/MG, devise (Ar), format de date, fuseau horaire.' },
        { icon: '💰', title: 'Finance', text: 'TVA par défaut, taux d\'acompte, conditions de paiement.' },
      ],
      tips: ['Sauvegardez section par section ou tout d\'un coup']
    },
    profil: {
      title: '👤 Mon Profil',
      intro: 'Gérez vos informations personnelles et préférences.',
      sections: [
        { icon: '🖼️', title: 'Avatar', text: 'Cliquez sur le bouton caméra pour changer votre photo. Crop intégré (drag, zoom, rotation).' },
        { icon: '🔐', title: 'Sécurité', text: 'Changez votre mot de passe. Un indicateur de force vous guide.' },
        { icon: '🎨', title: 'Préférences', text: 'Thème, densité, taille de police, langue — appliqués immédiatement.' },
        { icon: '📊', title: 'Activité', text: 'Historique de connexion et dernières actions enregistrées.' },
      ],
      tips: ['Les préférences sont sauvegardées côté serveur']
    },
    chat: {
      title: '💬 Messagerie',
      intro: 'Chat d\'équipe en temps réel avec salons et messages directs.',
      sections: [
        { icon: '💬', title: 'Salons', text: 'Général, Cuisine, Planning, Urgences, Direction. Chacun a ses membres.' },
        { icon: '🔒', title: 'Salons privés', text: 'Salon "Direction" réservé aux Admin et Manager.' },
        { icon: '👤', title: 'Messages directs', text: 'Cliquez sur le + en haut pour démarrer un DM avec n\'importe qui.' },
        { icon: '📎', title: 'Pièces jointes', text: 'Partagez images, PDF, documents. Glissez-déposez ou cliquez sur le trombone.' },
      ],
      tips: [
        'Alt+↑/↓ → changer de salon',
        'C → écrire · / → chercher · N → nouveau DM',
        '↑ (champ vide) → éditer dernier message'
      ]
    }
  };

  // ============================================================
  // MODE FOCUS
  // ============================================================
  function toggleFocusMode() {
    focusModeActive = !focusModeActive;
    const sidebar = document.getElementById('sidebar');
    const topbar = document.querySelector('.topbar');
    const body = document.body;

    if (focusModeActive) {
      body.classList.add('focus-mode');
      if (sidebar) sidebar.classList.add('focus-hidden');
      if (topbar) topbar.classList.add('focus-hidden');
      showToast('🎯 Mode Focus — Échap pour quitter', 'info');
    } else {
      body.classList.remove('focus-mode');
      if (sidebar) sidebar.classList.remove('focus-hidden');
      if (topbar) topbar.classList.remove('focus-hidden');
    }
  }

  // ============================================================
  // FAB adaptatif
  // ============================================================
  function isMobile() {
    return window.innerWidth <= 640;
  }

  function isChatPage() {
    return document.body.dataset.page === 'chat';
  }

  function initAdaptiveFab() {
    if (!isMobile()) return;
    if (isChatPage()) return;
    if (window.__fabInit) return;
    window.__fabInit = true;

    const page = document.body.dataset.page || '';

    document.querySelectorAll('.fab-main').forEach(el => el.remove());
    document.querySelectorAll('.fab-menu').forEach(el => el.remove());

    if (page === 'planning') return;

    const actions = getPageActions(page);
    if (actions.length === 0) return;

    const fabMain = document.createElement('button');
    fabMain.className = 'fab-main';
    fabMain.type = 'button';
    fabMain.innerHTML = '<i class="bi bi-plus-lg"></i>';
    fabMain.setAttribute('aria-label', 'Actions rapides');

    const fabMenu = document.createElement('div');
    fabMenu.className = 'fab-menu';

    actions.forEach(action => {
      const item = document.createElement('button');
      item.className = 'fab-menu__item';
      item.type = 'button';
      item.innerHTML = `<i class="bi ${action.icon}"></i><span>${action.label}</span>`;
      item.addEventListener('click', (e) => {
        e.preventDefault();
        fabMenu.classList.remove('open');
        fabMain.classList.remove('open');
        if (typeof action.onClick === 'function') action.onClick();
      });
      fabMenu.appendChild(item);
    });

    fabMain.addEventListener('click', (e) => {
      e.preventDefault();
      fabMenu.classList.toggle('open');
      fabMain.classList.toggle('open');
    });

    document.body.appendChild(fabMenu);
    document.body.appendChild(fabMain);
  }

  function getPageActions(page) {
    const actionsMap = {
      clients: [
        { icon: 'bi-person-plus', label: 'Nouveau client', onClick: () => window.openClientModal?.() },
        { icon: 'bi-search', label: 'Rechercher', onClick: () => document.getElementById('clientsSearch')?.focus() }
      ],
      commandes: [
        { icon: 'bi-folder-plus', label: 'Nouvelle commande', onClick: () => window.openCommandeModal?.() },
        { icon: 'bi-search', label: 'Rechercher', onClick: () => document.getElementById('commandesSearch')?.focus() }
      ],
      devis: [
        { icon: 'bi-file-earmark-plus', label: 'Nouveau devis', onClick: () => window.openDevisModal?.() }
      ],
      factures: [
        { icon: 'bi-receipt', label: 'Nouvelle facture', onClick: () => window.openFactureModal?.() }
      ],
      recettes: [
        { icon: 'bi-journal-plus', label: 'Nouvelle recette', onClick: () => window.openRecetteModal?.() }
      ],
      finance: [
        { icon: 'bi-cash-coin', label: 'Nouvelle transaction', onClick: () => window.openTransactionModal?.() }
      ]
    };
    return actionsMap[page] || [];
  }

  // ============================================================
  // ASSISTANT CONTEXTUEL — Aides spécifiques par page
  // ============================================================
  function initContextualAssistant() {
    if (isMobile()) return;
    if (isChatPage()) return;
    if (document.getElementById('rasoaAssistant')) return;
    if (window.__assistantInit) return;
    window.__assistantInit = true;

    const assistant = document.createElement('button');
    assistant.id = 'rasoaAssistant';
    assistant.className = 'contextual-assistant';
    assistant.type = 'button';
    assistant.innerHTML = '<i class="bi bi-question-lg"></i>';
    assistant.setAttribute('aria-label', 'Aide contextuelle');
    assistant.title = 'Aide sur cette page';

    assistant.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const page = document.body.dataset.page || 'dashboard';
      showAssistantPopup(page);
    });

    document.body.appendChild(assistant);
  }

  function showAssistantPopup(page) {
    // Supprimer l'ancien popup
    const old = document.getElementById('rasoaAssistantPopup');
    if (old) old.remove();

    const help = PAGE_HELP[page] || {
      title: '❓ Aide',
      intro: 'Naviguez dans les modules depuis la sidebar.',
      sections: [
        { icon: '💡', title: 'Astuce', text: 'Utilisez Ctrl+K pour la recherche globale.' }
      ],
      tips: ['Ctrl+K : recherche', 'Échap : fermer']
    };

    const popup = document.createElement('div');
    popup.id = 'rasoaAssistantPopup';
    popup.className = 'assistant-popup';
    popup.setAttribute('role', 'dialog');

    popup.innerHTML = `
      <div class="assistant-popup__header">
        <h4>${help.title}</h4>
        <button class="assistant-popup__close" type="button" aria-label="Fermer">
          <i class="bi bi-x-lg"></i>
        </button>
      </div>
      <div class="assistant-popup__body">
        <p style="color:var(--text-dim);margin-bottom:14px;">${help.intro}</p>

        ${help.sections && help.sections.length ? `
          <div class="assistant-popup__sections">
            ${help.sections.map(s => `
              <div class="assistant-help-section">
                <div class="ahs-icon">${s.icon}</div>
                <div class="ahs-content">
                  <div class="ahs-title">${s.title}</div>
                  <div class="ahs-text">${s.text}</div>
                </div>
              </div>
            `).join('')}
          </div>
        ` : ''}

        ${help.tips && help.tips.length ? `
          <div class="assistant-popup__tips">
            <strong>💡 Raccourcis</strong>
            <ul>${help.tips.map(t => `<li>${t}</li>`).join('')}</ul>
          </div>
        ` : ''}
      </div>
    `;

    document.body.appendChild(popup);

    popup.querySelector('.assistant-popup__close').addEventListener('click', () => popup.remove());

    // Fermer au clic extérieur
    setTimeout(() => {
      document.addEventListener('click', function onClickOut(e) {
        if (!popup.contains(e.target) && e.target.id !== 'rasoaAssistant') {
          popup.remove();
          document.removeEventListener('click', onClickOut);
        }
      });
    }, 50);
  }

  // ============================================================
  // RACCOURCIS CLAVIER
  // ============================================================
  function initKeyboardShortcuts() {
    if (window.__kbShortcuts) return;
    window.__kbShortcuts = true;

    document.addEventListener('keydown', (e) => {
      if (e.target.matches('input, textarea, select, [contenteditable]')) return;

      if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        toggleFocusMode();
      }

      if (e.key === 'Escape' && focusModeActive) toggleFocusMode();

      if (e.altKey && e.key.toLowerCase() === 'n') {
        e.preventDefault();
        const page = document.body.dataset.page;
        const actions = getPageActions(page);
        if (actions[0]?.onClick) actions[0].onClick();
      }

      if (e.altKey && /^[1-9]$/.test(e.key)) {
        e.preventDefault();
        const modules = ['dashboard','clients','commandes','devis','factures','recettes','planning','calendrier','finance'];
        const idx = parseInt(e.key) - 1;
        if (modules[idx]) window.location.href = '/' + modules[idx];
      }
    });
  }

  // ============================================================
  // INIT
  // ============================================================
  function init() {
    if (window.__uxInnovationsInit) return;
    window.__uxInnovationsInit = true;

    console.log('[ux] Initialisation UX Innovations');

    initKeyboardShortcuts();

    setTimeout(() => {
      try {
        initAdaptiveFab();
        initContextualAssistant();
        console.log('✅ UX Innovations chargées');
      } catch (e) {
        console.warn('[ux] Erreur init:', e);
      }
    }, 800);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => setTimeout(init, 400));
  } else {
    setTimeout(init, 400);
  }

  window.UXInnovations = {
    toggleFocusMode,
    getPageActions,
    showAssistantPopup
  };

  console.log('📦 ux-innovations.js chargé (v3.0 — aides contextuelles)');
})();
