#!/usr/bin/env python3
# ============================================================
# RASOA EVENTS — Ajout de ux-innovations.css dans tous les HTML
# Fichier : tools/apply-ux-innovations-css.py
# Version : 1.0
# ============================================================
import re
from pathlib import Path

# ============================================================
# CONFIG
# ============================================================
ROOT = Path('.')

HTML_FILES_SKIP = {
    'login.html',
    'client-acces.html',
    'fournisseur-acces.html',
    '404.html'
}

# Marqueur : après ce lien on insère ux-innovations.css
CSS_MARKER = '<link rel="stylesheet" href="./css/premium.css">'

# Ligne à insérer
CSS_INJECT = '<link rel="stylesheet" href="./css/ux-innovations.css">'

# Détection anti-doublon
CSS_CHECK = './css/ux-innovations.css'


# ============================================================
# TRAITEMENT
# ============================================================
def process_html(path: Path):
    name = path.name

    if name in HTML_FILES_SKIP:
        print(f'⏭️  Skip {name} (page publique)')
        return False

    content = path.read_text(encoding='utf-8')
    original = content

    # Anti-doublon
    if CSS_CHECK in content:
        print(f'✅ {name} : déjà présent')
        return False

    # Vérifier le marqueur
    if CSS_MARKER not in content:
        print(f'⚠️  {name} : marqueur premium.css introuvable')
        return False

    # Insérer après
    content = content.replace(
        CSS_MARKER,
        CSS_MARKER + '\n    ' + CSS_INJECT,
        1
    )

    if content != original:
        path.write_text(content, encoding='utf-8')
        print(f'✏️  {name} : ux-innovations.css ajouté')
        return True
    return False


# ============================================================
# MAIN
# ============================================================
def main():
    print('🚀 Ajout de ux-innovations.css dans les HTML\n')

    html_files = sorted(ROOT.glob('*.html'))
    print(f'📄 {len(html_files)} fichiers HTML trouvés\n')

    modified = 0
    for f in html_files:
        if process_html(f):
            modified += 1

    print(f'\n🎉 Terminé : {modified} fichier(s) modifié(s)')


if __name__ == '__main__':
    main()
