/* Ce qui a changé entre deux versions d'une police : glyphes dessinés ajoutés, retirés ou
 * modifiés (avec leurs pixels), lettres composées qui suivent, réglages et crénages.
 * Sert à `hashfont diff`, au pilote git et à l'action GitHub. */

import { lire, grille } from './format.js';

const comptes = (a, b) => {
  let plus = 0, moins = 0;
  const H = Math.max(a?.length || 0, b?.length || 0), W = Math.max(a?.[0]?.length || 0, b?.[0]?.length || 0);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const A = a?.[y]?.[x] === '#', B = b?.[y]?.[x] === '#';
    if (B && !A) plus++; if (A && !B) moins++;
  }
  return { plus, moins };
};

export function difference(texteA, texteB) {
  const a = lire(texteA || ''), b = lire(texteB || '');
  const glyphes = [];
  const noms = new Set([...a.glyphes.keys(), ...b.glyphes.keys()]);
  for (const n of noms) {
    const avant = a.glyphes.has(n) ? grille(a, n) : null, apres = b.glyphes.has(n) ? grille(b, n) : null;
    if (avant && apres && avant.join('\n') === apres.join('\n')) continue;
    glyphes.push({ nom: n, avant, apres, ...comptes(avant, apres) });
  }
  // les lettres composées dont l'image change (une marque redessinée change é, è, ê…)
  const suivent = [];
  for (const n of new Set([...a.composes.keys(), ...b.composes.keys()])) {
    const x = a.composes.has(n) ? grille(a, n) : null, y = b.composes.has(n) ? grille(b, n) : null;
    if ((x || []).join('\n') !== (y || []).join('\n')) suivent.push({ nom: n, avant: x, apres: y });
  }
  const reglages = [];
  for (const k of new Set([...Object.keys(a.meta), ...Object.keys(b.meta)])) if (a.meta[k] !== b.meta[k]) reglages.push({ cle: k, avant: a.meta[k], apres: b.meta[k] });
  const crenages = [];
  for (const k of new Set([...a.crenages.keys(), ...b.crenages.keys()])) if (a.crenages.get(k) !== b.crenages.get(k)) crenages.push({ paire: k, avant: a.crenages.get(k), apres: b.crenages.get(k) });
  return { glyphes, suivent, reglages, crenages, police: a.glyphes.size > 0 || b.glyphes.size > 0, hauteur: [a, b].map((q) => (q.meta.ascent ?? 9)) };
}

/* Le dessin en texte : deux caractères par pixel pour qu'il soit carré dans un terminal.
 * Avant : ██ plein, ·  vide. Après : ++ ajouté, -- retiré (en couleur : vert et rouge). */
const VERT = '\x1b[32m', ROUGE = '\x1b[31m', GRIS = '\x1b[2m', FIN = '\x1b[0m';
function cote(avant, apres, couleur) {
  const H = Math.max(avant?.length || 0, apres?.length || 0);
  const Wa = avant?.[0]?.length || 0, Wb = apres?.[0]?.length || 0;
  const vide = couleur ? `${GRIS}· ${FIN}` : '· ';
  const lignes = [], encre = (y) => (avant?.[y] || '').includes('#') || (apres?.[y] || '').includes('#');
  // les rangées vides des deux côtés, en haut et en bas, sont retirées : le dessin reste court
  let y0 = 0, y1 = H - 1;
  while (y0 < y1 && !encre(y0)) y0++;
  while (y1 > y0 && !encre(y1)) y1--;
  for (let y = y0; y <= y1; y++) {
    let g = '', d = '';
    for (let x = 0; x < Wa; x++) g += avant[y]?.[x] === '#' ? '██' : vide;
    for (let x = 0; x < Math.max(Wa, Wb); x++) {
      const A = avant?.[y]?.[x] === '#', B = apres?.[y]?.[x] === '#';
      if (x >= Wb && !A) { d += '  '; continue; }
      d += A && B ? '██' : B ? (couleur ? `${VERT}██${FIN}` : '++') : A ? (couleur ? `${ROUGE}░░${FIN}` : '--') : vide;
    }
    lignes.push([g, d]);
  }
  return { lignes, Wa };
}

const titre = (gl) => `${gl.nom === 'space' ? 'space' : gl.nom}${!gl.avant ? '  (new)' : !gl.apres ? '  (removed)' : ''}  +${gl.plus} -${gl.moins}`;

/** Le compte rendu en texte, pour le terminal (couleur) ou un commentaire GitHub (sans). */
export function enTexte(d, { couleur = false, max = 60 } = {}) {
  const out = [];
  for (const r of d.reglages) out.push(`${r.cle}  ${r.avant ?? '(none)'} → ${r.apres ?? '(none)'}`);
  for (const c of d.crenages) out.push(`kern ${c.paire}  ${c.avant ?? 0} → ${c.apres ?? 0}`);
  if (out.length) out.push('');
  for (const gl of d.glyphes.slice(0, max)) {
    const { lignes, Wa } = cote(gl.avant, gl.apres, couleur);
    out.push(couleur ? `\x1b[1m${titre(gl)}${FIN}` : titre(gl));
    const larg = Math.max(Wa * 2, 6);
    out.push(`${'before'.padEnd(larg)}   after`);
    for (const [g, dd] of lignes) out.push(`${g}${' '.repeat(larg - Wa * 2)}   ${dd}`.trimEnd());
    out.push('');
  }
  if (d.glyphes.length > max) out.push(`… and ${d.glyphes.length - max} more glyphs.`);
  if (d.suivent.length) out.push(`Composed letters that change with them: ${d.suivent.map((s) => s.nom).join(' ')}`);
  return out.join('\n').trimEnd();
}

export function resume(d) {
  const n = d.glyphes.length, p = (k, m) => `${k} ${m}${k > 1 ? 's' : ''}`;
  const parts = [];
  if (n) parts.push(p(n, 'glyph') + ' changed');
  if (d.suivent.length) parts.push(p(d.suivent.length, 'composed letter') + ' follow');
  if (d.reglages.length) parts.push(p(d.reglages.length, 'setting'));
  if (d.crenages.length) parts.push(p(d.crenages.length, 'kerning pair'));
  return parts.length ? parts.join(', ') : 'No visible change.';
}
