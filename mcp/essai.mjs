#!/usr/bin/env node
/* L'essai du serveur MCP : lance le vrai serveur sur stdio dans un dossier temporaire, le parcourt
 * avec les deux générations de protocole et chaque outil, et vérifie les gardes (chemins, versions,
 * arguments). Sans réseau : la bibliothèque n'est essayée que si HASHFONT_ESSAI_RESEAU=1.
 *   node mcp/essai.mjs */
import { spawn } from 'node:child_process';
import { mkdtemp, rm, symlink, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { strict as ok } from 'node:assert';

const ICI = dirname(fileURLToPath(import.meta.url));
const dossier = await mkdtemp(join(tmpdir(), 'hashfont-mcp-'));
const srv = spawn(process.execPath, [join(ICI, '..', 'cli', 'hashfont.mjs'), 'mcp', '--root', dossier], { stdio: ['pipe', 'pipe', 'ignore'] });
let tampon = '', n = 0;
const attente = new Map();
srv.stdout.on('data', (d) => {
  tampon += d;
  for (let i; (i = tampon.indexOf('\n')) >= 0;) { const m = JSON.parse(tampon.slice(0, i)); tampon = tampon.slice(i + 1); for (const x of [].concat(m)) attente.get(x.id)?.(x); }
});
const envoyer = (method, params) => new Promise((r) => { const id = ++n; attente.set(id, r); srv.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n'); });
const META = { _meta: { 'io.modelcontextprotocol/protocolVersion': '2026-07-28', 'io.modelcontextprotocol/clientInfo': { name: 'essai', version: '1' }, 'io.modelcontextprotocol/clientCapabilities': {} } };
const outil = async (name, args) => (await envoyer('tools/call', { name, arguments: args })).result;
let vus = 0;
const vrai = (c, m) => { ok(c, m); vus++; };

try {
  { // pose des accents : sans « up », l'accent monte au-dessus d'une capitale ; « up 0 » le laisse ; la cédille ne bouge pas
    const { lire, grille } = await import('../core/format.js');
    const t = (x) => `ascent 6\ndescent 1\ncap-height 4\nx-height 2\n\ne:\n..\n..\n..\n..\n##\n##\n..\n\nE:\n..\n..\n##\n##\n##\n##\n..\n\nacute:\n..\n..\n.#\n..\n..\n..\n..\n\ncedilla:\n..\n..\n..\n..\n..\n..\n#.\n\né = e + acute\nÉ = E + acute${x}\nç = e + cedilla\n`;
    const haut = (g) => g.findIndex((r) => r.includes('#'));
    vrai(haut(grille(lire(t('')), 'é')) === 2 && haut(grille(lire(t('')), 'É')) === 0 && haut(grille(lire(t(' up 0')), 'É')) === 2 && grille(lire(t('')), 'ç')[6] === '#.', 'accent posé tout seul');
  }
  // ancienne génération
  const init = (await envoyer('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'essai', version: '1' } })).result;
  vrai(init.protocolVersion === '2025-06-18' && init.serverInfo.name === 'hashfont' && init.instructions, 'initialize');
  vrai((await envoyer('initialize', { protocolVersion: '1999-01-01' })).result.protocolVersion === '2025-11-25', 'unknown version falls back to the latest');
  const liste = (await envoyer('tools/list')).result;
  vrai(liste.tools.length === 20 && !('ttlMs' in liste), 'tools/list, legacy shape');
  for (const t of liste.tools) vrai(t.inputSchema.type === 'object' && t.outputSchema.type === 'object' && t.description.length > 40 && t.annotations.title, `${t.name} declares itself`);

  // génération sans état
  const d = (await envoyer('server/discover', META)).result;
  vrai(d.resultType === 'complete' && d.supportedVersions.includes('2026-07-28') && d.ttlMs > 0 && d.cacheScope === 'public' && d._meta['io.modelcontextprotocol/serverInfo'].name === 'hashfont', 'server/discover');
  const l2 = (await envoyer('tools/list', META)).result;
  vrai(l2.resultType === 'complete' && l2.ttlMs > 0 && l2.cacheScope, 'tools/list, stateless shape');
  const e = (await envoyer('tools/list', { _meta: { 'io.modelcontextprotocol/protocolVersion': '2099-01-01' } })).error;
  vrai(e.code === -32022 && e.data.requested === '2099-01-01', 'unsupported version');
  vrai((await envoyer('ping', META)).error.code === -32601, 'ping is gone in 2026-07-28');
  vrai((await envoyer('nope')).error.code === -32601, 'unknown method');

  // un parcours de dessin
  let r = await outil('create_font', { path: 'f.txt', name: 'Essai', preset: 'classic' });
  vrai(!r.isError && r.structuredContent.height === 11, 'create_font');
  vrai((await outil('create_font', { path: 'f.txt' })).isError, 'create_font does not overwrite');
  r = await outil('read_font', { path: 'f.txt', glyphs: 'n' });
  const v0 = r.structuredContent.version;
  vrai(r.structuredContent.glyphs[0].rows.length === 11, 'read_font rows');
  const n_ = ['.....', '.....', '.....', '.....', '####.', '#...#', '#...#', '#...#', '#...#', '.....', '.....'];
  r = await outil('write_glyphs', { path: 'f.txt', if_version: v0, glyphs: [{ name: 'n', rows: n_ }] });
  vrai(!r.isError && r.structuredContent.glyphs[0].added === 12, 'write_glyphs');
  vrai((await outil('write_glyphs', { path: 'f.txt', if_version: v0, glyphs: [{ name: 'o', rows: n_ }] })).isError, 'stale version refused');
  vrai((await outil('write_glyphs', { path: 'f.txt', glyphs: [{ name: 'o', rows: ['##'] }] })).isError, 'wrong height refused');
  vrai((await outil('write_glyphs', { path: 'f.txt', glyphs: [{ name: 'o', rows: n_.map((x) => x.replace('#', 'x')) }] })).isError, 'bad characters refused');
  vrai((await outil('write_glyphs', { path: 'f.txt', glyphs: [{ name: 'é', rows: n_ }] })).isError, 'composed glyph protected');
  r = await outil('open_editor', { path: 'f.txt', open_browser: false });
  vrai(!r.isError && /^http:\/\/127\.0\.0\.1:\d+\/app\/\?t=/.test(r.structuredContent?.url || ''), 'open_editor starts the live editor and gives its address');
  if (!r.isError) vrai((await fetch(r.structuredContent.url)).ok, 'the live editor answers');
  r = await outil('transform_glyphs', { path: 'f.txt', glyphs: 'n', operation: 'mirror' });
  vrai(!r.isError, 'transform_glyphs');
  r = await outil('compose_glyphs', { path: 'f.txt', definitions: ['ñ = n + tilde'] });
  vrai(!r.isError || /already|not in the font/.test(r.content[0].text), 'compose_glyphs');
  vrai(!(await outil('set_kerning', { path: 'f.txt', pairs: [{ left: 'n', right: 'n', value: -1 }] })).isError, 'set_kerning');
  vrai(!(await outil('set_metrics', { path: 'f.txt', author: 'Essai', descent: 3 })).isError, 'set_metrics');
  vrai((await outil('set_metrics', { path: 'f.txt', ascent: 2 })).isError, 'set_metrics refuses to cut pixels');
  r = await outil('check_font', { path: 'f.txt' });
  vrai(r.structuredContent.errors === 0 && Array.isArray(r.structuredContent.targets), 'check_font');
  r = await outil('render', { path: 'f.txt', text: 'nn' });
  vrai(r.content[1].type === 'image' && Buffer.from(r.content[1].data, 'base64')[1] === 0x50, 'render');
  r = await outil('render', { path: 'f.txt', glyphs: ['n', 'zz'] });
  vrai(r.structuredContent.order.join() === 'n' && r.structuredContent.missing.includes('zz'), 'render glyph sheet');
  vrai(!(await outil('derive_style', { path: 'f.txt', style: 'bold' })).isError, 'derive_style');
  r = await outil('export_font', { path: 'f.txt', formats: ['all'], out_dir: 'dist' });
  vrai(!r.isError && r.structuredContent.files.some((f) => f.path.endsWith('.woff2')) && r.structuredContent.files.some((f) => f.format === 'playdate'), 'export_font');
  r = await outil('import_font', { source: 'dist/f.bdf', save_to: 'g.txt' });
  vrai(!r.isError && r.structuredContent.glyphs > 90, 'import_font from BDF');
  r = await outil('compare_fonts', { path: 'f.txt', against: 'g.txt' });
  vrai(!r.isError && typeof r.structuredContent.summary === 'string', 'compare_fonts');
  vrai(!(await outil('rename_glyph', { path: 'g.txt', from: 'n', to: 'nn' })).isError, 'rename_glyph');
  vrai(!(await outil('delete_glyphs', { path: 'g.txt', glyphs: ['nn'] })).isError, 'delete_glyphs');
  vrai(!(await outil('merge_fonts', { path: 'g.txt', from: 'f.txt' })).isError, 'merge_fonts');

  // ce que l'essai avec un agent a demandé
  r = await outil('create_font', { path: 'hud.txt', preset: 'classic', characters: '0123456789:AB', monospace: true });
  vrai(!r.isError && r.structuredContent.glyphs === 14, 'create_font with only some characters');
  r = await outil('read_font', { path: 'hud.txt', glyphs: 'space' });
  vrai(r.structuredContent.glyphs.length === 1 && r.structuredContent.glyphs[0].name === 'space' && r.structuredContent.glyphs[0].width === 5, '"space" is the space, monospace width');
  vrai(r.structuredContent.settings.fixed_width === 5 || r.structuredContent.settings.fixed_width === '5', 'monospace sets fixed_width');
  r = await outil('write_glyphs', { path: 'hud.txt', glyphs: [{ name: '0', rows: ['.....', '.....', '.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.', '.....', '.....'] }, { name: 'B', copy_of: '0' }] });
  vrai(!r.isError && r.structuredContent.glyphs[1].added === 16, 'copy_of');
  r = await outil('write_glyphs', { path: 'hud.txt', glyphs: [{ name: 'A', top: 2, rows: ['.###.', '#...#', '#####', '#...#', '#...#', '#...#', '#...#'] }, { name: 'B', copy_of: 'B' }] });
  vrai(!r.isError && r.structuredContent.glyphs[0].added === 18 && r.structuredContent.glyphs[1].status === 'unchanged', 'top places the rows, unchanged is said');
  r = await outil('create_font', { path: 'acc.txt', metrics: { ascent: 7, descent: 2, cap_height: 6, x_height: 4 } });
  vrai(/falls off the top/.test(r.content[0].text), 'create_font warns when capital accents fall off the grid');
  r = await outil('compose_glyphs', { path: 'hud.txt', definitions: ['Ä = A + B'] });
  vrai(!r.isError && r.content.some((c) => c.type === 'image'), 'compose_glyphs shows what it composed');
  r = await outil('write_glyphs', { path: 'hud.txt', glyphs: [{ name: 'C', rows: ['#'] }, { name: 'D', rows: ['##', '#'] }] });
  vrai(r.isError && /2 glyphs are wrong/.test(r.content[0].text) && /Nothing was written/.test(r.content[0].text), 'write_glyphs reports every bad glyph at once');
  r = await outil('create_font', { path: 'marques.txt', preset: 'classic' });
  vrai(/draw the marks to make them show: .*acute/.test(r.content[0].text), 'create_font names the marks to draw');
  r = await outil('compose_glyphs', { path: 'marques.txt', add_accents: true });
  vrai(r.isError && /marks are still empty/.test(r.content[0].text), 'add_accents says the marks are empty');
  r = await outil('write_glyphs', { path: 'marques.txt', glyphs: [{ name: 'diaeresis', rows: Array(11).fill('...') }] });
  vrai(/Did you mean dieresis\?/.test(r.content[0].text), 'a misspelt mark gets a suggestion');
  r = await outil('set_kerning', { path: 'hud.txt', pairs: [{ left: 'A', right: 'Ö', value: -1 }] });
  vrai(r.isError && /Nothing was changed/.test(r.content[0].text), 'a rejected kerning batch says nothing changed');
  r = await outil('set_kerning', { path: 'hud.txt', pairs: [{ left: 'A', right: 'B', value: -1 }] });
  r = await outil('set_kerning', { path: 'hud.txt', groups: { round: ['B', 'A'] }, pairs: [{ left: 'A', right: '@round', value: -2 }] });
  { const t = await readFile(join(dossier, 'hud.txt'), 'utf8'); vrai(!r.isError && /^@round = B A$/m.test(t) && /^kern A @round -2$/m.test(t) && /^kern A B -1$/m.test(t) && r.structuredContent.kerning_pairs === 2, 'kerning groups: defined, kerned, a single pair still wins'); }
  r = await outil('set_kerning', { path: 'hud.txt', pairs: [{ left: 'A', right: '@nope', value: -1 }] });
  vrai(r.isError && /group @nope is not defined/.test(r.content[0].text), 'an unknown group is refused');
  r = await outil('set_kerning', { path: 'hud.txt', groups: { round: [] } });
  { const t = await readFile(join(dossier, 'hud.txt'), 'utf8'); vrai(!/@round/.test(t) && /^kern A B -1$/m.test(t), 'an empty group deletes it and its pairs'); }
  r = await outil('export_font', { path: 'hud.txt', formats: ['adafruit_gfx', 'ttf'], out_dir: 'h' });
  vrai(/not carried by adafruit_gfx/.test(r.content[0].text) && /Install/.test(r.content[0].text) && (await readFile(join(dossier, 'h', 'hud.h'), 'utf8')).includes('#include "hud.h"'), 'export notes lost kerning, install, and the .h names its own file');
  r = await outil('export_font', { path: 'hud.txt', formats: ['bdf'], out_dir: 'rt' });
  vrai(!/\.\.\//.test(r.content[0].text), 'paths are shown inside the workspace, never as ../');
  r = await outil('import_font', { source: 'rt/hud.bdf', save_to: 'rt/hud.txt' });
  vrai(/Not in the source format: BDF has no kerning/.test(r.content[0].text), 'an import says what its format could not carry');
  r = await outil('import_font', { source: 'rt/hud.ttf' });
  vrai(r.isError && /open_editor/.test(r.content[0].text), 'a TTF import points to the editor');
  r = await outil('create_font', { path: 'nl.txt', name: 'A\nascent 99', author: 'x\ny', characters: 'a' });
  r = await outil('check_font', { path: 'nl.txt' });
  vrai(/0 errors/.test(r.content[0].text), 'a newline in name or author cannot open a fake setting');
  await outil('delete_glyphs', { path: 'marques.txt', glyphs: ['p', 'q'] });
  await outil('compose_glyphs', { path: 'marques.txt', definitions: ['q = o + acute', 'p = q + acute'] });
  r = await outil('compose_glyphs', { path: 'marques.txt', definitions: ['q = p + acute'] });
  vrai(r.isError && /built from each other/.test(r.content[0].text), 'a composition cycle is refused');
  r = await outil('set_metrics', { path: 'rt/hud.LICENSE.txt', name: 'x' }).catch(() => null);
  await writeFile(join(dossier, 'notes.txt'), 'hello\nworld\n');
  r = await outil('set_metrics', { path: 'notes.txt', name: 'Oops' });
  vrai(r.isError && /not a hashfont font/.test(r.content[0].text), 'a .txt that is not a font is left alone');
  await writeFile(join(dossier, 'vide.bdf'), '');
  r = await outil('import_font', { source: 'vide.bdf' });
  vrai(r.isError && /no drawn glyph/.test(r.content[0].text), 'an empty import is refused');
  r = await outil('transform_glyphs', { path: 'hud.txt', glyphs: 'A', operation: 'widen', times: 64 });
  r = await outil('transform_glyphs', { path: 'hud.txt', glyphs: 'A', operation: 'widen', times: 64 });
  r = await outil('transform_glyphs', { path: 'hud.txt', glyphs: 'A', operation: 'widen', times: 64 });
  r = await outil('transform_glyphs', { path: 'hud.txt', glyphs: 'A', operation: 'widen', times: 64 });
  r = await outil('transform_glyphs', { path: 'hud.txt', glyphs: 'A', operation: 'widen', times: 64 });
  vrai(r.isError && /256 at most/.test(r.content[0].text), 'transforms cannot pass 256 columns');
  r = await outil('derive_style', { path: 'hud.txt', style: 'italic', save_to: 'hud.txt', overwrite: true });
  vrai(r.isError && /original stays/.test(r.content[0].text), 'a style never replaces its source');
  r = await outil('export_font', { path: 'hud.txt', characters: 'zzz' });
  vrai(r.isError && /nothing to export/.test(r.content[0].text), 'an export that keeps nothing is refused');
  r = await outil('write_glyphs', { path: 'hud.txt', glyphs: [{ name: 'e\u0301', top: 0, rows: ['...'] }] });
  vrai(!r.isError && r.structuredContent.glyphs[0].name === '\u00e9', 'glyph names are normalised (e + combining acute is é)');
  r = await outil('restore_version', { path: 'hud.txt' });
  const vieille = r.structuredContent.versions.at(-1).version, actuelle = r.structuredContent.version;
  vrai(!r.isError && r.structuredContent.versions.length > 3, 'restore_version lists the versions seen');
  r = await outil('restore_version', { path: 'hud.txt', version: vieille });
  vrai(!r.isError && r.structuredContent.version === vieille, 'restore_version goes back');
  r = await outil('restore_version', { path: 'hud.txt', version: actuelle });
  vrai(!r.isError && r.structuredContent.version === actuelle, 'and the restore can be undone');
  r = await outil('check_font', { path: 'hud.txt' });
  vrai(/Not for: .*\(/.test(r.content[0].text), 'check says why a target does not fit');
  await outil('write_glyphs', { path: 'hud.txt', glyphs: [{ name: 'K', copy_of: 'A' }] });
  await outil('set_kerning', { path: 'hud.txt', pairs: [{ left: 'K', right: 'A', value: -1 }] });
  r = await outil('delete_glyphs', { path: 'hud.txt', glyphs: 'K' });
  vrai(/kerning pair went with them/.test(r.content[0].text), 'deleting a glyph removes its kerning');
  r = await outil('delete_glyphs', { path: 'hud.txt', empty: true });
  vrai(!r.isError && r.structuredContent.deleted.length === 11, 'delete empty glyphs');
  // gardes
  await symlink('/', join(dossier, 'dehors'));
  for (const p of ['../x.txt', '/etc/hosts', 'dehors/etc/x.txt']) vrai((await outil('read_font', { path: p })).isError, `outside path refused: ${p}`);
  vrai((await outil('read_font', { path: 'dist/f_0.png' })).isError, 'non .txt refused');
  for (const [nom, args] of [['create_font', { path: 'dehors/tmp/hf-essai/a/b.txt' }], ['export_font', { path: 'f.txt', out_dir: 'dehors/tmp/hf-essai/c' }]])
    vrai((await outil(nom, args)).isError, `${nom} refuses a new folder behind a symbolic link`);
  // une composition piégée pour les expressions régulières répond tout de suite
  let t0 = Date.now();
  vrai((await outil('compose_glyphs', { path: 'f.txt', definitions: ['a=b' + '+b'.repeat(40) + ' x'] })).isError && Date.now() - t0 < 2000, 'no regex blowup');
  for (const name of ['q:\nascent 1', 'a b', '']) vrai((await outil('write_glyphs', { path: 'f.txt', glyphs: [{ name, rows: n_ }] })).isError, `bad glyph name refused: ${JSON.stringify(name)}`);
  vrai((await outil('set_kerning', { path: 'f.txt', pairs: [{ left: 'n\nkern', right: 'n', value: 1 }] })).isError, 'bad kerning name refused');
  // une image démesurée est refusée ou réduite, jamais allouée
  await outil('create_font', { path: 'big.txt', metrics: { ascent: 200, descent: 100, glyph_width: 64, spacing: 32 } });
  t0 = Date.now();
  r = await outil('render', { path: 'big.txt', text: 'n'.repeat(2000), wrap: 4000, scale: 16 });
  vrai(r.isError && Date.now() - t0 < 5000, 'huge render refused');
  r = await outil('render', { path: 'big.txt', text: 'nnnn', scale: 16 });
  vrai(!r.isError && r.structuredContent.width * r.structuredContent.height <= 16e6, 'large render scaled down');
  // un lot de deux écritures garde les deux
  const n12 = [...n_, '.....']; // la police a pris une rangée de plus avec set_metrics
  const lot = await new Promise((res) => { const ids = [++n, ++n]; let rep = []; for (const id of ids) attente.set(id, (m) => { rep.push(m); if (rep.length === 2) res(rep); });
    srv.stdin.write(ids.map((id, k) => JSON.stringify({ jsonrpc: '2.0', id, method: 'tools/call', params: { name: 'write_glyphs', arguments: { path: 'f.txt', glyphs: [{ name: k ? 'v' : 'u', rows: n12 }] } } }) + '\n').join('')); });
  r = await outil('read_font', { path: 'f.txt', glyphs: 'uv' });
  vrai(lot.length === 2 && lot.every((m) => !m.result.isError) && r.structuredContent.glyphs.every((g) => g.rows.join('').includes('#')), 'two pipelined writes both land');
  const refus = await new Promise((res) => { attente.set(null, res); srv.stdin.write(JSON.stringify([{ jsonrpc: '2.0', id: 9999, method: 'ping' }]) + '\n'); });
  attente.delete(null);
  vrai(refus.error?.code === -32600, 'batches refused after 2025-06-18');
  // une annulation retire la requête encore en file
  const annulee = await new Promise((res) => { const a = ++n, b = ++n; let vu = false; attente.set(a, () => { vu = true; }); attente.set(b, () => res(vu));
    srv.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: ++n, method: 'tools/call', params: { name: 'render', arguments: { path: 'big.txt', text: 'nnnn nnnn nnnn', scale: 8 } } }) + '\n' + JSON.stringify({ jsonrpc: '2.0', id: a, method: 'tools/list' }) + '\n' + JSON.stringify({ jsonrpc: '2.0', method: 'notifications/cancelled', params: { requestId: a } }) + '\n' + JSON.stringify({ jsonrpc: '2.0', id: b, method: 'tools/list' }) + '\n'); });
  vrai(annulee === false, 'a cancelled request in the queue gets no answer');
  vrai((await envoyer('tools/list', { cursor: 'x' })).error?.code === -32602, 'an unknown cursor is refused');
  r = await outil('read_font', { path: 'f.txt', nope: 1 });
  vrai(r.isError && /unknown property/.test(r.content[0].text), 'unknown argument explained');
  vrai((await envoyer('tools/call', { name: 'nope', arguments: {} })).error.code === -32602, 'unknown tool');

  // documents et consignes
  vrai((await envoyer('resources/read', { uri: 'hashfont://docs/format' })).result.contents[0].text.length > 1000, 'format resource');
  vrai((await envoyer('prompts/get', { name: 'review_font', arguments: { path: 'f.txt' } })).result.messages.length === 1, 'prompt');
  vrai((await envoyer('prompts/get', { name: 'review_font', arguments: {} })).error, 'prompt argument required');

  if (process.env.HASHFONT_ESSAI_RESEAU === '1') {
    r = await outil('search_library', { query: 'spleen', limit: 1 });
    vrai(!r.isError && r.structuredContent.fonts.length === 1, 'search_library');
    vrai(!(await outil('get_library_font', { slug: r.structuredContent.fonts[0].slug })).isError, 'get_library_font');
  }
  console.log(`MCP server: ${vus} checks passed`);
} finally {
  srv.stdin.end();
  await rm(dossier, { recursive: true, force: true });
}
