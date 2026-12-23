/* Contrôler une police : chaque problème a un niveau, une ligne du fichier et une
 * phrase qui dit quoi faire. Le même contrôle sert l'éditeur, la ligne de commande
 * et les agents IA (sortie JSON), pour qu'un agent puisse corriger seul jusqu'à zéro. */
import { KERN_MAX } from './export.js';
import { grille, poseY, hauteur, couverture, JEUX_PLUS } from './format.js';

export function controler(p) {
  const out = [];
  const ajoute = (niveau, code, ligne, glyphe, message) => out.push({ niveau, code, ligne, glyphe, message });
  for (const e of p.erreurs) ajoute('error', e.code || 'syntax', e.ligne, e.glyphe || null, e.message || `Cannot read this line: "${String(e.texte || '').trim().slice(0, 80)}". Rows use only # and .; a glyph starts with "name:".`);
  const H = hauteur(p);
  for (const k of ['ascent', 'descent', 'cap-height', 'x-height']) if (p.meta[k] === undefined) ajoute('warn', 'metric-missing', 1, null, `"${k}" is not set; a default is used. Add a line like "${k}  7".`);
  if (!p.meta.license) ajoute('warn', 'license-missing', 1, null, 'No license. Add "license  OFL-1.1" (or your choice) so people know how they may use the font.');
  for (const [n, g] of p.glyphes) {
    if (g.rangs.length !== H) ajoute('error', 'height', g.debut + 1, n, `${n} has ${g.rangs.length} row${g.rangs.length === 1 ? '' : 's'}, the font has ${H} (ascent + descent). Add or remove rows.`);
    const r = g.rangs.map((i) => p.lignes[i].trim());
    // la lecture du fichier signale déjà les rangées de largeurs différentes : ne pas le dire deux fois
    if (new Set(r.map((x) => x.length)).size > 1 && !p.erreurs.some((e) => e.ligne === g.debut + 1)) ajoute('error', 'width', g.debut + 1, n, `${n} has rows of different widths. Every row of a glyph must have the same length.`);
    const encre = r.join('').includes('#');
    if (!encre && n !== 'space' && !/^[\s\u2800]$/u.test(n)) ajoute('warn', 'empty', g.debut + 1, n, `${n} is empty: it will show as a blank space.`);
    if (encre && p.meta.ascent !== undefined) {
      const bas = r.findLastIndex((x) => x.includes('#'));
      if (/^[A-Z]$/.test(n) && bas !== p.meta.ascent - 1 && !'QJ'.includes(n)) ajoute('info', 'baseline', g.debut + 1, n, `${n} does not sit on the baseline (its lowest pixel is on row ${bas + 1}, the baseline is under row ${p.meta.ascent}).`);
    }
  }
  if (!p.meta.name) ajoute('warn', 'name-missing', 1, null, 'No name. Add "name  My Font": apps list the exported font under this name.');
  if (p.glyphes.size && !p.glyphes.has('space') && !p.composes.has('space')) ajoute('warn', 'space-missing', 1, null, 'No space glyph: words will run together in every export. Add a glyph named "space".');
  // gabarit : capitales et minuscules sans hampe qui dépassent ou n'atteignent pas leur hauteur
  const asc = p.meta.ascent;
  const sommet = (n) => { const r = p.glyphes.get(n)?.rangs.map((i) => p.lignes[i].trim()); if (!r || r.length !== H) return null; const k = r.findIndex((x) => x.includes('#')); return k < 0 ? null : asc - k; };
  for (const [cle, lettres, quoi] of [['cap-height', 'BDEFHIKLMNPRTUVWXZ', 'Capitals'], ['x-height', 'mnruvwxz', 'Lowercase letters']]) {
    const h = p.meta[cle];
    if (asc === undefined || h === undefined) continue;
    const hors = [...lettres].filter((n) => { const s = sommet(n); return s !== null && s !== h; });
    if (hors.length && hors.length <= 6) ajoute('info', cle, p.glyphes.get(hors[0]).debut + 1, hors[0], `${quoi} not at the ${cle === 'cap-height' ? 'cap height' : 'x-height'} (${h} px): ${hors.map((n) => `${n} is ${sommet(n)} px`).join(', ')}. Fine if it is on purpose.`);
  }
  // chiffres : une même largeur garde les nombres alignés (horloges, scores, tableaux)
  const ch = [...'0123456789'].filter((n) => p.glyphes.has(n));
  if (ch.length === 10) {
    const w = ch.map((n) => grille(p, n)[0].length);
    if (new Set(w).size > 1) {
      const plus = w.indexOf(Math.max(...w)), moins = w.indexOf(Math.min(...w));
      ajoute('info', 'digits-width', p.glyphes.get(ch[moins]).debut + 1, ch[moins], `Digits have different widths (${ch[moins]} is ${w[moins]} px, ${ch[plus]} is ${w[plus]} px). Numbers will shift as they change on clocks and scores. Fine for text.`);
    }
  }
  // chasse fixe : chaque glyphe dessiné doit avoir la largeur annoncée
  const fixe = p.meta['fixed-width'];
  if (fixe) {
    const hors = [...p.glyphes.keys()].filter((n) => grille(p, n)?.[0].length !== fixe);
    if (hors.length) ajoute('warn', 'fixed-width', p.glyphes.get(hors[0]).debut + 1, hors[0], `${hors.length === 1 ? '1 glyph is' : hors.length + ' glyphs are'} not ${fixe} px wide, the fixed width: ${hors.slice(0, 8).map((n) => `${n === 'space' ? 'space' : n} (${grille(p, n)[0].length})`).join(', ')}${hors.length > 8 ? ` and ${hors.length - 8} more` : ''}. Add or remove columns, or clear "fixed-width".`);
  }
  // lettres qu'on confond : dessinées pixel pour pixel pareil
  for (const [x, y] of [['O', '0'], ['l', 'I'], ['l', '1'], ['I', '1'], ['o', '0'], ['S', '5'], ['B', '8'], ['Z', '2']]) {
    const gx = p.glyphes.has(x) && grille(p, x), gy = p.glyphes.has(y) && grille(p, y);
    if (gx && gy && gx.join() === gy.join()) ajoute('info', 'look-alike', p.glyphes.get(y).debut + 1, y, `${x} and ${y} are drawn exactly the same, so readers cannot tell them apart. Change one pixel in one of them.`);
  }
  for (const [n, c] of p.composes) for (const s of c) if (!p.glyphes.has(s.nom) && !p.composes.has(s.nom)) ajoute('error', 'component-missing', p.lignes.findIndex((l) => l.trim().startsWith(n + ' =')) + 1 || 1, n, `${n} is made of "${s.nom}", which is not in the font.`);
  // une pièce posée hors de la grille disparaît sans bruit : au-dessus (un accent de capitale trop haut,
  // il ne se voit plus du tout) c'est un avertissement ; sur les côtés, une info, sauf pour une marque
  // simplement plus large que la lettre (l'accent d'un i étroit), rognée exprès
  const hautes = [], cotes = [];
  for (const [n, c] of p.composes) {
    const base = grille(p, c[0].nom);
    if (!base) continue;
    const w = base[0].length;
    for (const s of c.slice(1)) {
      const m = grille(p, s.nom);
      if (!m) continue;
      const ox = Math.round((w - m[0].length) / 2) + s.dx, dy = poseY(p, base, m, s);
      let haut = 0, cote = false, encre = 0, cache = 0;
      m.forEach((r, y) => [...r].forEach((v, x) => { if (v !== '#') return; encre++; const yy = y + dy, xx = x + ox; if (yy < 0 || yy >= H) { haut = Math.max(haut, yy < 0 ? -yy : 1); cache++; } else if (xx < 0 || xx >= w) { cache++; if (m[0].length <= w) cote = true; } }));
      // une marque entièrement rognée (deux points de tréma plus larges qu'un ı étroit) disparaît : avertir
      if (haut) hautes.push({ n, haut }); else if (encre && cache === encre) hautes.push({ n, haut: 0 }); else if (cote) cotes.push({ n });
    }
  }
  const ligneDe = (n) => p.lignes.findIndex((l) => l.trim().startsWith(n + ' =')) + 1 || 1;
  const liste = (L) => `${L.slice(0, 12).map((x) => x.n).join(' ')}${L.length > 12 ? ' …' : ''}`;
  if (hautes.length) {
    const h = Math.max(...hautes.map((x) => x.haut));
    ajoute('warn', 'mark-off-grid', ligneDe(hautes[0].n), hautes[0].n, `${hautes.length === 1 ? 'A mark falls' : `Marks of ${hautes.length} composed glyphs fall`} outside the grid and ${hautes.length === 1 ? 'does' : 'do'} not show (${liste(hautes)}). ${h ? `Add ${h} row${h > 1 ? 's' : ''} above (raise ascent by ${h}), or lower the mark with a smaller "up".` : 'A mark wider than its letter is cut away: draw the letter wider or the mark narrower.'}`);
  }
  if (cotes.length) ajoute('info', 'mark-cut', ligneDe(cotes[0].n), cotes[0].n, `${cotes.length === 1 ? 'A mark is' : `Marks of ${cotes.length} composed glyphs are`} pushed past the side of the letter and cut (${liste(cotes)}). Move it back with a smaller left or right.`);
  // une composition qui revient sur elle-même (p = q + …, q = p + …) ne se dessine jamais
  const boucle = (n) => { const vus = new Set(), pile = [...(p.composes.get(n) || []).map((s) => s.nom)]; while (pile.length) { const x = pile.pop(); if (x === n) return true; if (vus.has(x)) continue; vus.add(x); for (const s of p.composes.get(x) || []) pile.push(s.nom); } return false; };
  const enBoucle = [...p.composes.keys()].filter(boucle);
  if (enBoucle.length) ajoute('error', 'component-cycle', p.lignes.findIndex((l) => l.trim().startsWith(enBoucle[0] + ' =')) + 1 || 1, enBoucle[0], `${enBoucle.slice(0, 12).join(' ')} ${enBoucle.length === 1 ? 'is built from itself' : 'are built from each other'}, so ${enBoucle.length === 1 ? 'it never shows' : 'they never show'}. Build a composed glyph from drawn glyphs only.`);
  const existe = (n) => p.glyphes.has(n) || p.composes.has(n);
  // la table kern tient sa longueur sur 16 bits : au-delà, l'export s'arrête à KERN_MAX paires
  if (p.crenages?.size > KERN_MAX) ajoute('warn', 'kern-too-many', (p.kerns[0]?.ligne ?? 0) + 1, null, `${p.crenages.size} kerning pairs once groups are expanded: fonts hold ${KERN_MAX}, so the last ${p.crenages.size - KERN_MAX} are left out. Use smaller groups.`);
  for (const k of p.kerns || []) for (const n of [k.a, k.b]) if (!/^@./.test(n) && !existe(n)) ajoute('warn', 'kern-missing', k.ligne + 1, n, `Kerning pair "${k.a} ${k.b}" uses "${n}", which is not in the font.`);
  for (const [g, { membres, ligne }] of p.groupes || []) {
    const absents = membres.filter((n) => !existe(n));
    if (absents.length) ajoute('warn', 'group-missing', ligne + 1, null, `Kerning group @${g} lists ${absents.slice(0, 12).join(' ')}, not in the font: remove ${absents.length === 1 ? 'it' : 'them'} from the group or draw ${absents.length === 1 ? 'it' : 'them'}.`);
    if (!membres.length) ajoute('warn', 'group-empty', ligne + 1, null, `Kerning group @${g} is empty: list its glyphs after the =, like "@${g} = o c e".`);
  }
  // une langue au-delà de Latin-1 ne se signale que si la police en a commencé les lettres propres
  const commencee = (nom) => !['Polish', 'Czech', 'Turkish', 'Vietnamese'].includes(nom) || JEUX_PLUS[nom].some((ch) => ch.codePointAt(0) > 0xff && (p.glyphes.has(ch) || p.composes.has(ch)));
  for (const c of couverture(p, JEUX_PLUS)) if (c.manque.length && c.manque.length <= 12 && c.ok > c.total / 2 && commencee(c.nom)) ajoute('info', 'coverage', 1, null, `${c.nom}: ${c.ok} of ${c.total}. Missing ${c.manque.map((x) => (x === ' ' ? 'space' : x)).join(' ')}.`);
  const ordre = { error: 0, warn: 1, info: 2 };
  return out.sort((a, b) => ordre[a.niveau] - ordre[b.niveau] || a.ligne - b.ligne);
}

/** Largeur moyenne des minuscules et capitales, pour repérer les lettres hors gabarit. */
export function gabarit(p) {
  const ws = [...p.glyphes.keys()].filter((n) => /^[a-zA-Z]$/.test(n)).map((n) => grille(p, n)[0].length);
  return ws.length ? ws.reduce((a, b) => a + b, 0) / ws.length : 0;
}

/* Le contrôle par cible : pour chaque machine ou bibliothèque, la police passe-t-elle, et sinon
 * qu'est-ce qui bloque. Seules des règles lues à la source (le 7/12/2026) sont inscrites :
 * - PICO-8 : manuel officiel, police à 0x5600, glyphes de 8 x 8 au plus, caractères 16 à 255 (P8SCII) ;
 * - TIC-80 : wiki officiel, font() dessine une tuile 8 x 8 par code ASCII, 96 caractères de texte ;
 * - TI-84 Plus CE : FontLibC (256 glyphes, un octet par caractère) et le code de convfont
 *   (largeur de 24 px au plus, taille lue sur 16 bits signés) ;
 * - Game Boy : gbdev, tuiles 8 x 8, 512 tuiles en mémoire vidéo ;
 * - Adafruit GFX : gfxfont.h, une seule plage first..last, largeur et hauteur sur 8 bits ;
 *   l'export .h de hashfont prend la plage U+0020 à U+00FF (un octet par caractère) ;
 * - Minecraft : minecraft.wiki (Font definition), glyphe de 256 x 256 au plus, largeur mesurée à la
 *   dernière colonne d'encre ; hashfont n'écrit que le BMP ;
 * - Playdate : doc cranksters, points de code jusqu'à U+3FFFF.
 * Chaque bloqueur est court ; `note` ne bloque pas. Fonction pure : même entrée, même sortie. */
export function cibles(p) {
  const H = hauteur(p), esp = p.meta.spacing ?? 1;
  const gs = [...p.glyphes.keys(), ...p.composes.keys()]
    .map((n) => ({ n, ch: n === 'space' ? ' ' : [...n].length === 1 ? n : null }))
    .filter((g) => g.ch).map((g) => ({ ...g, cp: g.ch.codePointAt(0), r: grille(p, g.n) })).filter((g) => g.r)
    .map((g) => ({ ...g, w: g.r[0].length, encre: g.r.some((l) => l.includes('#')) }));
  const cps = new Set(gs.map((g) => g.cp));
  const ascii = (cp) => cp >= 0x20 && cp <= 0x7e;
  const manqueAscii = [...Array(95).keys()].map((i) => i + 0x20).filter((cp) => !cps.has(cp)).length;
  const hors = (f) => gs.filter((g) => !f(g.cp)).length;
  const plusLarges = (m) => gs.filter((g) => g.w > m).length;
  const pl = (n, mot) => `${n} ${mot}${n > 1 ? 's' : ''}`;
  const R = [];
  const cible = (id, nom, bloque, note = []) => R.push({ id, nom, ok: !bloque.filter(Boolean).length, bloque: bloque.filter(Boolean), note: note.filter(Boolean) });
  const sansGlyphe = gs.length ? null : 'no glyphs';

  cible('pico8', 'PICO-8', [sansGlyphe,
    H > 8 && `${H} px tall, max 8`,
    plusLarges(8) && `${pl(plusLarges(8), 'glyph')} wider than 8 px`,
    hors(ascii) && `${pl(hors(ascii), 'character')} outside ASCII`,
  ], [manqueAscii && `${manqueAscii} of 95 ASCII missing`]);

  cible('tic80', 'TIC-80', [sansGlyphe,
    H > 8 && `${H} px tall, max 8`,
    plusLarges(8) && `${pl(plusLarges(8), 'glyph')} wider than 8 px`,
    hors(ascii) && `${pl(hors(ascii), 'character')} outside ASCII`,
  ], [manqueAscii && `${manqueAscii} of 95 ASCII missing`]);

  const ti = gs.filter((g) => g.cp <= 0xff);
  const tiPlage = ti.length ? ti.at(-1).cp - ti[0].cp + 1 : 0;
  const tiOctets = 118 + (tiPlage + 1) * 4 + ti.reduce((s, g) => s + Math.ceil((g.w + esp) / 8) * H, 0) + (tiPlage - ti.length) * H + 64;
  cible('ti84', 'TI-84 Plus CE', [sansGlyphe,
    hors((cp) => cp <= 0xff) && `${pl(hors((cp) => cp <= 0xff), 'character')} beyond U+00FF`,
    H > 255 && `${H} px tall, max 255`,
    gs.filter((g) => g.w + esp > 24).length && `${pl(gs.filter((g) => g.w + esp > 24).length, 'glyph')} wider than 24 px`,
    tiOctets > 32767 && 'file over 32 KB',
  ], [manqueAscii && `${manqueAscii} of 95 ASCII missing`]);

  const tuiles = gs.reduce((s, g) => s + Math.ceil(g.w / 8) * Math.ceil(H / 8), 0);
  cible('gameboy', 'Game Boy', [sansGlyphe, tuiles > 512 && `${tuiles} tiles of 8x8, max 512`], [`${tuiles} tiles`]);

  const latin = (cp) => cp >= 0x20 && cp <= 0xff;
  const ad = gs.filter((g) => latin(g.cp)).map((g) => g.cp).sort((a, b) => a - b);
  // les codes de contrôle U+007F à U+009F n'ont jamais de glyphe : ce ne sont pas des trous
  const trous = ad.length ? [...Array(ad.at(-1) - ad[0] + 1).keys()].map((i) => i + ad[0]).filter((cp) => (cp < 0x7f || cp > 0x9f) && !ad.includes(cp)).length : 0;
  const adOctets = gs.filter((g) => latin(g.cp)).reduce((s, g) => s + Math.ceil((g.w * H) / 8), 0);
  cible('adafruit', 'Adafruit GFX', [sansGlyphe,
    hors(latin) && `${pl(hors(latin), 'character')} beyond U+00FF`,
    (H > 255 || plusLarges(255)) && 'glyph over 255 px',
    adOctets > 65535 && 'bitmap over 64 KB',
  ], [trous && `${pl(trous, 'gap')} in the range`]);

  const margeDroite = gs.filter((g) => g.encre && g.r.every((l) => l.at(-1) === '.')).length;
  cible('minecraft', 'Minecraft', [sansGlyphe,
    (H > 256 || plusLarges(256)) && 'glyph over 256 px',
    hors((cp) => cp <= 0xffff) && `${pl(hors((cp) => cp <= 0xffff), 'character')} beyond U+FFFF`,
  ], [margeDroite && `${pl(margeDroite, 'glyph')} lose their right margin`]);

  cible('playdate', 'Playdate', [sansGlyphe,
    hors((cp) => cp >= 0x20 && cp <= 0x3ffff) && `${pl(hors((cp) => cp >= 0x20 && cp <= 0x3ffff), 'character')} out of range`,
  ]);
  return R;
}
