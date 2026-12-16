#!/usr/bin/env python3
# ============================================================
# RASOA EVENTS — Injection modal-fix.css dans tous les HTML
# Fichier : tools/inject-modal-fix.py
# ============================================================
from pathlib import Path
import sys

ROOT = Path('.')

# Pages publiques — pas d'injection
SKIP = {
    'login.html',
    'client-acces.html',
    'fournisseur-acces.html',
    '404.html',
    'index.html'
}

# On insère APRÈS cette ligne
MARKER = '<link rel="stylesheet" href="./css/theme-fix.css">'

# Ce qu'on injecte
INJECT = '<link rel="stylesheet" href="./css/modal-fix.css">'

# Anti-doublon
CHECK = './css/modal-fix.css'


def process(path: Path) -> bool:
    if path.name in SKIP:
        print(f'⏭️  Skip {path.name}')
        return False

    content = path.read_text(encoding='utf-8')

    if CHECK in content:
        print(f'✅ {path.name} : déjà présent')
        return False

    if MARKER not in content:
        print(f'⚠️  {path.name} : marqueur theme-fix.css introuvable')
        return False

    content = content.replace(MARKER, MARKER + '\n    ' + INJECT, 1)
    path.write_text(content, encoding='utf-8')
    print(f'✏️  {path.name} : modal-fix.css ajouté')
    return True


def main() -> int:
    print('🚀 Injection de modal-fix.css\n')

    files = sorted(ROOT.glob('*.html'))
    if not files:
        print('❌ Aucun fichier HTML trouvé')
        return 1

    print(f'📄 {len(files)} fichiers HTML trouvés\n')

    modified = sum(1 for f in files if process(f))

    print(f'\n🎉 Terminé : {modified} fichier(s) modifié(s)')
    return 0


if __name__ == '__main__':
    sys.exit(main())
