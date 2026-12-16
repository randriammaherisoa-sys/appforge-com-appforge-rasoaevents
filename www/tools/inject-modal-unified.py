#!/usr/bin/env python3
from pathlib import Path
import sys

ROOT = Path('.')
SKIP = {'login.html', 'client-acces.html', 'fournisseur-acces.html', '404.html', 'index.html'}

# On retire l'ancien et on met le nouveau
OLD_CSS = '<link rel="stylesheet" href="./css/modal-uniform.css">'
NEW_CSS = '<link rel="stylesheet" href="./css/modal-unified.css">'
CHECK   = './css/modal-unified.css'
MARKER  = '<link rel="stylesheet" href="./css/theme-fix.css">'

def process(path):
    if path.name in SKIP:
        print(f'⏭️  Skip {path.name}')
        return False

    content = path.read_text(encoding='utf-8')
    original = content

    # 1. Retirer l'ancien CSS s'il existe
    if OLD_CSS in content:
        content = content.replace(OLD_CSS + '\n    ', '')
        content = content.replace(OLD_CSS + '\n', '')
        content = content.replace(OLD_CSS, '')
        print(f'🗑️  {path.name} : ancien CSS retiré')

    # 2. Ajouter le nouveau si pas déjà présent
    if CHECK not in content:
        if MARKER in content:
            content = content.replace(MARKER, MARKER + '\n    ' + NEW_CSS, 1)
            print(f'✏️  {path.name} : nouveau CSS ajouté')
        else:
            print(f'⚠️  {path.name} : marqueur introuvable')
            return False
    else:
        print(f'✅ {path.name} : déjà à jour')
        return False

    if content != original:
        path.write_text(content, encoding='utf-8')
        return True
    return False

def main():
    print('🚀 Injection modal-unified.css\n')
    files = sorted(ROOT.glob('*.html'))
    print(f'📄 {len(files)} fichiers HTML\n')
    modified = sum(1 for f in files if process(f))
    print(f'\n🎉 Terminé : {modified} fichier(s) modifié(s)')
    return 0

if __name__ == '__main__':
    sys.exit(main())
