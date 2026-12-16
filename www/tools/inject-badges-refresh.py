#!/usr/bin/env python3
# ============================================================
# RASOA EVENTS — Injection Badges.refresh() dans les CRUD
# Fichier : tools/inject-badges-refresh.py
# Version : 1.0
# ============================================================
import re
from pathlib import Path

# ---------- CONFIG ----------
ROOT = Path('.')

# Fichiers à traiter
TARGET_FILES = [
    'js/page-clients.js',
    'js/page-commandes.js',
    'js/page-devis.js',
    'js/page-factures.js',
    'js/page-recettes.js',
    'js/page-fournisseurs.js',
    'js/page-employes.js',
    'js/page-finance.js',
    'js/page-planning.js',
    'js/page-utilisateurs.js',
]

# Motif à insérer
REFRESH_CALL = "if (window.Badges) window.Badges.refresh();"

# Commentaire à ajouter AVANT (pour traçabilité)
REFRESH_COMMENT = "// 🔄 Refresh badges"

# Signatures qui déclenchent l'ajout (fonctions CRUD)
# On cherche ces patterns pour savoir où insérer APRÈS une action réussie
TRIGGER_PATTERNS = [
    # Après un showToast de succès
    r"(showToast\('(?:✅\s*)?(?:Client|Commande|Devis|Facture|Recette|Fournisseur|Employe|Transaction|Tâche|Tache|Utilisateur)[^']*'\))",
    r"(showToast\(\"(?:✅\s*)?(?:Client|Commande|Devis|Facture|Recette|Fournisseur|Employe|Transaction|Tâche|Tache|Utilisateur)[^\"]*\"\))",
]

# ============================================================
# FONCTION PRINCIPALE DE TRAITEMENT
# ============================================================
def process_file(path: Path):
    if not path.exists():
        print(f'⏭️  {path.name} : fichier absent, skip')
        return False

    content = path.read_text(encoding='utf-8')
    original = content

    # Skip si déjà traité
    if REFRESH_COMMENT in content:
        print(f'✅ {path.name} : déjà traité, skip')
        return False

    # ============ STRATÉGIE ============
    # On injecte après chaque `showToast('...créé/modifié/supprimé...')` qui est
    # immédiatement suivi d'un `await reload*()` ou `closeModal(...)`

    # Cas 1 : Après un showToast de succès, s'il n'y a PAS déjà Badges.refresh
    # On cherche toutes les occurrences de showToast de succès

    insertions = 0

    def replacer(match):
        nonlocal insertions
        line = match.group(0)

        # Vérifie qu'on n'est pas déjà suivi de Badges.refresh
        end_pos = match.end()
        next_chunk = content[end_pos:end_pos + 200]
        if 'Badges.refresh' in next_chunk:
            return line

        insertions += 1
        return line + f'\n            {REFRESH_COMMENT}\n            {REFRESH_CALL}'

    # Applique sur les patterns
    for pattern in TRIGGER_PATTERNS:
        content = re.sub(pattern, replacer, content)

    # ============ FALLBACK ============
    # Si aucune insertion n'a été faite mais que le fichier contient des fonctions CRUD,
    # on cherche manuellement des hooks classiques (reload*, closeModal après save)

    if insertions == 0:
        # Insertion générique après chaque "await reload*()" dans les save*
        content = re.sub(
            r'(await\s+reload\w+\(\);)',
            lambda m: m.group(0) + f'\n    {REFRESH_COMMENT}\n    {REFRESH_CALL}',
            content,
            count=20  # limite raisonnable
        )
        insertions = content.count(REFRESH_CALL) - original.count(REFRESH_CALL)

    if content != original:
        path.write_text(content, encoding='utf-8')
        print(f'✏️  {path.name} : {insertions} insertion(s)')
        return True
    else:
        print(f'⚠️  {path.name} : aucune modification (patterns non trouvés)')
        return False


# ============================================================
# MAIN
# ============================================================
def main():
    print(f'🚀 Injection Badges.refresh() dans {len(TARGET_FILES)} fichiers\n')

    modified = 0
    for file_str in TARGET_FILES:
        path = ROOT / file_str
        if process_file(path):
            modified += 1

    print(f'\n🎉 Terminé : {modified} fichier(s) modifié(s)')


if __name__ == '__main__':
    main()
