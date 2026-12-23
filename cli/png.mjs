/* Lire un PNG sans dépendance : les blocs, la décompression de Node (zlib) et les filtres de
 * rangée. Gris, couleur, palette, avec ou sans transparence, 1 à 16 bits ; pas d'entrelacement.
 * Rend { largeur, hauteur, rgba } avec rgba en Uint8Array de 4 octets par pixel. */
import { inflateSync } from 'node:zlib';

export function lirePNG(octets) {
  const b = Buffer.from(octets);
  if (b.readUInt32BE(0) !== 0x89504e47) throw new Error('not a PNG file');
  let p = 8, W = 0, H = 0, prof = 8, type = 0, entrelace = 0, palette = null, transp = null;
  const idat = [];
  while (p < b.length) {
    const n = b.readUInt32BE(p), t = b.toString('ascii', p + 4, p + 8), d = b.subarray(p + 8, p + 8 + n);
    if (t === 'IHDR') { W = d.readUInt32BE(0); H = d.readUInt32BE(4); prof = d[8]; type = d[9]; entrelace = d[12]; }
    else if (t === 'PLTE') palette = d;
    else if (t === 'tRNS') transp = d;
    else if (t === 'IDAT') idat.push(d);
    else if (t === 'IEND') break;
    p += 12 + n;
  }
  // 16 million pixels at most: a sprite sheet is far smaller, and a forged header cannot fill the memory
  if (!W || !H || W * H > 16e6) throw new Error('this image is too large to be a sprite sheet (16 million pixels at most)');
  if (type === 3 && !palette) throw new Error('this PNG has no palette: save it again from an image editor');
  if (entrelace) throw new Error('interlaced PNG files are not supported: save it again without interlacing');
  const canaux = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[type];
  const bpp = Math.max(1, (canaux * prof) >> 3), ligne = (W * canaux * prof + 7) >> 3;
  const z = inflateSync(Buffer.concat(idat), { maxOutputLength: (W * 8 + 1) * H + 1024 });
  const brut = Buffer.alloc(ligne * H);
  for (let y = 0; y < H; y++) {
    const f = z[y * (ligne + 1)], src = z.subarray(y * (ligne + 1) + 1, (y + 1) * (ligne + 1)), dst = brut.subarray(y * ligne, (y + 1) * ligne), haut = y ? brut.subarray((y - 1) * ligne, y * ligne) : null;
    for (let i = 0; i < ligne; i++) {
      const a = i >= bpp ? dst[i - bpp] : 0, u = haut ? haut[i] : 0, c = haut && i >= bpp ? haut[i - bpp] : 0;
      let v = src[i];
      if (f === 1) v += a; else if (f === 2) v += u; else if (f === 3) v += (a + u) >> 1;
      else if (f === 4) { const q = a + u - c, pa = Math.abs(q - a), pb = Math.abs(q - u), pc = Math.abs(q - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? u : c; }
      dst[i] = v & 255;
    }
  }
  const rgba = new Uint8Array(W * H * 4);
  const echant = (y, k) => {
    if (prof === 8) return brut[y * ligne + k];
    if (prof === 16) return brut[y * ligne + k * 2];
    const parOctet = 8 / prof, o = brut[y * ligne + Math.floor(k / parOctet)], dec = 8 - prof * ((k % parOctet) + 1);
    return (o >> dec) & ((1 << prof) - 1);
  };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const o = (y * W + x) * 4;
    if (type === 3) { const i = echant(y, x); rgba[o] = palette[i * 3]; rgba[o + 1] = palette[i * 3 + 1]; rgba[o + 2] = palette[i * 3 + 2]; rgba[o + 3] = transp && i < transp.length ? transp[i] : 255; continue; }
    const g = (v) => (prof < 8 ? Math.round((v * 255) / ((1 << prof) - 1)) : v);
    if (type === 0 || type === 4) { const v = g(echant(y, x * canaux)); rgba[o] = rgba[o + 1] = rgba[o + 2] = v; rgba[o + 3] = type === 4 ? echant(y, x * 2 + 1) : 255; }
    else { rgba[o] = echant(y, x * canaux); rgba[o + 1] = echant(y, x * canaux + 1); rgba[o + 2] = echant(y, x * canaux + 2); rgba[o + 3] = type === 6 ? echant(y, x * 4 + 3) : 255; }
  }
  return { largeur: W, hauteur: H, rgba };
}
