/* Créer une police vierge à partir d'un préréglage, et doubler la résolution d'une
 * police existante (chaque pixel devient quatre) pour aller vers plus de détail. */

import { hauteur, lire, grille } from './format.js';

export const BASIC = [...' !"#$%&\'()*+,-./0123456789:;<=>?@ABCDEFGHIJKLMNOPQRSTUVWXYZ[\\]^_`abcdefghijklmnopqrstuvwxyz{|}~'];
export const MARQUES = ['acute', 'grave', 'circumflex', 'dieresis', 'tilde', 'ring', 'cedilla'];
export const COMPOSES = {
  'à': 'a grave', 'â': 'a circumflex', 'ä': 'a dieresis', 'á': 'a acute', 'ã': 'a tilde', 'å': 'a ring', 'ç': 'c cedilla',
  'é': 'e acute', 'è': 'e grave', 'ê': 'e circumflex', 'ë': 'e dieresis',
  'î': 'dotless-i circumflex', 'ï': 'dotless-i dieresis', 'í': 'dotless-i acute', 'ì': 'dotless-i grave',
  'ô': 'o circumflex', 'ö': 'o dieresis', 'ó': 'o acute', 'ò': 'o grave', 'õ': 'o tilde',
  'ù': 'u grave', 'û': 'u circumflex', 'ü': 'u dieresis', 'ú': 'u acute', 'ÿ': 'y dieresis', 'ñ': 'n tilde',
  'À': 'A grave', 'Â': 'A circumflex', 'Ä': 'A dieresis', 'Á': 'A acute', 'Å': 'A ring', 'Ç': 'C cedilla',
  'É': 'E acute', 'È': 'E grave', 'Ê': 'E circumflex', 'Ë': 'E dieresis',
  'Î': 'I circumflex', 'Ï': 'I dieresis', 'Í': 'I acute', 'Ì': 'I grave', 'Ò': 'O grave', 'Ã': 'A tilde', 'Õ': 'O tilde', 'Ô': 'O circumflex', 'Ö': 'O dieresis', 'Ó': 'O acute', 'Ñ': 'N tilde',
  'Ù': 'U grave', 'Û': 'U circumflex', 'Ü': 'U dieresis', 'Ú': 'U acute', 'Ÿ': 'Y dieresis',
};

/* Les préréglages : de la toute petite grille à la grille de détail. */
export const PRESETS = [
  { id: 'micro', nom: 'Micro', quoi: '3 by 5 letters, for tiny screens and HUDs', ascent: 6, descent: 1, cap: 5, x: 3, w: 3, esp: 1 },
  { id: 'classic', nom: 'Classic', quoi: '5 by 7, the dot-matrix standard', ascent: 9, descent: 2, cap: 7, x: 5, w: 5, esp: 1 },
  { id: 'console', nom: 'Console', quoi: '8 by 8 cells, like home computers', ascent: 7, descent: 1, cap: 7, x: 5, w: 7, esp: 1 },
  { id: 'carreau', nom: 'Carreau', quoi: 'Our complete bold demo font, 13 px', fichier: '../fonts/carreau.txt' },
  { id: 'detail16', nom: 'Detail 16', quoi: '16 px line, room for real curves', ascent: 13, descent: 3, cap: 10, x: 7, w: 8, esp: 2 },
  { id: 'display24', nom: 'Display 24', quoi: '24 px line, for titles and logos', ascent: 19, descent: 5, cap: 15, x: 11, w: 12, esp: 2 },
  { id: 'fine32', nom: 'Fine 32', quoi: '32 px line, close to drawing a typeface', ascent: 25, descent: 7, cap: 20, x: 14, w: 16, esp: 3 },
];

export function vierge({ nom = 'Untitled', auteur = '', ascent, descent, cap, x, w, esp, accents = true }) {
  const H = ascent + descent;
  const bloc = (n, largeur) => `${n}:\n` + Array.from({ length: H }, () => '.'.repeat(largeur)).join('\n') + '\n\n';
  let t = `// ${nom}, started from a blank grid.\n\nname        ${nom}\n` + (auteur ? `author      ${auteur}\n` : '') +
    `license     OFL-1.1\nversion     1.0\nascent      ${ascent}      // rows above the baseline, accents included\ndescent     ${descent}       // rows below the baseline\ncap-height  ${cap}\nx-height    ${x}\nspacing     ${esp}       // empty columns between two letters\n\n`;
  for (const ch of BASIC) {
    const larg = ch === ' ' ? Math.max(2, Math.round(w * 0.6)) : /[.,:;'!|]/.test(ch) ? Math.max(1, Math.round(w / 3)) : /[MWmw@%#&]/.test(ch) ? w + Math.max(1, Math.round(w / 3)) : w;
    t += bloc(ch === ' ' ? 'space' : ch, larg);
  }
  if (accents) {
    t += bloc('dotless-i', Math.max(1, Math.round(w / 3)));
    for (const m of MARQUES) t += bloc(m, Math.max(2, Math.round(w * 0.6)));
    t += '// Accented letters: the letter, then the mark, centred above. Draw the marks once.\n';
    for (const [ch, v] of Object.entries(COMPOSES)) {
      const [b, m] = v.split(' ');
      t += `${ch} = ${b} + ${m}\n`;
    }
  }
  return t;
}

/** Doubler la résolution : chaque pixel devient un carré de deux sur deux, et tous
 * les réglages, approches, déplacements de signes et crénages doublent avec lui. */
export function doubler(texte) {
  const DOUBLE = new Set(['ascent', 'descent', 'cap-height', 'x-height', 'spacing']);
  const out = [];
  for (const l of texte.split('\n')) {
    const t = l.trim();
    if (/^[#.]+$/.test(t)) { const r = l.replace(t, [...t].map((c) => c + c).join('')); out.push(r, r); continue; }
    const kv = t.match(/^([a-z-]+)(\s+)(-?\d+)(.*)$/);
    if (kv && DOUBLE.has(kv[1])) { out.push(`${kv[1]}${kv[2]}${+kv[3] * 2}${kv[4]}`); continue; }
    const k = t.match(/^kern\s+(\S+)\s+(\S+)\s+(-?\d+)$/);
    if (k) { out.push(`kern ${k[1]} ${k[2]} ${+k[3] * 2}`); continue; }
    if (/^\S+\s*=/.test(t) && !t.startsWith('//')) { out.push(l.replace(/\b(up|down|left|right)\s+(\d+)/g, (_, d, n) => `${d} ${+n * 2}`)); continue; }
    out.push(l);
  }
  return out.join('\n');
}

/* Les signes d'accent dessinés d'office, deux rangées au plus : chacun reste un glyphe
 * ordinaire qu'on peut redessiner, et toutes les lettres accentuées le suivent. */
export const DESSINS_MARQUES = {
  acute: ['.#', '#.'], grave: ['#.', '.#'], circumflex: ['.#.', '#.#'], dieresis: ['#.#'],
  tilde: ['.#.#', '#.#.'], ring: ['###', '#.#'], cedilla: ['.#', '#.'],
};

/** Ajouter d'un coup les lettres accentuées : les signes manquants sont dessinés, le i
 * sans point est tiré du i, et chaque lettre devient une ligne « é = e + acute ». Rien
 * n'est ajouté si la lettre de base manque. `place` dit combien de rangées manquent
 * au-dessus des capitales pour que leurs accents tiennent (0 si tout tient). */
export function ajouterAccents(p) {
  const asc = p.meta.ascent ?? 9, H = hauteur(p);
  const x = p.meta['x-height'] ?? Math.round(asc * 0.6), cap = p.meta['cap-height'] ?? asc - 2;
  const a = (n) => p.glyphes.has(n) || p.composes.has(n);
  const blocs = [], lignes = [], ajoutes = [];
  const vide = (w) => Array.from({ length: H }, () => '.'.repeat(w));
  const veut = Object.entries(COMPOSES).filter(([ch, v]) => !a(ch) && (a(v.split(' ')[0]) || (v.startsWith('dotless-i') && p.glyphes.has('i'))));
  if (!veut.length) return null;
  const marques = new Set(veut.map(([, v]) => v.split(' ')[1]));
  if (veut.some(([, v]) => v.startsWith('dotless-i')) && !a('dotless-i')) {
    const g = p.glyphes.get('i').rangs.map((i) => p.lignes[i].trim());
    blocs.push(['dotless-i', g.map((r, y) => (y < asc - x ? '.'.repeat(r.length) : r))]);
  }
  for (const m of marques) {
    if (a(m)) continue;
    const d = DESSINS_MARQUES[m], w = d[0].length, r = vide(w);
    const debut = m === 'cedilla' ? asc : asc - x - 1 - d.length;
    d.forEach((l, k) => { if (r[debut + k] !== undefined) r[debut + k] = l; });
    blocs.push([m, r]);
  }
  for (const [ch, v] of veut) {
    const [b, m] = v.split(' ');
    lignes.push(`${ch} = ${b} + ${m}`);
    ajoutes.push(ch);
  }
  let fin = 0;
  for (const g of p.glyphes.values()) fin = Math.max(fin, g.rangs.length ? g.rangs.at(-1) : g.debut);
  const L = [...p.lignes];
  L.splice(fin + 1, 0, ...blocs.flatMap(([n, r]) => ['', `${n}:`, ...r]));
  if (L.at(-1)?.trim()) L.push('');
  L.push('// Accented letters: the letter, then the mark above it. Redraw a mark and every letter follows.', ...lignes);
  const hautMarque = Math.max(...[...marques].filter((m) => m !== 'cedilla').map((m) => (a(m) ? 2 : DESSINS_MARQUES[m].length)), 0);
  const capitales = veut.some(([, v]) => /^[A-Z] /.test(v) && !v.endsWith('cedilla'));
  return { texte: L.join('\n'), ajoutes, place: capitales ? Math.max(0, hautMarque + 1 - (asc - cap)) : 0 };
}

/* Le signe d'une lettre accentuée, d'après Unicode. L'ogonek n'y est pas : il se cale à droite, pas au centre. */
const COMBINANTS = { '\u0301': 'acute', '\u0300': 'grave', '\u0302': 'circumflex', '\u0308': 'dieresis', '\u0303': 'tilde', '\u030a': 'ring',
  '\u0327': 'cedilla', '\u030c': 'caron', '\u0306': 'breve', '\u0304': 'macron', '\u030b': 'double-acute' };

/** Une lettre accentuée faite avec la lettre et le signe déjà dessinés : { texte, de: 'S + acute' }.
 * null s'il en manque un, ou si le signe ne tient pas en entier : la lettre se dessine alors à la main. */
export function lettreComposee(p, ch) {
  const d = [...ch.normalize('NFD')], m = COMBINANTS[d[1]];
  if (d.length !== 2 || !m || p.glyphes.has(ch) || p.composes.has(ch)) return null;
  if (/[dtlL]\u030c|[^cCsS]\u0327/.test(ch.normalize('NFD'))) return null; // ď ť ľ ģ ķ : un autre signe que celui du nom
  const b = /[ij]/.test(d[0]) && m !== 'cedilla' ? `dotless-${d[0]}` : d[0];
  const encre = (q, n) => (grille(q, n) || []).join('').split('#').length - 1;
  if (!encre(p, b) || !encre(p, m)) return null;
  const texte = p.lignes.join('\n').replace(/\s*$/, '') + `\n${ch} = ${b} + ${m}\n`;
  return encre(lire(texte), ch) === encre(p, b) + encre(p, m) ? { texte, de: `${b} + ${m}` } : null;
}

/** Changer le nombre de rangées au-dessus et au-dessous de la ligne de base, pour
 * toute la police : des rangées vides s'ajoutent en haut ou en bas de chaque glyphe,
 * ou s'enlèvent si elles sont vides partout. Renvoie { texte } ou { erreur }. */
export function regrille(p, ascent, descent) {
  const a0 = p.meta.ascent ?? 9, d0 = p.meta.descent ?? 2, dh = ascent - a0, db = descent - d0;
  if (ascent < 1 || descent < 0 || ascent + descent > 256) return { erreur: 'The line must keep between 1 and 256 rows.' };
  if (p.glyphes.size > 20000) return { erreur: 'Too many glyphs to change the grid here. Use the command line.' };
  // un seul passage sur les lignes : chaque rangée de glyphe est remplacée sur place
  const L = p.lignes, genants = [], neuf = new Map();
  for (const [n, g] of p.glyphes) {
    if (!g.rangs.length || g.rangs.some((r, k) => r !== g.rangs[0] + k)) continue;
    let rs = g.rangs.map((i) => L[i].trim());
    const w = rs[0].length, v = '.'.repeat(w);
    if ((dh < 0 && rs.slice(0, -dh).some((r) => r.includes('#'))) || (db < 0 && rs.slice(db).some((r) => r.includes('#')))) { genants.push(n); continue; }
    rs = dh >= 0 ? [...Array(dh).fill(v), ...rs] : rs.slice(-dh);
    rs = db >= 0 ? [...rs, ...Array(db).fill(v)] : rs.slice(0, db);
    const ind = L[g.rangs[0]].match(/^\s*/)[0];
    neuf.set(g.rangs[0], { fin: g.rangs.at(-1), rs: rs.map((r) => ind + r) });
  }
  if (genants.length) {
    const u = [...new Set(genants)].map((n) => (n === 'space' ? 'Space' : n));
    const ou = [dh < 0 ? `the top ${-dh} row${dh < -1 ? 's' : ''}` : '', db < 0 ? `the bottom ${-db} row${db < -1 ? 's' : ''}` : ''].filter(Boolean).join(' and ');
    return { erreur: `Removing ${ou} would cut pixels in ${u.slice(0, 8).join(' ')}${u.length > 8 ? ` and ${u.length - 8} more` : ''}, so nothing was changed. Move those glyphs away from that edge first (shift them, or redraw them smaller), then change the grid again.` };
  }
  const out = [];
  for (let i = 0; i < L.length; i++) { const x = neuf.get(i); if (x) { out.push(...x.rs); i = x.fin; } else out.push(L[i]); }
  // les deux réglages se changent sur leurs lignes, sans relire tout le fichier
  for (const [cle, val] of [['ascent', ascent], ['descent', descent]]) {
    const re = new RegExp(`^(\\s*${cle}\\s+)\\d+`);
    const i = out.findIndex((l) => re.test(l));
    if (i >= 0) out[i] = out[i].replace(re, `$1${val}`);
    else out.splice(Math.max(0, out.findIndex((l) => /^\s*name\s/.test(l)) + 1), 0, `${cle.padEnd(11)} ${val}`);
  }
  return { texte: out.join('\n') };
}
