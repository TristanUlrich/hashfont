/* Les autres sorties : BDF (le format bitmap des systèmes Unix et de nombreux
 * outils), YAFF (le format texte de monobit, qui ouvre une soixantaine de formats),
 * la planche de sprites PNG avec ses positions pour les moteurs de jeu, et l'extrait
 * CSS prêt à coller. */
import { grille, hauteur } from './format.js';
import { png as pngRGBA } from './moteurs.js';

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
  // l'auteur va dans FOUNDRY : l'import le relit là, il ne se perd plus à l'aller-retour (retour de Jens)
  const fonderie = propre(p.meta.author);
  t += `STARTPROPERTIES ${fonderie ? 5 : 4}\nFONT_ASCENT ${A}\nFONT_DESCENT ${D}\nFAMILY_NAME "${propre(p.meta.name) || 'Pixel'}"\n${fonderie ? `FOUNDRY "${fonderie}"\n` : ''}COPYRIGHT "${propre(p.meta.license)}"\nENDPROPERTIES\nCHARS ${gs.length}\n`;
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
  -moz-osx-font-smoothing: grayscale;
  font-smooth: never;
}
`;
}

/* Trois sorties pour des cibles précises, chacune écrite d'après sa spécification lue à la
 * source le 7/12/2026 :
 * - minecraft() : pack de ressources Java, fournisseur « bitmap » (minecraft.wiki, Font definition) ;
 * - playdate() : .fnt texte UTF-8 et sa table PNG 1 bit (cranksters/playdate-reverse-engineering,
 *   recoupé avec l'exportateur Playdate de Bits'N'Picas) ;
 * - fntWindows() : Windows 3.x .FNT version 2.0, tel que le lit convfont (FontLibC, TI-84 Plus CE).
 * Les règles que chaque cible impose sont contrôlées par cibles() dans controle.js. */
const tries = (p) => tous(p).map((g) => ({ ...g, cp: g.ch.codePointAt(0), w: g.r[0].length })).sort((a, b) => a.cp - b.cp);
const vide = (g) => !g.r.some((l) => l.includes('#'));
const fichierSur = (s) => String(s || 'font').toLowerCase().replace(/[^a-z0-9_.-]+/g, '_').replace(/^_+|_+$/g, '') || 'font';
const enc = (t) => new TextEncoder().encode(t);

/** Minecraft Java : les fichiers d'un pack de ressources, [chemin, octets]. Les glyphes sont blancs
 * (le jeu les teinte) sur une grille régulière de 16 colonnes ; le jeu mesure la largeur de chaque
 * glyphe à sa dernière colonne d'encre. Les caractères sans encre (espace) passent par le
 * fournisseur « space ». Les caractères hors du BMP ne sont pas écrits (voir cibles()). */
export async function minecraft(p, deflate, nom = p.meta.name) {
  const H = hauteur(p), A = p.meta.ascent || 9, esp = p.meta.spacing ?? 1, base = fichierSur(nom);
  const gs = tries(p).filter((g) => g.cp <= 0xffff && g.cp > 0x20 || g.ch === ' ');
  const blancs = gs.filter(vide), pleins = gs.filter((g) => !vide(g));
  const W = Math.max(1, ...pleins.map((g) => g.w)), cols = 16, rangs = Math.max(1, Math.ceil(pleins.length / cols));
  const pg = { w: W * cols, h: H * rangs }; pg.alpha = new Uint8Array(pg.w * pg.h);
  const chars = [];
  pleins.forEach((g, i) => {
    const x0 = (i % cols) * W, y0 = Math.floor(i / cols) * H;
    g.r.forEach((row, y) => { for (let x = 0; x < row.length; x++) if (row[x] === '#') pg.alpha[(y0 + y) * pg.w + x0 + x] = 255; });
    (chars[Math.floor(i / cols)] ??= []).push(g.ch);
  });
  const lignes = chars.map((l) => l.join('').padEnd(cols, '\u0000'));
  const providers = [];
  if (blancs.length) providers.push({ type: 'space', advances: Object.fromEntries(blancs.map((g) => [g.ch, g.w + esp])) });
  if (pleins.length) providers.push({ type: 'bitmap', file: `minecraft:font/${base}.png`, ascent: A, height: H, chars: lignes });
  const mcmeta = { pack: { description: `${propre(p.meta.name) || 'Pixel'} font, made with hashfont`, min_format: 65, max_format: 65 } };
  return [
    ['pack.mcmeta', enc(JSON.stringify(mcmeta, null, 2) + '\n')],
    ['assets/minecraft/font/default.json', enc(JSON.stringify({ providers }, null, 2) + '\n')],
    [`assets/minecraft/textures/font/${base}.png`, await pngRGBA(pg, deflate)],
  ];
}

/** PNG 1 bit en palette : 0 transparent, 1 noir. `bit(x, y)` dit si le pixel est encré. */
const crcT = new Int32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c; });
const crc = (b) => { let c = -1; for (let i = 0; i < b.length; i++) c = crcT[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
export async function png1bit(w, h, bit, deflate) {
  const ligne = Math.ceil(w / 8) + 1, brut = new Uint8Array(ligne * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (bit(x, y)) brut[y * ligne + 1 + (x >> 3)] |= 0x80 >> (x & 7);
  const bloc = (type, data) => {
    const t = new Uint8Array(4 + data.length); for (let i = 0; i < 4; i++) t[i] = type.charCodeAt(i); t.set(data, 4);
    const o = new Uint8Array(12 + data.length), v = new DataView(o.buffer);
    v.setUint32(0, data.length); o.set(t, 4); v.setUint32(8 + data.length, crc(t)); return o;
  };
  const ihdr = new Uint8Array(13), v = new DataView(ihdr.buffer); v.setUint32(0, w); v.setUint32(4, h); ihdr[8] = 1; ihdr[9] = 3;
  const parts = [Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10]), bloc('IHDR', ihdr), bloc('PLTE', Uint8Array.from([255, 255, 255, 0, 0, 0])), bloc('tRNS', Uint8Array.from([0])), bloc('IDAT', await deflate(brut)), bloc('IEND', new Uint8Array(0))];
  const out = new Uint8Array(parts.reduce((s, x) => s + x.length, 0)); let o = 0; for (const x of parts) { out.set(x, o); o += x.length; }
  return out;
}

/** Playdate : `nom.fnt` et sa table `nom-table-L-H.png` (le nom que le SDK attend), [chemin, octets].
 * Glyphes calés à gauche dans des cases égales, 16 par rangée, dans l'ordre des lignes du .fnt ;
 * `tracking` porte l'espace entre lettres ; les paires de crénage suivent. */
export async function playdate(p, deflate, nom = p.meta.name) {
  const H = hauteur(p), esp = p.meta.spacing ?? 1, base = fichierSur(nom);
  const gs = tries(p).filter((g) => g.cp >= 0x20 && g.cp <= 0x3ffff);
  const W = Math.max(1, ...gs.map((g) => g.w)), cols = Math.max(1, Math.min(16, gs.length)), rangs = Math.max(1, Math.ceil(gs.length / cols));
  const png = await png1bit(W * cols, H * rangs, (x, y) => {
    const g = gs[Math.floor(y / H) * cols + Math.floor(x / W)];
    return !!g && g.r[y % H][x % W] === '#';
  }, deflate);
  const jeton = (g) => (g.ch === ' ' ? 'space' : g.ch);
  const L = [`-- ${propre(p.meta.name) || 'Pixel'}, made with hashfont${propre(p.meta.license) ? '. License: ' + propre(p.meta.license) : ''}`, `tracking=${esp}`, ''];
  for (const g of gs) L.push(`${jeton(g)}\t${g.w}`);
  const parNom = new Map(gs.map((g) => [g.n, g]));
  const k = [...(p.crenages || new Map())].map(([cle, v]) => { const [a, b] = cle.split(' ').map((n) => parNom.get(n)); return a && b && a.ch !== ' ' && b.ch !== ' ' ? `${a.ch}${b.ch}\t${v}` : null; }).filter(Boolean);
  if (k.length) L.push('', ...k);
  return [[`${base}.fnt`, enc(L.join('\n') + '\n')], [`${base}-table-${W}-${H}.png`, png]];
}

/** Windows 3.x .FNT, version 2.0 (table de 4 octets par caractère), lu par convfont pour FontLibC.
 * Un octet par caractère : seuls U+0000 à U+00FF entrent, dans une plage continue ; un trou devient
 * un glyphe blanc de la largeur de l'espace. Chaque glyphe a sa largeur d'avance (espacement compris),
 * les octets sont rangés en colonnes de 8 pixels, bit de poids fort à gauche. */
export function fntWindows(p) {
  const H = hauteur(p), A = p.meta.ascent || 9, esp = p.meta.spacing ?? 1;
  const gs = tries(p).filter((g) => g.cp <= 0xff);
  const parCp = new Map(gs.map((g) => [g.cp, g]));
  const prem = gs.length ? gs[0].cp : 0x20, dern = gs.length ? gs.at(-1).cp : 0x20;
  const blanc = Math.max(1, (parCp.get(0x20)?.w ?? 3) + esp);
  const cases = [];
  for (let cp = prem; cp <= dern; cp++) { const g = parCp.get(cp); cases.push(g ? { r: g.r, w: g.w + esp } : { r: null, w: blanc }); }
  const nom = String(propre(p.meta.name) || 'Pixel').replace(/[^\x20-\x7e]/g, '');
  const droits = String(propre(p.meta.license) ? `${nom}. ${propre(p.meta.license)}` : nom).replace(/[^\x20-\x7e]/g, '').slice(0, 59);
  const ENTETE = 118, table = ENTETE, bitsDebut = table + (cases.length + 1) * 4;
  const largeurs = cases.map((c) => c.w), maxW = Math.max(...largeurs), fixe = new Set(largeurs).size === 1;
  const bits = []; const offs = [];
  for (const c of cases) {
    offs.push(bitsDebut + bits.length);
    const colonnes = Math.ceil(c.w / 8);
    for (let col = 0; col < colonnes; col++) for (let y = 0; y < H; y++) {
      let b = 0; for (let k = 0; k < 8; k++) { const x = col * 8 + k; if (c.r && c.r[y][x] === '#') b |= 0x80 >> k; }
      bits.push(b);
    }
  }
  const faceDebut = bitsDebut + bits.length, total = faceDebut + nom.length + 1;
  const out = new Uint8Array(total), v = new DataView(out.buffer);
  const w16 = (o, x) => v.setUint16(o, x & 0xffff, true), w32 = (o, x) => v.setUint32(o, x >>> 0, true);
  w16(0, 0x200); w32(2, total);
  for (let i = 0; i < droits.length; i++) out[6 + i] = droits.charCodeAt(i);
  w16(66, 0);                    // dfType : raster, bits dans le fichier
  w16(68, H); w16(70, 100); w16(72, 100); // taille nominale, résolutions
  w16(74, A); w16(76, 0); w16(78, 0);     // ascent, interlignes
  out[80] = 0; out[81] = 0; out[82] = 0;  // italique, souligné, barré
  w16(83, 400); out[85] = 0;              // graisse normale, jeu ANSI
  w16(86, fixe ? largeurs[0] : 0); w16(88, H); out[90] = fixe ? 0 : 1;
  w16(91, parCp.get(0x58) ? parCp.get(0x58).w + esp : Math.round(largeurs.reduce((a, b) => a + b, 0) / largeurs.length)); w16(93, maxW);
  out[95] = prem; out[96] = dern;
  out[97] = parCp.has(0x3f) ? 0x3f - prem : 0; out[98] = 0x20 >= prem && 0x20 <= dern ? 0x20 - prem : 0;
  w16(99, ((Math.ceil(maxW / 8) + 1) & ~1)); w32(101, 0); w32(105, faceDebut); w32(109, 0); w32(113, bitsDebut); out[117] = 0;
  cases.forEach((c, i) => { w16(table + i * 4, c.w); w16(table + i * 4 + 2, offs[i]); });
  w16(table + cases.length * 4, 0); w16(table + cases.length * 4 + 2, faceDebut); // entrée sentinelle
  out.set(bits, bitsDebut);
  for (let i = 0; i < nom.length; i++) out[faceDebut + i] = nom.charCodeAt(i);
  return out;
}
