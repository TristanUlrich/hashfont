#!/usr/bin/env node
/* Le serveur MCP de hashfont : un agent (Claude Code, Claude Desktop, Cursor, VS Code, Codex…)
 * dessine, contrôle, regarde et exporte des polices pixel avec les mêmes fonctions que l'éditeur.
 *
 * Transport : stdio, un message JSON-RPC par ligne (rien d'autre n'est écrit sur la sortie ;
 * les messages pour les humains vont sur stderr). Deux générations de clients sont servies :
 *   - les clients d'avant 2026 ouvrent par `initialize` (versions 2024-11-05 à 2025-11-25) ;
 *   - ceux de la spécification 2026-07-28, sans état, ouvrent par `server/discover` et portent
 *     la version dans le `_meta` de chaque requête ; leurs résultats ont `resultType`, et les
 *     listes et lectures `ttlMs` et `cacheScope`.
 * Zéro dépendance. */

import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { resolve, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { outils, espace, ressources, CONSIGNES, ErreurOutil, nettoyerTemporaires } from './outils.mjs';
import { valider } from './schema.mjs';

const ICI = dirname(fileURLToPath(import.meta.url));
const PAQUET = JSON.parse(await readFile(join(ICI, '..', 'package.json'), 'utf8'));

export const VERSION_SANS_ETAT = '2026-07-28';
export const VERSIONS_AVEC_INIT = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'];
const TOUTES = [VERSION_SANS_ETAT, ...VERSIONS_AVEC_INIT];
const M = 'io.modelcontextprotocol/';

const INFO = {
  name: 'hashfont', title: 'hashfont', version: PAQUET.version,
  description: 'Draw, check, render and export pixel fonts written as # and . in plain text.',
  websiteUrl: PAQUET.homepage,
};

export const INSTRUCTIONS = `hashfont fonts are plain .txt files: each glyph is a name line ("a:") followed by rows of # (pixel) and . (empty), as many rows as ascent + descent. Accented letters can be composed ("é = e + acute"), pairs kerned ("kern T o -1").
Work like a type designer: read_font before changing anything; draw a few glyphs with write_glyphs; render them and look at the image before going on; check_font after each batch and fix errors first. Start with n o H O (or H O 0 for capitals and figures only), judge spacing on "nnonoonn HHOHOOHH", then build the rest from those shapes. A font for a few characters can be created with only those (create_font characters), all one width with monospace.
When a person works with you, call open_editor first so they see every change live and can draw too; pass the version from read_font as if_version so you never overwrite what they drew. A vague brief ("big", "chunky", "cute"): say the size and style you chose, or ask one short question, before create_font. To undo, restore_version.
The format: resource hashfont://docs/format. The method: hashfont://docs/guide.`;

const ERR = { parse: -32700, requete: -32600, methode: -32601, params: -32602, interne: -32603, version: -32022 };

/** Le serveur, sans transport : `traiter(message)` rend la réponse (ou null pour une notification). */
export function creerServeur({ racine = process.cwd(), journal = (m) => process.stderr.write(`hashfont mcp: ${m}\n`) } = {}) {
  const E = espace(racine);
  const etat = { catalogue: null, editeurs: new Map() };
  const T = outils(E, etat), parNom = new Map(T.map((o) => [o.name, o]));
  let versionInit = null;

  const capacites = { tools: { listChanged: false }, resources: { subscribe: false, listChanged: false }, prompts: { listChanged: false } };
  const definition = (o) => ({ name: o.name, title: o.title, description: o.description, inputSchema: o.inputSchema, outputSchema: o.outputSchema, annotations: { title: o.title, ...o.annotations } });

  async function appeler(nom, args) {
    const o = parNom.get(nom);
    if (!o) throw Object.assign(new Error(`Unknown tool: ${nom}. Call tools/list to see the tools.`), { code: ERR.params });
    const fautes = valider(o.inputSchema, args ?? {});
    // des arguments faux reviennent comme résultat d'outil, pour que l'agent se corrige lui-même
    if (fautes.length) return { content: [{ type: 'text', text: `Invalid arguments for ${nom}:\n${fautes.map((f) => `  ${f}`).join('\n')}` }], isError: true };
    const t0 = Date.now();
    try {
      const r = await o.run(args ?? {});
      const content = [{ type: 'text', text: r.texte }];
      if (r.image) content.push({ type: 'image', data: Buffer.from(r.image).toString('base64'), mimeType: 'image/png' });
      journal(`${nom} ok in ${Date.now() - t0} ms`);
      return { content, structuredContent: r.data, isError: false };
    } catch (e) {
      if (e instanceof ErreurOutil) { journal(`${nom}: ${e.message}`); return { content: [{ type: 'text', text: e.message }], isError: true }; }
      journal(`${nom} failed: ${e.stack || e}`);
      // les refus du système de fichiers ne sont pas des bogues : les dire comme tels
      const fs_ = { EACCES: 'permission denied', EPERM: 'permission denied', EROFS: 'the folder is read-only', ENOSPC: 'the disk is full', EISDIR: 'a folder is in the way', ENOTDIR: 'a file is in the way', EEXIST: 'a file is in the way' }[e.code];
      if (fs_) return { content: [{ type: 'text', text: `${nom}: ${fs_}${e.path ? ` (${e.path})` : ''}. Nothing was changed. Check that the workspace folder is writable.` }], isError: true };
      return { content: [{ type: 'text', text: `${nom} failed: ${e.message}. This is a bug in hashfont; the font file was not changed by the failed step.` }], isError: true };
    }
  }

  const METHODES = {
    initialize: (p) => {
      if (!p || typeof p !== 'object' || Array.isArray(p) || typeof p.protocolVersion !== 'string') throw Object.assign(new Error('initialize needs params with a protocolVersion string.'), { code: ERR.params });
      const voulu = p.protocolVersion;
      versionInit = VERSIONS_AVEC_INIT.includes(voulu) ? voulu : VERSIONS_AVEC_INIT[0];
      journal(`${p?.clientInfo?.name || 'a client'} ${p?.clientInfo?.version || ''} connected, protocol ${versionInit}`);
      return { protocolVersion: versionInit, capabilities: capacites, serverInfo: INFO, instructions: INSTRUCTIONS };
    },
    'server/discover': () => ({ supportedVersions: TOUTES, capabilities: capacites, instructions: INSTRUCTIONS, ttlMs: 36e5, cacheScope: 'public' }),
    ping: () => ({}),
    'tools/list': () => ({ tools: T.map(definition), ttlMs: 36e5, cacheScope: 'public' }),
    'tools/call': (p) => {
      if (!p || typeof p.name !== 'string') throw Object.assign(new Error('tools/call needs a tool name.'), { code: ERR.params });
      if (p.arguments !== undefined && (typeof p.arguments !== 'object' || p.arguments === null || Array.isArray(p.arguments))) throw Object.assign(new Error('arguments must be an object.'), { code: ERR.params });
      return appeler(p.name, p.arguments);
    },
    'resources/list': async () => ({ resources: (await ressources()).map(({ lire: _, ...r }) => r), ttlMs: 36e5, cacheScope: 'public' }),
    'resources/templates/list': () => ({ resourceTemplates: [], ttlMs: 36e5, cacheScope: 'public' }),
    'resources/read': async (p) => {
      if (typeof p?.uri !== 'string') throw Object.assign(new Error('resources/read needs a uri string.'), { code: ERR.params });
      const r = (await ressources()).find((x) => x.uri === p?.uri);
      if (!r) throw Object.assign(new Error(`Unknown resource: ${p?.uri}`), { code: -32002, data: { uri: p?.uri } });
      return { contents: [{ uri: r.uri, mimeType: r.mimeType, text: await r.lire() }], ttlMs: 36e5, cacheScope: 'public' };
    },
    'prompts/list': () => ({ prompts: CONSIGNES.map(({ texte: _, ...c }) => c), ttlMs: 36e5, cacheScope: 'public' }),
    'prompts/get': (p) => {
      const c = CONSIGNES.find((x) => x.name === p?.name);
      if (p?.arguments !== undefined && (typeof p.arguments !== 'object' || p.arguments === null || Array.isArray(p.arguments) || Object.values(p.arguments).some((v) => typeof v !== 'string'))) throw Object.assign(new Error('prompt arguments must be an object of strings.'), { code: ERR.params });
      if (!c) throw Object.assign(new Error(`Unknown prompt: ${p?.name}`), { code: ERR.params });
      // un chemin tient sur une ligne : il ne doit pas glisser une autre consigne dans le texte rendu
      const a = Object.fromEntries(Object.entries(p.arguments || {}).map(([k, v]) => [k, k === 'brief' ? String(v) : String(v).replace(/[\r\n\u2028\u2029]+/g, ' ').trim()]));
      const manque = c.arguments.filter((x) => x.required && !a[x.name]);
      if (manque.length) throw Object.assign(new Error(`Missing argument: ${manque.map((x) => x.name).join(', ')}`), { code: ERR.params });
      return { description: c.description, messages: [{ role: 'user', content: { type: 'text', text: c.texte(a) } }] };
    },
  };
  // les listes et lectures n'ont ttlMs et cacheScope que pour la génération sans état
  const CACHABLES = new Set(['server/discover', 'tools/list', 'resources/list', 'resources/templates/list', 'resources/read', 'prompts/list']);

  async function traiter(msg) {
    if (Array.isArray(msg)) {
      if (!msg.length) return erreur(null, ERR.requete, 'Empty batch.');
      // les lots ont quitté MCP en 2025-06-18 : servis pour les clients plus anciens seulement
      if (versionInit && versionInit >= '2025-06-18') return erreur(null, ERR.requete, `Batches are not part of protocol ${versionInit}; send one message per line.`);
      if (msg.some(Array.isArray)) return erreur(null, ERR.requete, 'A batch cannot contain a batch.');
      // un lot se traite dans l'ordre, une requête après l'autre, comme le reste
      const r = [];
      for (const m of msg) { const x = await traiter(m); if (x) r.push(x); }
      return r.length ? r : null;
    }
    if (!msg || typeof msg !== 'object' || msg.jsonrpc !== '2.0') return erreur(msg?.id ?? null, ERR.requete, 'Not a JSON-RPC 2.0 message.');
    if ('id' in msg && (msg.id === null || !(typeof msg.id === 'string' || Number.isInteger(msg.id)))) return erreur(null, ERR.requete, 'The id must be a string or an integer.');
    if (!('method' in msg)) return 'result' in msg || 'error' in msg ? null : erreur(msg.id ?? null, ERR.requete, 'A request needs a method.'); // une réponse : le serveur n'envoie pas de requête
    if (typeof msg.method !== 'string') return erreur(msg.id ?? null, ERR.requete, 'The method must be a string.');
    const estNotif = !('id' in msg);
    if (estNotif) return null; // notifications/initialized, notifications/cancelled… rien à faire : les outils sont courts
    const { id, method, params } = msg;
    const meta = params?._meta || {};
    const versionReq = meta[M + 'protocolVersion'];
    const sansEtat = method === 'server/discover' || versionReq !== undefined;
    if (versionReq !== undefined && !TOUTES.includes(versionReq)) return erreur(id, ERR.version, `Unsupported protocol version ${versionReq}.`, { supported: TOUTES, requested: versionReq });
    const f = Object.hasOwn(METHODES, method) ? METHODES[method] : null;
    if (!f || (sansEtat && (method === 'initialize' || method === 'ping'))) return erreur(id, ERR.methode, `Method not found: ${method}`);
    // aucune liste n'est découpée en pages : un curseur reçu ne peut venir que d'ailleurs
    if (method.endsWith('/list') && params?.cursor !== undefined) return erreur(id, ERR.params, 'Invalid cursor: every list is returned whole, without pages.');
    if (!sansEtat && !versionInit && method !== 'initialize') journal(`${method} before initialize; answering anyway`);
    try {
      let res = await f(params);
      if (sansEtat) {
        res = { resultType: 'complete', ...res, _meta: { ...(res._meta || {}), [M + 'serverInfo']: INFO } };
      } else if (CACHABLES.has(method)) {
        const { ttlMs: _, cacheScope: __, ...reste } = res; res = reste;
      }
      return { jsonrpc: '2.0', id, result: res };
    } catch (e) {
      if (e.code) return erreur(id, e.code, e.message, e.data);
      journal(`${method} failed: ${e.stack || e}`);
      return erreur(id, ERR.interne, `Internal error: ${e.message}`);
    }
  }
  const erreur = (id, code, message, data) => ({ jsonrpc: '2.0', id, error: data === undefined ? { code, message } : { code, message, data } });

  function fermer() { for (const e of etat.editeurs.values()) if (e.vivant) e.enfant.kill(); }

  return { traiter, fermer, outils: T, racine: E.racine };
}

/** Le serveur sur stdin et stdout. */
export async function lancer(args = process.argv.slice(2)) {
  const i = args.indexOf('--root');
  if (args.includes('--help') || args.includes('-h')) {
    process.stdout.write(`hashfont mcp [--root <folder>]\n\nRuns the hashfont MCP server on stdin and stdout, for AI agents.\nFiles are read and written only inside the workspace folder (default: the current folder).\nSet it up in your agent: see docs/MCP.md.\n`);
    return;
  }
  const donnee = i >= 0 ? args[i + 1] : process.env.HASHFONT_ROOT;
  if (i >= 0 && (!donnee || donnee.startsWith('--'))) { process.stderr.write('hashfont mcp: --root needs a folder, e.g. --root ./fonts\n'); process.exit(1); }
  // un client qui ne remplace pas ${workspaceFolder} passerait ce texte tel quel : le dire au lieu de créer un dossier de ce nom
  if (donnee && /\$\{[^}]*\}/.test(donnee)) { process.stderr.write(`hashfont mcp: the root "${donnee}" still holds a variable your client did not replace. Give the folder path itself.\n`); process.exit(1); }
  const racine = resolve(donnee || process.cwd());
  if (!existsSync(racine)) process.stderr.write(`hashfont mcp: note: ${racine} does not exist yet; it is created on the first write.\n`);
  const s = creerServeur({ racine });
  process.stderr.write(`hashfont mcp ${INFO.version}: workspace ${racine}\n`);
  const ecrire = (o) => process.stdout.write(JSON.stringify(o) + '\n');
  // le client a fermé sa lecture : plus personne n'écoute, on s'arrête sans bruit
  process.stdout.on('error', () => { nettoyerTemporaires(); s.fermer(); process.exit(0); });
  // une requête à la fois dans l'ordre d'arrivée : deux écritures sur la même police ne se croisent jamais
  let file = Promise.resolve();
  const annules = new Set(), cle = (id) => typeof id + ':' + id;
  const MAX_LIGNE = 32 * 1024 * 1024;
  const ligne = (texte) => {
    if (!texte.trim()) return;
    let msg;
    try { msg = JSON.parse(texte); } catch { ecrire({ jsonrpc: '2.0', id: null, error: { code: ERR.parse, message: 'Parse error: each line must be one JSON-RPC message.' } }); return; }
    // une annulation se lit tout de suite : la requête visée, encore en file, ne sera pas faite
    if (msg?.method === 'notifications/cancelled' && msg.params?.requestId !== undefined) { annules.add(cle(msg.params.requestId)); return; }
    const id = msg && !Array.isArray(msg) && typeof msg === 'object' ? msg.id : undefined;
    file = file.then(() => (id !== undefined && annules.delete(cle(id)) ? null : s.traiter(msg))).then((r) => { if (r && !(id !== undefined && annules.delete(cle(id)))) ecrire(r); }, (e) => process.stderr.write(`hashfont mcp: ${e.stack || e}\n`));
  };
  // la lecture à la main : une ligne sans fin ne remplit pas la mémoire (32 Mo au plus)
  let tampon = '', trop = false;
  process.stdin.setEncoding('utf8');
  process.stdin.on('data', (morceau) => {
    tampon += morceau;
    for (let i; (i = tampon.indexOf('\n')) >= 0;) { const l = tampon.slice(0, i); tampon = tampon.slice(i + 1); if (trop) trop = false; else ligne(l.replace(/\r$/, '')); }
    if (tampon.length > MAX_LIGNE) { tampon = ''; if (!trop) { trop = true; ecrire({ jsonrpc: '2.0', id: null, error: { code: ERR.parse, message: 'Message too long: 32 MB at most per line.' } }); } }
  });
  // fermer stdin, c'est la fin : on finit la file, puis on attend que la sortie soit écrite avant de quitter
  const sortir = () => { s.fermer(); process.stdout.write('', () => process.exit(0)); };
  process.stdin.on('end', () => { if (tampon && !trop) ligne(tampon.replace(/\r$/, '')); tampon = ''; file.then(sortir, sortir); });
  const signal = () => { nettoyerTemporaires(); sortir(); };
  for (const sg of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(sg, signal);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await lancer();
