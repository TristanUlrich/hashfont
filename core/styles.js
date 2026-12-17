/* Styles calculés : à partir d'un seul dessin, un autre style de la même police, rendu comme un fichier hashfont
 * complet (texte), que l'on peut ouvrir, retoucher et exporter comme n'importe quelle police.
 * Gras : chaque pixel s'étend d'une colonne vers la droite. Italique : les rangées glissent vers la droite en
 * montant, d'un pixel toutes les « pas » rangées, la ligne de base reste en place. Contour : seul le bord extérieur
 * de chaque trait reste, une case autour. Large : chaque colonne est doublée.
 * Tout le reste du fichier (notes, réglages, lettres composées, crénages) est gardé ; seules les rangées des glyphes
 * et les réglages qui dépendent de la taille changent. */

import { lire, hauteur } from './format.js';

export const STYLES = {
  bold: { nom: 'Bold', quoi: 'Every stem one pixel thicker' },
  italic: { nom: 'Italic', quoi: 'Rows slide right as they rise, the baseline stays' },
  outline: { nom: 'Outline', quoi: 'Only the outer edge of each stroke' },
  wide: { nom: 'Wide', quoi: 'Every column doubled' },
};

const rangs = (g, L) => g.rangs.map((i) => L[i].trim());

// chaque transformation reçoit les rangées d'un glyphe (chaînes de « # » et « . ») et rend les nouvelles
function gras(R) {
  return R.map((r) => { const s = r + '.'; let o = ''; for (let x = 0; x < s.length; x++) o += s[x] === '#' || s[x - 1] === '#' ? '#' : '.'; return o; });
}
function large(R) { return R.map((r) => [...r].map((c) => c + c).join('')); }
function contour(R) {
  const H = R.length, W = R[0]?.length || 0, encre = (x, y) => R[y]?.[x] === '#';
  const out = [];
  for (let y = -1; y <= H; y++) {
    let o = '';
    for (let x = -1; x <= W; x++) {
      let pres = false;
      if (!encre(x, y)) for (let dy = -1; dy <= 1 && !pres; dy++) for (let dx = -1; dx <= 1; dx++) if (encre(x + dx, y + dy)) { pres = true; break; }
      o += pres ? '#' : '.';
    }
    out.push(o);
  }
  return out;
}
// italique : décalage de la rangée y (0 en haut) ; la rangée juste au-dessus de la ligne de base ne bouge pas
const decalage = (y, asc, pas) => Math.floor((asc - 1 - y) / pas);
const pencher = (R, asc, pas, min, max) => R.map((r, y) => { const d = decalage(y, asc, pas) - min; return '.'.repeat(d) + r + '.'.repeat(max - min - d); });
// colonnes vides créées par la pente, à gauche et à droite (les marges dessinées restent) : on les retire, l'espacement ne gonfle pas
function rognure(R, S) {
  if (!R.some((r) => r.includes('#'))) return [0, S[0].length - R[0].length];   // un glyphe vide (l'espace) garde sa largeur
  const vides = (T, fin) => { let n = 0; const w = T[0].length; while (n < w && T.every((r) => r[fin ? w - 1 - n : n] === '.')) n++; return n; };
  return [vides(S, false) - vides(R, false), vides(S, true) - vides(R, true)];
}
function italique(R, asc, pas, min, max, [g, d]) { return pencher(R, asc, pas, min, max).map((r) => r.slice(g, r.length - d)); }

/** Rend { texte, nom } : la police dans le style demandé, ou { erreur }. */
export function deriver(texte, style) {
  if (!STYLES[style]) return { erreur: `Unknown style: ${style}. Choose ${Object.keys(STYLES).join(', ')}.` };
  const p = lire(texte), L = p.lignes, H = hauteur(p), asc = p.meta.ascent ?? 9;
  if (!p.glyphes.size) return { erreur: 'This file has no glyphs.' };
  const cap = p.meta['cap-height'] ?? asc - 2, pas = Math.max(2, Math.round(cap / 2.4));
  const min = decalage(H - 1, asc, pas), max = decalage(0, asc, pas);
  // les signes posés sur d'autres lettres (accents) gardent toute leur largeur penchée, pour rester alignés sur la lettre
  const signes = new Set([...p.composes.values()].flatMap((c) => c.slice(1).map((x) => x.nom)));
  let courant = '';
  // une police à chasse fixe garde toutes ses colonnes : chaque glyphe grandit d'autant, la chasse reste fixe
  const chasse = p.meta['fixed-width'] != null;
  const rogne = new Map();
  if (style === 'italic') {
    for (const g of p.glyphes.values()) if (g.rangs.length && !signes.has(g.nom)) { const R = rangs(g, L); rogne.set(g.nom, rognure(R, pencher(R, asc, pas, min, max))); }
    // les chiffres gardent une largeur commune (horloges, scores) : on n'en retire que ce que tous peuvent perdre
    const ch = [...'0123456789'].filter((c) => rogne.has(c));
    if (ch.length) { const m = [0, 1].map((k) => Math.min(...ch.map((c) => rogne.get(c)[k]))); ch.forEach((c) => rogne.set(c, m)); }
    // chasse fixe : tous les glyphes perdent la même chose, ils restent de même largeur
    if (chasse) { const m = [0, 1].map((k) => Math.min(...[...rogne.values()].map((r) => r[k]))); for (const g of p.glyphes.values()) rogne.set(g.nom, m); }
  }
  const fx = { bold: gras, wide: large, outline: contour, italic: (R) => italique(R, asc, pas, min, max, rogne.get(courant) || [0, 0]) }[style];
  // les rangées de chaque glyphe, remplacées sur place (contour : une rangée de plus en haut et en bas)
  const debut = new Map();
  for (const g of p.glyphes.values()) if (g.rangs.length) debut.set(g.rangs[0], g);
  const sautees = new Set([...p.glyphes.values()].flatMap((g) => g.rangs.slice(1)));
  const ancien = p.meta.name || 'Untitled', nom = `${ancien} ${STYLES[style].nom}`;
  const out = [];
  L.forEach((l, i) => {
    if (sautees.has(i)) return;
    const g = debut.get(i);
    if (g) { const pre = l.match(/^\s*/)[0]; courant = g.nom; fx(rangs(g, L)).forEach((r) => out.push(pre + r)); return; }
    const t = l.trim();
    const kv = t.match(/^([a-z-]+)(\s+)(.*)$/);
    if (kv && kv[1] !== 'kern' && !t.startsWith('//')) {
      const [, k, esp, reste] = kv, n = reste.match(/^(-?\d+)(.*)$/);
      if (k === 'name') { out.push(l.replace(reste, nom + (reste.match(/\s+\/\/.*$/)?.[0] || ''))); return; }
      if (n) {
        let v = +n[1];
        // contour : le trait grandit d'une case tout autour ; la case du bas se pose sur la ligne de base
        if (style === 'outline' && (k === 'ascent' || k === 'cap-height' || k === 'x-height')) v += 2;
        if (style === 'outline' && k === 'fixed-width') v += 2;
        if (style === 'bold' && k === 'fixed-width') v += 1;
        if (style === 'italic' && k === 'fixed-width') { const r = rogne.values().next().value || [0, 0]; v += max - min - r[0] - r[1]; }
        if (style === 'wide' && (k === 'spacing' || k === 'fixed-width')) v *= 2;
        out.push(`${k}${esp}${v}${n[2]}`); return;
      }
    }
    const kern = t.match(/^kern\s+(\S+)\s+(\S+)\s+(-?\d+)$/);
    if (kern && style === 'wide') { out.push(`kern ${kern[1]} ${kern[2]} ${+kern[3] * 2}`); return; }
    if (style === 'wide' && /^\S+\s*=/.test(t) && !t.startsWith('//')) { out.push(l.replace(/\b(left|right)\s+(\d+)/g, (_, d, k) => `${d} ${+k * 2}`)); return; }
    out.push(l);
  });
  return { texte: out.join('\n'), nom };
}
