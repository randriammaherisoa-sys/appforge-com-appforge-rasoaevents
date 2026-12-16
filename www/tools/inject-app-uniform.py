#!/usr/bin/env python3
# ============================================================
# RASOA EVENTS — Injection app-uniform.css
# Fichier : tools/inject-app-uniform.py
# ============================================================
from pathlib import Path

ROOT = Path('.')

SKIP = {
    'login.html',
    'client-acces.html',
    'fournisseur-acces.html',
    '404.html',
    'index.html'
}

MARKER = '<link rel="stylesheet" href="./css/theme-fix.css">'
INJECT = '<link rel="stylesheet" href="./css/app-uniform.css">'
CHECK  = './css/app-uniform.css'


def process(path):
    if path.name in SKIP:
        print(f'⏭️  Skip {path.name}')
        return False

    content = path.read_text(encoding='utf-8')

    if CHECK in content:
        print(f'✅ {path.name} : déjà présent')
        return False

    if MARKER not in content:
        print(f'⚠️  {path.name} : marqueur introuvable')
        return False

    content = content.replace(MARKER, MARKER + '\n    ' + INJECT, 1)
    path.write_text(content, encoding='utf-8')
    print(f'✏️  {path.name} : app-uniform.css ajouté')
    return True


def main():
    print('🚀 Injection app-uniform.css dans tous les HTML\n')

    files = sorted(ROOT.glob('*.html'))
    if not files:
        print('❌ Aucun fichier HTML trouvé')
        return

    print(f'📄 {len(files)} fichiers HTML trouvés\n')

    modified = sum(1 for f in files if process(f))

    print(f'\n🎉 Terminé : {modified} fichier(s) modifié(s)')


if __name__ == '__main__':
    main()