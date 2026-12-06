/* Contrôler une police : chaque problème a un niveau, une ligne du fichier et une
 * phrase qui dit quoi faire. Le même contrôle sert l'éditeur, la ligne de commande
 * et les agents IA (sortie JSON), pour qu'un agent puisse corriger seul jusqu'à zéro. */
import { grille, hauteur, couverture } from './format.js';

export function controler(p) {
  const out = [];
  const ajoute = (niveau, code, ligne, glyphe, message) => out.push({ niveau, code, ligne, glyphe, message });
  for (const e of p.erreurs) ajoute('error', 'syntax', e.ligne, null, e.message || `Cannot read this line: "${String(e.texte || '').trim().slice(0, 80)}". Rows use only # and .; a glyph starts with "name:".`);
  const H = hauteur(p);
  for (const k of ['ascent', 'descent', 'cap-height', 'x-height']) if (p.meta[k] === undefined) ajoute('warn', 'metric-missing', 1, null, `"${k}" is not set; a default is used. Add a line like "${k}  7".`);
  if (!p.meta.license) ajoute('warn', 'license-missing', 1, null, 'No license. Add "license  OFL-1.1" (or your choice) so people know how they may use the font.');
  for (const [n, g] of p.glyphes) {
    if (g.rangs.length !== H) ajoute('error', 'height', g.debut + 1, n, `${n} has ${g.rangs.length} rows, the font has ${H} (ascent + descent). Add or remove rows.`);
    const r = g.rangs.map((i) => p.lignes[i].trim());
    if (new Set(r.map((x) => x.length)).size > 1) ajoute('error', 'width', g.debut + 1, n, `${n} has rows of different widths. Every row of a glyph must have the same length.`);
    const encre = r.join('').includes('#');
    if (!encre && n !== 'space' && !/^\s$/.test(n)) ajoute('warn', 'empty', g.debut + 1, n, `${n} is empty: it will show as a blank space.`);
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
  // lettres qu'on confond : dessinées pixel pour pixel pareil
  for (const [x, y] of [['O', '0'], ['l', 'I'], ['l', '1'], ['I', '1'], ['o', '0'], ['S', '5'], ['B', '8'], ['Z', '2']]) {
    const gx = p.glyphes.has(x) && grille(p, x), gy = p.glyphes.has(y) && grille(p, y);
    if (gx && gy && gx.join() === gy.join()) ajoute('info', 'look-alike', p.glyphes.get(y).debut + 1, y, `${x} and ${y} are drawn exactly the same, so readers cannot tell them apart. Change one pixel in one of them.`);
  }
  for (const [n, c] of p.composes) for (const s of c) if (!p.glyphes.has(s.nom) && !p.composes.has(s.nom)) ajoute('error', 'component-missing', 1, n, `${n} is made of "${s.nom}", which is not in the font.`);
  for (const [k] of p.crenages) for (const n of k.split(' ')) if (!p.glyphes.has(n) && !p.composes.has(n)) ajoute('warn', 'kern-missing', 1, n, `Kerning pair "${k}" uses "${n}", which is not in the font.`);
  for (const c of couverture(p)) if (c.manque.length && c.manque.length <= 12) ajoute('info', 'coverage', 1, null, `${c.nom}: ${c.ok} of ${c.total}. Missing ${c.manque.map((x) => (x === ' ' ? 'space' : x)).join(' ')}.`);
  const ordre = { error: 0, warn: 1, info: 2 };
  return out.sort((a, b) => ordre[a.niveau] - ordre[b.niveau] || a.ligne - b.ligne);
}

/** Largeur moyenne des minuscules et capitales, pour repérer les lettres hors gabarit. */
export function gabarit(p) {
  const ws = [...p.glyphes.keys()].filter((n) => /^[a-zA-Z]$/.test(n)).map((n) => grille(p, n)[0].length);
  return ws.length ? ws.reduce((a, b) => a + b, 0) / ws.length : 0;
}
