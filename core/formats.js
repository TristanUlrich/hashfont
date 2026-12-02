/* Les autres sorties : BDF (le format bitmap des systèmes Unix et de nombreux
 * outils), YAFF (le format texte de monobit, qui ouvre une soixantaine de formats),
 * la planche de sprites PNG avec ses positions pour les moteurs de jeu, et l'extrait
 * CSS prêt à coller. */
import { grille, hauteur } from './format.js';

const car = (n) => (n === 'space' ? ' ' : [...n].length === 1 ? n : null);
const tous = (p) => [...p.glyphes.keys(), ...p.composes.keys()]
  .map((n) => ({ n, ch: car(n), r: grille(p, n) }))
  .filter((g) => g.ch && g.r);

export function bdf(p) {
  const H = hauteur(p), A = p.meta.ascent || 9, D = p.meta.descent ?? 2, esp = p.meta.spacing ?? 1;
  const gs = tous(p);
  const W = Math.max(...gs.map((g) => g.r[0].length));
  const nom = String(p.meta.name || 'Pixel').replace(/[^A-Za-z0-9]/g, '');
  let t = `STARTFONT 2.1\nFONT -${nom}-${nom}-Medium-R-Normal--${H}-${H * 10}-75-75-P-${W * 10}-ISO10646-1\nSIZE ${H} 75 75\nFONTBOUNDINGBOX ${W} ${H} 0 ${-D}\n`;
  t += `STARTPROPERTIES 4\nFONT_ASCENT ${A}\nFONT_DESCENT ${D}\nFAMILY_NAME "${propre(p.meta.name) || 'Pixel'}"\nCOPYRIGHT "${propre(p.meta.license)}"\nENDPROPERTIES\nCHARS ${gs.length}\n`;
  for (const g of gs) {
    const w = g.r[0].length, cp = g.ch.codePointAt(0);
    t += `STARTCHAR U+${cp.toString(16).toUpperCase().padStart(4, '0')}\nENCODING ${cp}\nSWIDTH ${Math.round(((w + esp) * 1000) / H)} 0\nDWIDTH ${w + esp} 0\nBBX ${w} ${H} 0 ${-D}\nBITMAP\n`;
    for (const row of g.r) {
      const octets = Math.ceil(w / 8);
      let v = 0n;
      for (let x = 0; x < octets * 8; x++) v = (v << 1n) | (row[x] === '#' ? 1n : 0n);
      t += v.toString(16).toUpperCase().padStart(octets * 2, '0') + '\n';
    }
    t += 'ENDCHAR\n';
  }
  return t + 'ENDFONT\n';
}

export function yaff(p) {
  const D = p.meta.descent ?? 2, esp = p.meta.spacing ?? 1;
  let t = `yaff: 1.0.4\nname: ${propre(p.meta.name) || 'Pixel'}\nfamily: ${propre(p.meta.name) || 'Pixel'}\n`;
  if (p.meta.author) t += `author: ${p.meta.author}\n`;
  if (p.meta.license) t += `notice: ${p.meta.license}\n`;
  t += `shift-up: ${-D}\nright-bearing: ${esp}\n\n`;
  for (const g of tous(p)) {
    t += `u+${g.ch.codePointAt(0).toString(16).padStart(4, '0')}:\n`;
    for (const row of g.r) t += '    ' + row.replace(/#/g, '@') + '\n';
    t += '\n';
  }
  return t;
}

/** Planche de sprites : toutes les lettres alignées, et le JSON de leurs positions. */
export async function planche(p, echelle = 1) {
  const H = hauteur(p), gs = tous(p), parLigne = 16;
  const W = Math.max(...gs.map((g) => g.r[0].length));
  const cv = new OffscreenCanvas((W + 1) * parLigne * echelle, (H + 1) * Math.ceil(gs.length / parLigne) * echelle);
  const c = cv.getContext('2d');
  c.fillStyle = '#000';
  const pos = {};
  gs.forEach((g, i) => {
    const x0 = (i % parLigne) * (W + 1), y0 = Math.floor(i / parLigne) * (H + 1);
    g.r.forEach((row, y) => [...row].forEach((v, x) => v === '#' && c.fillRect((x0 + x) * echelle, (y0 + y) * echelle, echelle, echelle)));
    pos[g.ch] = { x: x0 * echelle, y: y0 * echelle, w: g.r[0].length * echelle, h: H * echelle, advance: (g.r[0].length + (p.meta.spacing ?? 1)) * echelle };
  });
  const png = new Uint8Array(await (await cv.convertToBlob({ type: 'image/png' })).arrayBuffer());
  return { png, json: JSON.stringify({ font: p.meta.name, lineHeight: H * echelle, baseline: (p.meta.ascent || 9) * echelle, glyphs: pos }, null, 1) };
}

// a name or license written into an exported file: letters, digits, spaces and simple punctuation only,
// so it cannot close a CSS string or start a new BDF or YAFF property
const propre = (s) => String(s ?? '').replace(/[^\p{L}\p{N} .,_()&+'-]/gu, '').slice(0, 120);
export function css(p, fichier) {
  const nom = propre(p.meta.name) || 'Pixel', H = hauteur(p);
  fichier = String(fichier).replace(/[^\w .()-]/g, '_');
  return `@font-face {
  font-family: "${nom}";
  src: url("${fichier}.woff2") format("woff2"),
       url("${fichier}.ttf") format("truetype");
  font-display: swap;
}

/* Sharp at every whole multiple of ${H} px: ${H}, ${H * 2}, ${H * 3}, ${H * 4}... */
.${nom.toLowerCase().replace(/[^a-z0-9]/g, '')} {
  font-family: "${nom}", monospace;
  font-size: ${H * 2}px;
  line-height: 1;
  -webkit-font-smoothing: none;
  font-smooth: never;
}
`;
}
