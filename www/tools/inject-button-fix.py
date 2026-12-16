#!/usr/bin/env python3
from pathlib import Path
import sys

ROOT = Path('.')
SKIP = {'login.html', 'client-acces.html', 'fournisseur-acces.html', '404.html', 'index.html'}

MARKER = '<link rel="stylesheet" href="./css/modal-unified.css">'
INJECT = '<link rel="stylesheet" href="./css/button-global-fix.css">'
CHECK = './css/button-global-fix.css'

def process(path):
    if path.name in SKIP:
        print(f'⏭️  Skip {path.name}')
        return False
    content = path.read_text(encoding='utf-8')
    if CHECK in content:
        print(f'✅ {path.name} : déjà présent')
        return False
    if MARKER not in content:
        print(f'⚠️  {path.name} : marqueur modal-unified.css introuvable')
        return False
    content = content.replace(MARKER, MARKER + '\n    ' + INJECT, 1)
    path.write_text(content, encoding='utf-8')
    print(f'✏️  {path.name} : button-global-fix.css ajouté')
    return True

def main():
    print('🚀 Injection button-global-fix.css\n')
    files = sorted(ROOT.glob('*.html'))
    print(f'📄 {len(files)} fichiers HTML\n')
    modified = sum(1 for f in files if process(f))
    print(f'\n🎉 Terminé : {modified} fichier(s) modifié(s)')
    return 0

if __name__ == '__main__':
    sys.exit(main())
