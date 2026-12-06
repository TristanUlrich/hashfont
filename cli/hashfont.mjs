#!/usr/bin/env node
/* hashfont: pixel fonts written as text. No dependencies.
 *
 *   hashfont edit  font.txt              open the editor, live-synced with the file
 *   hashfont check font.txt [--json]     list problems, with line numbers
 *   hashfont render font.txt "Hello" [-o out.png] [--scale 4]   draw text to a PNG
 *   hashfont build font.txt [-o dist]    write .ttf .woff2 .bdf .yaff .css .fnt (BMFont) .h (Arduino)
 *   hashfont import font.bdf [-o font.txt]  convert a BDF or YAFF font to hashfont text
 *   hashfont import sheet.png --cell 8x8 [--first 32 | --chars "..."]  convert a sprite sheet
 *
 * Made to be driven by people and by AI agents alike: every command reads and writes
 * plain files, `check --json` gives machine-readable problems, `render` lets an agent
 * look at what it drew. */
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { deflateSync, brotliCompressSync, constants } from 'node:zlib';
import { join, basename, dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { lire, poser, couper, hauteur } from '../core/format.js';
import { exporter } from '../core/export.js';
import { bdf, yaff, css } from '../core/formats.js';
import { atlas, png as pngAtlas, bmfont, bmfontXML, adafruitGFX } from '../core/moteurs.js';
import { controler } from '../core/controle.js';
import { importer, depuisPlanche } from '../core/importer.js';
import { lirePNG } from './png.mjs';
// Brotli for WOFF2: the best level on small fonts; lower levels on large ones, which would
// otherwise take minutes (a 6 MB font: 5 minutes at 11, 3.5 seconds at 9 for 23 % more bytes)
export function brotli(u8) {
  const z = constants, q = u8.length < 5e5 ? 11 : u8.length < 2e6 ? 10 : 9;
  return brotliCompressSync(u8, { params: { [z.BROTLI_PARAM_MODE]: z.BROTLI_MODE_FONT, [z.BROTLI_PARAM_QUALITY]: q, [z.BROTLI_PARAM_LGWIN]: 24, [z.BROTLI_PARAM_SIZE_HINT]: u8.length } });
}

const [cmd, ...args] = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const fichier = args.find((a) => a.endsWith('.txt'));
const aide = () => { console.log(readFileSync0()); process.exit(cmd ? 1 : 0); };
function readFileSync0() { return `hashfont: pixel fonts written as text

  hashfont edit  font.txt                open the editor, live-synced with the file
  hashfont check font.txt [--json]       list problems with line numbers
  hashfont render font.txt "Hello" [-o out.png] [--scale 4]
  hashfont build font.txt [-o dist]      write .ttf .woff2 .bdf .yaff .css, .fnt + .png (BMFont), .h (Adafruit GFX)
  hashfont import font.bdf [-o font.txt] convert a BDF or YAFF font
  hashfont import sheet.png --cell 8x8 [--first 32 | --chars "ABC..."] [--scale 4] [--width 4]
                                         convert a sprite sheet: glyphs in a grid of cells`; }

/* Un PNG à la main : zlib est fourni par Node. */
function png(w, h, px) {
  const crcT = new Int32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c; });
  const crc = (b) => { let c = -1; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
  const bloc = (type, data) => { const b = Buffer.alloc(12 + data.length); b.writeUInt32BE(data.length, 0); b.write(type, 4, 'ascii'); data.copy(b, 8); b.writeUInt32BE(crc(b.subarray(4, 8 + data.length)), 8 + data.length); return b; };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 0;
  const brut = Buffer.alloc((w + 1) * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) brut[y * (w + 1) + 1 + x] = px[y * w + x];
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), bloc('IHDR', ihdr), bloc('IDAT', deflateSync(brut)), bloc('IEND', Buffer.alloc(0))]);
}

if (!cmd || cmd === 'help' || cmd === '--help') aide();
if (cmd === 'edit') {
  process.argv = [process.argv[0], join(dirname(fileURLToPath(import.meta.url)), 'serve.mjs'), ...args];
  await import(pathToFileURL(join(dirname(fileURLToPath(import.meta.url)), 'serve.mjs')).href);
} else if (cmd === 'import') {
  const src = args.find((a) => /\.(bdf|yaff|png)$/i.test(a));
  if (!src) aide();
  let t;
  if (/\.png$/i.test(src)) {
    const cell = (opt('--cell', '') || '').split(/x/i).map(Number);
    if (cell.length !== 2 || !cell.every((n) => n > 0)) { console.error('A sprite sheet needs the size of one cell in image pixels, for example --cell 8x8.'); process.exit(1); }
    const n = (k) => (opt(k) === undefined ? undefined : +opt(k));
    t = depuisPlanche(lirePNG(await readFile(src)), { cellule: cell, caracteres: opt('--chars'), premier: n('--first') ?? 32, echelle: n('--scale'), chasse: n('--width'),
      decalage: (opt('--offset', '0,0')).split(',').map(Number), nom: opt('--name', basename(src, '.png')), licence: opt('--license', ''), auteur: opt('--author', '') });
  } else t = importer(src, await readFile(src, 'utf8'), { licence: opt('--license', ''), auteur: opt('--author', '') });
  const out = opt('-o', basename(src).replace(/\.(bdf|yaff|png)$/i, '.txt'));
  await writeFile(out, t);
  const q = lire(t);
  console.log(`Wrote ${out}: ${q.glyphes.size} glyphs, ${q.meta.ascent + q.meta.descent} px tall.`);
} else {
  if (!fichier) aide();
  const p = lire(await readFile(fichier, 'utf8'));
  if (cmd === 'check') {
    const cs = controler(p);
    if (args.includes('--json')) console.log(JSON.stringify({ file: fichier, errors: cs.filter((c) => c.niveau === 'error').length, problems: cs.map((c) => ({ level: c.niveau, code: c.code, line: c.ligne, glyph: c.glyphe, message: c.message })) }, null, 2));
    else { for (const c of cs) console.log(`${fichier}:${c.ligne}  ${c.niveau.padEnd(5)}  ${c.message}`); console.log(cs.length ? `\n${cs.length} problems` : 'No problems.'); }
    process.exit(cs.some((c) => c.niveau === 'error') ? 1 : 0);
  }
  if (cmd === 'render') {
    const texte = args.find((a) => a !== fichier && !a.startsWith('-') && args[args.indexOf(a) - 1] !== '-o' && args[args.indexOf(a) - 1] !== '--scale' && args[args.indexOf(a) - 1] !== '--width') || 'Sphinx of black quartz, judge my vow.';
    const s = Math.max(1, Math.min(64, Math.round(+opt('--scale', 4)) || 4)), marge = 2, H = hauteur(p);
    const lignes = couper(p, texte, +opt('--width', 400));
    const W = Math.max(...lignes.map((l) => poser(p, l).largeur)) + marge * 2;
    const Ht = lignes.length * (H + 2) + marge * 2;
    const px = new Uint8Array(W * s * Ht * s).fill(255);
    lignes.forEach((l, i) => { for (const c of poser(p, l).cases) c.rangs.forEach((r, y) => [...r].forEach((q, x) => {
      if (q !== '#') return;
      const X = (marge + c.x + x) * s, Y = (marge + i * (H + 2) + y) * s;
      for (let a = 0; a < s; a++) for (let b = 0; b < s; b++) px[(Y + a) * W * s + X + b] = c.absent ? 170 : 0;
    })); });
    const out = opt('-o', basename(fichier, '.txt') + '.png');
    await writeFile(out, png(W * s, Ht * s, px));
    console.log(`Wrote ${out} (${W * s} x ${Ht * s} px)`);
  }
  if (cmd === 'build') {
    const dest = opt('-o', 'dist'), nom = basename(fichier, '.txt');
    await mkdir(dest, { recursive: true });
    const f = await exporter(p, brotli);
    const at = atlas(p);
    const sorties = { ttf: f.ttf, woff2: f.woff2, bdf: bdf(p), yaff: yaff(p), css: css(p, nom), fnt: bmfont(p, nom, at), xml: bmfontXML(p, nom, at), h: adafruitGFX(p) };
    for (const [i, pg] of at.pages.entries()) await writeFile(join(dest, `${nom}_${i}.png`), await pngAtlas(pg, (u) => deflateSync(u, { level: 9 })));
    for (const [ext, d] of Object.entries(sorties)) await writeFile(join(dest, `${nom}.${ext}`), d);
    console.log(`Wrote ${Object.keys(sorties).map((e) => `${dest}/${nom}.${e}`).join(', ')}`);
  }
}
