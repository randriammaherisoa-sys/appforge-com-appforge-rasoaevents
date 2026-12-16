#!/usr/bin/env python3
# ============================================================
# RASOA EVENTS — Injection assets dans les HTML
# Fichier : tools/inject-assets.py
# Version : 2.0
# - AJOUTE inject-assets.js (après prefs.js)
# - AJOUTE sidebar-new.css (dans le head)
# - Ne retire plus rien
# ============================================================
import re
from pathlib import Path

# ---------- CONFIG ----------
ROOT = Path('.')
HTML_FILES_SKIP = {
    'login.html',
    'client-acces.html',
    'fournisseur-acces.html',
    '404.html'
}

# Marqueur JS (après celui-ci on insère inject-assets.js)
JS_MARKER = '<script src="./js/prefs.js"></script>'
JS_INJECT = '<script src="./js/inject-assets.js"></script>'

# Marqueur CSS (après celui-ci on insère sidebar-new.css)
CSS_MARKER = '<link rel="stylesheet" href="./css/notifications.css">'
CSS_INJECT = '<link rel="stylesheet" href="./css/sidebar-new.css">'

# Fallback CSS si notifications.css absent
CSS_MARKER_FALLBACK = '<link rel="stylesheet" href="./css/styles.css">'


# ---------- TRAITEMENT ----------
def process_file(path: Path):
    name = path.name

    if name in HTML_FILES_SKIP:
        print(f'⏭️  Skip {name} (page publique)')
        return

    content = path.read_text(encoding='utf-8')
    original = content

    # ============ 1. AJOUT CSS : sidebar-new.css ============
    if CSS_INJECT not in content:
        inserted = False

        # Tentative 1 : après notifications.css
        if CSS_MARKER in content:
            content = content.replace(
                CSS_MARKER,
                CSS_MARKER + '\n    ' + CSS_INJECT,
                1
            )
            inserted = True
            print(f'🎨 {name} : sidebar-new.css ajouté (après notifications.css)')

        # Tentative 2 : après styles.css
        elif CSS_MARKER_FALLBACK in content:
            content = content.replace(
                CSS_MARKER_FALLBACK,
                CSS_MARKER_FALLBACK + '\n    ' + CSS_INJECT,
                1
            )
            inserted = True
            print(f'🎨 {name} : sidebar-new.css ajouté (après styles.css)')

        if not inserted:
            print(f'⚠️  {name} : aucun marqueur CSS trouvé, skip CSS')
    else:
        print(f'✅ {name} : sidebar-new.css déjà présent')

    # ============ 2. AJOUT JS : inject-assets.js ============
    if JS_INJECT not in content:
        if JS_MARKER in content:
            content = content.replace(
                JS_MARKER,
                JS_MARKER + '\n    ' + JS_INJECT,
                1
            )
            print(f'📜 {name} : inject-assets.js ajouté')
        else:
            print(f'⚠️  {name} : marqueur JS introuvable, skip JS')
    else:
        print(f'✅ {name} : inject-assets.js déjà présent')

    # ---------- ÉCRITURE ----------
    if content != original:
        path.write_text(content, encoding='utf-8')
    else:
        print(f'ℹ️  {name} : aucune modif')


# ---------- MAIN ----------
def main():
    html_files = sorted(ROOT.glob('*.html'))
    print(f'📄 {len(html_files)} fichiers HTML trouvés\n')

    for f in html_files:
        process_file(f)

    print('\n🎉 Terminé')


if __name__ == '__main__':
    main()
