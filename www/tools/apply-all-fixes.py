#!/usr/bin/env python3
# ============================================================
# RASOA EVENTS — Application des 4 missions (GitHub Actions)
# Fichier : tools/apply-all-fixes.py
# Version : 2.0 — Compatible GitHub Actions (pas d'arguments CLI)
# ============================================================

from pathlib import Path
from datetime import datetime
import sys
import shutil

# ============================================================
# CONFIG
# ============================================================
ROOT = Path('.')
CSS_DIR = ROOT / 'css'
JS_DIR = ROOT / 'js'
CHAT_DIR = JS_DIR / 'chat'
TOOLS_DIR = ROOT / 'tools'
ASSETS_DIR = TOOLS_DIR / '_assets'

HTML_SKIP = {'404.html', 'login.html', 'index.html'}

CSS_MARKER = '<link rel="stylesheet" href="./css/button-global-fix.css">'
JS_CHAT_MARKER = '<script src="./js/chat/chat-init.js"></script>'

# ============================================================
# RAPPORT
# ============================================================
REPORT = {'created': [], 'modified': [], 'skipped': [], 'errors': []}

# ============================================================
# HELPERS
# ============================================================
def log(msg, symbol='  '):
    print(f'{symbol} {msg}')

def success(msg): log(msg, '✅')
def info(msg):    log(msg, 'ℹ️ ')
def warn(msg):    log(msg, '⚠️ ')
def error(msg):   log(msg, '❌')

def write_file(path: Path, content: str):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(content, encoding='utf-8')
    success(f'Créé : {path}')
    REPORT['created'].append(str(path))

def patch_file(path: Path, patches: list):
    if not path.exists():
        warn(f'Absent : {path}')
        REPORT['skipped'].append(str(path))
        return False

    content = path.read_text(encoding='utf-8')
    original = content
    applied = 0

    for old, new in patches:
        if old in content:
            content = content.replace(old, new, 1)
            applied += 1

    if content != original:
        path.write_text(content, encoding='utf-8')
        success(f'Patché : {path} ({applied} changement{"s" if applied > 1 else ""})')
        REPORT['modified'].append(str(path))
        return True
    else:
        info(f'Aucun changement : {path.name}')
        REPORT['skipped'].append(str(path))
        return False

def load_asset(name):
    p = ASSETS_DIR / name
    if p.exists():
        return p.read_text(encoding='utf-8')
    error(f'Asset manquant : {name}')
    return None


# ============================================================
# MISSION 3 : PERMISSIONS
# ============================================================
def mission_3_permissions():
    print('\n' + '=' * 60)
    print('MISSION 3.1 — Restructuration permissions.js')
    print('=' * 60)

    path = JS_DIR / 'permissions.js'

    patches = [
        # ADMIN pages
        (
            "pages: ['dashboard','clients','commandes','devis','factures','recettes',\n"
            "                'planning','calendrier','finance','utilisateurs','employes',\n"
            "                'fournisseurs','parametres','profil','aujourdhui','chat'],",
            "pages: ['dashboard','clients','commandes','devis','factures','recettes',\n"
            "                'planning','finance','utilisateurs','employes',\n"
            "                'fournisseurs','parametres','profil','aujourdhui','chat',\n"
            "                'calendrier'],"
        ),
        # ADMIN options
        (
            "        options: {\n"
            "            utilisateurs: 'full',\n"
            "            parametres:   'full',\n"
            "            profil:       'full'\n"
            "        },",
            "        options: {\n"
            "            utilisateurs:  'full',\n"
            "            parametres:    'full',\n"
            "            calendrier:    'full',\n"
            "            fournisseurs:  'full',\n"
            "            profil:        'full'\n"
            "        },"
        ),
        # MANAGER pages
        (
            "pages: ['dashboard','clients','commandes','devis','factures','recettes',\n"
            "                'planning','calendrier','finance','employes','fournisseurs',\n"
            "                'parametres','profil','aujourdhui','chat'],",
            "pages: ['dashboard','clients','commandes','devis','factures','recettes',\n"
            "                'planning','finance','employes',\n"
            "                'parametres','profil','aujourdhui','chat',\n"
            "                'calendrier','fournisseurs'],"
        ),
        # MANAGER options
        (
            "        options: {\n"
            "            utilisateurs: 'none',\n"
            "            parametres:   'full',\n"
            "            profil:       'full'\n"
            "        },",
            "        options: {\n"
            "            utilisateurs:  'none',\n"
            "            parametres:    'full',\n"
            "            calendrier:    'full',\n"
            "            fournisseurs:  'read',\n"
            "            profil:        'full'\n"
            "        },"
        ),
        # EMPLOYE pages
        (
            "pages: ['dashboard','commandes','recettes','planning','calendrier',\n"
            "                'profil','aujourdhui','chat'],",
            "pages: ['dashboard','commandes','recettes','planning',\n"
            "                'profil','aujourdhui','chat',\n"
            "                'calendrier'],"
        ),
        # EMPLOYE options
        (
            "        options: {\n"
            "            utilisateurs: 'none',\n"
            "            parametres:   'none',\n"
            "            profil:       'full'\n"
            "        },",
            "        options: {\n"
            "            utilisateurs:  'none',\n"
            "            parametres:    'none',\n"
            "            calendrier:    'read',\n"
            "            fournisseurs:  'none',\n"
            "            profil:        'full'\n"
            "        },"
        ),
        # MODULE_META
        (
            "const MODULE_META = {\n"
            "    dashboard:    { icon: 'bi-speedometer2',           label: 'Tableau de bord',  labelStaff: 'Mon espace' },\n"
            "    clients:      { icon: 'bi-people',                 label: 'Clients' },\n"
            "    commandes:    { icon: 'bi-folder',                 label: 'Commandes' },\n"
            "    devis:        { icon: 'bi-file-earmark-richtext',  label: 'Devis' },\n"
            "    factures:     { icon: 'bi-receipt',                label: 'Factures' },\n"
            "    recettes:     { icon: 'bi-journal-bookmark',       label: 'Recettes' },\n"
            "    planning:     { icon: 'bi-calendar2-week',         label: 'Planning' },\n"
            "    calendrier:   { icon: 'bi-calendar3',              label: 'Calendrier' },\n"
            "    finance:      { icon: 'bi-graph-up-arrow',         label: 'Finance' },\n"
            "    employes:     { icon: 'bi-person-badge-fill',      label: 'Employés' },\n"
            "    fournisseurs: { icon: 'bi-truck',                  label: 'Fournisseurs' }\n"
            "};",
            "const MODULE_META = {\n"
            "    dashboard:    { icon: 'bi-speedometer2',           label: 'Tableau de bord',  labelStaff: 'Mon espace' },\n"
            "    clients:      { icon: 'bi-people',                 label: 'Clients' },\n"
            "    commandes:    { icon: 'bi-folder',                 label: 'Commandes' },\n"
            "    devis:        { icon: 'bi-file-earmark-richtext',  label: 'Devis' },\n"
            "    factures:     { icon: 'bi-receipt',                label: 'Factures' },\n"
            "    recettes:     { icon: 'bi-journal-bookmark',       label: 'Recettes' },\n"
            "    planning:     { icon: 'bi-calendar2-week',         label: 'Planning' },\n"
            "    finance:      { icon: 'bi-graph-up-arrow',         label: 'Finance' },\n"
            "    employes:     { icon: 'bi-person-badge-fill',      label: 'Employés' }\n"
            "};"
        ),
        # OPTION_META
        (
            "const OPTION_META = {\n"
            "    utilisateurs: { icon: 'bi-people-fill',    label: 'Utilisateurs' },\n"
            "    parametres:   { icon: 'bi-gear-fill',      label: 'Paramètres' },\n"
            "    profil:       { icon: 'bi-person-circle',  label: 'Mon Profil' }\n"
            "};",
            "const OPTION_META = {\n"
            "    calendrier:   { icon: 'bi-calendar3',      label: 'Calendrier' },\n"
            "    fournisseurs: { icon: 'bi-truck',          label: 'Fournisseurs' },\n"
            "    utilisateurs: { icon: 'bi-people-fill',    label: 'Utilisateurs' },\n"
            "    parametres:   { icon: 'bi-gear-fill',      label: 'Paramètres' },\n"
            "    profil:       { icon: 'bi-person-circle',  label: 'Mon Profil' }\n"
            "};"
        ),
    ]

    patch_file(path, patches)


# ============================================================
# MISSION 3 : HUB.HTML
# ============================================================
def mission_3_hub():
    print('\n' + '=' * 60)
    print('MISSION 3.2 — hub.html (déplacer Calendrier + Fournisseurs)')
    print('=' * 60)

    path = ROOT / 'hub.html'
    if not path.exists():
        warn(f'Absent : {path}')
        return

    content = path.read_text(encoding='utf-8')
    original = content

    # Retirer carte Calendrier
    card_cal = """      <a href="/calendrier" class="hub-card" data-accent="orange" data-page="calendrier" data-keywords="calendrier événements dates">
        <div class="hub-card-glow"></div>
        <div class="hub-card-icon"><i class="bi bi-calendar3"></i></div>
        <div class="hub-card-body">
          <h3 class="hub-card-title">Calendrier</h3>
          <p class="hub-card-desc">Vue mensuelle</p>
        </div>
        <span class="hub-card-arrow"><i class="bi bi-arrow-right"></i></span>
      </a>

"""
    content = content.replace(card_cal, '', 1)

    # Retirer carte Fournisseurs
    card_fourn = """      <a href="/fournisseurs" class="hub-card" data-accent="red" data-page="fournisseurs" data-keywords="fournisseurs partenaires accès">
        <div class="hub-card-glow"></div>
        <div class="hub-card-icon"><i class="bi bi-truck"></i></div>
        <div class="hub-card-body">
          <h3 class="hub-card-title">Fournisseurs</h3>
          <p class="hub-card-desc">Partenaires & accès</p>
        </div>
        <span class="hub-badge-count" data-stat="fournisseurs" hidden>0</span>
        <span class="hub-card-arrow"><i class="bi bi-arrow-right"></i></span>
      </a>

"""
    content = content.replace(card_fourn, '', 1)

    # Ajouter dans options
    new_opts = """        <a href="/calendrier" class="hub-option-card only-staff" data-page="calendrier">
          <div class="hub-option-icon"><i class="bi bi-calendar3"></i></div>
          <div class="hub-option-body">
            <h4 class="hub-option-title">Calendrier</h4>
            <p class="hub-option-desc">Vue unifiée des événements</p>
          </div>
          <span class="hub-option-arrow"><i class="bi bi-arrow-right"></i></span>
        </a>

        <a href="/fournisseurs" class="hub-option-card only-admin-manager" data-page="fournisseurs">
          <div class="hub-option-icon"><i class="bi bi-truck"></i></div>
          <div class="hub-option-body">
            <h4 class="hub-option-title">Fournisseurs</h4>
            <p class="hub-option-desc">Partenaires & accès</p>
          </div>
          <span class="hub-option-arrow"><i class="bi bi-arrow-right"></i></span>
        </a>

        <a href="/utilisateurs" class="hub-option-card only-admin" data-page="utilisateurs">"""

    old_first_opt = '        <a href="/utilisateurs" class="hub-option-card only-admin" data-page="utilisateurs">'
    content = content.replace(old_first_opt, new_opts, 1)

    if content != original:
        path.write_text(content, encoding='utf-8')
        success(f'Patché : {path}')
        REPORT['modified'].append(str(path))
    else:
        warn('hub.html : aucun changement (vérifier manuellement)')
        REPORT['skipped'].append(str(path))


# ============================================================
# MISSION 1 + 2 + 4 : CRÉATION DES NOUVEAUX FICHIERS
# ============================================================
def create_new_files():
    print('\n' + '=' * 60)
    print('MISSIONS 1-2-4 — Création des 4 nouveaux fichiers')
    print('=' * 60)

    files = [
        (CSS_DIR / 'mobile-perfect.css', 'mobile-perfect.css'),
        (CSS_DIR / 'chat-v2.css', 'chat-v2.css'),
        (CHAT_DIR / 'chat-notifications.js', 'chat-notifications.js'),
        (CHAT_DIR / 'chat-shortcuts.js', 'chat-shortcuts.js'),
    ]

    for dest, asset_name in files:
        content = load_asset(asset_name)
        if content is None:
            REPORT['errors'].append(f'Asset manquant: {asset_name}')
            continue
        write_file(dest, content)


# ============================================================
# INJECTION CSS DANS LES HTML
# ============================================================
def inject_css_into_html():
    print('\n' + '=' * 60)
    print('INJECTION — mobile-perfect.css dans les HTML')
    print('=' * 60)

    html_files = sorted(ROOT.glob('*.html'))
    injected = 0

    for f in html_files:
        if f.name in HTML_SKIP:
            info(f'Skip : {f.name}')
            continue

        content = f.read_text(encoding='utf-8')

        if 'mobile-perfect.css' in content:
            info(f'Déjà injecté : {f.name}')
            continue

        if CSS_MARKER in content:
            inject_line = '<link rel="stylesheet" href="./css/mobile-perfect.css">\n    '
            content = content.replace(CSS_MARKER, inject_line + CSS_MARKER, 1)
            f.write_text(content, encoding='utf-8')
            success(f'Injecté : {f.name}')
            REPORT['modified'].append(str(f))
            injected += 1
        else:
            warn(f'Marqueur introuvable dans {f.name}')

    print(f'\n📊 {injected} fichier(s) HTML modifié(s)')


# ============================================================
# INJECTION CHAT CSS + JS
# ============================================================
def inject_chat_css_and_js():
    print('\n' + '=' * 60)
    print('INJECTION — chat-v2.css + JS dans chat.html')
    print('=' * 60)

    f = ROOT / 'chat.html'
    if not f.exists():
        warn('chat.html introuvable')
        return

    content = f.read_text(encoding='utf-8')
    original = content

    # CSS chat-v2.css
    if 'chat-v2.css' not in content:
        chat_css_marker = '<link rel="stylesheet" href="./css/chat.css">'
        if chat_css_marker in content:
            inject_css = (
                chat_css_marker
                + '\n    <link rel="stylesheet" href="./css/chat-premium.css">'
                + '\n    <link rel="stylesheet" href="./css/chat-v2.css">'
            )
            content = content.replace(chat_css_marker, inject_css, 1)
            info('CSS chat-v2.css injecté')

    # JS chat-shortcuts + chat-notifications
    if 'chat-shortcuts.js' not in content:
        inject_js = (
            '<script src="./js/chat/chat-shortcuts.js"></script>\n    '
            '<script src="./js/chat/chat-notifications.js"></script>\n    '
            + JS_CHAT_MARKER
        )
        content = content.replace(JS_CHAT_MARKER, inject_js, 1)
        info('JS chat-shortcuts + chat-notifications injectés')

    if content != original:
        f.write_text(content, encoding='utf-8')
        success(f'Patché : {f}')
        REPORT['modified'].append(str(f))


# ============================================================
# RAPPORT FINAL
# ============================================================
def print_report():
    print('\n' + '=' * 60)
    print('RÉCAPITULATIF FINAL')
    print('=' * 60)
    print(f'📄 Fichiers créés     : {len(REPORT["created"])}')
    print(f'✏️  Fichiers modifiés : {len(REPORT["modified"])}')
    print(f'⏭️  Fichiers skippés  : {len(REPORT["skipped"])}')
    print(f'❌ Erreurs            : {len(REPORT["errors"])}')

    if REPORT['errors']:
        print('\n❌ ERREURS :')
        for e in REPORT['errors']:
            print(f'   ! {e}')
        return 1

    return 0


# ============================================================
# MAIN
# ============================================================
def main():
    print('╔' + '═' * 58 + '╗')
    print('║' + ' ' * 10 + '🚀 RASOA EVENTS — APPLY ALL FIXES' + ' ' * 13 + '║')
    print('║' + ' ' * 15 + 'GitHub Actions Edition' + ' ' * 21 + '║')
    print('╚' + '═' * 58 + '╝')

    try:
        mission_3_permissions()
        mission_3_hub()
        create_new_files()
        inject_css_into_html()
        inject_chat_css_and_js()
        return print_report()
    except Exception as e:
        error(f'Exception : {e}')
        import traceback
        traceback.print_exc()
        return 1


if __name__ == '__main__':
    sys.exit(main())
