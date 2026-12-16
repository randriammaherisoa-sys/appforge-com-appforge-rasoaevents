#!/usr/bin/env python3
# ============================================================
# RASOA EVENTS — Application des 8 Sprints UX/UI
# Fichier : tools/apply-ux-sprint.py
# Version : 1.0
# ============================================================
import re
from pathlib import Path

# ============================================================
# CONFIG
# ============================================================
ROOT = Path('.')

# Pages où on n'injecte PAS
HTML_FILES_SKIP = {
    'login.html',
    'client-acces.html',
    'fournisseur-acces.html',
    '404.html'
}

# ============================================================
# CSS À AJOUTER (dans l'ordre, après notifications.css)
# ============================================================
CSS_MARKER = '<link rel="stylesheet" href="./css/notifications.css">'

CSS_INJECT = (
    '<link rel="stylesheet" href="./css/design-tokens.css">\n'
    '    <link rel="stylesheet" href="./css/animations.css">\n'
    '    <link rel="stylesheet" href="./css/navigation.css">\n'
    '    <link rel="stylesheet" href="./css/mobile.css">\n'
    '    <link rel="stylesheet" href="./css/accessibility.css">\n'
    '    <link rel="stylesheet" href="./css/premium.css">'
)

# Marqueurs de détection (pour éviter les doublons)
CSS_CHECK = './css/design-tokens.css'

# ============================================================
# JS À AJOUTER DANS inject-assets.js
# ============================================================
JS_FILE = Path('js/inject-assets.js')

JS_FIND = """    jsAssets: [
      './js/badges.js'
      // Modules offline — activés plus tard
      // './js/offline-db.js',
      // './js/offline-sync.js',
      // './js/offline-ui.js'
    ],"""

JS_REPLACE = """    jsAssets: [
      './js/badges.js',
      './js/search-advanced.js',
      './js/ux-innovations.js'
      // Modules offline — activés plus tard
      // './js/offline-db.js',
      // './js/offline-sync.js',
      // './js/offline-ui.js'
    ],"""


# ============================================================
# TRAITEMENT DES FICHIERS HTML
# ============================================================
def process_html(path: Path):
    name = path.name

    if name in HTML_FILES_SKIP:
        print(f'⏭️  Skip {name} (page publique)')
        return False

    content = path.read_text(encoding='utf-8')
    original = content

    # Éviter les doublons
    if CSS_CHECK in content:
        print(f'✅ {name} : CSS déjà présents')
        return False

    # Vérifier que le marqueur existe
    if CSS_MARKER not in content:
        print(f'⚠️  {name} : marqueur notifications.css introuvable')
        return False

    # Injecter après le marqueur
    content = content.replace(
        CSS_MARKER,
        CSS_MARKER + '\n    ' + CSS_INJECT,
        1
    )

    if content != original:
        path.write_text(content, encoding='utf-8')
        print(f'✏️  {name} : 6 CSS injectés')
        return True
    return False


# ============================================================
# TRAITEMENT DE inject-assets.js
# ============================================================
def process_inject_assets():
    if not JS_FILE.exists():
        print(f'⚠️  {JS_FILE} introuvable')
        return False

    content = JS_FILE.read_text(encoding='utf-8')
    original = content

    # Vérifier si déjà fait
    if "'./js/search-advanced.js'" in content:
        print(f'✅ inject-assets.js : JS déjà ajoutés')
        return False

    # Remplacer
    if JS_FIND in content:
        content = content.replace(JS_FIND, JS_REPLACE, 1)
    else:
        # Fallback : regex pour trouver le bloc jsAssets
        pattern = r"jsAssets:\s*\[\s*'\./js/badges\.js'\s*(?://[^\n]*\n\s*)*\]"
        replacement = JS_REPLACE
        content = re.sub(pattern, replacement, content, count=1)

    if content != original:
        JS_FILE.write_text(content, encoding='utf-8')
        print(f'✏️  inject-assets.js : 2 JS ajoutés')
        return True
    else:
        print(f'⚠️  inject-assets.js : pattern introuvable — modif manuelle requise')
        return False


# ============================================================
# MAIN
# ============================================================
def main():
    print('🚀 Application des 8 Sprints UX/UI\n')

    # 1. Traiter les HTML
    print('📄 Traitement des fichiers HTML...')
    html_files = sorted(ROOT.glob('*.html'))
    print(f'   {len(html_files)} fichiers trouvés\n')

    html_modified = 0
    for f in html_files:
        if process_html(f):
            html_modified += 1

    print(f'\n✅ {html_modified} fichier(s) HTML modifié(s)\n')

    # 2. Traiter inject-assets.js
    print('📜 Traitement de inject-assets.js...')
    js_modified = process_inject_assets()

    print(f'\n🎉 Terminé')
    print(f'   HTML : {html_modified} modifiés')
    print(f'   JS   : {"1 modifié" if js_modified else "0 modifié"}')


if __name__ == '__main__':
    main()
