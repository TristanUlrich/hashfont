/* Les sorties pour les moteurs de jeu et les petits écrans, sans dépendance, dans le
 * navigateur comme dans Node :
 * - atlas() range les glyphes sur une ou plusieurs pages de texture (1 pixel d'écart) ;
 * - png() écrit une page en PNG (blanc et transparence), avec la compression qu'on lui donne ;
 * - bmfont() écrit le .fnt texte d'AngelCode BMFont, lu par Godot, Phaser, libGDX, LÖVE,
 *   MonoGame, Cocos, Defold et la plupart des moteurs ;
 * - adafruitGFX() écrit l'en-tête C de la bibliothèque Adafruit GFX (Arduino, ESP32,
 *   écrans OLED et TFT), glyphes rognés à leur encre, bits serrés. */
import { grille, hauteur } from './format.js';

const car = (n) => (n === 'space' ? ' ' : [...n].length === 1 ? n : null);
const tous = (p) => [...p.glyphes.keys(), ...p.composes.keys()]
  .map((n) => ({ n, ch: car(n), r: grille(p, n) }))
  .filter((g) => g.ch && g.r)
  .map((g) => ({ ...g, cp: g.ch.codePointAt(0) }))
  .sort((a, b) => a.cp - b.cp);
const sur = (s) => String(s ?? '').replace(/[^\p{L}\p{N} .,_()&+'-]/gu, '').slice(0, 120);

/** Pages de texture d'au plus `max` pixels de côté ; chaque glyphe garde la hauteur de la police. */
export function atlas(p, { echelle = 1, max = 2048 } = {}) {
  const H = hauteur(p) * echelle, gs = tous(p), pages = [], glyphes = [];
  // une page à peu près carrée : la largeur des rangées suit la surface totale des glyphes
  const surface = gs.reduce((s, g) => s + (g.r[0].length * echelle + 1) * (H + 1), 0);
  max = Math.min(max, 2 ** Math.ceil(Math.log2(Math.max(64, Math.sqrt(surface) * 1.05))));
  let page = null, x = 1, y = 1;
  const nouvelle = () => { page = { lignes: [], w: 0, h: 0 }; pages.push(page); x = 1; y = 1; };
  nouvelle();
  for (const g of gs) {
    const w = g.r[0].length * echelle;
    if (x + w + 1 > max) { x = 1; y += H + 1; }
    if (y + H + 1 > max) nouvelle();
    glyphes.push({ ch: g.ch, cp: g.cp, n: g.n, r: g.r, page: pages.length - 1, x, y, w, h: H });
    page.w = Math.max(page.w, x + w + 1); page.h = Math.max(page.h, y + H + 1);
    x += w + 1;
  }
  // des côtés en puissances de deux, que les vieux moteurs et les cartes graphiques préfèrent
  const p2 = (v) => 2 ** Math.ceil(Math.log2(Math.max(8, v)));
  for (const pg of pages) { pg.w = p2(pg.w); pg.h = p2(pg.h); pg.alpha = new Uint8Array(pg.w * pg.h); }
  for (const g of glyphes) {
    const pg = pages[g.page];
    g.r.forEach((row, ry) => { for (let rx = 0; rx < row.length; rx++) if (row[rx] === '#') {
      for (let dy = 0; dy < echelle; dy++) pg.alpha.fill(255, (g.y + ry * echelle + dy) * pg.w + g.x + rx * echelle, (g.y + ry * echelle + dy) * pg.w + g.x + (rx + 1) * echelle);
    } });
  }
  return { echelle, H, pages, glyphes };
}

const crcT = new Int32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c; });
const crc = (b) => { let c = -1; for (let i = 0; i < b.length; i++) c = crcT[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
/** Une page en PNG RGBA : pixels blancs, fond transparent. `deflate` rend le flux zlib (Node : deflateSync ;
 * navigateur : CompressionStream('deflate')). */
export async function png(pg, deflate) {
  const brut = new Uint8Array((pg.w * 4 + 1) * pg.h);
  for (let y = 0; y < pg.h; y++) {
    const o = y * (pg.w * 4 + 1);
    for (let x = 0; x < pg.w; x++) { const a = pg.alpha[y * pg.w + x]; if (a) { const i = o + 1 + x * 4; brut[i] = brut[i + 1] = brut[i + 2] = 255; brut[i + 3] = a; } }
  }
  const z = await deflate(brut);
  const bloc = (type, data) => {
    const t = new Uint8Array(4 + data.length); for (let i = 0; i < 4; i++) t[i] = type.charCodeAt(i); t.set(data, 4);
    const o = new Uint8Array(12 + data.length), v = new DataView(o.buffer);
    v.setUint32(0, data.length); o.set(t, 4); v.setUint32(8 + data.length, crc(t)); return o;
  };
  const ihdr = new Uint8Array(13), v = new DataView(ihdr.buffer); v.setUint32(0, pg.w); v.setUint32(4, pg.h); ihdr[8] = 8; ihdr[9] = 6;
  const parts = [Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10]), bloc('IHDR', ihdr), bloc('IDAT', z), bloc('IEND', new Uint8Array(0))];
  const out = new Uint8Array(parts.reduce((s, x) => s + x.length, 0)); let o = 0; for (const x of parts) { out.set(x, o); o += x.length; }
  return out;
}

/** Le .fnt texte d'AngelCode BMFont. `fichier` est le nom de base des pages (fichier_0.png...). */
export function bmfont(p, fichier, a) {
  const esp = (p.meta.spacing ?? 1) * a.echelle, nom = sur(p.meta.name) || 'Pixel';
  const L = [`info face="${nom}" size=${a.H} bold=0 italic=0 charset="" unicode=1 stretchH=100 smooth=0 aa=1 padding=0,0,0,0 spacing=1,1 outline=0`,
    `common lineHeight=${a.H} base=${(p.meta.ascent || 9) * a.echelle} scaleW=${a.pages[0].w} scaleH=${a.pages[0].h} pages=${a.pages.length} packed=0 alphaChnl=0 redChnl=4 greenChnl=4 blueChnl=4`];
  a.pages.forEach((_, i) => L.push(`page id=${i} file="${fichier}_${i}.png"`));
  L.push(`chars count=${a.glyphes.length}`);
  for (const g of a.glyphes) L.push(`char id=${g.cp} x=${g.x} y=${g.y} width=${g.w} height=${g.h} xoffset=0 yoffset=0 xadvance=${g.w + esp} page=${g.page} chnl=15`);
  const cps = new Map(a.glyphes.map((g) => [g.n, g.cp]));
  const k = [...(p.crenages || new Map())].map(([cle, v]) => { const [x, y] = cle.split(' '); return [cps.get(x), cps.get(y), v * a.echelle]; }).filter(([x, y]) => x != null && y != null);
  if (k.length) { L.push(`kernings count=${k.length}`); for (const [x, y, v] of k) L.push(`kerning first=${x} second=${y} amount=${v}`); }
  return L.join('\n') + '\n';
}

/** Le même en XML, la forme que lit Phaser (load.bitmapFont) et quelques autres. */
export function bmfontXML(p, fichier, a) {
  const x = (v) => String(v).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
  const t = bmfont(p, fichier, a).trim().split('\n');
  const attrs = (l) => l.replace(/^\w+ /, '').replace(/(\w+)=("[^"]*"|\S+)/g, (_, k, v) => `${k}="${x(v.replace(/^"|"$/g, ''))}"`);
  const tag = (l) => l.split(' ')[0];
  const out = ['<?xml version="1.0"?>', '<font>'];
  out.push(`  <info ${attrs(t.find((l) => tag(l) === 'info'))}/>`, `  <common ${attrs(t.find((l) => tag(l) === 'common'))}/>`, '  <pages>');
  t.filter((l) => tag(l) === 'page').forEach((l) => out.push(`    <page ${attrs(l)}/>`));
  const cs = t.filter((l) => tag(l) === 'char');
  out.push('  </pages>', `  <chars count="${cs.length}">`, ...cs.map((l) => `    <char ${attrs(l)}/>`), '  </chars>');
  const ks = t.filter((l) => tag(l) === 'kerning');
  if (ks.length) out.push(`  <kernings count="${ks.length}">`, ...ks.map((l) => `    <kerning ${attrs(l)}/>`), '  </kernings>');
  out.push('</font>');
  return out.join('\n') + '\n';
}

/** L'en-tête Adafruit GFX : de `premier` à `dernier`, par défaut la plage ASCII imprimable que la police couvre. */
export function adafruitGFX(p, opts = {}) {
  const H = hauteur(p), A = p.meta.ascent || 9, esp = p.meta.spacing ?? 1;
  // la plage suit les caractères présents (une horloge n'emporte que de l'espace aux deux-points) ;
  // elle va jusqu'à U+00FF : Adafruit GFX dessine un octet par caractère, Latin-1 tient dans un octet
  const cpsA = tous(p).map((g) => g.cp).filter((c) => c >= 0x20 && c <= 0xff);
  const premier = opts.premier ?? (cpsA.length ? Math.min(...cpsA) : 0x20), dernier = opts.dernier ?? (cpsA.length ? Math.max(...cpsA) : 0x7e);
  const base = String(p.meta.name || 'Pixel').replace(/[^A-Za-z0-9]/g, '').replace(/^(\d)/, 'F$1') || 'Pixel';
  const ident = /\d$/.test(base) ? base : base + H;
  const parCp = new Map(tous(p).map((g) => [g.cp, g]));
  const octets = [], entrees = [];
  for (let cp = premier; cp <= dernier; cp++) {
    const g = parCp.get(cp);
    if (!g) { entrees.push([octets.length, 0, 0, 0, 0, 0, cp]); continue; }
    const r = g.r, W = r[0].length;
    // la boîte d'encre : on ne garde que les rangées et colonnes qui ont un pixel
    const ys = r.map((l, y) => (l.includes('#') ? y : -1)).filter((y) => y >= 0);
    const xs = [...Array(W).keys()].filter((x) => r.some((l) => l[x] === '#'));
    if (!ys.length) { entrees.push([octets.length, 0, 0, W + esp, 0, 0, cp]); continue; }
    const y0 = ys[0], y1 = ys.at(-1), x0 = xs[0], x1 = xs.at(-1);
    let acc = 0, n = 0; const debut = octets.length;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { acc = (acc << 1) | (r[y][x] === '#' ? 1 : 0); n++; if (n === 8) { octets.push(acc); acc = 0; n = 0; } }
    if (n) octets.push(acc << (8 - n));
    entrees.push([debut, x1 - x0 + 1, y1 - y0 + 1, W + esp, x0, y0 - A, cp]);
  }
  const hex = (b) => '0x' + b.toString(16).toUpperCase().padStart(2, '0');
  const lignes = []; for (let i = 0; i < octets.length; i += 12) lignes.push('  ' + octets.slice(i, i + 12).map(hex).join(', '));
  const vu = (cp) => (cp >= 0x20 && cp < 0x7f && cp !== 0x5c ? `'${String.fromCharCode(cp)}'` : `U+${cp.toString(16).toUpperCase().padStart(4, '0')}`);
  return `// ${sur(p.meta.name) || 'Pixel'}, ${H} pixels tall, for the Adafruit GFX library (Arduino, ESP32, OLED and TFT screens).
// Made with hashfont. ${sur(p.meta.license) ? 'License: ' + sur(p.meta.license) + '.' : ''}
// Use: #include "${opts.fichier || ident}.h" then display.setFont(&${ident}); display.setCursor(0, ${A}); display.print("Hello");
// Accents: display.print() sends the two UTF-8 bytes of "é" as two characters. hashfontPrint(display, "Café")
// decodes UTF-8 and draws each character up to U+00FF with one glyph of this font.
#include <Adafruit_GFX.h>

#ifndef HASHFONT_PRINT
#define HASHFONT_PRINT
static inline void hashfontPrint(Adafruit_GFX &d, const char *s) {
  while (*s) {
    uint8_t c = (uint8_t)*s++;
    if (c < 0x80) { d.write(c); continue; }
    uint8_t n = (c & 0xE0) == 0xC0 ? 1 : (c & 0xF0) == 0xE0 ? 2 : (c & 0xF8) == 0xF0 ? 3 : 0;
    if (!n) continue;
    uint32_t cp = c & (0x3F >> n);
    while (n && ((uint8_t)*s & 0xC0) == 0x80) { cp = (cp << 6) | ((uint8_t)*s++ & 0x3F); n--; }
    d.write(n || cp > 0xFF ? '?' : (uint8_t)cp);
  }
}
#endif

const uint8_t ${ident}Bitmaps[] PROGMEM = {
${lignes.join(',\n')}
};

const GFXglyph ${ident}Glyphs[] PROGMEM = {
${entrees.map(([o, w, h, adv, xo, yo, cp], i) => `  { ${String(o).padStart(5)}, ${String(w).padStart(2)}, ${String(h).padStart(2)}, ${String(adv).padStart(2)}, ${String(xo).padStart(3)}, ${String(yo).padStart(3)} }${i < entrees.length - 1 ? ',' : ' '} // ${vu(cp)}`).join('\n')}
};

const GFXfont ${ident} PROGMEM = { (uint8_t *)${ident}Bitmaps, (GFXglyph *)${ident}Glyphs, 0x${premier.toString(16).toUpperCase()}, 0x${dernier.toString(16).toUpperCase()}, ${H} };
`;
}
