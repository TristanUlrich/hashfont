/* Images sans dépendance pour la ligne de commande et le serveur MCP : un PNG couleur écrit à la main
 * (zlib vient de Node), une ligne de texte posée avec la police, une planche de glyphes avec leurs
 * cases et leur ligne de base, et l'image avant/après des glyphes changés. */
import { deflateSync } from 'node:zlib';
import { poser, couper, hauteur, grille } from '../core/format.js';

const crcT = new Int32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c; });
const crc = (b) => { let c = -1; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
const bloc = (type, data) => { const b = Buffer.alloc(12 + data.length); b.writeUInt32BE(data.length, 0); b.write(type, 4, 'ascii'); data.copy(b, 8); b.writeUInt32BE(crc(b.subarray(4, 8 + data.length)), 8 + data.length); return b; };

/** Un PNG couleur 8 bits : `rgb` a trois octets par pixel, rangée après rangée. */
export function ecrirePNG(w, h, rgb) {
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  const L = w * 3, brut = Buffer.alloc((L + 1) * h);
  for (let y = 0; y < h; y++) brut.set(rgb.subarray(y * L, (y + 1) * L), y * (L + 1) + 1);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), bloc('IHDR', ihdr), bloc('IDAT', deflateSync(brut, { level: 9 })), bloc('IEND', Buffer.alloc(0))]);
}

/** Une toile en pixels de police, agrandie de `s` à l'écriture. */
const MAX_PIXELS = 16e6;
export function toile(W, H, s, fond = [255, 255, 255]) {
  // une image trop grande n'est jamais allouée : l'échelle baisse, et sans échelle possible on refuse
  if (W * H > MAX_PIXELS) throw Object.assign(new Error(`The image would be ${W} × ${H} pixels before any scaling. Render less text, a narrower wrap, or fewer glyphs.`), { tropGrande: true });
  while (s > 1 && W * s * H * s > MAX_PIXELS) s--;
  const px = new Uint8Array(W * s * H * s * 3);
  for (let i = 0; i < px.length; i += 3) { px[i] = fond[0]; px[i + 1] = fond[1]; px[i + 2] = fond[2]; }
  const mettre = (X, Y, c) => {
    if (X < 0 || Y < 0 || X >= W || Y >= H) return;
    for (let a = 0; a < s; a++) { let k = ((Y * s + a) * W * s + X * s) * 3; for (let b = 0; b < s; b++, k += 3) { px[k] = c[0]; px[k + 1] = c[1]; px[k + 2] = c[2]; } }
  };
  const rect = (x, y, w, h, c) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) mettre(x + i, y + j, c); };
  return { mettre, rect, png: () => ecrirePNG(W * s, H * s, px), largeur: W * s, hauteur: H * s, echelle: s };
}

export const ENCRE = [17, 17, 17], ABSENT = [175, 175, 175], CASE = [241, 241, 238], BASE = [214, 214, 208], GUIDE = [228, 228, 222];
const VERT = [26, 127, 55], ROUGE = [248, 190, 190], FOND_DIFF = [238, 238, 234];

// un facteur entier qui rend l'image lisible sans la rendre énorme : vise `cible` pixels de large, au plus 16
export const echelleAuto = (W, cible = 1000, haut = 0, cibleH = 1400) => Math.max(1, Math.min(16, Math.floor(cible / Math.max(1, W)), haut ? Math.floor(cibleH / haut) : 16));

/** Du texte posé avec la police, coupé à `largeur` pixels de police. `guides` trace la ligne de base,
 * la hauteur d'x et la hauteur des capitales. Rend { png, largeur, hauteur, echelle, lignes, absents }. */
export function imageTexte(p, texte, { largeur = 320, echelle, guides = false } = {}) {
  const H = hauteur(p), marge = 2, inter = 2, asc = p.meta.ascent ?? H - 2;
  const lignes = couper(p, texte, largeur);
  const W = Math.max(1, ...lignes.map((l) => poser(p, l).largeur)) + marge * 2;
  const T = lignes.length * (H + inter) - inter + marge * 2;
  const s = echelle || echelleAuto(W, 1000, T);
  const c = toile(W, T, s);
  const absents = new Set();
  lignes.forEach((l, i) => {
    const y0 = marge + i * (H + inter);
    if (guides) {
      for (const h of [asc, asc - (p.meta['x-height'] ?? 0), asc - (p.meta['cap-height'] ?? 0)]) if (h > 0 && h < H) c.rect(0, y0 + h, W, 1, h === asc ? BASE : GUIDE);
    }
    const { cases } = poser(p, l);
    for (const k of cases) {
      if (k.absent) absents.add(k.nom === 'space' ? ' ' : k.nom);
      k.rangs.forEach((r, y) => { for (let x = 0; x < r.length; x++) if (r[x] === '#') c.mettre(marge + k.x + x, y0 + y, k.absent ? ABSENT : ENCRE); });
    }
  });
  return { png: c.png(), largeur: c.largeur, hauteur: c.hauteur, echelle: c.echelle, lignes, absents: [...absents] };
}

/** Une planche de glyphes : chacun sur sa case grise (sa largeur exacte), la ligne de base marquée,
 * rangés en lignes de `colonnes`. Rend { png, largeur, hauteur, echelle, ordre, absents }. */
export function imageGlyphes(p, noms, { colonnes = 16, echelle } = {}) {
  const H = hauteur(p), asc = p.meta.ascent ?? H - 2, ecart = 2, marge = 2;
  const gs = noms.map((n) => ({ n, r: grille(p, n) }));
  const absents = gs.filter((g) => !g.r).map((g) => g.n);
  const ok = gs.filter((g) => g.r);
  const cw = Math.max(1, ...ok.map((g) => g.r[0].length));
  const cols = Math.max(1, Math.min(colonnes, ok.length)), rangs = Math.max(1, Math.ceil(ok.length / cols));
  const W = marge * 2 + cols * (cw + ecart) - ecart, T = marge * 2 + rangs * (H + ecart) - ecart;
  const s = echelle || echelleAuto(W, 1000, T);
  const c = toile(W, T, s);
  ok.forEach((g, i) => {
    const x0 = marge + (i % cols) * (cw + ecart), y0 = marge + Math.floor(i / cols) * (H + ecart), w = g.r[0].length;
    c.rect(x0, y0, w, H, CASE);
    c.rect(x0, y0 + asc, w, 1, BASE);
    g.r.forEach((r, y) => { for (let x = 0; x < w; x++) if (r[x] === '#') c.mettre(x0 + x, y0 + y, ENCRE); });
  });
  return { png: c.png(), largeur: c.largeur, hauteur: c.hauteur, echelle: c.echelle, ordre: ok.map((g) => g.n), colonnes: cols, absents };
}

/** L'image avant/après des glyphes changés (difference() de core/difference.js) : chaque glyphe
 * deux fois côte à côte, les pixels ajoutés en vert, les retirés en rouge pâle. */
export function imageDiff(d, s) {
  const G = d.glyphes.slice(0, 400), H = Math.max(1, ...G.map((g) => Math.max(g.avant?.length || 0, g.apres?.length || 0)));
  const cases = G.map((g) => Math.max(g.avant?.[0]?.length || 0, g.apres?.[0]?.length || 0, 1));
  const marge = 2, ecart = 3, maxL = 160;
  const rangees = [[]]; let l = marge;
  cases.forEach((w, i) => { const t = w * 2 + 1 + ecart; if (l + t > maxL && rangees.at(-1).length) { rangees.push([]); l = marge; } rangees.at(-1).push([i, l]); l += t; });
  const W = Math.max(...rangees.map((r) => (r.length ? r.at(-1)[1] + cases[r.at(-1)[0]] * 2 + 1 : 0))) + marge, Ht = rangees.length * (H + ecart) + marge;
  const c = toile(W, Ht, s || echelleAuto(W, 900, Ht, 1200));
  rangees.forEach((r, ri) => r.forEach(([i, x0]) => {
    const g = G[i], w = cases[i], y0 = marge + ri * (H + ecart);
    for (let y = 0; y < H; y++) for (let x = 0; x < w; x++) {
      const A = g.avant?.[y]?.[x] === '#', B = g.apres?.[y]?.[x] === '#';
      c.mettre(x0 + x, y0 + y, A ? ENCRE : FOND_DIFF);
      c.mettre(x0 + w + 1 + x, y0 + y, A && B ? ENCRE : B ? VERT : A ? ROUGE : FOND_DIFF);
    }
  }));
  return c.png();
}
