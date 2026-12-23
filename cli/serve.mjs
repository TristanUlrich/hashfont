#!/usr/bin/env node
/* Open a font file in the editor, live.
 *
 *   node cli/serve.mjs my-font.txt
 *
 * Starts a small local server (no dependencies), opens the editor in the browser and
 * keeps the page and the file in sync both ways:
 *  - when the file changes on disk (you, or your AI agent, edited it), the page reloads it;
 *  - when you draw in the page, the file is written back.
 * Nothing runs when nothing changes: the file watcher only wakes on a real change. */
import { createServer } from 'node:http';
import { readFile, writeFile, stat, copyFile } from 'node:fs/promises';
import { watch, existsSync } from 'node:fs';
import { join, extname, resolve, basename, dirname, sep, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import { networkInterfaces } from 'node:os';
import { randomBytes } from 'node:crypto';

const racine = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const port = +(args[args.indexOf('--port') + 1] || 0) || 7798;
const fichier = resolve(args.find((a) => a.endsWith('.txt')) || 'font.txt');
const ouvrir = !args.includes('--no-open');
const ecoute = args.includes('--lan') ? '0.0.0.0' : '127.0.0.1';

// edit ouvre un .txt ; un autre fichier donné serait ignoré sans le dire
const autre = args.find((a, i) => !a.startsWith('-') && args[i - 1] !== '--port' && /\.\w+$/.test(a) && !a.endsWith('.txt'));
if (autre) { console.error(`hashfont edit opens a .txt font. To bring in ${basename(autre)}, convert it first: hashfont import ${autre}`); process.exit(1); }
if (!existsSync(dirname(fichier))) { console.error(`The folder ${dirname(fichier)} does not exist. Create it first, or pick another path.`); process.exit(1); }
if (!existsSync(fichier)) {
  await copyFile(join(racine, 'fonts', 'carreau.txt'), fichier);
  console.log(`Created ${basename(fichier)} from the Carreau demo font.`);
}

// Un jeton tiré au hasard à chaque lancement : seule la page ouverte par cette commande
// le connaît, donc seule elle peut lire et écrire le fichier.
const jeton = randomBytes(16).toString('hex');
const BIBLIOTHEQUE = (process.env.HASHFONT_LIBRARY_URL || 'https://tristanulrich.github.io/hashfont-library/').replace(/\/?$/, '/');
const SERVIS = ['/app/', '/core/', '/fonts/', '/docs/'];
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.txt': 'text/plain; charset=utf-8', '.md': 'text/plain; charset=utf-8', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json' };
const clients = new Set();
let dernierEcrit = null;

// Le fichier change sur le disque : on prévient la page (sauf si c'est nous qui venons de l'écrire).
// On surveille le dossier, pas le fichier : beaucoup d'éditeurs et d'agents
// remplacent le fichier en entier, et une surveillance du fichier seul se perdrait.
let attente = null;
watch(dirname(fichier), (_, nomF) => {
  if (nomF && nomF !== basename(fichier)) return;
  clearTimeout(attente);
  attente = setTimeout(async () => {
    const t = await readFile(fichier, 'utf8').catch(() => null);
    if (t === null || t === dernierEcrit) return;
    for (const c of clients) c.write(`data: changed\n\n`);
    console.log(`${new Date().toLocaleTimeString()}  ${basename(fichier)} changed on disk, editor updated`);
  }, 60);
});

// Seules les pages servies par ce serveur lui parlent : on refuse un autre nom d'hôte
// (protège d'une page web qui se ferait passer pour localhost) et une autre origine.
const HOTES = new Set([`localhost:${port}`, `127.0.0.1:${port}`, `[::1]:${port}`]);
const serveur = createServer(async (req, res) => {
  try { await repondre(req, res); } catch (e) { if (!res.headersSent) res.writeHead(500); res.end('error'); }
});
async function repondre(req, res) {
  const hote = req.headers.host || '';
  const lan = ecoute === '0.0.0.0' && /^(\d+\.){3}\d+:\d+$/.test(hote);
  if (!HOTES.has(hote) && !lan) { res.writeHead(421); return res.end('wrong host'); }
  const origine = req.headers.origin;
  if (origine && origine !== `http://${hote}`) { res.writeHead(403); return res.end('wrong origin'); }
  res.setHeader('x-content-type-options', 'nosniff');
  res.setHeader('x-frame-options', 'DENY');
  res.setHeader('cross-origin-resource-policy', 'same-origin');
  const url = new URL(req.url, 'http://x');
  if (url.pathname === '/') { res.writeHead(302, { location: '/app/' }); return res.end(); }
  if (url.pathname.startsWith('/api/') && (req.headers['x-hashfont-token'] || url.searchParams.get('t')) !== jeton) { res.writeHead(403); return res.end('missing token'); }
  if (url.pathname === '/api/font') {
    if (req.method === 'PUT') {
      // les morceaux sont gardés en octets et décodés d'un coup : un caractère coupé entre deux morceaux resterait sinon abîmé
      const morceaux = []; let taille = 0;
      for await (const morceau of req) { morceaux.push(morceau); taille += morceau.length; if (taille > 64e6) { res.writeHead(413); return res.end(); } }
      const corps = Buffer.concat(morceaux).toString('utf8');
      if (!/:\s*$/m.test(corps)) { res.writeHead(400); return res.end('not a font file'); }
      dernierEcrit = corps;
      await writeFile(fichier, corps);
      res.writeHead(204); return res.end();
    }
    const t = await readFile(fichier, 'utf8');
    res.writeHead(200, { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store', 'x-font-info': encodeURIComponent(JSON.stringify({ nom: basename(fichier) })) });
    return res.end(t);
  }
  if (url.pathname === '/api/events') {
    res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store', connection: 'keep-alive' });
    res.write(': connected\n\n');
    clients.add(res);
    req.on('close', () => clients.delete(res));
    return;
  }
  let chemin;
  // la bibliothèque et les mentions légales vivent sur le site public : les demander là-bas, pour que
  // l'onglet Library marche aussi dans l'éditeur ouvert par « hashfont edit » ou par un agent
  if (url.pathname === '/legal.html') { res.writeHead(302, { location: 'https://tristanulrich.github.io/hashfont/legal.html' }); return res.end(); }
  if (url.pathname.startsWith('/hashfont-library/')) {
    const reste = url.pathname.slice('/hashfont-library/'.length);
    if (!/^[A-Za-z0-9._\/-]*$/.test(reste) || reste.split('/').some((x) => x === '..' || x === '.')) { res.writeHead(400); return res.end(); }
    try {
      const r = await fetch(BIBLIOTHEQUE + reste, { signal: AbortSignal.timeout(30000), redirect: 'error' });
      if (!r.ok) { res.writeHead(r.status === 404 ? 404 : 502); return res.end(); }
      const taille = +r.headers.get('content-length') || 0;
      if (taille > 64e6) { res.writeHead(502); return res.end('too large'); }
      const corps = Buffer.from(await r.arrayBuffer());
      if (corps.length > 64e6) { res.writeHead(502); return res.end('too large'); }
      // jamais de HTML servi sous l'origine de l'éditeur : seulement les types que l'onglet Library lit
      const TYPES_BI = { json: 'application/json', txt: 'text/plain; charset=utf-8', png: 'image/png', md: 'text/plain; charset=utf-8' };
      res.writeHead(200, { 'content-type': TYPES_BI[reste.split('.').pop().toLowerCase()] || 'application/octet-stream', 'cache-control': 'no-cache', 'referrer-policy': 'no-referrer', 'x-content-type-options': 'nosniff' });
      return res.end(corps);
    } catch { res.writeHead(502); return res.end('the library could not be reached'); }
  }
  try { chemin = normalize(join(racine, decodeURIComponent(url.pathname))); } catch { res.writeHead(400); return res.end(); }
  if (!chemin.startsWith(racine + sep) || !SERVIS.some((d) => (chemin + sep).startsWith(join(racine, d)))) { res.writeHead(404); return res.end('not found'); }
  try {
    const s = await stat(chemin);
    const vrai = s.isDirectory() ? join(chemin, 'index.html') : chemin;
    const corps = await readFile(vrai);
    res.writeHead(200, { 'content-type': TYPES[extname(vrai)] || 'application/octet-stream', 'cache-control': 'no-cache' });
    res.end(corps);
  } catch { res.writeHead(404); res.end('not found'); }
}

serveur.on('error', (e) => {
  console.error(e.code === 'EADDRINUSE' ? `Port ${port} is already in use (another hashfont edit?). Stop it, or pick another port: --port 7799` : `Could not start the server: ${e.message}`);
  process.exit(1);
});
serveur.listen(port, ecoute, () => {
  const adresse = `http://127.0.0.1:${port}/app/?t=${jeton}`;
  console.log(`\n  Editing ${fichier}\n  ${adresse}\n`);
  if (ecoute === '0.0.0.0') { for (const l of Object.values(networkInterfaces()).flat()) if (l.family === 'IPv4' && !l.internal) console.log(`  On your phone: http://${l.address}:${port}/app/?t=${jeton}`); console.log('  Anyone on your network with this link can edit the file. Use --lan only on a network you trust.'); }
  console.log('  Edit the file or draw in the page: both stay in sync. Ctrl C to stop.\n');
  if (ouvrir) spawn(process.platform === 'darwin' ? 'open' : process.platform === 'win32' ? 'cmd' : 'xdg-open', process.platform === 'win32' ? ['/c', 'start', adresse] : [adresse], { stdio: 'ignore', detached: true }).unref();
});
