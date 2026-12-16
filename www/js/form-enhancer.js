// ============================================================
// RASOA EVENTS — Form Enhancer V4
// Fichier : js/form-enhancer.js
// Objectif : Layout STACKED partout (desktop + mobile)
// Chaque champ = 1 ligne avec label au-dessus
// ============================================================
(function () {
    'use strict';

    const FIELD_LABELS = {
        // Prestations
        'ligne-designation': 'Désignation',
        'ligne-quantite':    'Quantité',
        'ligne-prix':        'Prix unitaire',
        'ligne-total':       'Total',
        // Ressources
        'ressource-nom':       'Nom',
        'ressource-type':      'Type',
        'ressource-quantite':  'Quantité',
        'ressource-unite':     'Unité',
        'ressource-cout':      'Coût unitaire'
    };

    function forceInline(el, prop, value) {
        if (!el) return;
        el.style.setProperty(prop, value, 'important');
    }

    // ============================================================
    // STYLE COMMUN — Ligne empilée
    // ============================================================
    function styleStackedRow(row, accent) {
        if (!row) return;

        // Conteneur : flex column, tout empilé
        forceInline(row, 'display', 'flex');
        forceInline(row, 'flex-direction', 'column');
        forceInline(row, 'gap', '6px');
        forceInline(row, 'padding', '16px');
        forceInline(row, 'margin-bottom', '12px');
        forceInline(row, 'width', '100%');
        forceInline(row, 'box-sizing', 'border-box');
        forceInline(row, 'min-height', 'auto');
        forceInline(row, 'height', 'auto');
        forceInline(row, 'border', '1px solid rgba(' + accent + ', 0.18)');
        forceInline(row, 'border-radius', '12px');
        forceInline(row, 'background', 'rgba(' + accent + ', 0.04)');

        // Reset grid
        forceInline(row, 'grid-template-columns', 'none');
        forceInline(row, 'grid-template-areas', 'none');

        // Inputs : pleine largeur, hauteur fixe
        row.querySelectorAll('input, select, textarea').forEach(function (input) {
            forceInline(input, 'width', '100%');
            forceInline(input, 'max-width', '100%');
            forceInline(input, 'min-width', '0');
            forceInline(input, 'min-height', '44px');
            forceInline(input, 'height', '44px');
            forceInline(input, 'padding', '10px 14px');
            forceInline(input, 'font-size', '14px');
            forceInline(input, 'font-weight', '600');
            forceInline(input, 'box-sizing', 'border-box');
            forceInline(input, 'border-radius', '10px');
            forceInline(input, 'margin', '0');
            forceInline(input, 'grid-area', 'auto');
        });

        // Bouton supprimer : pleine largeur en bas
        const removeBtn = row.querySelector('.btn-remove-ligne, .btn-remove');
        if (removeBtn) {
            forceInline(removeBtn, 'width', '100%');
            forceInline(removeBtn, 'min-height', '42px');
            forceInline(removeBtn, 'height', '42px');
            forceInline(removeBtn, 'margin-top', '4px');
            forceInline(removeBtn, 'background', 'rgba(239, 68, 68, 0.10)');
            forceInline(removeBtn, 'color', '#ef4444');
            forceInline(removeBtn, 'border', '1.5px solid rgba(239, 68, 68, 0.3)');
            forceInline(removeBtn, 'border-radius', '10px');
            forceInline(removeBtn, 'font-weight', '700');
            forceInline(removeBtn, 'font-size', '13px');
            forceInline(removeBtn, 'display', 'flex');
            forceInline(removeBtn, 'align-items', 'center');
            forceInline(removeBtn, 'justify-content', 'center');
            forceInline(removeBtn, 'cursor', 'pointer');
            forceInline(removeBtn, 'grid-area', 'auto');
        }
    }

    // ============================================================
    // AJOUT DES LABELS (toujours visibles, desktop + mobile)
    // ============================================================
    function addLabelsToRow(row) {
        if (!row) return;

        Object.keys(FIELD_LABELS).forEach(function (className) {
            var input = row.querySelector('.' + className);
            if (!input) return;

            var prev = input.previousElementSibling;
            if (prev && prev.classList && prev.classList.contains('field-inline-label')) return;

            var label = document.createElement('span');
            label.className = 'field-inline-label';
            label.textContent = FIELD_LABELS[className];

            forceInline(label, 'display', 'block');
            forceInline(label, 'font-size', '11px');
            forceInline(label, 'font-weight', '800');
            forceInline(label, 'text-transform', 'uppercase');
            forceInline(label, 'letter-spacing', '0.08em');
            forceInline(label, 'color', 'var(--text-dim, #6b7280)');
            forceInline(label, 'margin', '8px 0 0 0');
            forceInline(label, 'padding-left', '4px');
            forceInline(label, 'line-height', '1.2');

            // Le premier label n'a pas de marge en haut
            if (row.firstElementChild === input) {
                forceInline(label, 'margin-top', '0');
            }

            input.parentNode.insertBefore(label, input);
        });
    }

    // ============================================================
    // ENHANCER UNE LIGNE
    // ============================================================
    function enhanceRow(row) {
        if (!row) return;
        addLabelsToRow(row);

        if (row.classList.contains('ressource-row')) {
            styleStackedRow(row, '56, 189, 248'); // bleu
        } else if (row.classList.contains('ligne-row')) {
            styleStackedRow(row, '139, 92, 246'); // violet
        }
    }

    function enhanceAll() {
        document.querySelectorAll('.ligne-row').forEach(enhanceRow);
        document.querySelectorAll('.ressource-row').forEach(enhanceRow);
    }

    // ============================================================
    // OBSERVER
    // ============================================================
    function installObserver() {
        if (window.__formEnhancerObserver) return;
        window.__formEnhancerObserver = true;

        var observer = new MutationObserver(function (mutations) {
            mutations.forEach(function (m) {
                m.addedNodes.forEach(function (node) {
                    if (node.nodeType !== 1) return;
                    if (node.classList &&
                        (node.classList.contains('ligne-row') || node.classList.contains('ressource-row'))) {
                        enhanceRow(node);
                    }
                    if (node.querySelectorAll) {
                        node.querySelectorAll('.ligne-row, .ressource-row').forEach(enhanceRow);
                    }
                });
            });
        });

        observer.observe(document.body, { childList: true, subtree: true });
    }

    // ============================================================
    // INIT
    // ============================================================
    function init() {
        // Masquer les en-têtes de tableaux (devenus inutiles)
        var style = document.createElement('style');
        style.textContent = `
            .lignes-header,
            .ressource-header {
                display: none !important;
            }
            .field-inline-label {
                display: block !important;
            }
        `;
        document.head.appendChild(style);

        enhanceAll();
        installObserver();

        setTimeout(enhanceAll, 500);
        setTimeout(enhanceAll, 1500);

        console.log('[form-enhancer] ✅ Activé (V4 - stacked partout)');
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }

    window.FormEnhancer = {
        refresh: enhanceAll,
        enhanceRow: enhanceRow
    };
})();
