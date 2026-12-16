// ============================================================
// RASOA EVENTS — Helpers PDF
// Fichier : js/pdf-helpers.js
// Version : 9.1 — Centrage avatar + badge
// ============================================================

function showPdfLoading(){
    const el = document.getElementById('pdfLoading');
    if(el) el.classList.add('show');
}
function hidePdfLoading(){
    const el = document.getElementById('pdfLoading');
    if(el) el.classList.remove('show');
}

function getDocSettings(){
    const s = window.APP_SETTINGS || {};
    const doc = s.documents || {};
    const id = s.identite || {};
    const fin = s.finance || {};
    return {
        afficherLogo: doc.afficherLogo !== false,
        afficherSignatures: doc.afficherSignatures !== false,
        afficherMentions: doc.afficherMentions !== false,
        enTetePersonnalise: doc.enTetePersonnalise || '',
        piedPagePersonnalise: doc.piedPagePersonnalise || 'Merci de votre confiance !',
        couleurDocuments: doc.couleurDocuments || '#C9A24F',
        policeDocuments: doc.policeDocuments || 'Montserrat'
    };
}

function buildDocumentHTML(docData){
    const e = getEntrepriseInfo();
    const ds = getDocSettings();

    const safeStr = (v, fb) => (v === null || v === undefined) ? (fb || '') : String(v);
    const safeNum = (v, fb) => { const n = parseFloat(v); return isNaN(n) || !isFinite(n) ? (fb || 0) : n; };
    const fmt = (n) => {
        const num = Math.round(safeNum(n));
        return String(num).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
    };

    const isFacture = docData.type === 'facture';
    const isDevis   = docData.type === 'devis';
    const isAcompte = docData.type === 'acompte';

    const accentColor = isFacture ? '#0a3a28' : isDevis ? '#1a1030' : '#4a3310';
    const accentText  = isFacture ? '#065f46' : isDevis ? '#7a5a1e' : '#5a3d08';
    const accentGold = ds.couleurDocuments;

    const clientNom      = safeStr(docData.clientNom, 'N/A');
    const clientInitials = clientNom !== 'N/A'
        ? clientNom.split(' ').map(w => w.charAt(0)).join('').substring(0, 2).toUpperCase()
        : 'N';
    const clientNotes = safeStr(docData.clientNotes, '');
    const periode     = safeStr(docData.periode || docData.dateEvent, '-');

    /* ---------- LIGNES DU TABLEAU ---------- */
    const lignes = Array.isArray(docData.lignes) ? docData.lignes : [];
    let lignesHTML = '';
    if (lignes.length > 0) {
        lignesHTML = lignes.map((l, i) =>
            '<tr style="background:' + (i % 2 ? '#fdfaf2' : '#ffffff') + ';">'
            + '<td style="padding:8px 12px;color:#1a0f2e;font-size:11px;font-weight:700;white-space:nowrap;vertical-align:middle;border-bottom:1px solid #f0e8db;line-height:1.4;">'
                + safeStr(l.designation, 'Prestation')
            + '</td>'
            + '<td style="padding:8px 12px;color:#1a0f2e;font-size:11px;font-weight:600;text-align:center;white-space:nowrap;vertical-align:middle;border-bottom:1px solid #f0e8db;line-height:1.4;">'
                + safeNum(l.quantite, 1)
            + '</td>'
            + '<td style="padding:8px 12px;color:#1a0f2e;font-size:11px;font-weight:600;text-align:right;white-space:nowrap;vertical-align:middle;border-bottom:1px solid #f0e8db;font-family:Anton,Impact,sans-serif;letter-spacing:0.5px;line-height:1.4;">'
                + fmt(l.prix_unitaire) + ' Ar'
            + '</td>'
            + '<td style="padding:8px 12px;color:#1a0f2e;font-size:11px;font-weight:600;text-align:right;white-space:nowrap;vertical-align:middle;border-bottom:1px solid #f0e8db;font-family:Anton,Impact,sans-serif;letter-spacing:0.5px;line-height:1.4;">'
                + fmt(l.total || (safeNum(l.quantite, 1) * safeNum(l.prix_unitaire))) + ' Ar'
            + '</td>'
            + '</tr>'
        ).join('');
    } else {
        lignesHTML = '<tr><td colspan="4" style="text-align:center;color:#8f8896;font-style:italic;padding:14px;line-height:1.4;">Aucune prestation renseignée</td></tr>';
    }

    /* ---------- NOTES CLIENT ---------- */
    const notesClientHTML = clientNotes
        ? '<div style="margin:0 0 3mm;padding:11px 14px;background:#fdf6e3;border-left:3px solid ' + accentGold + ';">'
            + '<div style="font-size:11px;font-weight:800;color:#7a5a1e;letter-spacing:1px;margin-bottom:6px;text-transform:uppercase;line-height:1.5;">Notes du client</div>'
            + '<div style="font-size:11px;color:#4a4354;line-height:1.55;white-space:pre-wrap;">' + clientNotes + '</div>'
        + '</div>'
        : '';

    /* ---------- BLOC FINANCIER ---------- */
    const blocFinanceHTML = (isDevis || isFacture)
        ? '<div style="margin:0 0 3mm;padding:13px 16px;background:#fdfbf7;border:1px solid rgba(201,162,79,0.35);">'
            + '<div style="display:flex;justify-content:space-between;align-items:center;padding-bottom:10px;border-bottom:1px solid rgba(201,162,79,0.45);gap:12px;">'
                + '<span style="font-size:10px;font-weight:800;color:#7a5a1e;letter-spacing:1.5px;text-transform:uppercase;line-height:1.5;">Condition de paiement</span>'
                + '<span style="font-size:11px;font-weight:800;color:' + accentText + ';white-space:nowrap;line-height:1.5;">' + safeStr(docData.deadline, '-') + '</span>'
            + '</div>'
            + '<div style="display:grid;grid-template-columns:1fr 1fr;gap:20px;margin-top:12px;">'
                + '<div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px;line-height:1.5;">'
                    + '<span style="font-size:11px;color:#4a4354;font-weight:600;line-height:1.5;">Total TTC</span>'
                    + '<span style="font-family:Anton,Impact,sans-serif;font-size:15px;color:#1a0f2e;letter-spacing:0.5px;white-space:nowrap;line-height:1.3;">' + fmt(docData.total) + ' Ar</span>'
                + '</div>'
                + '<div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px;line-height:1.5;">'
                    + '<span style="font-size:11px;color:#4a4354;font-weight:600;line-height:1.5;">Acompte</span>'
                    + '<span style="font-family:Anton,Impact,sans-serif;font-size:15px;color:' + accentText + ';letter-spacing:0.5px;white-space:nowrap;line-height:1.3;">' + fmt(docData.acompte) + ' Ar</span>'
                + '</div>'
            + '</div>'
            + '<div style="margin-top:12px;padding:12px 16px;display:flex;justify-content:space-between;align-items:center;background:#f3e5c0;border:1px solid rgba(201,162,79,0.55);">'
                + '<span style="font-size:12px;font-weight:800;color:#7a5a1e;text-transform:uppercase;line-height:1.4;letter-spacing:0.8px;">Reste à payer</span>'
                + '<span style="font-family:Anton,Impact,sans-serif;font-size:20px;color:#8a2424;letter-spacing:0.5px;white-space:nowrap;line-height:1.3;">' + fmt(docData.reste) + ' Ar</span>'
            + '</div>'
        + '</div>'
        : '';

    /* ---------- BLOC ACOMPTE ---------- */
    const pct = safeNum(docData.total) > 0
        ? Math.round(safeNum(docData.acompte) / safeNum(docData.total) * 100)
        : 0;
    const blocAcompteHTML = isAcompte
        ? '<div style="margin:0 0 3mm;background:#fdfbf7;border:1px solid rgba(201,162,79,0.65);">'
            + '<div style="display:grid;grid-template-columns:1fr 1fr;">'
                + '<div style="padding:16px 18px;text-align:center;background:#f3faf5;border-right:1px solid rgba(201,162,79,0.55);">'
                    + '<div style="font-size:11px;font-weight:800;color:#7a5a1e;letter-spacing:1.2px;margin-bottom:10px;text-transform:uppercase;line-height:1.5;">Montant reçu</div>'
                    + '<div style="font-family:Anton,Impact,sans-serif;font-size:24px;line-height:1.3;white-space:nowrap;color:#1a5a3a;padding-bottom:2px;">' + fmt(docData.acompte) + ' Ar</div>'
                    + '<div style="font-size:9.5px;color:#8f8896;margin-top:8px;letter-spacing:0.6px;text-transform:uppercase;font-weight:600;line-height:1.5;">Soit ' + pct + ' % du total</div>'
                + '</div>'
                + '<div style="padding:16px 18px;text-align:center;background:#fdf4f4;">'
                    + '<div style="font-size:11px;font-weight:800;color:#7a5a1e;letter-spacing:1.2px;margin-bottom:10px;text-transform:uppercase;line-height:1.5;">Reste à payer</div>'
                    + '<div style="font-family:Anton,Impact,sans-serif;font-size:24px;line-height:1.3;white-space:nowrap;color:#8a2424;padding-bottom:2px;">' + fmt(docData.reste) + ' Ar</div>'
                    + '<div style="font-size:9.5px;color:#8f8896;margin-top:8px;letter-spacing:0.6px;text-transform:uppercase;font-weight:600;line-height:1.5;">Solde à régler</div>'
                + '</div>'
            + '</div>'
            + '<div style="padding:12px 18px;display:flex;justify-content:space-between;align-items:center;gap:12px;background:#F3D996;border-top:1px solid rgba(201,162,79,0.55);">'
                + '<span style="font-size:11px;font-weight:800;color:#5a3d08;letter-spacing:0.8px;text-transform:uppercase;line-height:1.4;">Total du document</span>'
                + '<span style="font-family:Anton,Impact,sans-serif;font-size:16px;color:#3a2a08;letter-spacing:0.5px;white-space:nowrap;line-height:1.3;">' + fmt(docData.total) + ' Ar</span>'
            + '</div>'
        + '</div>'
        : '';

    /* ---------- EN-TÊTE PERSONNALISÉ ---------- */
    const enTeteHTML = ds.enTetePersonnalise
        ? '<div style="margin:0 0 3mm;padding:11px 14px;background:#fdf6e3;border-left:3px solid ' + accentGold + ';font-size:11px;color:#4a4354;line-height:1.55;white-space:pre-wrap;">'
            + safeStr(ds.enTetePersonnalise)
        + '</div>'
        : '';

    /* ---------- SIGNATURES ---------- */
    const signaturesHTML = ds.afficherSignatures
        ? '<div style="margin:0 12mm 0 14mm;padding-top:5mm;display:grid;grid-template-columns:1fr 1fr;gap:44px;">'
            + '<div style="text-align:center;">'
                + '<div style="height:36px;"></div>'
                + '<div style="border-top:1px solid #8a6a2a;padding-top:8px;font-size:14px;font-weight:600;font-style:italic;color:#1a0f2e;line-height:1.4;">Le Client</div>'
                + '<div style="font-size:9px;color:#8f8896;margin-top:4px;letter-spacing:1.2px;text-transform:uppercase;line-height:1.4;">Bon pour accord</div>'
            + '</div>'
            + '<div style="text-align:center;">'
                + '<div style="height:36px;"></div>'
                + '<div style="border-top:1px solid #8a6a2a;padding-top:8px;font-size:14px;font-weight:600;font-style:italic;color:#1a0f2e;line-height:1.4;">Le Responsable</div>'
                + '<div style="font-size:9px;color:#8f8896;margin-top:4px;letter-spacing:1.2px;text-transform:uppercase;line-height:1.4;">' + e.nom + '</div>'
            + '</div>'
        + '</div>'
        : '';

    /* ---------- MENTIONS LÉGALES ---------- */
    const mentionsHTML = (ds.afficherMentions && (e.nif || e.stat || e.rcs || e.mentionsLegales))
        ? '<div style="margin:4mm 12mm 0 14mm;padding:8px 12px;background:#fdfbf7;border-top:1px solid rgba(201,162,79,0.3);border-bottom:1px solid rgba(201,162,79,0.3);font-size:8px;color:#8f8896;line-height:1.55;text-align:center;letter-spacing:0.4px;">'
            + [e.nif ? 'NIF : ' + e.nif : '',
               e.stat ? 'STAT : ' + e.stat : '',
               e.rcs ? 'RCS : ' + e.rcs : ''].filter(x => x).join('  ·  ')
            + (e.mentionsLegales ? '<br>' + safeStr(e.mentionsLegales) : '')
        + '</div>'
        : '';

    /* ---------- LOGO À NU ---------- */
    const logoHTML = ds.afficherLogo
        ? '<img class="pdf-logo-img" src="' + e.logo + '" alt="Logo" crossorigin="anonymous" '
            + 'style="display:block;width:56px !important;height:56px !important;max-width:56px !important;max-height:56px !important;'
            + 'object-fit:cover;border-radius:50%;flex-shrink:0;margin-right:14px;" />'
        : '<div style="width:56px;height:56px;flex-shrink:0;margin-right:14px;"></div>';

    /* ---------- ASSEMBLAGE ---------- */
    return '<div class="pdf-doc" style="width:210mm;height:297mm;background:#ffffff;color:#1a0f2e;font-family:' + ds.policeDocuments + ',Montserrat,Helvetica,sans-serif;font-size:11px;line-height:1.5;display:flex;flex-direction:column;overflow:hidden;position:relative;box-sizing:border-box;">'

        /* Spine dorée */
        + '<span style="position:absolute;top:0;bottom:0;left:0;width:4px;background:#C9A24F;z-index:20;"></span>'

        /* HEADER */
        + '<header style="position:relative;padding:7mm 12mm 6mm 14mm;flex-shrink:0;color:#fff;overflow:visible;background:#1a0f2e;">'
            + '<div style="position:absolute;left:0;right:0;bottom:0;height:1.5px;background:#C9A24F;"></div>'
            + '<div style="display:flex;justify-content:space-between;align-items:center;gap:16px;position:relative;z-index:2;">'
                + '<div style="display:flex;align-items:center;min-width:0;flex:1;">'
                    + logoHTML
                    + '<div style="min-width:0;padding:2px 0;">'
                        + '<div style="font-size:10px;font-style:italic;font-weight:500;letter-spacing:2.5px;color:#F3D996;text-transform:uppercase;margin-bottom:6px;white-space:nowrap;line-height:1.5;">✦ Événementiel &amp; Pâtisserie ✦</div>'
                        + '<div style="font-family:Anton,Impact,sans-serif;font-size:23px;letter-spacing:3.5px;color:#fff;line-height:1.35;white-space:nowrap;padding-bottom:2px;">' + e.nom + '</div>'
                        + '<div style="font-size:9px;color:rgba(255,255,255,0.78);margin-top:6px;letter-spacing:0.4px;white-space:nowrap;line-height:1.5;">' + e.telephone + ' · ' + e.ville + ', ' + e.pays + '</div>'
                    + '</div>'
                + '</div>'
                + '<div style="text-align:right;flex-shrink:0;padding-left:16px;border-left:1px solid rgba(243,217,150,0.35);">'
                    + '<div style="font-size:10px;font-style:italic;color:rgba(243,217,150,0.85);letter-spacing:1.5px;margin-bottom:5px;line-height:1.5;">Référence</div>'
                    + '<div style="font-family:Anton,Impact,sans-serif;font-size:21px;color:#F3D996;letter-spacing:1px;line-height:1.3;white-space:nowrap;padding-bottom:2px;">' + safeStr(docData.reference, 'DOC') + '</div>'
                    + '<div style="font-size:9.5px;color:rgba(255,255,255,0.82);margin-top:5px;letter-spacing:0.4px;white-space:nowrap;line-height:1.5;">Émis le ' + safeStr(docData.dateStr, new Date().toLocaleDateString('fr-FR')) + '</div>'
                + '</div>'
            + '</div>'
        + '</header>'

        /* BODY */
        + '<div class="pdf-body" style="flex:1;display:flex;flex-direction:column;min-height:0;padding:0 12mm 0 14mm;background:#ffffff;justify-content:flex-start;">'

            /* Titre + statut */
            + '<div style="padding:5mm 0 3mm;display:flex;justify-content:space-between;align-items:center;gap:14px;flex-shrink:0;">'
                + '<div style="min-width:0;">'
                    + '<div style="font-size:12px;font-style:italic;color:#8a6a2a;letter-spacing:1px;margin-bottom:5px;line-height:1.5;">Document commercial</div>'
                    + '<div style="font-family:Anton,Impact,sans-serif;font-size:32px;letter-spacing:7px;text-transform:uppercase;line-height:1.3;color:' + accentColor + ';padding-bottom:2px;">' + safeStr(docData.title, 'DOCUMENT') + '</div>'
                + '</div>'
                + (docData.status
                    ? '<div style="display:inline-flex;align-items:center;justify-content:center;gap:10px;padding:8px 18px;border-radius:50px;font-size:9px;font-weight:800;letter-spacing:2.2px;text-transform:uppercase;white-space:nowrap;border:1px solid #C9A24F;background:#fdf6e3;color:' + accentText + ';line-height:1;">'
                        + '<span style="display:inline-block;width:6px;height:6px;border-radius:50%;background:' + accentText + ';flex-shrink:0;"></span>'
                        + '<span style="display:inline-block;line-height:1;padding:0;margin:0;">' + safeStr(docData.status) + '</span>'
                    + '</div>'
                    : '')
            + '</div>'

            /* Filet orné */
            + '<div style="position:relative;height:1px;margin:1mm 0 3mm;background:#C9A24F;opacity:0.6;flex-shrink:0;">'
                + '<span style="position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);background:#fff;color:#C9A24F;font-size:10px;line-height:1;padding:0 10px;opacity:1;">◆</span>'
            + '</div>'

            + enTeteHTML

            /* Bloc client */
            + '<div style="display:flex;justify-content:space-between;align-items:center;gap:16px;padding:13px 16px;margin-bottom:3mm;flex-shrink:0;background:#fdfbf7;border:1px solid rgba(201,162,79,0.2);position:relative;">'
                + '<span style="position:absolute;left:0;top:12px;bottom:12px;width:3px;background:#1a0f2e;"></span>'
                + '<div style="display:flex;align-items:center;gap:14px;min-width:0;flex:1;">'
                    + '<div style="width:44px;height:44px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:17px;color:#F3D996;flex-shrink:0;background:#1a0f2e;border:1px solid #C9A24F;line-height:1;text-align:center;"><span style="display:block;line-height:1;padding:0;margin:0;">' + clientInitials + '</span></div>'
                    + '<div style="min-width:0;padding:2px 0;">'
                        + '<div style="font-size:14px;font-weight:800;color:#1a0f2e;line-height:1.5;white-space:nowrap;max-width:220px;padding-bottom:2px;">' + clientNom + '</div>'
                        + '<div style="font-size:11px;color:#4a4354;margin-top:5px;font-weight:500;line-height:1.5;">' + safeStr(docData.clientPhone, '-') + '</div>'
                        + (docData.clientVille ? '<div style="font-size:11px;font-style:italic;color:#8f8896;margin-top:3px;line-height:1.5;">' + safeStr(docData.clientVille) + '</div>' : '')
                    + '</div>'
                + '</div>'
                + '<div style="text-align:right;flex-shrink:0;padding-left:16px;border-left:1px solid rgba(201,162,79,0.4);">'
                    + '<div style="font-size:11px;font-style:italic;color:#8a6a2a;letter-spacing:1.5px;margin-bottom:5px;line-height:1.5;">Commande</div>'
                    + '<div style="font-size:12.5px;font-weight:800;color:#7a5a1e;white-space:nowrap;line-height:1.45;padding-bottom:2px;">' + safeStr(docData.commandeNom, '-') + '</div>'
                    + '<div style="font-size:10px;color:#8f8896;margin-top:5px;white-space:nowrap;line-height:1.5;">Période : <strong style="color:#4a4354;">' + periode + '</strong></div>'
                + '</div>'
            + '</div>'

            + notesClientHTML
            + blocFinanceHTML
            + blocAcompteHTML

            /* TABLEAU */
            + '<div style="margin:0 0 3mm;flex-shrink:1;min-height:0;">'
                + '<div style="display:flex;align-items:baseline;gap:10px;margin-bottom:8px;">'
                    + '<span style="font-size:13px;font-style:italic;font-weight:600;color:' + accentColor + ';letter-spacing:0.8px;line-height:1.5;">Détail des prestations</span>'
                    + '<span style="flex:1;height:1px;background:rgba(201,162,79,0.5);"></span>'
                + '</div>'
                + '<table class="pdf-table" style="width:100%;border-collapse:collapse;table-layout:fixed;">'
                    + '<colgroup><col style="width:46%;"><col style="width:9%;"><col style="width:22.5%;"><col style="width:22.5%;"></colgroup>'
                    + '<thead><tr style="background:' + accentColor + ';">'
                        + '<th style="padding:9px 12px;color:#F3D996;font-size:8.5px;font-weight:800;letter-spacing:1.4px;text-transform:uppercase;text-align:left;white-space:nowrap;border-bottom:1.5px solid #C9A24F;line-height:1.4;">Désignation</th>'
                        + '<th style="padding:9px 12px;color:#F3D996;font-size:8.5px;font-weight:800;letter-spacing:1.4px;text-transform:uppercase;text-align:center;white-space:nowrap;border-bottom:1.5px solid #C9A24F;line-height:1.4;">Qté</th>'
                        + '<th style="padding:9px 12px;color:#F3D996;font-size:8.5px;font-weight:800;letter-spacing:1.4px;text-transform:uppercase;text-align:right;white-space:nowrap;border-bottom:1.5px solid #C9A24F;line-height:1.4;">Prix unit.</th>'
                        + '<th style="padding:9px 12px;color:#F3D996;font-size:8.5px;font-weight:800;letter-spacing:1.4px;text-transform:uppercase;text-align:right;white-space:nowrap;border-bottom:1.5px solid #C9A24F;line-height:1.4;">Total</th>'
                    + '</tr></thead>'
                    + '<tbody>' + lignesHTML + '</tbody>'
                + '</table>'
            + '</div>'

            /* TOTAL — masqué pour acompte */
            + (!isAcompte
                ? '<div style="margin:0 0 3mm;padding:13px 18px;display:flex;justify-content:space-between;align-items:center;flex-shrink:0;background:#C9A24F;border:1px solid #8a6a2a;">'
                    + '<span style="font-size:15px;font-style:italic;font-weight:600;color:#2a1d05;letter-spacing:1.2px;line-height:1.4;">Total général TTC</span>'
                    + '<span style="font-family:Anton,Impact,sans-serif;font-size:22px;color:#2a1d05;letter-spacing:0.6px;white-space:nowrap;line-height:1.3;">' + fmt(docData.total) + ' Ar</span>'
                  + '</div>'
                : '')

            /* NOTES GÉNÉRALES */
            + (docData.notes
                ? '<div style="margin:0 0 3mm;padding:11px 14px;background:#fdfbf7;border-left:3px solid ' + accentGold + ';">'
                    + '<div style="font-size:11px;font-weight:800;color:#7a5a1e;letter-spacing:1px;margin-bottom:5px;text-transform:uppercase;line-height:1.5;">Notes</div>'
                    + '<div style="font-size:10.5px;color:#4a4354;line-height:1.55;white-space:pre-wrap;">' + safeStr(docData.notes) + '</div>'
                  + '</div>'
                : '')

        + '</div>'

        + signaturesHTML
        + mentionsHTML

        /* FOOTER */
        + '<footer style="margin-top:4mm;padding:5mm 12mm 5mm 14mm;background:#1a0f2e;color:#fff;display:flex;justify-content:space-between;align-items:center;gap:20px;flex-shrink:0;position:relative;">'
            + '<span style="position:absolute;top:0;left:0;right:0;height:1.5px;background:#C9A24F;"></span>'
            + '<div>'
                + '<div style="font-family:Anton,Impact,sans-serif;color:#F3D996;font-size:12px;letter-spacing:2.5px;line-height:1.35;padding-bottom:2px;">' + e.nom + '</div>'
                + '<div style="font-size:8.5px;color:rgba(255,255,255,0.78);margin-top:5px;line-height:1.5;">' + e.telephone + ' · ' + e.ville + ', ' + e.pays + '</div>'
                + '<div style="font-size:10.5px;font-style:italic;color:rgba(243,217,150,0.92);margin-top:5px;line-height:1.5;">' + safeStr(ds.piedPagePersonnalise) + '</div>'
            + '</div>'
            + '<div style="font-size:8.5px;color:rgba(255,255,255,0.78);text-align:right;line-height:1.6;white-space:nowrap;">Document émis le<br><strong style="color:#F3D996;">' + new Date().toLocaleDateString('fr-FR') + '</strong></div>'
        + '</footer>'

    + '</div>';
}

// ============================================================
// ===== AUTO-FIT VERTICAL =====
// ============================================================
function autoFitDocumentPDF(container){
    const doc = container.querySelector('.pdf-doc');
    const body = container.querySelector('.pdf-body');
    if(!doc || !body) return;

    let guard = 0;
    const minScale = 0.72;
    let scale = 1;

    while(doc.scrollHeight > doc.clientHeight + 2 && guard < 80 && scale > minScale){
        scale -= 0.02;
        guard++;

        body.querySelectorAll('div[style*="margin:0 0 3mm"]').forEach(el => {
            el.style.marginBottom = (3 * scale).toFixed(2) + 'mm';
        });
        body.querySelectorAll('div[style*="margin:0 0 4mm"]').forEach(el => {
            el.style.marginBottom = (4 * scale).toFixed(2) + 'mm';
        });

        body.querySelectorAll('.pdf-table td').forEach(td => {
            const s = Math.max(4, 8 * scale);
            td.style.paddingTop = s.toFixed(2) + 'px';
            td.style.paddingBottom = s.toFixed(2) + 'px';
        });
        body.querySelectorAll('.pdf-table th').forEach(th => {
            const s = Math.max(5, 9 * scale);
            th.style.paddingTop = s.toFixed(2) + 'px';
            th.style.paddingBottom = s.toFixed(2) + 'px';
        });

        body.querySelectorAll('div').forEach(el => {
            const st = el.getAttribute('style') || '';
            if(st.indexOf('padding:13px 16px') >= 0){
                el.style.padding = (13 * scale).toFixed(2) + 'px ' + (16 * scale).toFixed(2) + 'px';
            }
            if(st.indexOf('padding:11px 14px') >= 0){
                el.style.padding = (11 * scale).toFixed(2) + 'px ' + (14 * scale).toFixed(2) + 'px';
            }
            if(st.indexOf('padding:16px 18px') >= 0){
                el.style.padding = (16 * scale).toFixed(2) + 'px ' + (18 * scale).toFixed(2) + 'px';
            }
            if(st.indexOf('padding:13px 18px') >= 0){
                el.style.padding = (13 * scale).toFixed(2) + 'px ' + (18 * scale).toFixed(2) + 'px';
            }
            if(st.indexOf('padding:12px 18px') >= 0){
                el.style.padding = (12 * scale).toFixed(2) + 'px ' + (18 * scale).toFixed(2) + 'px';
            }
        });
    }
}

// ============================================================
// ===== GENERATE PDF =====
// ============================================================
async function generatePdfFromHTML(docData, filename){
    showPdfLoading();
    let iframe = null;

    try{
        iframe = document.createElement('iframe');
        iframe.style.cssText = [
            'position:fixed','left:0','top:0',
            'width:794px','height:1123px',
            'border:0','z-index:-9999','opacity:0','pointer-events:none','background:#ffffff'
        ].join(';');
        document.body.appendChild(iframe);

        const html = buildDocumentHTML(docData);
        const iframeDoc = iframe.contentDocument || iframe.contentWindow.document;
        iframeDoc.open();
        iframeDoc.write('<!DOCTYPE html><html><head><meta charset="UTF-8">'
            + '<link href="https://fonts.googleapis.com/css2?family=Montserrat:wght@300;400;500;600;700;800;900&family=Anton&family=Cormorant+Garamond:ital,wght@0,400;0,500;0,600;1,400;1,500;1,600&display=swap" rel="stylesheet">'
            + '<style>'
            +   '*{box-sizing:border-box;margin:0;padding:0;}'
            +   'html,body{width:794px;height:1123px;background:#ffffff;overflow:hidden;font-family:Montserrat,sans-serif;line-height:1.5;}'
            +   'img{max-width:100%;}'
            +   'div,span,p,td,th,li{line-height:1.5;}'
            +   'div[style*="Anton"]{line-height:1.35 !important;padding-bottom:2px;}'
            +   'div[style*="font-size:32px"]{line-height:1.3 !important;padding-bottom:3px;}'
            +   'div[style*="font-size:24px"],div[style*="font-size:22px"],div[style*="font-size:21px"],div[style*="font-size:23px"]{line-height:1.3 !important;padding-bottom:2px;}'
            + '</style>'
            + '</head><body>' + html + '</body></html>');
        iframeDoc.close();

        await new Promise(r => setTimeout(r, 150));
        if(iframe.contentWindow.document.fonts && iframe.contentWindow.document.fonts.ready){
            try{ await iframe.contentWindow.document.fonts.ready; }catch(e){}
        }

        const imgs = Array.from(iframeDoc.querySelectorAll('img'));
        await Promise.all(imgs.map(img => {
            if(img.complete && img.naturalWidth > 0) return Promise.resolve();
            return new Promise(resolve => {
                const done = () => resolve();
                img.addEventListener('load', done, { once: true });
                img.addEventListener('error', done, { once: true });
                setTimeout(done, 4000);
            });
        }));

        await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));

        autoFitDocumentPDF(iframeDoc.body);

        const target = iframeDoc.body;
        const canvas = await html2canvas(target, {
            scale: 2,
            useCORS: true,
            allowTaint: false,
            backgroundColor: '#ffffff',
            logging: false,
            width: 794,
            height: 1123,
            windowWidth: 794,
            windowHeight: 1123,
            imageTimeout: 5000,
            onclone: (clonedDoc) => {
                clonedDoc.querySelectorAll('img').forEach(img => {
                    if(!img.complete || img.naturalWidth === 0) img.remove();
                });
            }
        });

        if(!canvas || canvas.width === 0 || canvas.height === 0){
            throw new Error('Canvas vide');
        }

        const imgData = canvas.toDataURL('image/jpeg', 0.92);
        const { jsPDF } = window.jspdf;
        const doc = new jsPDF('p', 'mm', 'a4');
        doc.addImage(imgData, 'JPEG', 0, 0, 210, 297);

        document.body.removeChild(iframe);
        doc.save(filename);
        hidePdfLoading();
        showToast('📄 ' + filename + ' généré');
    }catch(err){
        hidePdfLoading();
        if(iframe && iframe.parentNode){
            try{ document.body.removeChild(iframe); }catch(e){}
        }
        console.error('Erreur PDF:', err);
        showToast('❌ Erreur PDF: ' + (err.message || err), 'error');
    }
}

// ============================================================
// ===== BUILD DOC DATA =====
// ============================================================
function buildFileName(type, client, commande, id){
    const clientNom = client && client.nom ? client.nom.replace(/[^a-z0-9]/gi, '_') : 'Client';
    const dateCmd = commande && commande.date ? commande.date : '';
    const dateStr = dateCmd ? new Date(dateCmd).toLocaleDateString('fr-FR').replace(/\//g, '-') : '';
    const suffix = String(id).padStart(5, '0');
    if(type === 'devis') return 'Devis_' + clientNom + '_' + (dateStr || suffix) + '.pdf';
    if(type === 'facture') return 'Facture_' + clientNom + '_' + (dateStr || suffix) + '.pdf';
    if(type === 'acompte') return 'Acompte_' + clientNom + '_' + (dateStr || suffix) + '.pdf';
    return 'Document_' + clientNom + '_' + (dateStr || suffix) + '.pdf';
}

function buildDocDevis(devis, client, commande){
    const totalTTC = safeNumParse(devis.montant);
    const acompte = safeNumParse(commande?.acompte);
    const reste = Math.max(0, totalTTC - acompte);
    const eventDate = commande?.date ? new Date(commande.date) : new Date();
    const deadline = new Date(eventDate); deadline.setDate(eventDate.getDate() - 7);
    return {
        type: 'devis',
        reference: 'DEV-' + String(devis.id).padStart(5, '0'),
        dateStr: devis.date ? new Date(devis.date).toLocaleDateString('fr-FR') : new Date().toLocaleDateString('fr-FR'),
        title: 'DEVIS',
        status: devis.statut || 'Brouillon',
        clientNom: client?.nom || 'N/A',
        clientPhone: client?.telephone || '-',
        clientVille: client?.ville || '',
        clientNotes: client?.notes || '',
        commandeNom: commande?.nom || 'Sans nom',
        periode: commande ? formatPeriode(commande.date, commande.date_fin) : eventDate.toLocaleDateString('fr-FR'),
        deadline: deadline.toLocaleDateString('fr-FR'),
        total: totalTTC, acompte, reste,
        lignes: Array.isArray(devis.lignes) ? devis.lignes : [],
        notes: devis.notes || ''
    };
}

function buildDocFacture(facture, client, commande){
    const totalTTC = safeNumParse(facture.montant);
    const acompte = safeNumParse(commande?.acompte);
    const reste = Math.max(0, totalTTC - acompte);
    const eventDate = commande?.date ? new Date(commande.date) : new Date();
    return {
        type: 'facture',
        reference: 'FAC-' + String(facture.id).padStart(5, '0'),
        dateStr: facture.date ? new Date(facture.date).toLocaleDateString('fr-FR') : new Date().toLocaleDateString('fr-FR'),
        title: 'FACTURE',
        status: facture.statut || 'En attente',
        clientNom: client?.nom || 'N/A',
        clientPhone: client?.telephone || '-',
        clientVille: client?.ville || '',
        clientNotes: client?.notes || '',
        commandeNom: commande?.nom || 'Sans nom',
        periode: commande ? formatPeriode(commande.date, commande.date_fin) : eventDate.toLocaleDateString('fr-FR'),
        deadline: 'Paiement immédiat',
        total: totalTTC, acompte, reste,
        lignes: Array.isArray(facture.lignes) ? facture.lignes : [],
        notes: facture.notes || ''
    };
}

function buildDocAcompte(commande, client){
    const totalTTC = safeNumParse(commande.montant);
    const acompte = safeNumParse(commande.acompte);
    const reste = Math.max(0, totalTTC - acompte);
    const eventDate = commande.date ? new Date(commande.date) : new Date();
    const deadline = new Date(eventDate); deadline.setDate(eventDate.getDate() - 7);
    return {
        type: 'acompte',
        reference: 'ACP-' + String(commande.id).padStart(5, '0'),
        dateStr: new Date().toLocaleDateString('fr-FR'),
        title: 'ACOMPTE',
        status: 'Reçu',
        clientNom: client?.nom || 'N/A',
        clientPhone: client?.telephone || '-',
        clientVille: client?.ville || '',
        clientNotes: client?.notes || '',
        commandeNom: commande.nom || 'Sans nom',
        periode: formatPeriode(commande.date, commande.date_fin),
        deadline: deadline.toLocaleDateString('fr-FR'),
        total: totalTTC, acompte, reste,
        lignes: Array.isArray(commande.lignes) ? commande.lignes : [],
        notes: commande.description || ''
    };
}

// ============================================================
// ===== PDF ACOMPTE =====
// ============================================================
function printAcomptePDF(commandeId){
    const commande = (typeof commandesData !== 'undefined' ? commandesData : []).find(p => p.id === commandeId);
    if(!commande){ showToast('❌ Commande non trouvée', 'error'); return; }
    const client = (typeof clientsData !== 'undefined' ? clientsData : []).find(c => c.id === commande.client_id);
    generatePdfFromHTML(buildDocAcompte(commande, client), buildFileName('acompte', client, commande, commande.id));
}

// ============================================================
// ===== LISTE DE COURSE =====
// ============================================================
function printRessourcesList(commandeId){
    const commande = (typeof commandesData !== 'undefined' ? commandesData : []).find(p => p.id === commandeId);
    if(!commande){ showToast('❌ Commande non trouvée', 'error'); return; }
    const client = (typeof clientsData !== 'undefined' ? clientsData : []).find(c => c.id === commande.client_id);
    const ressources = (typeof ressourcesData !== 'undefined' ? ressourcesData : []).filter(r => r.commande_id === commandeId);
    const e = getEntrepriseInfo();
    const today = new Date().toLocaleDateString('fr-FR');

    const lignes = ressources.map((r, i) =>
        '<tr style="background:' + (i % 2 ? '#faf7f1' : '#fff') + ';">'
        + '<td style="padding:8px;border-bottom:1px solid #e6dfd4;font-weight:700;font-size:12px;">' + escapeHtml(r.nom || '') + '</td>'
        + '<td style="padding:8px;border-bottom:1px solid #e6dfd4;font-size:11px;text-align:center;">' + (r.type === 'INGREDIENT' ? '🌿' : '🔧') + ' ' + r.type + '</td>'
        + '<td style="padding:8px;border-bottom:1px solid #e6dfd4;font-size:13px;font-weight:800;text-align:center;color:#7a5a1e;">' + (r.quantite || 1) + '</td>'
        + '<td style="padding:8px;border-bottom:1px solid #e6dfd4;font-size:11px;text-align:center;">' + escapeHtml(r.unite || '') + '</td>'
        + '<td style="padding:8px;border-bottom:1px solid #e6dfd4;text-align:center;width:36px;"><span style="display:inline-block;width:20px;height:20px;border:1.5px solid #a67c2e;border-radius:4px;"></span></td>'
        + '</tr>'
    ).join('');

    const html = '<!DOCTYPE html><html><head><meta charset="UTF-8"><title>Liste de course</title>'
        + '<link href="https://fonts.googleapis.com/css2?family=Montserrat:wght@400;700;900&family=Anton&display=swap" rel="stylesheet">'
        + '<style>body{font-family:Montserrat,sans-serif;padding:24px;color:#0a0810;max-width:900px;margin:0 auto}'
        + '.header{text-align:center;border-bottom:4px double #0a0810;padding-bottom:14px;margin-bottom:18px}'
        + '.header h1{font-size:26px;font-weight:900;letter-spacing:2px;text-transform:uppercase}'
        + '.info{background:#faf7f1;border:1px solid #e6dfd4;border-radius:10px;padding:12px;margin-bottom:16px;font-size:12px;display:grid;grid-template-columns:1fr 1fr;gap:10px}'
        + 'h2{font-size:14px;font-weight:900;text-transform:uppercase;letter-spacing:2px;margin:20px 0 10px;padding-bottom:6px;border-bottom:2px solid #a67c2e}'
        + 'table{width:100%;border-collapse:collapse;border-radius:8px;overflow:hidden}'
        + 'thead th{background:#1a1030;color:#fff;padding:9px;font-size:10px;text-transform:uppercase;text-align:left}'
        + 'thead th:nth-child(2),thead th:nth-child(3){text-align:center}'
        + 'thead th:nth-child(4),thead th:nth-child(5){text-align:center}'
        + 'tbody td{font-size:11px}'
        + '.footer{margin-top:24px;padding-top:12px;border-top:2px solid #a67c2e;text-align:center;font-size:10px;color:#8f8896}'
        + '.check-legend{display:inline-block;width:20px;height:20px;border:1.5px solid #a67c2e;border-radius:4px;vertical-align:middle;margin-right:6px}'
        + '@media print{body{padding:0}.no-print{display:none}}'
        + '</style></head><body>'
        + '<div class="header"><h1>📋 Liste de course</h1>'
        + '<div style="font-size:11px;color:#8f8896;margin-top:6px;letter-spacing:1px;">' + e.nom + ' · ' + today + '</div></div>'
        + '<div class="info">'
            + '<div><strong>Client :</strong> ' + escapeHtml(client?.nom || 'N/A') + '</div>'
            + '<div><strong>Commande :</strong> ' + escapeHtml(commande.nom || 'Sans nom') + '</div>'
            + '<div><strong>Téléphone :</strong> ' + escapeHtml(client?.telephone || '-') + '</div>'
            + '<div><strong>Période :</strong> ' + formatPeriode(commande.date, commande.date_fin) + '</div>'
        + '</div>'
        + '<h2>Ressources à prévoir (' + ressources.length + ')</h2>'
        + (ressources.length === 0
            ? '<div style="padding:20px;text-align:center;color:#8f8896;font-style:italic;">Aucune ressource enregistrée</div>'
            : '<table><thead><tr>'
                + '<th>Désignation</th><th style="text-align:center;">Type</th><th style="text-align:center;">Qté</th>'
                + '<th style="text-align:center;">Unité</th><th style="text-align:center;">✓</th>'
              + '</tr></thead><tbody>' + lignes + '</tbody></table>')
        + '<div style="margin-top:16px;font-size:10px;color:#8f8896;">'
            + '<span class="check-legend"></span> Cochez au fur et à mesure des achats</div>'
        + '<div class="footer">Document généré le ' + today + ' — ' + e.nom + '</div>'
        + '<div class="no-print" style="text-align:center;margin-top:20px;">'
            + '<button onclick="window.print()" style="padding:10px 24px;background:#1a1030;color:#fff;border:none;border-radius:8px;font-weight:700;cursor:pointer;font-family:Montserrat,sans-serif;">🖨️ Imprimer</button>'
        + '</div></body></html>';

    const w = window.open('', '_blank');
    if(!w){ showToast('❌ Popup bloquée', 'error'); return; }
    w.document.open();
    w.document.write(html);
    w.document.close();
    showToast('📋 Liste de course ouverte');
}

// ============================================================
// ===== PDF DEVIS / FACTURE / RECETTE / CLIENT =====
// ============================================================
function printDevisPDF(devisId){
    const devis = (typeof devisData !== 'undefined' ? devisData : []).find(d => d.id === devisId);
    if(!devis){ showToast('❌ Devis non trouvé', 'error'); return; }
    const commande = (typeof commandesData !== 'undefined' ? commandesData : []).find(c => c.id === devis.commande_id);
    const client = (typeof clientsData !== 'undefined' ? clientsData : []).find(c => c.id === (devis.client_id || commande?.client_id));
    generatePdfFromHTML(buildDocDevis(devis, client, commande), buildFileName('devis', client, commande, devis.id));
}

function printFacturePDF(factureId){
    const facture = (typeof facturesData !== 'undefined' ? facturesData : []).find(f => f.id === factureId);
    if(!facture){ showToast('❌ Facture non trouvée', 'error'); return; }
    const commande = (typeof commandesData !== 'undefined' ? commandesData : []).find(c => c.id === facture.commande_id);
    const client = (typeof clientsData !== 'undefined' ? clientsData : []).find(c => c.id === (facture.client_id || commande?.client_id));
    generatePdfFromHTML(buildDocFacture(facture, client, commande), buildFileName('facture', client, commande, facture.id));
}

function printRecettePDF(recetteId){
    const recette = (typeof recettesData !== 'undefined' ? recettesData : []).find(r => r.id === recetteId);
    if(!recette){ showToast('❌ Recette non trouvée', 'error'); return; }

    const e = getEntrepriseInfo();
    const today = new Date().toLocaleDateString('fr-FR');
    const ingredients = Array.isArray(recette.ingredients) ? recette.ingredients : [];
    const etapes = Array.isArray(recette.etapes) ? recette.etapes : [];

    const ingHTML = ingredients.length === 0
        ? '<tr><td colspan="3" style="padding:10px;text-align:center;color:#8f8896;font-style:italic;">Aucun ingrédient</td></tr>'
        : ingredients.map((ing, i) =>
            '<tr style="background:' + (i % 2 ? '#faf7f1' : '#fff') + ';">'
            + '<td style="padding:8px 12px;border-bottom:1px solid #e6dfd4;font-size:12px;font-weight:600;">' + escapeHtml(ing.nom || '') + '</td>'
            + '<td style="padding:8px 12px;border-bottom:1px solid #e6dfd4;font-size:12px;text-align:center;font-weight:700;color:#7a5a1e;">' + (ing.quantite || '') + '</td>'
            + '<td style="padding:8px 12px;border-bottom:1px solid #e6dfd4;font-size:12px;text-align:center;color:#4a4354;">' + escapeHtml(ing.unite || '') + '</td>'
            + '</tr>'
        ).join('');

    const etapesHTML = etapes.length === 0
        ? '<li style="color:#8f8896;font-style:italic;">Aucune étape</li>'
        : etapes.map(et => '<li style="margin-bottom:8px;font-size:12px;line-height:1.5;">' + escapeHtml(et) + '</li>').join('');

    const html = '<!DOCTYPE html><html><head><meta charset="UTF-8"><title>Recette — ' + escapeHtml(recette.nom || '') + '</title>'
        + '<link href="https://fonts.googleapis.com/css2?family=Montserrat:wght@400;700;900&display=swap" rel="stylesheet">'
        + '<style>body{font-family:Montserrat,sans-serif;padding:30px;color:#0a0810;max-width:800px;margin:0 auto;}'
        + '.header{text-align:center;border-bottom:4px double #C9A24F;padding-bottom:16px;margin-bottom:24px;}'
        + '.header h1{font-size:28px;font-weight:900;letter-spacing:2px;text-transform:uppercase;color:#1a1030;margin-bottom:6px;}'
        + '.header .sub{font-size:11px;color:#8f8896;letter-spacing:2px;}'
        + '.meta{background:#fdfbf7;border-left:4px solid #C9A24F;border-radius:10px;padding:14px 18px;margin-bottom:20px;display:grid;grid-template-columns:1fr 1fr;gap:10px;font-size:12px;}'
        + '.meta strong{color:#7a5a1e;}'
        + 'h2{font-size:14px;font-weight:900;text-transform:uppercase;letter-spacing:2px;margin:24px 0 12px;padding-bottom:6px;border-bottom:2px solid #C9A24F;color:#1a1030;}'
        + 'table{width:100%;border-collapse:collapse;border-radius:8px;overflow:hidden;}'
        + 'thead th{background:#1a1030;color:#fff;padding:10px 12px;font-size:10px;text-transform:uppercase;letter-spacing:1.5px;text-align:left;}'
        + 'thead th:nth-child(2),thead th:nth-child(3){text-align:center;}'
        + 'ul{padding-left:24px;}'
        + '.footer{margin-top:30px;padding-top:14px;border-top:2px solid #C9A24F;text-align:center;font-size:10px;color:#8f8896;}'
        + '@media print{body{padding:0;}.no-print{display:none;}}'
        + '</style></head><body>'
        + '<div class="header"><h1>🍽️ ' + escapeHtml(recette.nom || 'Recette') + '</h1>'
        + '<div class="sub">' + e.nom + ' · Fiche recette</div></div>'
        + '<div class="meta">'
            + '<div><strong>Catégorie :</strong> ' + escapeHtml(recette.categorie || '-') + '</div>'
            + '<div><strong>Portions :</strong> ' + (recette.portions || '-') + '</div>'
            + '<div><strong>Temps préparation :</strong> ' + escapeHtml(recette.temps_preparation || '-') + '</div>'
            + '<div><strong>Temps cuisson :</strong> ' + escapeHtml(recette.temps_cuisson || '-') + '</div>'
        + '</div>'
        + '<h2>Ingrédients</h2>'
        + '<table><thead><tr><th>Ingrédient</th><th style="text-align:center;">Quantité</th><th style="text-align:center;">Unité</th></tr></thead><tbody>' + ingHTML + '</tbody></table>'
        + '<h2>Étapes de préparation</h2><ol>' + etapesHTML + '</ol>'
        + (recette.notes ? '<h2>Notes</h2><div style="padding:12px 16px;background:#fdfbf7;border-left:3px solid #C9A24F;border-radius:6px;font-size:12px;line-height:1.6;">' + escapeHtml(recette.notes) + '</div>' : '')
        + '<div class="footer">Document généré le ' + today + ' — ' + e.nom + '</div>'
        + '<div class="no-print" style="text-align:center;margin-top:20px;">'
            + '<button onclick="window.print()" style="padding:10px 24px;background:#1a1030;color:#fff;border:none;border-radius:8px;font-weight:700;cursor:pointer;font-family:Montserrat,sans-serif;">🖨️ Imprimer</button>'
        + '</div></body></html>';

    const w = window.open('', '_blank');
    if(!w){ showToast('❌ Popup bloquée', 'error'); return; }
    w.document.open();
    w.document.write(html);
    w.document.close();
    showToast('🍽️ Recette ouverte');
}

function printClientPDF(clientId){
    const client = (typeof clientsData !== 'undefined' ? clientsData : []).find(c => c.id === clientId);
    if(!client){ showToast('❌ Client non trouvé', 'error'); return; }
    const commandes = (typeof commandesData !== 'undefined' ? commandesData : []).filter(p => p.client_id === clientId);
    const totalCA = commandes.reduce((s, p) => s + safeNumParse(p.montant), 0);
    const totalAcomptes = commandes.reduce((s, p) => s + safeNumParse(p.acompte), 0);
    const reste = Math.max(0, totalCA - totalAcomptes);
    const e = getEntrepriseInfo();
    const today = new Date().toLocaleDateString('fr-FR');

    const MAX_CMD = 8;
    const commandesAffichees = commandes.slice(0, MAX_CMD);
    const resteCmds = commandes.length - MAX_CMD;

    const cmdHTML = commandesAffichees.length === 0
        ? '<tr><td colspan="4" style="padding:12px;text-align:center;color:#8f8896;font-style:italic;font-size:11px;">Aucune commande</td></tr>'
        : commandesAffichees.map((p, i) =>
            '<tr style="background:' + (i % 2 ? '#faf7f1' : '#fff') + ';">'
            + '<td style="padding:6px 10px;border-bottom:1px solid #e6dfd4;font-size:10px;font-weight:600;">' + escapeHtml(p.nom || 'Sans nom') + '</td>'
            + '<td style="padding:6px 10px;border-bottom:1px solid #e6dfd4;font-size:10px;text-align:center;">' + (p.date ? new Date(p.date).toLocaleDateString('fr-FR') : '-') + '</td>'
            + '<td style="padding:6px 10px;border-bottom:1px solid #e6dfd4;font-size:10px;text-align:center;">'
                + '<span style="display:inline-block;padding:2px 7px;border-radius:10px;background:#f0e4c8;color:#7a5a1e;font-size:8px;font-weight:800;letter-spacing:1px;">' + escapeHtml(p.statut || 'EN_COURS') + '</span>'
            + '</td>'
            + '<td style="padding:6px 10px;border-bottom:1px solid #e6dfd4;font-size:10px;text-align:right;font-family:Anton,Impact,sans-serif;color:#0a0810;">' + safeNumParse(p.montant).toLocaleString('fr-FR') + ' Ar</td>'
            + '</tr>'
        ).join('');

    const html = '<!DOCTYPE html><html><head><meta charset="UTF-8"><title>Fiche client — ' + escapeHtml(client.nom || '') + '</title>'
        + '<link href="https://fonts.googleapis.com/css2?family=Montserrat:wght@400;700;900&family=Anton&display=swap" rel="stylesheet">'
        + '<style>'
        + '*{box-sizing:border-box;}html,body{margin:0;padding:0;}'
        + 'body{font-family:Montserrat,sans-serif;color:#0a0810;background:#f0f0f0;display:flex;justify-content:center;padding:20px 0;}'
        + '.page-a4{width:794px;height:1123px;padding:26px 30px;background:#fff;position:relative;overflow:hidden;display:flex;flex-direction:column;box-shadow:0 4px 20px rgba(0,0,0,0.1);}'
        + '.header{text-align:center;border-bottom:4px double #C9A24F;padding-bottom:12px;margin-bottom:16px;flex-shrink:0;}'
        + '.header img{width:60px;height:60px;object-fit:contain;margin-bottom:6px;}'
        + '.header h1{font-size:22px;font-weight:900;letter-spacing:3px;text-transform:uppercase;color:#1a1030;margin-bottom:3px;}'
        + '.header .sub{font-size:9px;color:#8f8896;letter-spacing:3px;}'
        + '.header .contact{font-size:9px;color:#4a4354;margin-top:4px;}'
        + '.client-card{background:#fdfbf7;border-left:4px solid #1a1030;border-radius:10px;padding:12px 16px;margin-bottom:14px;display:flex;justify-content:space-between;align-items:center;gap:14px;flex-shrink:0;}'
        + '.client-avatar{width:50px;height:50px;border-radius:50%;background:#1a1030;color:#fff;display:flex;align-items:center;justify-content:center;font-weight:900;font-size:20px;flex-shrink:0;}'
        + '.client-info .nom{font-size:16px;font-weight:900;color:#0a0810;}'
        + '.client-info .tel{font-size:11px;color:#4a4354;margin-top:2px;}'
        + '.client-info .ville{font-size:10px;color:#8f8896;margin-top:1px;}'
        + '.stats{display:grid;grid-template-columns:1fr 1fr 1fr;gap:10px;margin-bottom:14px;flex-shrink:0;}'
        + '.stat{text-align:center;padding:10px;background:#fbf8f2;border:1px solid #ebe4d8;border-radius:8px;}'
        + '.stat .num{font-family:Anton,Impact,sans-serif;font-size:20px;color:#1a1030;line-height:1;}'
        + '.stat .num.gold{color:#9c2f2f;}.stat .num.green{color:#065f46;}'
        + '.stat .lbl{font-size:8px;text-transform:uppercase;letter-spacing:1.5px;color:#8f8896;margin-top:4px;font-weight:800;}'
        + 'h2{font-size:11px;font-weight:900;text-transform:uppercase;letter-spacing:2px;margin:12px 0 8px;padding-bottom:4px;border-bottom:2px solid #C9A24F;color:#1a1030;}'
        + 'table{width:100%;border-collapse:collapse;border-radius:6px;overflow:hidden;}'
        + 'thead th{background:#1a1030;color:#fff;padding:7px 10px;font-size:9px;text-transform:uppercase;letter-spacing:1.5px;text-align:left;}'
        + 'thead th:nth-child(2),thead th:nth-child(3){text-align:center;}thead th:nth-child(4){text-align:right;}'
        + '.info-grid{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:12px;}'
        + '.info-item{padding:8px 12px;background:#fbf8f2;border-radius:6px;}'
        + '.info-item .lbl{font-size:8px;text-transform:uppercase;color:#8f8896;letter-spacing:1px;font-weight:800;}'
        + '.info-item .val{font-size:11px;color:#0a0810;margin-top:2px;font-weight:600;}'
        + '.notes{background:#fff9ec;border-left:4px solid #C9A24F;border-radius:6px;padding:10px 14px;margin-bottom:12px;font-size:10px;color:#4a4354;line-height:1.5;white-space:pre-wrap;max-height:80px;overflow:hidden;}'
        + '.more-cmds{padding:8px 12px;background:#fdf3d8;border-radius:6px;font-size:10px;color:#7a5a1e;font-style:italic;text-align:center;margin-top:6px;}'
        + '.footer{margin-top:auto;padding-top:10px;border-top:2px solid #C9A24F;text-align:center;font-size:8px;color:#8f8896;flex-shrink:0;}'
        + '.signatures{display:grid;grid-template-columns:1fr 1fr;gap:40px;margin-top:14px;flex-shrink:0;}'
        + '.signatures .sig{text-align:center;}'
        + '.signatures .sig .line{border-top:1.5px solid #a89e8c;padding-top:5px;font-size:9px;font-weight:800;color:#0a0810;}'
        + '.signatures .sig .sub{font-size:8px;color:#8f8896;margin-top:2px;font-style:italic;}'
        + '@media print{body{padding:0;background:#fff;}.page-a4{box-shadow:none;}.no-print{display:none;}}'
        + '</style></head><body>'
        + '<div class="page-a4">'
        + '<div class="header">'
            + '<img src="' + e.logo + '" alt="Logo" crossorigin="anonymous">'
            + '<h1>' + e.nom + '</h1>'
            + '<div class="sub">✦ ' + e.slogan + ' ✦</div>'
            + '<div class="contact">' + e.telephone + ' · ' + e.ville + ', ' + e.pays + '</div>'
        + '</div>'
        + '<div style="text-align:center;font-size:14px;font-weight:900;letter-spacing:4px;color:#C9A24F;margin-bottom:12px;">FICHE CLIENT</div>'
        + '<div class="client-card">'
            + '<div class="client-avatar">' + (client.nom || 'U').charAt(0).toUpperCase() + '</div>'
            + '<div class="client-info">'
                + '<div class="nom">' + escapeHtml(client.nom || 'N/A') + '</div>'
                + '<div class="tel">📱 ' + escapeHtml(client.telephone || '-') + '</div>'
                + (client.ville ? '<div class="ville">📍 ' + escapeHtml(client.ville) + '</div>' : '')
            + '</div>'
        + '</div>'
        + '<div class="stats">'
            + '<div class="stat"><div class="num">' + commandes.length + '</div><div class="lbl">Commandes</div></div>'
            + '<div class="stat"><div class="num green">' + totalCA.toLocaleString('fr-FR') + ' Ar</div><div class="lbl">CA total</div></div>'
            + '<div class="stat"><div class="num gold">' + reste.toLocaleString('fr-FR') + ' Ar</div><div class="lbl">Reste à encaisser</div></div>'
        + '</div>'
        + '<h2>Informations</h2>'
        + '<div class="info-grid">'
            + '<div class="info-item"><div class="lbl">Téléphone</div><div class="val">' + escapeHtml(client.telephone || '-') + '</div></div>'
            + '<div class="info-item"><div class="lbl">Ville</div><div class="val">' + escapeHtml(client.ville || '-') + '</div></div>'
            + (client.adresse ? '<div class="info-item" style="grid-column:1/-1;"><div class="lbl">Adresse</div><div class="val">' + escapeHtml(client.adresse) + '</div></div>' : '')
            + (client.created_at ? '<div class="info-item"><div class="lbl">Client depuis</div><div class="val">' + new Date(client.created_at).toLocaleDateString('fr-FR') + '</div></div>' : '')
            + '<div class="info-item"><div class="lbl">Total acomptes</div><div class="val">' + totalAcomptes.toLocaleString('fr-FR') + ' Ar</div></div>'
        + '</div>'
        + (client.notes ? '<h2>Notes</h2><div class="notes">' + escapeHtml(client.notes) + '</div>' : '')
        + '<h2>Historique des commandes</h2>'
        + '<table><thead><tr><th>Commande</th><th style="text-align:center;">Date</th><th style="text-align:center;">Statut</th><th style="text-align:right;">Montant</th></tr></thead><tbody>' + cmdHTML + '</tbody></table>'
        + (resteCmds > 0 ? '<div class="more-cmds">… et ' + resteCmds + ' autre(s) non affichée(s)</div>' : '')
        + '<div class="signatures">'
            + '<div class="sig"><div style="height:30px;"></div><div class="line">Le Client</div><div class="sub">Bon pour accord</div></div>'
            + '<div class="sig"><div style="height:30px;"></div><div class="line">Le Responsable</div><div class="sub">' + e.nom + '</div></div>'
        + '</div>'
        + '<div class="footer">' + e.nom + ' · ' + e.telephone + ' · ' + e.email + '<br>Document généré le ' + today + '</div>'
        + '<div class="no-print" style="text-align:center;margin-top:10px;">'
            + '<button onclick="window.print()" style="padding:10px 24px;background:#1a1030;color:#fff;border:none;border-radius:8px;font-weight:700;cursor:pointer;font-family:Montserrat,sans-serif;">🖨️ Imprimer</button>'
        + '</div>'
        + '</div></body></html>';

    const w = window.open('', '_blank');
    if(!w){ showToast('❌ Popup bloquée', 'error'); return; }
    w.document.open();
    w.document.write(html);
    w.document.close();
    showToast('📄 Fiche client ouverte');
}

// ============================================================
// ===== EXPOSITION GLOBALE =====
// ============================================================
window.showPdfLoading = showPdfLoading;
window.hidePdfLoading = hidePdfLoading;
window.buildDocumentHTML = buildDocumentHTML;
window.generatePdfFromHTML = generatePdfFromHTML;
window.autoFitDocumentPDF = autoFitDocumentPDF;
window.printAcomptePDF = printAcomptePDF;
window.printRessourcesList = printRessourcesList;
window.printDevisPDF = printDevisPDF;
window.printFacturePDF = printFacturePDF;
window.printRecettePDF = printRecettePDF;
window.printClientPDF = printClientPDF;

console.log('📦 pdf-helpers.js chargé (v9.1 — centrage avatar + badge)');
