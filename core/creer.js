/* Créer une police vierge à partir d'un préréglage, et doubler la résolution d'une
 * police existante (chaque pixel devient quatre) pour aller vers plus de détail. */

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
  'Î': 'I circumflex', 'Ï': 'I dieresis', 'Í': 'I acute', 'Ô': 'O circumflex', 'Ö': 'O dieresis', 'Ó': 'O acute', 'Ñ': 'N tilde',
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
      t += `${ch} = ${b} + ${m}${/^[A-Z]$/.test(b) && m !== 'cedilla' ? ` up ${Math.max(1, cap - x)}` : ''}\n`;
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
