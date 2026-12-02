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
