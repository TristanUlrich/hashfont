#!/usr/bin/env node
/* hashfont: pixel fonts written as text. No dependencies.
 *
 *   hashfont edit  font.txt              open the editor, live-synced with the file
 *   hashfont check font.txt [--json]     list problems, with line numbers
 *   hashfont render font.txt "Hello" [-o out.png] [--scale 4]   draw text to a PNG
 *   hashfont build font.txt [-o dist]    write .ttf .woff2 .bdf .yaff .css .fnt (BMFont) .h (Arduino)
 *   hashfont import font.bdf [-o font.txt]  convert a BDF or YAFF font to hashfont text
 *   hashfont import sheet.png --cell 8x8 [--first 32 | --chars "..."]  convert a sprite sheet
 *   hashfont style font.txt bold [-o out.txt]  derive a style: bold, italic, outline or wide
 *   hashfont diff old.txt new.txt [--png out.png] [--markdown]  draw the glyphs that changed
 *   hashfont search terminal --height 13    find a font in the library
 *   hashfont get cozette [-o fonts]         download it, with its license
 *   hashfont mcp [--root folder]          run the MCP server, for AI agents (docs/MCP.md)
 *
 * Made to be driven by people and by AI agents alike: every command reads and writes
 * plain files, `check --json` gives machine-readable problems, `render` lets an agent
 * look at what it drew. */
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { deflateSync, brotliCompressSync, constants } from 'node:zlib';
import { join, basename, dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { lire, poser, couper, hauteur } from '../core/format.js';
import { exporter } from '../core/export.js';
import { bdf, yaff, css } from '../core/formats.js';
import { atlas, png as pngAtlas, bmfont, bmfontXML, adafruitGFX } from '../core/moteurs.js';
import { controler } from '../core/controle.js';
import { importer, depuisPlanche } from '../core/importer.js';
import { deriver, STYLES } from '../core/styles.js';
import { difference, enTexte, resume } from '../core/difference.js';
import { lirePNG } from './png.mjs';
import { imageDiff } from './raster.mjs';
// Brotli for WOFF2: the best level on small fonts; lower levels on large ones, which would
// otherwise take minutes (a 6 MB font: 5 minutes at 11, 3.5 seconds at 9 for 23 % more bytes)
export function brotli(u8) {
  const z = constants, q = u8.length < 5e5 ? 11 : u8.length < 2e6 ? 10 : 9;
  return brotliCompressSync(u8, { params: { [z.BROTLI_PARAM_MODE]: z.BROTLI_MODE_FONT, [z.BROTLI_PARAM_QUALITY]: q, [z.BROTLI_PARAM_LGWIN]: 24, [z.BROTLI_PARAM_SIZE_HINT]: u8.length } });
}

const [cmd, ...args] = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
// --scale : un entier de 1 à max, refusé s'il est écrit mais faux plutôt que remplacé en silence
const echelle = (d, max) => { const v = opt('--scale'); if (v === undefined) return d; const n = +v; if (!Number.isInteger(n) || n < 1 || n > max) { console.error(`--scale takes a whole number from 1 to ${max}.`); process.exit(1); } return n; };
const fichier = args.find((a) => a.endsWith('.txt'));
// une erreur ordinaire (fichier absent, image vide) se dit en une ligne, sans la pile de Node
const uneErreur = (e) => { console.error(`hashfont: ${e?.code === 'ENOENT' ? `${e.path}: no such file` : e?.code === 'EACCES' || e?.code === 'EPERM' ? `${e.path}: permission denied` : e?.code === 'EISDIR' ? `${e.path} is a folder, not a file` : e?.message || e}`); process.exit(1); };
process.on('uncaughtException', uneErreur); process.on('unhandledRejection', uneErreur);
const aide = (erreur) => { (erreur ? console.error : console.log)(readFileSync0()); process.exit(erreur ? 1 : 0); };
function readFileSync0() { return `hashfont: pixel fonts written as text

  hashfont edit  font.txt [--port 7798] [--no-open] [--lan]
                                         open the editor, live-synced with the file (created if missing; --lan: also on your phone)
  hashfont check font.txt [--json]       list problems with line numbers
  hashfont render font.txt "Hello" [-o out.png] [--scale 4]
  hashfont build font.txt [-o dist] [--force]
                                         write .ttf .woff2 .bdf .yaff .css, .fnt + .png (BMFont), .h (Adafruit GFX)
  hashfont import font.bdf [-o font.txt] convert a BDF or YAFF font
  hashfont import sheet.png --cell 8x8 [--first 32 | --chars "ABC..."] [--scale 4] [--width 4]
                                         convert a sprite sheet: glyphs in a grid of cells
  hashfont style font.txt bold [-o font-bold.txt] [--force]
                                         derive a style from the drawing: bold, italic, outline or wide
  hashfont diff old.txt new.txt [--png changes.png] [--markdown]
                                         draw the glyphs that changed, before and after
  hashfont search [words] [--mono] [--height 13 | 8-12] [--script Greek] [--limit 20] [--json]
                                         find a font in the library
  hashfont get cozette [more...] [-o fonts] [--force]
                                         download fonts of the library, each with its license
  hashfont mcp [--root folder]           run the MCP server for AI agents (see docs/MCP.md)`; }

/* Un PNG à la main : zlib est fourni par Node. Gris (1 canal) ou couleur (3). */
function png(w, h, px, canaux = 1) {
  const crcT = new Int32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c; });
  const crc = (b) => { let c = -1; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
  const bloc = (type, data) => { const b = Buffer.alloc(12 + data.length); b.writeUInt32BE(data.length, 0); b.write(type, 4, 'ascii'); data.copy(b, 8); b.writeUInt32BE(crc(b.subarray(4, 8 + data.length)), 8 + data.length); return b; };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = canaux === 3 ? 2 : 0;
  const L = w * canaux, brut = Buffer.alloc((L + 1) * h);
  for (let y = 0; y < h; y++) brut.set(px.subarray(y * L, (y + 1) * L), y * (L + 1) + 1);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), bloc('IHDR', ihdr), bloc('IDAT', deflateSync(brut)), bloc('IEND', Buffer.alloc(0))]);
}

if (!cmd || cmd === 'help' || cmd === '--help' || cmd === '-h') aide();
if (cmd === '--version' || cmd === '-v' || cmd === 'version') { console.log(JSON.parse(await readFile(join(dirname(fileURLToPath(import.meta.url)), '..', 'package.json'), 'utf8')).version); process.exit(0); }
if (!['edit', 'import', 'check', 'render', 'build', 'style', 'diff', 'search', 'get', 'mcp'].includes(cmd)) { console.error(`Unknown command: ${cmd}\n`); aide(true); }
if (cmd !== 'mcp' && (args.includes('--help') || args.includes('-h'))) aide();
// une option mal tapée est refusée plutôt qu'ignorée (avec valeur : true)
const OPTIONS = {
  edit: { '--port': true, '--no-open': false, '--lan': false }, check: { '--json': false },
  render: { '-o': true, '--scale': true, '--width': true }, build: { '-o': true, '--force': false }, style: { '-o': true, '--force': false },
  import: { '-o': true, '--cell': true, '--first': true, '--chars': true, '--scale': true, '--width': true, '--offset': true, '--name': true, '--license': true, '--author': true, '--force': false },
  diff: { '--png': true, '--scale': true, '--markdown': false, '--name': true, '--color': false, '--no-color': false },
  search: { '--mono': false, '--height': true, '--script': true, '--limit': true, '--json': false }, get: { '-o': true, '--force': false },
};
if (OPTIONS[cmd]) for (let i = 0; i < args.length; i++) {
  const a = args[i]; if (!/^-/.test(a) || /^-\d/.test(a)) continue;
  if (!(a in OPTIONS[cmd])) { console.error(`hashfont ${cmd} has no option ${a}. Its options: ${Object.keys(OPTIONS[cmd]).join(' ')}`); process.exit(1); }
  if (OPTIONS[cmd][a]) i++;
}
if (cmd === 'mcp') {
  await (await import('../mcp/serveur.mjs')).lancer(process.argv.slice(3));
} else if (cmd === 'edit') {
  process.argv = [process.argv[0], join(dirname(fileURLToPath(import.meta.url)), 'serve.mjs'), ...args];
  await import(pathToFileURL(join(dirname(fileURLToPath(import.meta.url)), 'serve.mjs')).href);
} else if (cmd === 'search' || cmd === 'get') {
  const { chercher, obtenir } = await import('./biblio.mjs');
  const mots = args.filter((a, i) => !a.startsWith('-') && !OPTIONS[cmd][args[i - 1]]);
  if (cmd === 'search') {
    const limite = +opt('--limit', 20); if (!Number.isInteger(limite) || limite < 1) throw new Error('--limit takes a whole number, 1 or more');
    process.exitCode = (await chercher(mots, { mono: args.includes('--mono'), hauteur: opt('--height'), ecriture: opt('--script'), limite, json: args.includes('--json') })) ? 0 : 1;
  } else {
    if (!mots.length) { console.error('Give the name of a font: hashfont get cozette. Find one with hashfont search.'); process.exit(1); }
    await obtenir(mots, { dossier: opt('-o', 'fonts'), force: args.includes('--force') });
  }
} else if (cmd === 'diff') {
  // two files, or the seven arguments git gives an external diff driver: path old-file old-hex old-mode new-file new-hex new-mode
  const git = args.length >= 7 && /^[0-9a-f.]+$/.test(args[2]);
  const [chemin, A, B] = git ? [args[0], args[1], args[4]] : [null, ...args.filter((a) => !a.startsWith('-') && !/\.png$/i.test(a))];
  if (!A || !B) { console.error('Give the two versions to compare: hashfont diff old.txt new.txt\n'); aide(true); }
  const lu = async (f) => (f === '/dev/null' ? '' : readFile(f, 'utf8'));
  const d = difference(await lu(A), await lu(B));
  if (git && !d.police) {
    // not a font: the ordinary diff
    const { spawnSync } = await import('node:child_process');
    const vu = !args.includes('--no-color') && (process.stdout.isTTY || process.env.GIT_PAGER_IN_USE === 'true');
    const r = spawnSync('git', ['diff', '--no-index', '--no-ext-diff', `--color=${vu ? 'always' : 'never'}`, A, B], { encoding: 'utf8' });
    // git names the temporary copies it hands us: put the real path back in the header
    process.stdout.write((r.stdout || '').split('\n').map((l) => (/^(\x1b\[[\d;]*m)?(diff --git|--- |\+\+\+ )/.test(l)
      ? l.replace(/diff --git \S+ \S+/, `diff --git a/${chemin} b/${chemin}`).replace(/^((?:\x1b\[[\d;]*m)?--- )(?!\/dev\/null)\S+/, `$1a/${chemin}`).replace(/^((?:\x1b\[[\d;]*m)?\+\+\+ )(?!\/dev\/null)\S+/, `$1b/${chemin}`)
      : l)).join('\n'));
    process.exit(0);
  }
  const couleur = !args.includes('--no-color') && (args.includes('--color') || process.stdout.isTTY || process.env.GIT_PAGER_IN_USE === 'true');
  if (args.includes('--markdown')) {
    if (!d.police) process.exit(0);
    // the font comes from a pull request: its names must not break out of the code block or the heading
    const nomF = (opt('--name') || chemin || B).replace(/[`\n\r<>]/g, '');
    const corps = enTexte(d), fence = '`'.repeat(Math.max(3, ...(corps.match(/`+/g) || []).map((x) => x.length + 1)));
    console.log(`#### \`${nomF}\`\n${resume(d)}\n` + (d.glyphes.length || d.reglages.length || d.crenages.length ? `\n${fence}text\n${corps}\n${fence}\n` : ''));
  } else {
    if (git) console.log(`${couleur ? '\x1b[1m' : ''}hashfont diff ${chemin}: ${resume(d)}${couleur ? '\x1b[0m' : ''}\n`);
    else console.log(resume(d) + '\n');
    const t = enTexte(d, { couleur, max: git ? 200 : 60 });
    if (t) console.log(t);
  }
  const sortie = opt('--png');
  if (sortie) { await writeFile(sortie, imageDiff(d, echelle(8, 32))); console.log(`\nWrote ${sortie}`); }
} else if (cmd === 'style') {
  const style = args.find((a) => STYLES[a]);
  if (!fichier || !style) { console.error(`Give a font and a style: ${Object.keys(STYLES).join(', ')}.\n`); aide(true); }
  const r = deriver(await readFile(fichier, 'utf8'), style);
  if (r.erreur) { console.error(r.erreur); process.exit(1); }
  const out = opt('-o', basename(fichier, '.txt') + '-' + style + '.txt');
  if (existsSync(out) && !args.includes('--force')) { console.error(`${out} already exists. Choose another name with -o, or add --force to replace it.`); process.exit(1); }
  await writeFile(out, r.texte);
  console.log(`Wrote ${out}: ${r.nom}.`);
} else if (cmd === 'import') {
  const src = args.find((a) => /\.(bdf|yaff|png)$/i.test(a));
  if (!src) { console.error(`${args.find((a) => !a.startsWith('-')) ? 'hashfont import reads a .bdf, .yaff or .png file (a sprite sheet).' : 'Give the font to import.'}\n`); aide(true); }
  let t;
  if (/\.png$/i.test(src)) {
    const cell = (opt('--cell', '') || '').split(/x/i).map(Number);
    if (cell.length !== 2 || !cell.every((n) => n > 0)) { console.error('A sprite sheet needs the size of one cell in image pixels, for example --cell 8x8.'); process.exit(1); }
    const n = (k) => (opt(k) === undefined ? undefined : +opt(k));
    t = depuisPlanche(lirePNG(await readFile(src)), { cellule: cell, caracteres: opt('--chars'), premier: n('--first') ?? 32, echelle: opt('--scale') === undefined ? undefined : echelle(1, 64), chasse: n('--width'),
      decalage: (opt('--offset', '0,0')).split(',').map(Number), nom: opt('--name', basename(src, '.png')), licence: opt('--license', ''), auteur: opt('--author', '') });
  } else t = importer(src, await readFile(src, 'utf8'), { licence: opt('--license', ''), auteur: opt('--author', '') });
  const out = opt('-o', basename(src).replace(/\.(bdf|yaff|png)$/i, '.txt'));
  // une police déjà dessinée ne se remplace pas par un import sans qu'on le demande
  if (existsSync(out) && !args.includes('--force')) { console.error(`${out} already exists. Choose another name with -o, or add --force to replace it.`); process.exit(1); }
  await writeFile(out, t);
  const q = lire(t);
  console.log(`Wrote ${out}: ${q.glyphes.size} glyphs, ${q.meta.ascent + q.meta.descent} px tall.`);
} else {
  if (!fichier) aide(true);
  const p = lire(await readFile(fichier, 'utf8'));
  if (cmd === 'check') {
    const cs = controler(p);
    if (args.includes('--json')) console.log(JSON.stringify({ file: fichier, errors: cs.filter((c) => c.niveau === 'error').length, problems: cs.map((c) => ({ level: c.niveau, code: c.code, line: c.ligne, glyph: c.glyphe, message: c.message })) }, null, 2));
    else { for (const c of cs) console.log(`${fichier}:${c.ligne}  ${c.niveau.padEnd(5)}  ${c.message}`); console.log(cs.length ? `\n${cs.length} ${cs.length === 1 ? 'problem' : 'problems'}` : 'No problems.'); }
    process.exit(cs.some((c) => c.niveau === 'error') ? 1 : 0);
  }
  if (cmd === 'render') {
    const texte = args.find((a) => a !== fichier && !a.startsWith('-') && args[args.indexOf(a) - 1] !== '-o' && args[args.indexOf(a) - 1] !== '--scale' && args[args.indexOf(a) - 1] !== '--width') || 'Sphinx of black quartz, judge my vow.';
    const s = echelle(4, 64), marge = 2, H = hauteur(p);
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
    const manque = [...new Set(lignes.flatMap((l) => poser(p, l).cases.filter((c) => c.absent).map((c) => c.nom)))];
    if (manque.length) console.error(`Not in the font, drawn as empty boxes: ${manque.slice(0, 20).join(' ')}${manque.length > 20 ? ' …' : ''}`);
    await writeFile(out, png(W * s, Ht * s, px));
    console.log(`Wrote ${out} (${W * s} x ${Ht * s} px)`);
  }
  if (cmd === 'build') {
    const dest = opt('-o', 'dist'), nom = basename(fichier, '.txt');
    // comme export_font du MCP : une police en erreur ne s'exporte pas sans qu'on le demande
    const errs = controler(p).filter((c) => c.niveau === 'error');
    if (errs.length && !args.includes('--force')) { for (const c of errs.slice(0, 5)) console.error(`${fichier}:${c.ligne}  error  ${c.message}`); console.error(`\n${errs.length} ${errs.length === 1 ? 'error' : 'errors'}: fix ${errs.length === 1 ? 'it' : 'them'}, or add --force to export anyway.`); process.exit(1); }
    await mkdir(dest, { recursive: true });
    const f = await exporter(p, brotli);
    const at = atlas(p);
    const sorties = { ttf: f.ttf, woff2: f.woff2, bdf: bdf(p), yaff: yaff(p), css: css(p, nom), fnt: bmfont(p, nom, at), xml: bmfontXML(p, nom, at), h: adafruitGFX(p, { fichier: nom }) };
    for (const [i, pg] of at.pages.entries()) await writeFile(join(dest, `${nom}_${i}.png`), await pngAtlas(pg, (u) => deflateSync(u, { level: 9 })));
    for (const [ext, d] of Object.entries(sorties)) await writeFile(join(dest, `${nom}.${ext}`), d);
    console.log(`Wrote ${[...Object.keys(sorties).map((e) => `${dest}/${nom}.${e}`), ...at.pages.map((_, i) => `${dest}/${nom}_${i}.png`)].join(', ')}`);
  }
}
