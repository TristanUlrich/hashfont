/* Les outils du serveur MCP de hashfont. Chaque outil lit la police sur le disque, agit, réécrit le
 * fichier d'un coup (fichier temporaire puis renommage) et rend un compte rendu court pour l'agent,
 * doublé d'un objet structuré décrit par son outputSchema. Tout passe par le même noyau que l'éditeur
 * et la ligne de commande (core/) : un agent et une personne voient exactement la même police.
 *
 * Sécurité : les chemins restent dans le dossier de travail (realpath compris), les polices sont des
 * fichiers .txt, rien n'est exécuté depuis une police, la seule adresse réseau est le catalogue public
 * de la bibliothèque. */

import { readFile, writeFile, rename, mkdir, realpath, stat, unlink } from 'node:fs/promises';
import { existsSync, realpathSync, unlinkSync } from 'node:fs';
import { resolve, dirname, basename, relative, isAbsolute, join, sep, extname } from 'node:path';
import { createHash, randomBytes } from 'node:crypto';
import { spawn, spawnSync } from 'node:child_process';
import { createServer } from 'node:net';
import { deflateSync, brotliCompressSync, constants as Z } from 'node:zlib';
import { fileURLToPath } from 'node:url';

import { lire, grille, hauteur, couverture, ajouterGlyphe, supprimerGlyphe, renommerGlyphe, reglerMeta, fusionner, sansCommentaire, JEUX_PLUS } from '../core/format.js';
import { controler, cibles } from '../core/controle.js';
import { PRESETS, vierge, ajouterAccents, regrille, DESSINS_MARQUES } from '../core/creer.js';
import { deriver, STYLES } from '../core/styles.js';
import { difference, enTexte, resume } from '../core/difference.js';
import { exporter } from '../core/export.js';
import { bdf, yaff, css, minecraft, playdate, fntWindows } from '../core/formats.js';
import { atlas, png as pngAtlas, bmfont, bmfontXML, adafruitGFX } from '../core/moteurs.js';
import { importer, depuisPlanche, lireBMFont, depuisBMFont } from '../core/importer.js';
import { lirePNG } from '../cli/png.mjs';
import { imageTexte, imageGlyphes, imageDiff } from '../cli/raster.mjs';

const RACINE_PAQUET = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const BIBLIOTHEQUE = (process.env.HASHFONT_LIBRARY_URL || 'https://tristanulrich.github.io/hashfont-library/').replace(/\/?$/, '/');
const MAX_FICHIER = 64e6;

/** Une erreur que l'agent peut corriger : elle revient comme résultat d'outil (isError), pas comme panne. */
export class ErreurOutil extends Error {}
const non = (m) => { throw new ErreurOutil(m); };
// une valeur de réglage tient sur une ligne : un retour à la ligne ouvrirait un faux réglage dans le fichier
const uneLigne = (v) => (v == null ? v : String(v).replace(/[\r\n\u2028\u2029]+/g, ' ').trim());
const code = (c) => [...c].map((x) => 'U+' + x.codePointAt(0).toString(16).toUpperCase().padStart(4, '0')).join(' ');
// les marques dont dépendent des lettres composées et qui n'ont pas encore d'encre
const marquesVides = (p) => [...new Set([...p.composes.values()].flatMap((c) => c.slice(1).map((x) => x.nom)))].filter((n) => { const g = p.glyphes.get(n); return g && !g.rangs.some((i) => p.lignes[i].includes('#')); });
const distance = (a, b) => { const d = Array.from({ length: b.length + 1 }, (_, j) => j); for (let i = 1; i <= a.length; i++) { let prec = d[0]; d[0] = i; for (let j = 1; j <= b.length; j++) { const t = d[j]; d[j] = Math.min(d[j] + 1, d[j - 1] + 1, prec + (a[i - 1] === b[j - 1] ? 0 : 1)); prec = t; } } return d[b.length]; };

/* ---------- Le dossier de travail ---------- */

export function espace(racine) {
  // le vrai chemin du dossier : sans lui, /var et /private/var (macOS) donnent des « ../../../ » à l'affichage
  const R = (() => { try { return realpathSync(resolve(racine)); } catch { return resolve(racine); } })();
  // un chemin donné par l'agent : relatif au dossier de travail, ou absolu mais dedans ; les liens
  // symboliques sont suivis avant de juger, pour qu'aucun ne mène dehors
  async function chemin(p, { ext, doitExister = false } = {}) {
    if (typeof p !== 'string' || !p.trim()) non('Give a file path, relative to the workspace.');
    if (p.includes('\0')) non('Invalid path.');
    const abs = isAbsolute(p) ? resolve(p) : resolve(R, p);
    const reel = await realpath(abs).catch(() => null);
    const vraiR = await realpath(R).catch(() => R);
    // un chemin qui n'existe pas encore : on remonte jusqu'au premier dossier qui existe et on juge
    // son vrai chemin, pour qu'un lien symbolique en route ne mène pas dehors (mkdir le suivrait)
    let juge = reel;
    if (!juge) {
      let haut = abs, reste = [];
      for (;;) { const r = await realpath(haut).catch(() => null); if (r) { juge = join(r, ...reste); break; } if (dirname(haut) === haut) { juge = abs; break; } reste.unshift(basename(haut)); haut = dirname(haut); }
    }
    if (juge !== vraiR && !juge.startsWith(vraiR + sep)) non(`${p} is outside the workspace (${vraiR}). Use a path inside it, or start the server with --root.`);
    if (ext && !ext.includes(extname(abs).toLowerCase())) non(`${p}: expected a ${ext.join(' or ')} file.`);
    if (doitExister && !reel) non(`${p} does not exist in the workspace. List the folder or check the name.`);
    return juge;
  }
  const montrer = (abs) => relative(R, abs) || '.';
  return { racine: R, chemin, montrer };
}

/* ---------- Lire et écrire une police ---------- */

const version = (t) => createHash('sha256').update(t).digest('hex').slice(0, 12);

async function lirePolice(E, path) {
  const abs = await E.chemin(path, { ext: ['.txt'], doitExister: true });
  const s = await stat(abs);
  if (!s.isFile()) non(`${path} is a folder, not a font file.`);
  if (s.size > MAX_FICHIER) non(`${path} is ${Math.round(s.size / 1e6)} MB; the limit is 64 MB.`);
  const texte = await readFile(abs, 'utf8');
  const p = lire(texte);
  // un .txt qui n'est pas une police (une licence, des notes) ne se lit ni ne se réécrit comme une police
  if (!p.glyphes.size && !p.composes.size && p.erreurs.length) non(`${path} is not a hashfont font (no glyph, and ${pl(p.erreurs.length, 'line')} it cannot read). Give the font's .txt.`);
  return { abs, texte, p, version: version(texte) };
}

// l'écriture d'un bloc : un fichier temporaire dans le même dossier puis un renommage, pour que
// l'éditeur ouvert sur ce fichier ne lise jamais une police à moitié écrite
// les versions vues de chaque police, le temps que le serveur tourne : de quoi revenir en arrière
// shortcut: en mémoire seulement (perdu quand le client ferme le serveur), 40 versions par fichier, polices de moins de 4 Mo
const HISTOIRE = new Map();
function retenir(abs, texte) {
  if (typeof texte !== 'string' || texte.length > 4e6) return;
  const h = HISTOIRE.get(abs) || [], v = version(texte);
  const i = h.findIndex((x) => x.version === v); if (i >= 0) h.splice(i, 1);
  h.push({ version: v, texte, quand: Date.now() }); if (h.length > 40) h.shift();
  HISTOIRE.set(abs, h);
}
// les fichiers temporaires en cours : un signal d'arrêt les efface avant de quitter
const TEMPORAIRES = new Set();
export function nettoyerTemporaires() { for (const t of TEMPORAIRES) { try { unlinkSync(t); } catch {} } TEMPORAIRES.clear(); }
async function ecrireAtomique(abs, contenu, lu) {
  await mkdir(dirname(abs), { recursive: true });
  const tmp = join(dirname(abs), `.${basename(abs)}.${randomBytes(4).toString('hex')}.tmp`);
  TEMPORAIRES.add(tmp);
  try {
    await writeFile(tmp, contenu);
    // l'éditeur ou un autre programme a pu écrire pendant le calcul : ne pas écraser son travail.
    // shortcut: relecture juste avant le renommage, sans verrou ; une fenêtre de quelques millisecondes reste, passer à un verrou de fichier si deux écrivains rapides se croisent vraiment
    if (lu !== undefined && (await readFile(abs, 'utf8').catch(() => lu)) !== lu) non('The font changed on disk while this change was being made (someone edited it, maybe in the editor). Nothing was written: read it again with read_font, then redo the change.');
    await rename(tmp, abs);
    if (abs.endsWith('.txt')) { if (lu !== undefined) retenir(abs, lu); retenir(abs, typeof contenu === 'string' ? contenu : null); }
  } catch (e) { await unlink(tmp).catch(() => {}); throw e; } finally { TEMPORAIRES.delete(tmp); }
}

// une écriture refusée si la police a changé depuis la lecture de l'agent (la personne dessine peut-être en même temps)
function verifierVersion(lu, attendue) {
  if (attendue && attendue !== lu.version) non(`The font changed since version ${attendue} (it is now ${lu.version}): someone edited it, maybe in the editor. Read it again with read_font, then redo the change.`);
}

const pl = (n, mot, mots) => `${n} ${n === 1 ? mot : mots || mot + 's'}`;
const nomGlyphe = (n) => (n === ' ' ? 'space' : String(n).normalize('NFC'));
// un nom de glyphe : un seul caractère visible, ou un mot (acute, dotless-i) ; rien qui puisse
// ouvrir une autre ligne du fichier
const nomSur = (n) => ([...n].length === 1 ? !/[\s\p{C}]/u.test(n) : /^[\p{L}\p{N}_.-]{1,64}$/u.test(n));
const verifierNom = (n) => { if (!nomSur(n)) non(`"${String(n).slice(0, 40)}" is not a glyph name: use one character, "space", or a word of letters, digits, - and _ (like acute or dotless-i).`); return n; };
const affiche = (n) => (n === 'space' ? 'space' : n);

// les problèmes du contrôle, réduits à ceux de quelques glyphes et aux erreurs de toute la police
function problemes(p, noms = null) {
  const cs = controler(p);
  const garde = noms ? cs.filter((c) => c.niveau === 'error' || c.code === 'mark-off-grid' || (c.glyphe && noms.has(c.glyphe))) : cs;
  return {
    errors: cs.filter((c) => c.niveau === 'error').length,
    warnings: cs.filter((c) => c.niveau === 'warn').length,
    infos: cs.filter((c) => c.niveau === 'info').length,
    problems: garde.slice(0, 50).map((c) => ({ level: c.niveau, code: c.code, line: c.ligne, glyph: c.glyphe ?? null, message: c.message })),
  };
}
// un accent rogné se voit mal dans un rendu réduit : il est dit en toutes lettres, pas seulement dans les données
const ligneProblemes = (r) => (r.errors || r.warnings ? `Check: ${pl(r.errors, 'error')}, ${pl(r.warnings, 'warning')}.` : 'Check: no error, no warning.') + (r.problems?.find((c) => c.code === 'mark-off-grid') ? ` ${r.problems.find((c) => c.code === 'mark-off-grid').message}` : '');
const detailProblemes = (r, max = 12) => r.problems.slice(0, max).map((c) => `  line ${c.line}  ${c.level}  ${c.message}`).join('\n');

// une rangée valide : # et . seulement, toutes de même longueur, la hauteur de la police
function validerRangs(nom, rows, H) {
  if (!Array.isArray(rows) || !rows.length) non(`${nom}: give "rows", one string per pixel row.`);
  const R = rows.map((r) => String(r).trim());
  const mauvais = R.findIndex((r) => !/^[#.]+$/.test(r));
  if (mauvais >= 0) non(`${nom}: row ${mauvais + 1} is "${R[mauvais].slice(0, 40)}". Rows use only # (filled) and . (empty).`);
  if (R.length !== H) non(`${nom}: ${pl(R.length, 'row')} given, the font is ${H} rows tall (ascent + descent). Give every row, empty ones included, or set top and give only the rows with pixels.`);
  const w = R[0].length;
  if (R.some((r) => r.length !== w)) non(`${nom}: rows of different lengths (${[...new Set(R.map((r) => r.length))].join(', ')}). Every row of a glyph has the same length.`);
  if (w > 256) non(`${nom}: ${w} columns; 256 at most.`);
  return R;
}

// remplacer toutes les rangées d'un glyphe dessiné, même si leur nombre change (hauteur réparée)
function remplacerBloc(p, nom, R) {
  const g = p.glyphes.get(nom);
  const L = [...p.lignes];
  const retrait = g.rangs.length ? L[g.rangs[0]].slice(0, L[g.rangs[0]].length - L[g.rangs[0]].trimStart().length) : '';
  const debut = g.rangs.length ? g.rangs[0] : g.debut + 1, n = g.rangs.length;
  L.splice(debut, n, ...R.map((r) => retrait + r));
  return L.join('\n');
}

const avant = (p, nom) => (p.glyphes.has(nom) ? grille(p, nom) : null);
function compte(a, b) {
  let plus = 0, moins = 0;
  const H = Math.max(a?.length || 0, b.length), W = Math.max(a?.[0]?.length || 0, b[0].length);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const A = a?.[y]?.[x] === '#', B = b[y]?.[x] === '#'; if (B && !A) plus++; if (A && !B) moins++; }
  return { added: plus, removed: moins };
}

// les glyphes demandés par nom ou par caractère, dans l'ordre, sans doublon
// une chaîne est une suite de caractères, sauf si c'est un nom de glyphe en un mot (« space », « acute ») :
// "space" vise l'espace, pas les lettres s p a c e
const listeNoms = (v, p) => {
  const t = String(v ?? '');
  const mot = !Array.isArray(v) && [...t].length > 1 && (t === 'space' || p?.glyphes.has(t) || p?.composes.has(t));
  return [...new Set((Array.isArray(v) ? v : mot ? [t] : [...t]).map(nomGlyphe))];
};
const DESC_NOMS = 'Glyph names as an array (["a", "space", "acute"]), or a string of characters ("0123456789"). A string that is exactly a glyph name, like "space", means that glyph.';

/* ---------- Petits morceaux de schéma ---------- */

const S = {
  path: { type: 'string', description: 'Font file (.txt), relative to the workspace.' },
  ifVersion: { type: 'string', description: 'Optional. The "version" returned by read_font. The change is refused if the file changed since, so you never overwrite what the person drew meanwhile.' },
  check: {
    type: 'object', description: 'The check after the change: counts for the whole font, and the problems of the glyphs touched plus every error.',
    properties: { errors: { type: 'integer' }, warnings: { type: 'integer' }, infos: { type: 'integer' }, problems: { type: 'array', items: { type: 'object' } } },
  },
};
const sortie = (props, required = Object.keys(props)) => ({ type: 'object', properties: props, required });

/* ---------- Les outils ---------- */

export function outils(E, etat) {
  const T = [];
  const def = (o) => T.push(o);

  def({
    name: 'create_font',
    title: 'Create a font',
    description: 'Create a new hashfont font file with its metrics set and every Basic Latin glyph as an empty grid ready to draw (plus accent marks and composed accented letters unless accents is false). Start from a preset, or give your own metrics. Refuses to overwrite an existing file unless overwrite is true.',
    annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: false, openWorldHint: false },
    inputSchema: {
      type: 'object', additionalProperties: false, required: ['path'],
      properties: {
        path: { type: 'string', description: 'New font file (.txt), relative to the workspace.' },
        name: { type: 'string', description: 'Family name, e.g. "Hud".' },
        author: { type: 'string' },
        preset: { type: 'string', enum: PRESETS.filter((x) => !x.fichier).map((x) => x.id), description: PRESETS.filter((x) => !x.fichier).map((x) => `${x.id}: ${x.quoi}`).join('; ') + '. Ignored if metrics are given.' },
        metrics: {
          type: 'object', additionalProperties: false, description: 'Your own grid instead of a preset.',
          properties: {
            ascent: { type: 'integer', minimum: 1, maximum: 200, description: 'Rows above the baseline, accents included.' },
            descent: { type: 'integer', minimum: 0, maximum: 100, description: 'Rows below the baseline.' },
            cap_height: { type: 'integer', minimum: 1, maximum: 200 },
            x_height: { type: 'integer', minimum: 1, maximum: 200 },
            glyph_width: { type: 'integer', minimum: 1, maximum: 64, description: 'Width of the empty grids for most letters.' },
            spacing: { type: 'integer', minimum: 0, maximum: 32, description: 'Empty columns after every glyph.' },
          },
          required: ['ascent', 'descent'],
        },
        accents: { type: 'boolean', default: true, description: 'Also add the accent marks and the composed accented letters (é = e + acute…). Ignored when characters is given.' },
        characters: { type: 'string', maxLength: 2000, description: 'Only create these glyphs, e.g. "0123456789:ABCDEFGHIJKLMNOPQRSTUVWXYZ" for a HUD. The space is always added. Default: all of Basic Latin.' },
        monospace: { type: 'boolean', default: false, description: 'Every glyph the same width (the preset or metrics glyph_width) and fixed_width set to it.' },
        overwrite: { type: 'boolean', default: false },
      },
    },
    outputSchema: sortie({ path: { type: 'string' }, version: { type: 'string' }, height: { type: 'integer' }, metrics: { type: 'object' }, glyphs: { type: 'integer' }, composed: { type: 'integer' } }),
    async run(a) {
      const abs = await E.chemin(a.path, { ext: ['.txt'] });
      if (existsSync(abs) && !a.overwrite) non(`${a.path} already exists. Choose another path, or set overwrite to true to replace it.`);
      let m;
      if (a.metrics) {
        const k = a.metrics, asc = k.ascent, x = k.x_height ?? Math.max(1, Math.round(asc * 0.55)), cap = k.cap_height ?? Math.max(x, asc - 2);
        m = { ascent: asc, descent: k.descent, cap, x, w: k.glyph_width ?? Math.max(3, Math.round(cap * 0.7)), esp: k.spacing ?? 1 };
      } else {
        const pr = PRESETS.find((x) => x.id === (a.preset || 'classic') && !x.fichier) || non(`Unknown preset ${a.preset}.`);
        m = pr;
      }
      if (m.cap > m.ascent || m.x > m.ascent) non('cap_height and x_height must fit in the ascent.');
      let t = vierge({ nom: uneLigne(a.name) || basename(abs, '.txt'), auteur: uneLigne(a.author) || '', ascent: m.ascent, descent: m.descent, cap: m.cap, x: m.x, w: m.w, esp: m.esp, accents: a.accents !== false && !a.characters });
      let p = lire(t);
      if (a.characters) {
        const garde = new Set([...a.characters.normalize('NFC')].map(nomGlyphe)); garde.add('space');
        const inconnus = [...garde].filter((n) => !p.glyphes.has(n));
        for (const n of [...p.glyphes.keys(), ...p.composes.keys()]) if (!garde.has(n)) p = lire(supprimerGlyphe(p, n));
        for (const n of inconnus) { if (!nomSur(n)) non(`"${n}" (${code(n)}) cannot be a glyph: a glyph is one visible character. Emoji with a skin tone or joined emoji are several characters; give the base emoji alone.`); p = lire(ajouterGlyphe(p, n, Array.from({ length: m.ascent + m.descent }, () => '.'.repeat(m.w)))); }
      }
      if (a.monospace) {
        for (const n of [...p.glyphes.keys()]) p = lire(remplacerBloc(p, n, Array.from({ length: m.ascent + m.descent }, () => '.'.repeat(m.w))));
        p = lire(reglerMeta(p, 'fixed-width', String(m.w)));
      }
      t = p.lignes.join('\n');
      await ecrireAtomique(abs, t);
      const metrics = { ascent: m.ascent, descent: m.descent, cap_height: m.cap, x_height: m.x, spacing: m.esp };
      return {
        texte: `${(() => {
          // les accents des capitales se posent au-dessus de la hauteur des capitales : il faut la place d'une marque et d'un rang d'air
          if (!p.composes.size) return '';
          const besoin = Math.max(...Object.entries(DESSINS_MARQUES).filter(([k]) => k !== 'cedilla').map(([, d]) => d.length)) + 1;
          const ici = m.ascent - m.cap;
          return ici < besoin ? `Note: capital accents (É À Ç…) sit in the ${ici} row${ici === 1 ? '' : 's'} above the cap height. A mark ${besoin - 1} rows tall needs ${besoin} (with a row of air), or its top falls off the top of the grid. Draw flatter marks for capitals, or raise ascent to ${m.cap + besoin}; check_font tells you when a mark falls off.\n` : '';
        })()}Created ${E.montrer(abs)}: ${p.meta.name}, ${hauteur(p)} rows (ascent ${m.ascent}, descent ${m.descent}, cap height ${m.cap}, x-height ${m.x}, spacing ${m.esp}). ${pl(p.glyphes.size, 'empty glyph')} to draw${a.monospace ? `, all ${m.w} px wide (fixed width ${m.w})` : ''}${p.composes.size ? `, ${p.composes.size} accented letters composed from marks (draw the marks to make them show: ${marquesVides(p).join(' ')})` : ''}.\nNext: draw n o H O (or H O 0) with write_glyphs, then render "nnonoonn HHOHOOHH" to judge the spacing.`,
        data: { path: E.montrer(abs), version: version(t), height: hauteur(p), metrics, glyphs: p.glyphes.size, composed: p.composes.size },
      };
    },
  });

  def({
    name: 'read_font',
    title: 'Read a font',
    description: 'Read a font: its settings, version, size, glyph list, language coverage and check summary, and the pixel rows of the glyphs you ask for. Call it before editing, and again after the person may have drawn in the editor. Ask for the glyphs you need rather than all of them: a font can have thousands.',
    annotations: { readOnlyHint: true, openWorldHint: false },
    inputSchema: {
      type: 'object', additionalProperties: false, required: ['path'],
      properties: {
        path: S.path,
        glyphs: { description: `Glyphs whose rows to return. ${DESC_NOMS}`, anyOf: [{ type: 'string' }, { type: 'array', items: { type: 'string' } }] },
        list_glyphs: { type: 'boolean', default: true, description: 'Include the names of every glyph (cut at 3000).' },
      },
    },
    outputSchema: sortie({
      path: { type: 'string' }, version: { type: 'string' }, name: { type: ['string', 'null'] }, settings: { type: 'object' }, height: { type: 'integer' },
      drawn: { type: 'integer' }, composed: { type: 'integer' }, kerning_pairs: { type: 'integer' }, widths: { type: 'object' },
      coverage: { type: 'array', items: { type: 'object' } }, check: S.check, glyph_names: { type: 'array', items: { type: 'string' } },
      glyphs: { type: 'array', items: { type: 'object' } },
    }, ['path', 'version', 'settings', 'height', 'drawn', 'composed', 'check']),
    async run(a) {
      const lu = await lirePolice(E, a.path), p = lu.p, H = hauteur(p);
      // les largeurs des glyphes déjà dessinés : les grilles vides du départ fausseraient le compte
      const encres = [...p.glyphes.values()].filter((g) => g.rangs.some((i) => p.lignes[i].includes('#')));
      const ws = encres.map((g) => p.lignes[g.rangs[0]].trim().length);
      const vides = [...p.glyphes].filter(([n, g]) => n !== 'space' && !g.rangs.some((i) => p.lignes[i].includes('#'))).map(([n]) => n);
      const widths = ws.length ? { min: Math.min(...ws), max: Math.max(...ws), monospace: new Set(ws).size === 1, empty: vides.length } : { min: 0, max: 0, monospace: !!p.meta['fixed-width'], fixed_width: p.meta['fixed-width'] || undefined, empty: vides.length };
      const cov = couverture(p, JEUX_PLUS).filter((c, i) => i < 5 || c.ok > 0).map((c) => ({ set: c.nom, has: c.ok, of: c.total, missing: c.manque.join('').slice(0, 80) }));
      const check = problemes(p);
      check.problems = check.problems.slice(0, 20);
      const noms = [...p.glyphes.keys(), ...p.composes.keys()];
      const demandes = a.glyphs ? listeNoms(a.glyphs, p).slice(0, 200) : [];
      const glyphs = demandes.map((n) => {
        if (p.glyphes.has(n)) { const r = grille(p, n); return { name: n, kind: 'drawn', width: r[0]?.length ?? 0, line: p.glyphes.get(n).debut + 1, rows: r }; }
        if (p.composes.has(n)) { const c = p.composes.get(n); return { name: n, kind: 'composed', of: c.map((x) => x.nom + (x.dx ? ` ${x.dx > 0 ? 'right' : 'left'} ${Math.abs(x.dx)}` : '') + (x.dy ? ` ${x.dy < 0 ? 'up' : 'down'} ${Math.abs(x.dy)}` : '')).join(' + '), rows: grille(p, n) }; }
        return { name: n, kind: 'missing' };
      });
      const settings = Object.fromEntries(Object.entries(p.meta).map(([k, v]) => [k.replace(/-/g, '_'), v]));
      const t = [`${E.montrer(lu.abs)}, version ${lu.version}`, `${p.meta.name || '(no name)'}: ${H} rows (ascent ${p.meta.ascent ?? '?'}, descent ${p.meta.descent ?? '?'}, cap height ${p.meta['cap-height'] ?? '?'}, x-height ${p.meta['x-height'] ?? '?'}, spacing ${p.meta.spacing ?? 1}${p.meta['fixed-width'] ? `, fixed width ${p.meta['fixed-width']}` : ''}).`,
        `${pl(p.glyphes.size, 'glyph')}, ${p.composes.size} composed, ${pl(p.crenages.size, 'kerning pair')}. ${ws.length ? `Drawn glyphs ${widths.min === widths.max ? `all ${widths.min}` : `${widths.min} to ${widths.max}`} px wide.` : 'No glyph has a pixel yet.'}${vides.length ? ` ${pl(vides.length, 'glyph')} still empty${vides.length <= 40 ? `: ${vides.map(affiche).join(' ')}` : ''}.` : ''}`,
        `Coverage: ${cov.map((c) => `${c.set} ${c.has}/${c.of}`).join(', ')}.`, ligneProblemes(check)];
      if (glyphs.length) for (const g of glyphs) t.push('', g.kind === 'missing' ? `${affiche(g.name)}: not in the font` : `${affiche(g.name)}: ${g.kind === 'composed' ? `composed = ${g.of}` : `${g.width} wide, line ${g.line}`}`, ...(g.rows || []));
      else if (a.list_glyphs !== false) t.push('', `Glyphs: ${noms.slice(0, 600).map(affiche).join(' ')}${noms.length > 600 ? ` … and ${noms.length - 600} more` : ''}`);
      return {
        texte: t.join('\n'),
        data: { path: E.montrer(lu.abs), version: lu.version, name: p.meta.name ?? null, settings, height: H, drawn: p.glyphes.size, composed: p.composes.size, kerning_pairs: p.crenages.size, widths, coverage: cov, check, glyph_names: a.list_glyphs === false ? [] : noms.slice(0, 3000), glyphs },
      };
    },
  });

  def({
    name: 'write_glyphs',
    title: 'Draw glyphs',
    description: 'Draw or redraw glyphs: give each glyph its full rows of # (filled) and . (empty), or copy_of another glyph to start from it. A glyph that does not exist is added; an existing one is replaced, its width may change. Every glyph has the font height (ascent + descent rows) and rows of one length. Returns the pixels added and removed per glyph and the check of what you touched. Then render to look at the result.',
    annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: false },
    inputSchema: {
      type: 'object', additionalProperties: false, required: ['path', 'glyphs'],
      properties: {
        path: S.path,
        glyphs: {
          type: 'array', minItems: 1, maxItems: 300,
          items: { type: 'object', additionalProperties: false, required: ['name'], properties: {
            name: { type: 'string', description: 'The character ("a", "é", "#"), "space", or a word for a part that is not a character ("acute").' },
            rows: { type: 'array', items: { type: 'string', pattern: '^[#.]+$' }, description: 'One string per pixel row, top to bottom.' },
            copy_of: { type: 'string', description: 'Instead of rows: start from a copy of this glyph (O for 0, a mirrored b for d…), then transform or redraw it.' },
            top: { type: 'integer', minimum: 0, maximum: 300, description: 'Give only the rows that have pixels, starting at this row (0 is the top row; the cap height starts at ascent - cap_height); the empty rows above and below are added for you.' },
          } },
        },
        replace_composed: { type: 'boolean', default: false, description: 'Allow drawing over a composed glyph (é = e + acute), which then stops following its parts.' },
        if_version: S.ifVersion,
      },
    },
    outputSchema: sortie({ path: { type: 'string' }, version: { type: 'string' }, glyphs: { type: 'array', items: { type: 'object' } }, check: S.check }),
    async run(a) {
      const lu = await lirePolice(E, a.path); verifierVersion(lu, a.if_version);
      let p = lu.p; const H = hauteur(p);
      const fautes = [];
      const prepares = a.glyphs.map((g) => { try { return preparer(g); } catch (e) { if (!(e instanceof ErreurOutil)) throw e; fautes.push(e.message); return null; } });
      // toutes les fautes d'un coup : un lot de 24 glyphes ne se renvoie pas 24 fois
      if (fautes.length) non(`${fautes.length === 1 ? fautes[0] : `${fautes.length} glyphs are wrong:\n${fautes.map((f) => '  ' + f).join('\n')}`}\nNothing was written.`);
      function preparer(g) {
        const n = verifierNom(nomGlyphe(g.name));
        if (!g.rows === !g.copy_of) non(`${affiche(n)}: give either rows or copy_of (one of the two).`);
        if (g.copy_of) return { n, de: nomGlyphe(g.copy_of) };
        if (g.top !== undefined) {
          const w = String(g.rows[0] ?? '').trim().length;
          if (g.top + g.rows.length > H) non(`${affiche(n)}: ${g.rows.length} rows from row ${g.top} go past the bottom of the ${H}-row grid.`);
          return { n, R: validerRangs(affiche(n), [...Array(g.top).fill('.'.repeat(w)), ...g.rows, ...Array(H - g.top - g.rows.length).fill('.'.repeat(w))], H) };
        }
        return { n, R: validerRangs(affiche(n), g.rows, H) };
      }
      const doublons = prepares.map((x) => x.n).filter((n, i, t) => t.indexOf(n) !== i);
      if (doublons.length) non(`${doublons[0]} is given twice.`);
      for (const { n } of prepares) if (p.composes.has(n) && !a.replace_composed) non(`${n} is composed (${n} = ${p.composes.get(n).map((x) => x.nom).join(' + ')}): draw its parts instead, or set replace_composed to true to draw it by hand.`);
      const bilan = [];
      for (const x of prepares) {
        // une copie se prend sur l'état du moment : elle voit les glyphes écrits plus haut dans le même appel
        const { n } = x, R = x.R || grille(p, x.de) || non(`${affiche(n)}: ${x.de} is not in the font.`);
        const a0 = avant(p, n); let t;
        if (p.glyphes.has(n)) t = remplacerBloc(p, n, R);
        else { if (p.composes.has(n)) p = lire(supprimerGlyphe(p, n)); t = ajouterGlyphe(p, n, R); }
        p = lire(t);
        const d = compte(a0, R);
        bilan.push({ name: n, status: !a0 ? 'added' : d.added || d.removed || a0[0].length !== R[0].length ? 'changed' : 'unchanged', width: R[0].length, ...d });
      }
      const texte = p.lignes.join('\n');
      await ecrireAtomique(lu.abs, texte, lu.texte);
      const check = problemes(p, new Set(prepares.map((x) => x.n)));
      // un nom-mot nouveau que rien n'utilise est souvent une marque mal nommée (diaeresis pour dieresis)
      const pieces = [...new Set([...p.composes.values()].flatMap((c) => c.map((x) => x.nom)))];
      const orphelins = bilan.filter((b) => b.status === 'added' && [...b.name].length > 1 && b.name !== 'space' && !pieces.includes(b.name));
      const indice = orphelins.map((b) => { const pres = pieces.filter((x) => [...x].length > 2 && distance(x, b.name) <= Math.max(1, Math.floor(b.name.length / 3))).sort((x, y) => distance(x, b.name) - distance(y, b.name))[0]; return `Note: ${b.name} is a new glyph that no accented letter uses${pres ? `. Did you mean ${pres}?` : '.'} Marks in this font: ${pieces.filter((x) => [...x].length > 1).join(' ') || 'none'}.`; });
      return {
        texte: [...indice, `Wrote ${pl(bilan.length, 'glyph')} to ${E.montrer(lu.abs)} (version ${version(texte)}).`, ...bilan.map((b) => `  ${affiche(b.name)}  ${b.status}, ${b.width} wide, +${b.added} -${b.removed}`), ligneProblemes(check), detailProblemes(check)].filter(Boolean).join('\n'),
        data: { path: E.montrer(lu.abs), version: version(texte), glyphs: bilan, check },
      };
    },
  });

  const TR = {
    shift_left: (rs) => rs.map((r) => r.slice(1) + '.'),
    shift_right: (rs) => rs.map((r) => '.' + r.slice(0, -1)),
    shift_up: (rs) => [...rs.slice(1), '.'.repeat(rs[0].length)],
    shift_down: (rs) => ['.'.repeat(rs[0].length), ...rs.slice(0, -1)],
    mirror: (rs) => rs.map((r) => [...r].reverse().join('')),
    flip: (rs) => [...rs].reverse(),
    invert: (rs) => rs.map((r) => r.replace(/[#.]/g, (c) => (c === '#' ? '.' : '#'))),
    clear: (rs) => rs.map((r) => '.'.repeat(r.length)),
    bold: (rs) => rs.map((r) => { const s = r + '.'; let o = ''; for (let x = 0; x < s.length; x++) o += s[x] === '#' || s[x - 1] === '#' ? '#' : '.'; return o; }),
    widen: (rs) => rs.map((r) => r + '.'),
    narrow: (rs) => { if (rs[0].length < 2) non('A glyph keeps at least one column.'); if (rs.some((r) => r.at(-1) === '#')) non('The last column has pixels: shift the glyph left first, or clear them.'); return rs.map((r) => r.slice(0, -1)); },
    trim: (rs) => { let g = 0, d = 0; const w = rs[0].length; while (g < w - 1 && rs.every((r) => r[g] === '.')) g++; while (d < w - g - 1 && rs.every((r) => r[w - 1 - d] === '.')) d++; return rs.map((r) => r.slice(g, w - d)); },
  };
  def({
    name: 'transform_glyphs',
    title: 'Transform glyphs',
    description: 'Apply the same operation to several glyphs at once, e.g. shift every digit down one row, or make a set of glyphs one pixel bolder. Operations: shift_left, shift_right, shift_up, shift_down (one pixel, pixels pushed off the edge are lost), mirror (left to right), flip (upside down), invert, clear, bold (thicker strokes: each pixel also fills the column to its right, the glyph grows one column), widen (more room, same strokes: one empty column on the right; for wider letter shapes, redraw them), narrow (removes the last column if it is empty), trim (removes empty columns on both sides).',
    annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: false, openWorldHint: false },
    inputSchema: {
      type: 'object', additionalProperties: false, required: ['path', 'glyphs', 'operation'],
      properties: {
        path: S.path,
        glyphs: { description: DESC_NOMS, anyOf: [{ type: 'string' }, { type: 'array', items: { type: 'string' } }] },
        operation: { type: 'string', enum: Object.keys(TR) },
        times: { type: 'integer', minimum: 1, maximum: 64, default: 1, description: 'Repeat the operation, e.g. shift_down 2 rows.' },
        if_version: S.ifVersion,
      },
    },
    outputSchema: sortie({ path: { type: 'string' }, version: { type: 'string' }, glyphs: { type: 'array', items: { type: 'object' } }, skipped: { type: 'array', items: { type: 'string' } }, check: S.check }),
    async run(a) {
      const lu = await lirePolice(E, a.path); verifierVersion(lu, a.if_version);
      let p = lu.p;
      const noms = listeNoms(a.glyphs, p), bilan = [], sautes = [];
      for (const n of noms) {
        if (!p.glyphes.has(n)) { sautes.push(n); continue; }
        const a0 = grille(p, n); let R = a0;
        for (let k = 0; k < (a.times || 1); k++) R = TR[a.operation](R);
        if (R[0].length > 256) non(`${affiche(n)} would be ${R[0].length} columns wide; 256 at most. Nothing was changed.`);
        p = lire(remplacerBloc(p, n, R));
        bilan.push({ name: n, width: R[0].length, ...compte(a0, R) });
      }
      if (!bilan.length) non(`None of these glyphs is drawn in the font: ${noms.map(affiche).join(' ')}. Composed glyphs follow their parts: transform the parts.`);
      const texte = p.lignes.join('\n');
      await ecrireAtomique(lu.abs, texte, lu.texte);
      const check = problemes(p, new Set(bilan.map((b) => b.name)));
      return {
        texte: [`${a.operation}${a.times > 1 ? ` ×${a.times}` : ''} on ${pl(bilan.length, 'glyph')} in ${E.montrer(lu.abs)} (version ${version(texte)}).`, ...bilan.map((b) => `  ${affiche(b.name)}  ${b.width} wide, +${b.added} -${b.removed}`), sautes.length ? `Skipped (not drawn): ${sautes.map(affiche).join(' ')}` : '', ligneProblemes(check)].filter(Boolean).join('\n'),
        data: { path: E.montrer(lu.abs), version: version(texte), glyphs: bilan, skipped: sautes, check },
      };
    },
  });

  def({
    name: 'compose_glyphs',
    title: 'Compose accented letters',
    description: 'Build glyphs from other glyphs instead of drawing them, and see them in the returned image: "é = e + acute" centres the mark above the letter, and a mark drawn above the x-height rises on its own over a taller letter, so "É = E + acute" is enough; "up N" or "down N" sets its height by hand. Redraw a mark once and every letter built from it follows. With add_accents, draws any missing marks and composes every common accented Latin letter whose base exists (à â ä á ã å ç é è ê ë î ï í ì ô ö ó ò õ ù û ü ú ÿ ñ and capitals), raising the grid if capital accents do not fit.',
    annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: false },
    inputSchema: {
      type: 'object', additionalProperties: false, required: ['path'],
      properties: {
        path: S.path,
        definitions: { type: 'array', maxItems: 500, items: { type: 'string', maxLength: 200 }, description: 'Lines like "é = e + acute", "Ê = E + circumflex" or "ç = c + cedilla right 1". A definition replaces the existing one of that glyph.' },
        add_accents: { type: 'boolean', default: false },
        if_version: S.ifVersion,
      },
    },
    outputSchema: sortie({ path: { type: 'string' }, version: { type: 'string' }, composed: { type: 'array', items: { type: 'string' } }, rows_added_on_top: { type: 'integer' }, check: S.check }),
    async run(a) {
      const lu = await lirePolice(E, a.path); verifierVersion(lu, a.if_version);
      let p = lu.p, faits = [], place = 0;
      if (!a.definitions?.length && !a.add_accents) non('Give definitions, or set add_accents to true.');
      for (const d of a.definitions || []) {
        // « é = e + acute up 2 » : un nom, =, puis des pièces séparées par +, chacune suivie de déplacements
        const egal = d.indexOf('=', 1);
        const n = egal > 0 ? nomGlyphe(d.slice(0, egal).trim()) : '';
        const pieces = egal > 0 ? d.slice(egal + 1).split('+').map((x) => x.trim().split(/\s+/)) : [];
        const bon = n && nomSur(n) && pieces.length >= 2 && pieces.every((p) => nomSur(p[0]) && p.length % 2 === 1 && p.slice(1).every((x, i) => (i % 2 ? /^\d{1,3}$/.test(x) : /^(up|down|left|right)$/.test(x))));
        if (!bon) non(`"${d.slice(0, 80)}" is not a composition. Write it like "é = e + acute" or "ç = c + cedilla right 1".`);
        const m = [d, n, pieces.map((p) => p.join(' ')).join(' + ')];
        const parts = pieces.map((p) => p[0]);
        for (const x of parts) if (!p.glyphes.has(x) && !p.composes.has(x)) non(`${d}: ${x} is not in the font. Draw it first with write_glyphs.`);
        if (p.glyphes.has(n)) non(`${d}: ${n} is drawn by hand. Delete it with delete_glyphs first if it should be composed.`);
        let t = p.composes.has(n) ? supprimerGlyphe(p, n) : p.lignes.join('\n');
        t = t.replace(/\s*$/, '') + `\n${n} = ${m[2]}\n`;
        p = lire(t); faits.push(n);
      }
      if (a.add_accents) {
        const acc = ajouterAccents(p);
        if (acc) {
          let t = acc.texte;
          if (acc.place) { const r = regrille(lire(t), (p.meta.ascent ?? 9) + acc.place, p.meta.descent ?? 2); if (r.texte) { t = r.texte; place = acc.place; } }
          p = lire(t); faits.push(...acc.ajoutes);
        }
      }
      if (!faits.length) {
        const vides = marquesVides(p);
        non(vides.length ? `The accented letters are already composed, but their marks are still empty, so the accents do not show: ${vides.join(' ')}. Draw them with write_glyphs.` : 'Nothing to add: every accented letter whose base exists is already in the font.');
      }
      { const b = controler(p).find((c) => c.code === 'component-cycle'); if (b) non(`${b.message} Nothing was written.`); }
      const texte = p.lignes.join('\n');
      await ecrireAtomique(lu.abs, texte, lu.texte);
      const check = problemes(p, new Set(faits));
      return {
        image: (() => { try { return imageGlyphes(p, faits.slice(0, 64)).png; } catch { return null; } })(),
        texte: [`Composed ${pl(faits.length, 'glyph')} in ${E.montrer(lu.abs)} (version ${version(texte)}): ${faits.join(' ')}`, place ? `Added ${pl(place, 'row')} above the grid so capital accents fit: every glyph is ${place} rows taller.` : '', ligneProblemes(check), 'The image shows them: check each mark sits well.'].filter(Boolean).join('\n'),
        data: { path: E.montrer(lu.abs), version: version(texte), composed: faits, rows_added_on_top: place, check },
      };
    },
  });

  def({
    name: 'delete_glyphs',
    title: 'Delete glyphs',
    description: 'Remove glyphs (drawn or composed) from the font, or with empty every glyph you have not drawn yet. Composed glyphs that use a deleted part are listed so you can fix them.',
    annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: false },
    inputSchema: { type: 'object', additionalProperties: false, required: ['path'], properties: { path: S.path, glyphs: { description: DESC_NOMS, anyOf: [{ type: 'string' }, { type: 'array', items: { type: 'string' } }] }, empty: { type: 'boolean', default: false, description: 'Also delete every drawn glyph that has no pixel yet (the space and parts used by compositions are kept).' }, if_version: S.ifVersion } },
    outputSchema: sortie({ path: { type: 'string' }, version: { type: 'string' }, deleted: { type: 'array', items: { type: 'string' } }, not_found: { type: 'array', items: { type: 'string' } }, broken: { type: 'array', items: { type: 'string' } } }),
    async run(a) {
      const lu = await lirePolice(E, a.path); verifierVersion(lu, a.if_version);
      let p = lu.p; const faits = [], absents = [];
      if (!a.glyphs && !a.empty) non('Give glyphs, or set empty to true.');
      const pieces = new Set([...p.composes.values()].flatMap((c) => c.map((x) => x.nom)));
      const videsA = a.empty ? [...p.glyphes].filter(([n, g]) => n !== 'space' && !pieces.has(n) && !g.rangs.some((i) => p.lignes[i].includes('#'))).map(([n]) => n) : [];
      for (const n of [...new Set([...(a.glyphs ? listeNoms(a.glyphs, p) : []), ...videsA])]) { const t = supprimerGlyphe(p, n); if (t === null) absents.push(n); else { p = lire(t); faits.push(n); } }
      if (!faits.length) non(absents.length ? `None of these glyphs is in the font: ${absents.map(affiche).join(' ')}.` : 'No glyph to act on: give glyphs (or, for delete_glyphs, empty true when some glyphs are still empty).');
      const casses = [...p.composes].filter(([, c]) => c.some((x) => faits.includes(x.nom))).map(([n]) => n);
      // le crénage d'un glyphe supprimé part avec lui
      const ote = new Set(faits); let kerns = 0;
      const L = p.lignes.filter((l) => { const m = sansCommentaire(l).trim().match(/^kern\s+(\S+)\s+(\S+)\s+-?\d+$/); if (m && (ote.has(m[1]) || ote.has(m[2]))) { kerns++; return false; } return true; });
      if (kerns) p = lire(L.join('\n'));
      const texte = p.lignes.join('\n');
      await ecrireAtomique(lu.abs, texte, lu.texte);
      return {
        texte: [`Deleted ${faits.map(affiche).join(' ')} from ${E.montrer(lu.abs)} (version ${version(texte)}).`, absents.length ? `Not in the font: ${absents.map(affiche).join(' ')}` : '', kerns ? `Their ${pl(kerns, 'kerning pair')} went with them.` : '', casses.length ? `These composed glyphs now miss a part: ${casses.join(' ')}. Redraw the part or delete them.` : ''].filter(Boolean).join('\n'),
        data: { path: E.montrer(lu.abs), version: version(texte), deleted: faits, not_found: absents, broken: casses },
      };
    },
  });

  def({
    name: 'restore_version',
    title: 'Undo: go back to an earlier version',
    description: 'Undo changes: put a font back as it was at an earlier version. Every tool that changes a font returns its new version; this server remembers the versions it has seen while it runs (the last 40 per font). Call without version to list them with what changed since; call with version to restore it. The restore is itself a change, so it can be undone too.',
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    inputSchema: { type: 'object', additionalProperties: false, required: ['path'], properties: { path: S.path, version: { type: 'string', description: 'The version to go back to. Leave out to list the versions.' }, if_version: S.ifVersion } },
    outputSchema: sortie({ path: { type: 'string' }, version: { type: 'string' }, versions: { type: 'array', items: { type: 'object' } } }, ['path', 'version']),
    async run(a) {
      const lu = await lirePolice(E, a.path); verifierVersion(lu, a.if_version);
      retenir(lu.abs, lu.texte);
      const h = (HISTOIRE.get(lu.abs) || []).slice().reverse();
      const decrire = (x) => ({ version: x.version, current: x.version === lu.version, seconds_ago: Math.round((Date.now() - x.quand) / 1000), changes_since: x.version === lu.version ? 'this is the current version' : resume(difference(x.texte, lu.texte)) });
      if (!a.version) {
        const L = h.map(decrire);
        return { texte: [`${E.montrer(lu.abs)} is at version ${lu.version}. Versions seen since this server started (newest first):`, ...L.map((x) => `  ${x.version}${x.current ? '  (current)' : `  ${x.seconds_ago} s ago; since then: ${x.changes_since}`}`), L.length < 2 ? 'Nothing earlier to go back to: only changes made through this server while it runs are remembered. With git, compare_fonts against a revision shows older states.' : 'Restore one with restore_version and its version.'].join('\n'), data: { path: E.montrer(lu.abs), version: lu.version, versions: L } };
      }
      const x = h.find((y) => y.version === a.version) || non(`Version ${a.version} is not remembered for ${a.path}. Call restore_version without version to list the ones that are.`);
      if (x.version === lu.version) return { texte: `${E.montrer(lu.abs)} is already at version ${x.version}. Nothing changed.`, data: { path: E.montrer(lu.abs), version: x.version, versions: [] } };
      const d = resume(difference(lu.texte, x.texte));
      await ecrireAtomique(lu.abs, x.texte, lu.texte);
      return { texte: `Restored ${E.montrer(lu.abs)} to version ${x.version}: ${d}. The version before the restore was ${lu.version} (restore_version can bring it back).`, data: { path: E.montrer(lu.abs), version: x.version, versions: [] } };
    },
  });

  def({
    name: 'rename_glyph',
    title: 'Rename a glyph',
    description: 'Rename a glyph, e.g. a part "acute2" to "acute", or a glyph drawn under the wrong character. Compositions and kerning pairs that use it follow.',
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
    inputSchema: { type: 'object', additionalProperties: false, required: ['path', 'from', 'to'], properties: { path: S.path, from: { type: 'string' }, to: { type: 'string' }, if_version: S.ifVersion } },
    outputSchema: sortie({ path: { type: 'string' }, version: { type: 'string' }, from: { type: 'string' }, to: { type: 'string' } }),
    async run(a) {
      const lu = await lirePolice(E, a.path); verifierVersion(lu, a.if_version);
      const de = nomGlyphe(a.from), vers = nomGlyphe(a.to);
      if (!lu.p.glyphes.has(de) && !lu.p.composes.has(de)) non(`${a.from} is not in the font.`);
      verifierNom(vers);
      const t = renommerGlyphe(lu.p, de, vers);
      if (t === null) non(`${a.to} already exists in the font.`);
      await ecrireAtomique(lu.abs, t, lu.texte);
      return { texte: `Renamed ${affiche(de)} to ${affiche(vers)} in ${E.montrer(lu.abs)} (version ${version(t)}).`, data: { path: E.montrer(lu.abs), version: version(t), from: de, to: vers } };
    },
  });

  def({
    name: 'set_metrics',
    title: 'Change settings and metrics',
    description: 'Change the font settings: name, author, license, version, cap_height, x_height, spacing, fixed_width (monospace: the width in pixels every glyph must have, its own columns only, not counting spacing; 0 turns it off), and ascent or descent. Changing ascent or descent adds or removes empty rows at the top or bottom of every glyph; it is refused if a glyph has pixels in a row that would be removed.',
    annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: false },
    inputSchema: {
      type: 'object', additionalProperties: false, required: ['path'],
      properties: {
        path: S.path, name: { type: 'string' }, author: { type: 'string' }, license: { type: 'string', description: 'An SPDX identifier, e.g. OFL-1.1, MIT, CC0-1.0, CC-BY-4.0.' }, version: { type: 'string' },
        ascent: { type: 'integer', minimum: 1, maximum: 200 }, descent: { type: 'integer', minimum: 0, maximum: 100 },
        cap_height: { type: 'integer', minimum: 1, maximum: 200 }, x_height: { type: 'integer', minimum: 1, maximum: 200 },
        spacing: { type: 'integer', minimum: 0, maximum: 32 }, fixed_width: { type: 'integer', minimum: 0, maximum: 256, description: 'Width of every glyph in pixels, spacing not included: a 5 px wide glyph with spacing 1 has fixed_width 5. 0 turns it off.' },
        if_version: S.ifVersion,
      },
    },
    outputSchema: sortie({ path: { type: 'string' }, version: { type: 'string' }, changed: { type: 'object' }, height: { type: 'integer' }, check: S.check }),
    async run(a) {
      const lu = await lirePolice(E, a.path); verifierVersion(lu, a.if_version);
      let p = lu.p; const faits = {};
      if (a.ascent !== undefined || a.descent !== undefined) {
        const asc = a.ascent ?? p.meta.ascent ?? 9, desc = a.descent ?? p.meta.descent ?? 2;
        const r = regrille(p, asc, desc);
        if (r.erreur) non(r.erreur);
        p = lire(r.texte); faits.ascent = asc; faits.descent = desc;
      }
      const cles = { name: 'name', author: 'author', license: 'license', version: 'version', cap_height: 'cap-height', x_height: 'x-height', spacing: 'spacing', fixed_width: 'fixed-width' };
      for (const [k, cle] of Object.entries(cles)) {
        if (a[k] === undefined) continue;
        const v = String(a[k]).replace(/[\r\n]/g, ' ').trim();
        if (!v && k !== 'fixed_width') non(`${k} cannot be empty.`);
        if (k === 'fixed_width' && +v === 0) { p = lire(p.lignes.filter((l) => !/^\s*fixed-width\s/.test(l)).join('\n')); faits[k] = null; continue; }
        p = lire(reglerMeta(p, cle, v)); faits[k] = a[k];
      }
      if (!Object.keys(faits).length) non('Give at least one setting to change.');
      const asc = p.meta.ascent ?? 9;
      if ((p.meta['cap-height'] ?? 0) > asc || (p.meta['x-height'] ?? 0) > asc) non('cap_height and x_height must fit in the ascent.');
      const texte = p.lignes.join('\n');
      await ecrireAtomique(lu.abs, texte, lu.texte);
      const check = problemes(p, new Set());
      return {
        texte: [`Changed ${Object.entries(faits).map(([k, v]) => `${k} ${v ?? 'off'}`).join(', ')} in ${E.montrer(lu.abs)} (version ${version(texte)}). The font is ${hauteur(p)} rows tall.`, ligneProblemes(check)].join('\n'),
        data: { path: E.montrer(lu.abs), version: version(texte), changed: faits, height: hauteur(p), check },
      };
    },
  });

  def({
    name: 'set_kerning',
    title: 'Set kerning pairs',
    description: 'Pull pairs of glyphs closer (negative) or push them apart (positive), in pixels: {"left": "T", "right": "o", "value": -1}. A value of 0 removes the pair. Kern only what a rendered line shows to be wrong, usually pairs with T V W Y F P and . ,. Groups set many pairs at once: define {"groups": {"round": ["o", "c", "e"]}}, then kern {"left": "T", "right": "@round", "value": -1}. A pair written glyph by glyph wins over its group; an empty list deletes the group and its pairs.',
    annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: false },
    inputSchema: {
      type: 'object', additionalProperties: false, required: ['path'],
      properties: {
        path: S.path,
        pairs: { type: 'array', maxItems: 1000, items: { type: 'object', additionalProperties: false, required: ['left', 'right', 'value'], properties: { left: { type: 'string', description: 'A glyph, or @name for a group' }, right: { type: 'string', description: 'A glyph, or @name for a group' }, value: { type: 'integer', minimum: -64, maximum: 64 } } } },
        groups: { type: 'object', description: 'Kerning groups to create or replace, by name: {"round": ["o", "c", "e"]}. An empty list deletes the group and the pairs that use it.', additionalProperties: { type: 'array', maxItems: 2000, items: { type: 'string' } } },
        if_version: S.ifVersion,
      },
    },
    outputSchema: sortie({ path: { type: 'string' }, version: { type: 'string' }, set: { type: 'integer' }, removed: { type: 'integer' }, groups: { type: 'array', items: { type: 'object', properties: { name: { type: 'string' }, glyphs: { type: 'array', items: { type: 'string' } } } } }, kerning_pairs: { type: 'integer' } }),
    async run(a) {
      const lu = await lirePolice(E, a.path); verifierVersion(lu, a.if_version);
      let p = lu.p, mis = 0, retires = 0, groupesFaits = 0;
      if (!a.pairs?.length && !Object.keys(a.groups || {}).length) non('Give pairs, groups, or both.');
      // les groupes d'abord : leurs lignes sont réécrites, ajoutées avant les paires, ou retirées avec leurs paires
      for (const [g, liste] of Object.entries(a.groups || {})) {
        if (!/^[\p{L}\p{N}_-]+$/u.test(g)) non(`"${g}" cannot name a group: use letters, digits, - or _. Nothing was changed.`);
        const noms = [...new Set(liste.map((n) => verifierNom(nomGlyphe(n))))];
        const manque = noms.filter((n) => !p.glyphes.has(n) && !p.composes.has(n));
        if (manque.length) non(`Group @${g}: ${manque.slice(0, 12).map(affiche).join(' ')} ${manque.length === 1 ? 'is' : 'are'} not in the font. Nothing was changed.`);
        const L = [...p.lignes], ligne = p.groupes.get(g)?.ligne;
        if (!noms.length) {
          const ote = new Set(p.kerns.filter((k) => k.a === '@' + g || k.b === '@' + g).map((k) => k.ligne)); if (ligne !== undefined) ote.add(ligne);
          p = lire(L.filter((_, i) => !ote.has(i)).join('\n')); groupesFaits++; continue;
        }
        const neuve = `@${g} = ${noms.join(' ')}`;
        if (ligne !== undefined) L[ligne] = neuve;
        else {
          const avant = p.kerns.length ? Math.min(...p.kerns.map((k) => k.ligne)) : -1;
          if (avant >= 0) L.splice(avant, 0, neuve); else { while (L.length && !L.at(-1).trim()) L.pop(); L.push('', neuve, ''); }
        }
        p = lire(L.join('\n')); groupesFaits++;
      }
      const a_ = (n) => (/^@./.test(n) ? p.groupes.has(n.slice(1)) : p.glyphes.has(n) || p.composes.has(n));
      a.pairs = a.pairs || [];
      { const vus = a.pairs.map((k) => k.left + ' ' + k.right).filter((x, i, t) => t.indexOf(x) !== i); if (vus.length) non(`The pair ${vus[0]} is given twice. Nothing was changed.`); }
      // toutes les paires en un passage sur le fichier : 900 paires ne relisent plus la police 900 fois
      const L = [...p.lignes], ou = new Map(), nouveaux = [], ote = new Set();
      L.forEach((l, i) => { const m = sansCommentaire(l).trim().match(/^kern\s+(\S+)\s+(\S+)\s+-?\d+$/); if (m) ou.set(m[1] + ' ' + m[2], i); });
      for (const k of a.pairs) {
        const nom = (n) => (/^@./.test(n) ? n : verifierNom(nomGlyphe(n)));
        const g = nom(k.left), d = nom(k.right);
        if (!a_(g) || !a_(d)) { const x = !a_(g) ? k.left : k.right; non(`kern ${k.left} ${k.right}: ${/^@./.test(x) ? `the group ${x} is not defined (give it in groups)` : `${x} is not in the font`}. Nothing was changed: send the other pairs again without this one.`); }
        // une paire couverte par un groupe garde sa ligne tant qu'elle diffère du groupe, même à 0
        const base = p.deGroupe.get(g + ' ' + d) || 0;
        const i = ou.get(g + ' ' + d);
        if (i !== undefined) { if (k.value !== base) { L[i] = L[i].replace(/^(\s*kern\s+\S+\s+\S+\s+)-?\d+/, `$1${k.value}`); mis++; } else { ote.add(i); retires++; } }
        else if (k.value !== base) { nouveaux.push(`kern ${g} ${d} ${k.value}`); mis++; }
      }
      let sortie_ = L.filter((_, i) => !ote.has(i));
      if (nouveaux.length) {
        const der = sortie_.reduce((m, l, i) => (/^kern\s/.test(sansCommentaire(l).trim()) ? i : m), -1);
        if (der >= 0) sortie_.splice(der + 1, 0, ...nouveaux);
        else { while (sortie_.length && !sortie_.at(-1).trim()) sortie_.pop(); sortie_.push('', ...nouveaux, ''); }
      }
      p = lire(sortie_.join('\n'));
      const texte = p.lignes.join('\n');
      await ecrireAtomique(lu.abs, texte, lu.texte);
      return { texte: `Kerning in ${E.montrer(lu.abs)} (version ${version(texte)}): ${groupesFaits ? `${pl(groupesFaits, 'group')} written, ` : ''}${pl(mis, 'pair')} set${retires ? `, ${retires} removed` : ''}. ${p.crenages.size === 1 ? '1 pair applies' : `${p.crenages.size} pairs apply`} in the font${p.groupes.size ? `, from ${pl(p.groupes.size, 'group')} and single pairs` : ''}.`, data: { path: E.montrer(lu.abs), version: version(texte), set: mis, removed: retires, groups: [...p.groupes].map(([n, g]) => ({ name: n, glyphs: g.membres })), kerning_pairs: p.crenages.size } };
    },
  });

  def({
    name: 'check_font',
    title: 'Check a font',
    description: 'List the problems of a font, each with its level (error, warn, info), code, line number, glyph and a sentence that says what to fix. Fix every error, then every warning; read the infos. A font with an error cannot be exported reliably. Also says which game and hardware targets the font fits (PICO-8, Game Boy, Playdate…).',
    annotations: { readOnlyHint: true, openWorldHint: false },
    inputSchema: {
      type: 'object', additionalProperties: false, required: ['path'],
      properties: {
        path: S.path,
        levels: { type: 'array', items: { type: 'string', enum: ['error', 'warn', 'info'] }, description: 'Only these levels (default all).' },
        glyphs: { description: `Only problems about these glyphs (and errors of the whole font). ${DESC_NOMS}`, anyOf: [{ type: 'string' }, { type: 'array', items: { type: 'string' } }] },
        limit: { type: 'integer', minimum: 1, maximum: 1000, default: 100 },
      },
    },
    outputSchema: sortie({ path: { type: 'string' }, version: { type: 'string' }, errors: { type: 'integer' }, warnings: { type: 'integer' }, infos: { type: 'integer' }, problems: { type: 'array', items: { type: 'object' } }, targets: { type: 'array', items: { type: 'object' } } }),
    async run(a) {
      const lu = await lirePolice(E, a.path), p = lu.p;
      const cs = controler(p), seuls = a.glyphs ? new Set(listeNoms(a.glyphs, p)) : null;
      let L = cs.filter((c) => (!a.levels || a.levels.includes(c.niveau)) && (!seuls || c.niveau === 'error' || seuls.has(c.glyphe)));
      const total = L.length; L = L.slice(0, a.limit || 100);
      const nb = (n) => cs.filter((c) => c.niveau === n).length;
      const targets = cibles(p).map((c) => ({ target: c.nom, fits: c.ok, blocking: c.bloque, notes: c.note }));
      return {
        texte: [`${E.montrer(lu.abs)} (version ${lu.version}): ${pl(nb('error'), 'error')}, ${pl(nb('warn'), 'warning')}, ${pl(nb('info'), 'info', 'infos')}.`, ...L.map((c) => `line ${c.ligne}  ${c.niveau.padEnd(5)}  ${c.code}  ${c.message}`), total > L.length ? `… ${total - L.length} more (raise limit).` : '', `Fits: ${targets.filter((x) => x.fits).map((x) => x.target).join(', ') || 'none of the fixed-size targets'}.`, (() => { const non_ = targets.filter((x) => !x.fits); return non_.length ? `Not for: ${non_.map((x) => `${x.target} (${x.blocking[0]})`).join('; ')}.` : ''; })()].filter(Boolean).join('\n'),
        data: { path: E.montrer(lu.abs), version: lu.version, errors: nb('error'), warnings: nb('warn'), infos: nb('info'), problems: L.map((c) => ({ level: c.niveau, code: c.code, line: c.ligne, glyph: c.glyphe ?? null, message: c.message })), targets },
      };
    },
  });

  def({
    name: 'render',
    title: 'Render text or glyphs',
    description: 'Look at the font: returns a PNG image. Give text to set a line (or several, wrapped) the way an app would draw it, with optional guides for the baseline, x-height and cap height; or give glyphs to see them on a sheet, each on its grey box (its exact width) with the baseline marked. Missing characters show in grey. Judge spacing on "nnonoonn HHOHOOHH" first, then on real words. Nothing is written to disk.',
    annotations: { readOnlyHint: true, openWorldHint: false },
    inputSchema: {
      type: 'object', additionalProperties: false, required: ['path'],
      properties: {
        path: S.path,
        text: { type: 'string', maxLength: 2000, description: 'Text to set. Line breaks start new lines.' },
        glyphs: { description: `Instead of text: the glyphs to show on a sheet, or "all" (the first 512). ${DESC_NOMS}`, anyOf: [{ type: 'string' }, { type: 'array', items: { type: 'string' } }] },
        scale: { type: 'integer', minimum: 1, maximum: 16, description: 'Screen pixels per font pixel. Default: as large as fits about 1000 px wide.' },
        wrap: { type: 'integer', minimum: 20, maximum: 4000, default: 320, description: 'Line width in font pixels before text wraps.' },
        guides: { type: 'boolean', default: false, description: 'Draw the baseline, x-height and cap-height lines behind the text.' },
      },
    },
    outputSchema: sortie({ width: { type: 'integer' }, height: { type: 'integer' }, scale: { type: 'integer' }, missing: { type: 'array', items: { type: 'string' } }, order: { type: 'array', items: { type: 'string' } } }, ['width', 'height', 'scale', 'missing']),
    async run(a) {
      const lu = await lirePolice(E, a.path), p = lu.p;
      let im, ordre;
      try {
      if (a.glyphs !== undefined) {
        const noms = a.glyphs === 'all' ? [...p.glyphes.keys(), ...p.composes.keys()].slice(0, 512) : listeNoms(a.glyphs, p).slice(0, 512);
        if (!noms.length) non('No glyph to render.');
        im = imageGlyphes(p, noms, { echelle: a.scale });
        ordre = im.ordre;
      } else {
        im = imageTexte(p, a.text ?? 'The quick brown fox jumps over the lazy dog. 0123456789', { largeur: a.wrap || 320, echelle: a.scale, guides: a.guides });
      }
      } catch (e) { if (e.tropGrande) non(e.message); throw e; }
      const manque = (im.absents || []).map(affiche);
      const texte = [`${im.largeur} × ${im.hauteur} px at scale ${im.echelle}${ordre ? `, ${pl(ordre.length, 'glyph')} in rows of ${im.colonnes}: ${ordre.slice(0, 80).map(affiche).join(' ')}` : ''}.`, manque.length ? `Not in the font (grey${ordre ? ', skipped' : ''}): ${manque.join(' ')}` : ''].filter(Boolean).join('\n');
      return { texte, image: im.png, data: { width: im.largeur, height: im.hauteur, scale: im.echelle, missing: manque, order: ordre || [] } };
    },
  });

  def({
    name: 'compare_fonts',
    title: 'Compare two versions',
    description: 'Show what changed between two versions of a font: settings, kerning, and each changed glyph drawn before and after (in text, and as an image with added pixels in green and removed ones in red). Compare with another file, or with a git revision of the same file (against: "HEAD", "main", "HEAD~3"…). Use it to review your own work before telling the person what you did.',
    annotations: { readOnlyHint: true, openWorldHint: false },
    inputSchema: {
      type: 'object', additionalProperties: false, required: ['path'],
      properties: {
        path: { type: 'string', description: 'The newer font file (.txt).' },
        against: { type: 'string', default: 'HEAD', description: 'An older .txt file in the workspace, or a git revision of this file.' },
        image: { type: 'boolean', default: true },
        max_glyphs: { type: 'integer', minimum: 1, maximum: 2000, default: 40, description: 'How many changed glyphs to draw in the text answer; the structured result always lists them all.' },
      },
    },
    outputSchema: sortie({ summary: { type: 'string' }, changed: { type: 'array', items: { type: 'object' } }, settings: { type: 'array', items: { type: 'object' } }, kerning: { type: 'array', items: { type: 'object' } }, composed_follow: { type: 'array', items: { type: 'string' } } }),
    async run(a) {
      const lu = await lirePolice(E, a.path);
      const contre = a.against || 'HEAD';
      let ancien;
      if (/\.txt$/i.test(contre)) ancien = (await lirePolice(E, contre)).texte;
      else {
        if (!/^[\w./~^@{}-]+$/.test(contre) || contre.startsWith('-')) non(`${contre} is not a git revision.`);
        const r = spawnSync('git', ['-C', dirname(lu.abs), 'show', `${contre}:./${basename(lu.abs)}`], { encoding: 'utf8', maxBuffer: MAX_FICHIER, timeout: 20000 });
        if (r.status !== 0 && /not a git repository/.test(r.stderr || '')) non(`${basename(lu.abs)} is not in a git repository: give against as an older .txt file instead.`);
        if (r.status !== 0) non(`git could not show ${basename(lu.abs)} at ${contre}: ${(r.stderr || 'is git installed and is this file tracked?').trim().split('\n')[0]}`);
        ancien = r.stdout;
      }
      const d = difference(ancien, lu.texte);
      return {
        texte: `${resume(d)}\n\n${enTexte(d, { max: a.max_glyphs || 40 }).replace(/more glyphs\.$/m, 'more glyphs (raise max_glyphs to see them).')}`.trim(),
        image: a.image !== false && d.glyphes.length ? (() => { try { return imageDiff(d); } catch (e) { if (e.tropGrande) return null; throw e; } })() : null,
        data: {
          summary: resume(d), changed: d.glyphes.map((g) => ({ name: g.nom, status: !g.avant ? 'added' : !g.apres ? 'removed' : 'changed', added: g.plus, removed: g.moins })),
          settings: d.reglages.map((r) => ({ key: r.cle, before: r.avant ?? null, after: r.apres ?? null })), kerning: d.crenages.map((c) => ({ pair: c.paire, before: c.avant ?? 0, after: c.apres ?? 0 })), composed_follow: d.suivent.map((s) => s.nom),
        },
      };
    },
  });

  def({
    name: 'derive_style',
    title: 'Derive a style',
    description: 'Make another style of the font from its drawing, as a new font file: bold (every stem one pixel thicker), italic (rows slide right as they rise, the baseline stays), outline (only the outer edge of each stroke), wide (every column doubled). The result is an ordinary font you can then retouch glyph by glyph.',
    annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: false },
    inputSchema: {
      type: 'object', additionalProperties: false, required: ['path', 'style'],
      properties: { path: S.path, style: { type: 'string', enum: Object.keys(STYLES) }, save_to: { type: 'string', description: 'New .txt path. Default: next to the font, e.g. font-bold.txt.' }, overwrite: { type: 'boolean', default: false } },
    },
    outputSchema: sortie({ path: { type: 'string' }, name: { type: 'string' }, version: { type: 'string' }, check: S.check }),
    async run(a) {
      const lu = await lirePolice(E, a.path);
      const r = deriver(lu.texte, a.style);
      if (r.erreur) non(r.erreur);
      const abs = await E.chemin(a.save_to || join(dirname(E.montrer(lu.abs)), `${basename(lu.abs, '.txt')}-${a.style}.txt`), { ext: ['.txt'] });
      if (abs === lu.abs) non('save_to is the font itself: a style goes to a new file, so the original stays. Choose another save_to.');
      if (existsSync(abs) && !a.overwrite) non(`${E.montrer(abs)} already exists. Choose save_to, or set overwrite.`);
      await ecrireAtomique(abs, r.texte);
      const check = problemes(lire(r.texte), new Set());
      return { texte: [`Wrote ${E.montrer(abs)}: ${r.nom}.`, ligneProblemes(check)].join('\n'), data: { path: E.montrer(abs), name: r.nom, version: version(r.texte), check } };
    },
  });

  const FORMATS = ['ttf', 'woff2', 'bdf', 'yaff', 'css', 'bmfont', 'adafruit_gfx', 'minecraft', 'playdate', 'windows_fnt'];
  def({
    name: 'export_font',
    title: 'Export a font',
    description: 'Build font files from the source, the same files as the editor: ttf (computers, apps, Unity, GameMaker), woff2 (websites), css (@font-face), bdf (U8g2, ESPHome, X11), yaff (monobit), bmfont (.fnt, .xml and .png pages for Godot, Phaser, LÖVE, libGDX), adafruit_gfx (.h for Arduino screens), minecraft (a Java resource pack folder), playdate (.fnt and its table PNG), windows_fnt (TI-84 Plus CE through convfont). Files of the same name in out_dir are replaced. Refuses a font that still has check errors.',
    annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: false },
    inputSchema: {
      type: 'object', additionalProperties: false, required: ['path'],
      properties: {
        path: S.path,
        formats: { type: 'array', items: { type: 'string', enum: [...FORMATS, 'all'] }, default: ['ttf', 'woff2'] },
        out_dir: { type: 'string', default: 'dist', description: 'Folder in the workspace.' },
        characters: { type: 'string', description: 'Keep only some characters: "ascii", "latin1", or the characters themselves ("0123456789:"). Default: all.' },
        file_name: { type: 'string', pattern: '^[\\w.-]{1,80}$', description: 'Base name of the files. Default: the font file name.' },
      },
    },
    outputSchema: sortie({ files: { type: 'array', items: { type: 'object' } }, glyphs: { type: 'integer' } }),
    async run(a) {
      const lu = await lirePolice(E, a.path);
      const err = controler(lu.p).filter((c) => c.niveau === 'error');
      if (err.length) non(`The font has ${pl(err.length, 'error')}; fix them first (check_font). First: line ${err[0].ligne} ${err[0].message}`);
      let p = lu.p;
      if (a.characters) {
        const c = /^(ascii|latin1)$/i.test(a.characters) ? a.characters.toLowerCase() : a.characters, garde = c === 'ascii' ? (x) => x >= 0x20 && x <= 0x7e : c === 'latin1' ? (x) => (x >= 0x20 && x <= 0x7e) || (x >= 0xa0 && x <= 0xff) : ((s) => (x) => s.has(x))(new Set([...c, ' '].map((x) => x.codePointAt(0))));
        const ok = (n) => (n === 'space' ? garde(32) : [...n].length === 1 ? garde(n.codePointAt(0)) : null);
        p = { ...p, glyphes: new Map([...p.glyphes].filter(([n]) => ok(n) !== false)), composes: new Map([...p.composes].filter(([n]) => ok(n) === true)) };
      }
      if (![...p.glyphes.entries()].some(([n, g]) => n !== 'space' && g.rangs.some((i) => p.lignes[i].includes('#')))) non(a.characters ? `No drawn glyph matches characters "${a.characters}": nothing to export.` : 'The font has no drawn glyph yet: nothing to export. Draw some with write_glyphs.');
      const voulus = !a.formats || !a.formats.length ? ['ttf', 'woff2'] : a.formats.includes('all') ? FORMATS : [...new Set(a.formats)];
      const dossier = await E.chemin(a.out_dir || 'dist');
      if (existsSync(dossier) && !(await stat(dossier)).isDirectory()) non(`${a.out_dir} is a file, not a folder. Choose another out_dir.`);
      const nom = a.file_name || basename(lu.abs, '.txt');
      const deflate = async (u) => new Uint8Array(deflateSync(u, { level: 9 }));
      const brotli = (u) => brotliCompressSync(u, { params: { [Z.BROTLI_PARAM_MODE]: Z.BROTLI_MODE_FONT, [Z.BROTLI_PARAM_QUALITY]: u.length < 5e5 ? 11 : 9, [Z.BROTLI_PARAM_SIZE_HINT]: u.length } });
      const ecrits = [];
      const poser_ = async (rel, octets, format) => { const abs = join(dossier, rel); await E.chemin(abs); await ecrireAtomique(abs, octets); ecrits.push({ format, path: E.montrer(abs), bytes: Buffer.byteLength(octets) }); };
      const enc = (s) => Buffer.from(s, 'utf8');
      let fonte = null;
      for (const f of voulus) {
        if (f === 'ttf' || f === 'woff2') { fonte ??= await exporter(p, brotli); await poser_(`${nom}.${f}`, Buffer.from(fonte[f]), f); }
        else if (f === 'bdf') await poser_(`${nom}.bdf`, enc(bdf(p)), f);
        else if (f === 'yaff') await poser_(`${nom}.yaff`, enc(yaff(p)), f);
        else if (f === 'css') await poser_(`${nom}.css`, enc(css(p, nom)), f);
        else if (f === 'adafruit_gfx') await poser_(`${nom}.h`, enc(adafruitGFX(p, { fichier: nom })), f);
        else if (f === 'windows_fnt') await poser_(`${nom}-ti84.fnt`, Buffer.from(fntWindows(p)), f);
        else if (f === 'bmfont') {
          const at = atlas(p);
          await poser_(`${nom}.fnt`, enc(bmfont(p, nom, at)), f); await poser_(`${nom}.xml`, enc(bmfontXML(p, nom, at)), f);
          for (const [i, pg] of at.pages.entries()) await poser_(`${nom}_${i}.png`, Buffer.from(await pngAtlas(pg, deflate)), f);
        } else if (f === 'minecraft') { for (const [rel, o] of await minecraft(p, deflate, nom)) await poser_(join(`${nom}-minecraft`, rel), Buffer.from(o), f); }
        else if (f === 'playdate') { for (const [rel, o] of await playdate(p, deflate, nom)) await poser_(join(`${nom}-playdate`, rel), Buffer.from(o), f); }
      }
      const n = [...p.glyphes.keys(), ...p.composes.keys()].filter((x) => x === 'space' || [...x].length === 1).length;
      // le crénage ne passe pas dans tous les formats : le dire plutôt que le perdre sans bruit
      const sansCren = p.crenages.size ? [...new Set(ecrits.map((e) => e.format))].filter((f) => ['bdf', 'yaff', 'adafruit_gfx', 'windows_fnt', 'minecraft'].includes(f)) : [];
      const notes = [
        (() => { const hors = [...p.glyphes.keys(), ...p.composes.keys()].filter((x) => [...x].length === 1 && x.codePointAt(0) > 0xff).length; const f = [...new Set(ecrits.map((e) => e.format))].filter((x) => x === 'adafruit_gfx' || x === 'windows_fnt'); return hors && f.length ? `${f.join(' and ')} ${f.length > 1 ? 'hold' : 'holds'} one byte per character (up to U+00FF): ${pl(hors, 'character')} beyond Latin-1 left out of ${f.length > 1 ? 'them' : 'it'}.` : ''; })(),
        sansCren.length ? `Kerning (${pl(p.crenages.size, 'pair')}) is not carried by ${sansCren.join(', ')}: those formats have no kerning. TTF, WOFF2, BMFont and Playdate keep it.` : '',
        ecrits.some((e) => e.format === 'ttf') ? 'To install the TTF on a computer: open it and choose Install (macOS Font Book, Windows), or copy it to ~/.local/share/fonts on Linux.' : '',
      ].filter(Boolean);
      return { texte: [`Exported ${pl(n, 'character')} to ${E.montrer(dossier)} (${dossier}):`, ...ecrits.map((e) => `  ${e.path}  ${e.bytes < 1024 ? e.bytes + ' B' : (e.bytes / 1024).toFixed(1) + ' KB'}`), ...notes].join('\n'), data: { files: ecrits, glyphs: n, folder: dossier } };
    },
  });

  def({
    name: 'import_font',
    title: 'Import a font',
    description: 'Convert a font from another format to a hashfont .txt file: BDF, YAFF, BMFont (.fnt with its PNG pages next to it), or a sprite sheet PNG with glyphs in a grid of equal cells (give cell, and first or characters). For TTF, OTF and WOFF pixel fonts, ask the person to open them in the editor (File, Open).',
    annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: false },
    inputSchema: {
      type: 'object', additionalProperties: false, required: ['source'],
      properties: {
        source: { type: 'string', description: 'A .bdf, .yaff, .fnt (BMFont text) or .png file in the workspace.' },
        save_to: { type: 'string', description: 'The new .txt. Default: next to the source.' },
        overwrite: { type: 'boolean', default: false },
        license: { type: 'string' }, author: { type: 'string' }, name: { type: 'string' },
        cell: { type: 'string', pattern: '^[1-9]\\d{0,3}x[1-9]\\d{0,3}$', description: 'Sprite sheet: size of one cell in image pixels, e.g. "8x8".' },
        first: { type: 'integer', minimum: 0, maximum: 1048576, default: 32, description: 'Sprite sheet: code point of the first cell.' },
        characters: { type: 'string', description: 'Sprite sheet: the characters of the cells in order, instead of first.' },
        scale: { type: 'integer', minimum: 1, maximum: 32, description: 'Sprite sheet: image pixels per font pixel (found automatically otherwise).' },
        fixed_advance: { type: 'integer', minimum: 1, maximum: 256, description: 'Sprite sheet: keep every glyph this wide instead of trimming to its ink.' },
      },
    },
    outputSchema: sortie({ path: { type: 'string' }, version: { type: 'string' }, glyphs: { type: 'integer' }, height: { type: 'integer' }, check: S.check }),
    async run(a) {
      if (/\.(ttf|otf|woff2?)$/i.test(a.source)) non(`${a.source}: TrueType, OpenType and WOFF files are read by the editor, not here. open_editor, then drop the file on it (it finds the pixel grid), or import a BDF or YAFF of the same font.`);
      if (/\.xml$/i.test(a.source)) non(`${a.source}: for a BMFont, import the text .fnt next to it (the same data), with its PNG pages beside it.`);
      const src = await E.chemin(a.source, { ext: ['.bdf', '.yaff', '.png', '.fnt'], doitExister: true });
      const s = await stat(src); if (s.size > MAX_FICHIER) non('The file is larger than 64 MB.');
      const ext = extname(src).toLowerCase();
      let t;
      if (ext === '.png') {
        if (!a.cell) non('A sprite sheet needs cell, the size of one cell in image pixels, e.g. "8x8".');
        let image; try { image = lirePNG(await readFile(src)); } catch (e) { non(`Cannot read ${a.source}: ${e.message}`); }
        t = depuisPlanche(image, { cellule: a.cell.split('x').map(Number), caracteres: a.characters, premier: a.first ?? 32, echelle: a.scale, chasse: a.fixed_advance, nom: a.name || basename(src, '.png'), licence: a.license || '', auteur: a.author || '' });
      } else if (ext === '.fnt') {
        const txt = await readFile(src, 'utf8');
        const info = lireBMFont(txt);
        if (!info) non(`${a.source} is not a BMFont text file. Binary .fnt and TI .fnt are not read here.`);
        const images = [];
        for (const [i, pg] of (info.pages || []).entries()) { if (!pg) continue; const f = join(dirname(src), basename(String(pg))); try { images[i] = lirePNG(await readFile(f)); } catch { non(`The page ${pg} must sit next to the .fnt as a PNG.`); } }
        t = depuisBMFont(txt, images, { nom: uneLigne(a.name) || basename(src, '.fnt'), auteur: uneLigne(a.author) || '', licence: uneLigne(a.license) || '' });
      } else t = importer(src, await readFile(src, 'utf8'), { licence: uneLigne(a.license) || '', auteur: uneLigne(a.author) || '' });
      if (!t || typeof t !== 'string') non(`Could not read ${a.source} as a font.`);
      { const q = lire(t); if (![...q.glyphes.values()].some((g) => g.rangs.some((i) => q.lignes[i].includes('#')))) non(`${a.source} holds no drawn glyph: it is empty or not a ${ext.slice(1).toUpperCase()} font. Nothing was written.`); }
      const abs = await E.chemin(a.save_to || join(dirname(E.montrer(src)), basename(src, ext) + '.txt'), { ext: ['.txt'] });
      if (existsSync(abs) && !a.overwrite) non(`${E.montrer(abs)} already exists. Choose save_to, or set overwrite.`);
      await ecrireAtomique(abs, t);
      const p = lire(t), check = problemes(p, new Set());
      // ce que le format d'origine ne porte pas : le dire, pour que l'agent sache quoi refaire
      const perdu = { '.bdf': 'BDF has no kerning, no composed letters (accented letters arrive drawn) and no separate spacing: the gap is part of each width, so spacing reads 0. Author and version are not read.', '.yaff': 'YAFF as written here has no kerning and no composed letters (accented letters arrive drawn). Version is not read.', '.fnt': 'BMFont has no composed letters, no author, license or version, and no separate spacing: the gap is part of each width.', '.png': 'A sprite sheet carries only pixels: name, author, license, spacing, kerning and composed letters must be set again. If glyphs look wrong, check the cell size and the character order (render the alphabet).' }[ext];
      return { texte: [`Imported ${a.source} to ${E.montrer(abs)}: ${pl(p.glyphes.size, 'glyph')}, ${hauteur(p)} rows.`, perdu ? `Not in the source format: ${perdu}` : '', ligneProblemes(check), detailProblemes(check, 5)].filter(Boolean).join('\n'), data: { path: E.montrer(abs), version: version(t), glyphs: p.glyphes.size, height: hauteur(p), check } };
    },
  });

  def({
    name: 'merge_fonts',
    title: 'Merge glyphs from another font',
    description: 'Add to a font the glyphs it lacks from another font of the same height and baseline, e.g. symbols, box drawing or another script. Existing glyphs are never replaced. A note in the file records where the glyphs come from, with the other font\'s author and license: check the license allows it.',
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    inputSchema: { type: 'object', additionalProperties: false, required: ['path', 'from'], properties: { path: S.path, from: { type: 'string', description: 'The other font (.txt) in the workspace.' }, if_version: S.ifVersion } },
    outputSchema: sortie({ path: { type: 'string' }, version: { type: 'string' }, added: { type: 'array', items: { type: 'string' } } }),
    async run(a) {
      const lu = await lirePolice(E, a.path); verifierVersion(lu, a.if_version);
      const q = await lirePolice(E, a.from);
      const r = fusionner(lu.p, q.p, basename(q.abs));
      if (r.erreur) non(`${r.erreur}${/same height/.test(r.erreur) ? ` To merge anyway, bring ${a.from} to this grid first: transform_glyphs shift_up or shift_down on its glyphs, then set_metrics ascent and descent to match (pixels cut at an edge are refused, never lost).` : ''}`);
      if (!r.texte) non(`${a.from} has no glyph that ${a.path} lacks.`);
      await ecrireAtomique(lu.abs, r.texte, lu.texte);
      return { texte: `Added ${pl(r.ajoutes.length, 'glyph')} from ${E.montrer(q.abs)} to ${E.montrer(lu.abs)}: ${r.ajoutes.slice(0, 200).map(affiche).join(' ')}${r.ajoutes.length > 200 ? ' …' : ''}`, data: { path: E.montrer(lu.abs), version: version(r.texte), added: r.ajoutes } };
    },
  });

  /* ---------- La bibliothèque ---------- */

    // un téléchargement borné : la bibliothèque est un site distant, on ne lui fait pas confiance pour la taille
async function telecharger(url, max, ms) {
  let r;
  try { r = await fetch(url, { signal: AbortSignal.timeout(ms), redirect: 'error' }); } catch (e) { non(`The library is not reachable (${e.message}). Check the network, or browse it at ${BIBLIOTHEQUE}.`); }
  if (!r.ok) non(`The library answered ${r.status} for ${url.slice(BIBLIOTHEQUE.length)}.`);
  const morceaux = []; let n = 0;
  for await (const m of r.body) { n += m.length; if (n > max) { non(`${url.slice(BIBLIOTHEQUE.length)} is larger than ${Math.round(max / 1e6)} MB.`); } morceaux.push(m); }
  return Buffer.concat(morceaux);
}
  async function catalogue() {
    if (etat.catalogue && Date.now() - etat.catalogue.t < 36e5) return etat.catalogue.d;
    let d;
    try { d = JSON.parse(await telecharger(BIBLIOTHEQUE + 'index.json', 32e6, 20000)); } catch (e) { if (e instanceof ErreurOutil) throw e; non('The library catalog is not valid JSON.'); }
    if (!Array.isArray(d?.fonts)) non('The library catalog has no font list.');
    etat.catalogue = { t: Date.now(), d };
    return d;
  }
  def({
    name: 'search_library',
    title: 'Search the font library',
    description: 'Search the hashfont library: hundreds of free pixel fonts converted to this format, each with its license read at the source. Filter by words (name, author, tags such as game, terminal, retro, bold, monospace), height in pixels, script (Latin, Cyrillic, Greek, Japanese…), monospace, and whether commercial use is allowed. Then fetch one with get_library_font to start from it.',
    annotations: { readOnlyHint: true, openWorldHint: true },
    inputSchema: {
      type: 'object', additionalProperties: false,
      properties: {
        query: { type: 'string', description: 'Words to look for in name, author and tags.' },
        min_height: { type: 'integer', minimum: 1 }, max_height: { type: 'integer', minimum: 1 },
        script: { type: 'string', description: 'A writing system, e.g. Latin, Cyrillic, Greek, Japanese, Korean, Chinese, Arabic.' },
        monospace: { type: 'boolean' }, commercial: { type: 'boolean', description: 'Only fonts whose license allows commercial use.' },
        limit: { type: 'integer', minimum: 1, maximum: 50, default: 12 },
      },
    },
    outputSchema: sortie({ total: { type: 'integer' }, fonts: { type: 'array', items: { type: 'object' } } }),
    async run(a) {
      const d = await catalogue();
      const mots = (a.query || '').toLowerCase().split(/\s+/).filter(Boolean);
      const L = d.fonts.filter((f) => {
        const h = f.height ?? (f.ascent + f.descent);
        const foin = [f.name, f.family, f.author, f.variant, ...(f.tags || []), ...(f.scripts || [])].join(' ').toLowerCase();
        return mots.every((m) => foin.includes(m)) && (!a.min_height || h >= a.min_height) && (!a.max_height || h <= a.max_height)
          && (!a.script || (f.scripts || []).some((s) => s.toLowerCase() === a.script.toLowerCase())) && (a.monospace === undefined || !!f.monospace === a.monospace) && (!a.commercial || f.commercial);
      });
      const fonts = L.slice(0, a.limit || 12).map((f) => ({ slug: f.slug, name: f.name, author: f.author, license: f.license, commercial: !!f.commercial, height: f.height ?? (f.ascent + f.descent), monospace: !!f.monospace, glyphs: f.glyphs, scripts: f.scripts || [], tags: f.tags || [], page: `${BIBLIOTHEQUE}f/${f.slug}/` }));
      return {
        texte: [`${pl(L.length, 'font')} found in the library${L.length > fonts.length ? `, showing ${fonts.length}` : ''}.`,
          // rien trouvé : les mots que la bibliothèque connaît, pour que l'agent réessaie
          ...(L.length ? [] : [`Words the library knows: ${[...new Set(d.fonts.flatMap((f) => f.tags || []))].sort().join(', ')}. Writing systems: ${[...new Set(d.fonts.flatMap((f) => f.scripts || []))].sort().join(', ')}.`]), ...fonts.map((f) => `  ${f.slug}  ${f.name} by ${f.author}, ${f.height} px, ${f.glyphs} glyphs, ${f.license}${f.commercial ? '' : ' (no commercial use)'}${f.monospace ? ', monospace' : ''}`)].join('\n'),
        data: { total: L.length, fonts },
      };
    },
  });

  def({
    name: 'get_library_font',
    title: 'Get a font from the library',
    description: 'Download a font of the hashfont library into the workspace, with its license file next to it, so you can open, change and export it. Keep its author and license lines: a changed OFL font with a reserved name needs a new name, and CC BY-SA keeps the same license.',
    annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: true },
    inputSchema: { type: 'object', additionalProperties: false, required: ['slug'], properties: { slug: { type: 'string', pattern: '^[a-z0-9-]+$', description: 'From search_library, e.g. "spleen-5x8".' }, save_to: { type: 'string', description: 'The .txt path. Default: <slug>.txt in the workspace.' }, overwrite: { type: 'boolean', default: false } } },
    outputSchema: sortie({ path: { type: 'string' }, license_file: { type: ['string', 'null'] }, name: { type: 'string' }, license: { type: 'string' }, attribution: { type: 'string' }, source: { type: 'string' } }),
    async run(a) {
      const d = await catalogue();
      const f = d.fonts.find((x) => x.slug === a.slug) || non(`No font ${a.slug} in the library. Use search_library.`);
      const abs = await E.chemin(a.save_to || `${a.slug}.txt`, { ext: ['.txt'] });
      if (existsSync(abs) && !a.overwrite) non(`${E.montrer(abs)} already exists. Choose save_to, or set overwrite.`);
      if (!/^fonts\/[a-z0-9-]+\/[a-z0-9-]+\.txt$/.test(String(f.file))) non(`The library lists an unexpected file for ${a.slug}.`);
      const t = (await telecharger(BIBLIOTHEQUE + f.file, MAX_FICHIER, 60000)).toString('utf8');
      if (!lire(t).glyphes.size) non('The downloaded file is not a font.');
      await ecrireAtomique(abs, t);
      let licence = null;
      const lic = await telecharger(BIBLIOTHEQUE + f.file.replace(/[^/]+$/, 'LICENSE.txt'), 1e6, 20000).catch(() => null);
      if (lic) { const la = await E.chemin(join(dirname(abs), `${basename(abs, '.txt')}.LICENSE.txt`)); await ecrireAtomique(la, lic); licence = E.montrer(la); }
      return {
        texte: [`Saved ${f.name} to ${E.montrer(abs)}${licence ? `, license in ${licence}` : ''}.`, `License ${f.license}${f.commercial ? ', commercial use allowed' : ', no commercial use'}. Credit: ${f.attribution}`, f.reserved_font_name ? 'Its name is reserved: a changed version needs a new name (set_metrics name).' : ''].filter(Boolean).join('\n'),
        data: { path: E.montrer(abs), license_file: licence, name: f.name, license: f.license, attribution: f.attribution, source: f.source },
      };
    },
  });

  /* ---------- L'éditeur en direct ---------- */

  def({
    name: 'open_editor',
    title: 'Open the live editor',
    description: 'Open the font in the hashfont editor in the person\'s browser, live-synced with the file: what you write appears on the sheet within a second, and what they draw is written back. Do this first when working with someone, so they can watch and draw alongside you, and read the font again before each change. Returns the address; one editor per file, reused if already open.',
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    inputSchema: { type: 'object', additionalProperties: false, required: ['path'], properties: { path: S.path, open_browser: { type: 'boolean', default: true, description: 'Also open it in the default browser.' } } },
    outputSchema: sortie({ url: { type: 'string' }, path: { type: 'string' }, reused: { type: 'boolean' } }),
    async run(a) {
      const lu = await lirePolice(E, a.path);
      const deja = etat.editeurs.get(lu.abs);
      if (deja && deja.vivant) return { texte: `The editor is already open on ${E.montrer(lu.abs)}: ${deja.url}`, data: { url: deja.url, path: E.montrer(lu.abs), reused: true } };
      const port = await portLibre();
      const enfant = spawn(process.execPath, [join(RACINE_PAQUET, 'cli', 'serve.mjs'), lu.abs, '--port', String(port), ...(a.open_browser === false ? ['--no-open'] : [])], { stdio: ['ignore', 'pipe', 'pipe'] });
      const url = await new Promise((ok, ko) => {
        let tout = '';
        const echec = (m) => { clearTimeout(fin); enfant.kill(); ko(new ErreurOutil(m)); };
        const fin = setTimeout(() => echec('The editor did not start within 10 seconds.'), 10000);
        // on ne garde que la fin de ce que l'éditeur écrit : assez pour l'adresse et la dernière erreur
        const lire_ = (b) => { tout = (tout + b).slice(-4000); const m = tout.match(/http:\/\/(?:localhost|127\.0\.0\.1):\d+\/app\/\?t=[0-9a-f]+/); if (m) { clearTimeout(fin); ok(m[0]); } };
        enfant.stdout.on('data', lire_); enfant.stderr.on('data', lire_);
        enfant.on('error', (e) => echec(`The editor could not start: ${e.message}`));
        enfant.on('exit', (c) => echec(`The editor stopped (${c}): ${tout.trim().split('\n').pop()}`));
      });
      enfant.stdout.resume(); enfant.stderr.resume();
      const e = { url, enfant, vivant: true };
      enfant.on('exit', () => { e.vivant = false; });
      enfant.stdout.removeAllListeners('data'); enfant.stderr.removeAllListeners('data'); enfant.stdout.resume(); enfant.stderr.resume();
      etat.editeurs.set(lu.abs, e);
      return { texte: `Editor open on ${E.montrer(lu.abs)}: ${url}\nTell the person the address. Read the font again before each change: they may draw meanwhile.`, data: { url, path: E.montrer(lu.abs), reused: false } };
    },
  });

  return T;
}

function portLibre() {
  return new Promise((ok, ko) => { const s = createServer(); s.unref(); s.on('error', ko); s.listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => ok(port)); }); });
}

/* ---------- Ressources et consignes ---------- */

export async function ressources() {
  const lireDoc = (rel) => readFile(join(RACINE_PAQUET, rel), 'utf8');
  return [
    { uri: 'hashfont://docs/format', name: 'format', title: 'The hashfont format', description: 'The complete specification of the .txt font format: glyph blocks, settings, composition, kerning.', mimeType: 'text/markdown', lire: () => lireDoc('docs/FORMAT.md') },
    { uri: 'hashfont://docs/guide', name: 'guide', title: 'How to draw a good pixel font', description: 'The working method and the rules that keep a pixel font good: order of glyphs, stems, rounds, spacing, accents, kerning, what the check reports.', mimeType: 'text/markdown', lire: async () => 'Through this MCP server, the commands below are tools: hashfont check is check_font, render is render, build is export_font, edit is open_editor, import is import_font, diff is compare_fonts. Mark names for accents: acute grave circumflex dieresis tilde ring cedilla caron macron breve dot ogonek, and dotless-i dotless-j.\n\n' + (await lireDoc('skill/SKILL.md')).replace(/^---[\s\S]*?---\n/, '') },
  ];
}

export const CONSIGNES = [
  {
    name: 'new_font', title: 'Draw a new pixel font',
    description: 'Start a pixel font from a short brief, in the order that gives a consistent result.',
    arguments: [{ name: 'brief', description: 'What the font is for, e.g. "a 7 px tall HUD font for a racing game".', required: true }, { name: 'path', description: 'Where to save it, e.g. hud.txt.', required: false }],
    texte: (a) => `Draw a pixel font with the hashfont tools. Brief: ${a.brief}\n\n1. Settle the metrics from the brief (ascent, descent, cap height, x-height, spacing) and create the font with create_font${a.path ? ` at ${a.path}` : ''}. Say which metrics you chose.\n2. open_editor so I can watch and draw with you.\n3. Draw n o H O with write_glyphs, render "nnonoonn HHOHOOHH" and fix stems, rounds and spacing before going on.\n4. Lowercase from those shapes, then capitals, digits (one width), punctuation, then the marks (create_font lists their names) so the accented letters show; compose_glyphs with add_accents for any still missing.\n5. After each batch: check_font and render real words. Read the font again before each change.\n6. End with compare_fonts or a final render, check_font with no error, and tell me what is done and what is left. Follow hashfont://docs/guide.`,
  },
  {
    name: 'review_font', title: 'Review a font',
    description: 'Check a font, look at it and list what to improve, without changing it.',
    arguments: [{ name: 'path', description: 'The font file.', required: true }],
    texte: (a) => `Review the pixel font ${a.path} without changing it. Run check_font, read_font, then render "nnonoonn HHOHOOHH", the alphabet in both cases, digits and a paragraph of real text. Report, in order of importance: errors, inconsistent stems or corners, spacing and kerning problems, look-alikes (I l 1, O 0), missing characters for the languages it almost covers. For each point, name the glyphs and the fix.`,
  },
  {
    name: 'convert_font', title: 'Convert a font to hashfont',
    description: 'Bring a BDF, YAFF, BMFont or sprite sheet font in and make it clean.',
    arguments: [{ name: 'source', description: 'The font file to convert.', required: true }],
    texte: (a) => `Convert ${a.source} to a hashfont font with import_font (for a sprite sheet, look at the image first to find the cell size and the first character). Then check_font, fix the settings (name, author, license, cap height, x-height) with set_metrics, render the alphabet and a sentence, and tell me what came through and what needs attention. Keep the original author and license.`,
  },
];
