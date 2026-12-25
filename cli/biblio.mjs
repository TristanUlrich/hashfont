/* hashfont search and hashfont get: the font library, from the command line.
 * The catalog and the fonts come from the public library (HASHFONT_LIBRARY_URL to use a copy). */
import { mkdir, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { lire } from '../core/format.js';
const SITE = (process.env.HASHFONT_LIBRARY_URL || 'https://tristanulrich.github.io/hashfont-library/').replace(/\/?$/, '/');

// a remote file, bounded in time and size, and never followed elsewhere
async function prendre(chemin, max, ms) {
  let r;
  try { r = await fetch(SITE + chemin, { signal: AbortSignal.timeout(ms), redirect: 'error' }); } catch { throw new Error(`the library could not be reached. Check the network, or browse it at ${SITE}`); }
  if (!r.ok) throw new Error(`the library answered ${r.status} for ${chemin}`);
  const L = []; let n = 0;
  for await (const m of r.body) { n += m.length; if (n > max) throw new Error(`${chemin} is larger than ${Math.round(max / 1e6)} MB`); L.push(m); }
  return Buffer.concat(L).toString('utf8');
}
async function catalogue() {
  let d; try { d = JSON.parse(await prendre('index.json', 32e6, 20000)); } catch (e) { throw e instanceof SyntaxError ? new Error('the library catalog is not valid JSON') : e; }
  if (!Array.isArray(d?.fonts)) throw new Error('the library catalog has no font list');
  return d.fonts;
}
// what comes from the network is printed without control characters
const net = (s) => String(s ?? '').replace(/[\u0000-\u001f\u007f-\u009f]/g, '');

export async function chercher(mots, { mono, hauteur, ecriture, limite = 20, json }) {
  let h0 = 0, h1 = Infinity;
  if (hauteur !== undefined) {
    const m = /^(\d+)(?:-(\d+))?$/.exec(hauteur); if (!m) throw new Error('--height takes a number or a range, for example 13 or 8-12');
    h0 = +m[1]; h1 = +(m[2] ?? m[1]);
  }
  const tous = await catalogue(), Q = mots.join(' ').toLowerCase().split(/\s+/).filter(Boolean);
  if (ecriture) {
    const noms = [...new Set(tous.flatMap((f) => f.scripts || []))].sort(), e = ecriture.toLowerCase();
    if (!noms.some((s) => s.toLowerCase().includes(e))) throw new Error(`no font writes "${ecriture}". The library knows: ${noms.join(', ')}`);
  }
  const L = tous.filter((f) => {
    const foin = [f.slug, f.name, f.family, f.author, f.license, ...(f.tags || []), ...(f.scripts || [])].join(' ').toLowerCase();
    return Q.every((m) => foin.includes(m)) && (!mono || f.monospace) && f.height >= h0 && f.height <= h1 && (!ecriture || (f.scripts || []).some((s) => s.toLowerCase().includes(ecriture.toLowerCase())));
  });
  if (json) { console.log(JSON.stringify(L.map(({ slug, name, author, license, commercial, height, monospace, glyphs, scripts, tags }) => ({ slug, name, author, license, commercial, height, monospace, glyphs, scripts, tags })), null, 2)); return L.length; }
  const vus = L.slice(0, limite), l = Math.max(0, ...vus.map((f) => f.slug.length)) + 2, coupe = (s, n) => (s.length > n ? s.slice(0, n - 1) + '…' : s).padEnd(n);
  for (const f of vus) console.log(`${net(f.slug).padEnd(l)}${String(f.height).padStart(3)} px  ${String(f.glyphs).padStart(6)} glyphs  ${coupe(net(f.author), 26)}  ${net(f.license)}`);
  console.log(`${vus.length ? '\n' : ''}${L.length} ${L.length === 1 ? 'font' : 'fonts'}${L.length > vus.length ? `, ${vus.length} shown. Add --limit ${L.length} to see them all.` : ''}${vus.length ? `\nhashfont get ${net(vus[0].slug)}` : ''}`);
  return L.length;
}

export async function obtenir(slugs, { dossier = 'fonts', force }) {
  const tous = await catalogue();
  const choix = slugs.map((s) => {
    const f = tous.find((x) => x.slug === s); if (f) return f;
    const pres = tous.filter((x) => x.slug.includes(s) || (x.family || '').toLowerCase() === s.toLowerCase()).slice(0, 8).map((x) => x.slug);
    throw new Error(`no font "${net(s)}" in the library.${pres.length ? ` Close: ${pres.join(', ')}` : ' Try hashfont search.'}`);
  });
  for (const f of choix) if (!/^fonts\/[a-z0-9-]+\/[a-z0-9-]+\.txt$/.test(String(f.file)) || !/^[a-z0-9-]+$/.test(f.slug)) throw new Error(`the library lists an unexpected file for ${net(f.slug)}`);
  for (const f of choix) { const x = join(dossier, f.slug, `${f.slug}.txt`); if (existsSync(x) && !force) throw new Error(`${x} already exists. Add --force to replace it.`); }
  for (const f of choix) {
    const d = join(dossier, f.slug);
    // the font never comes without its license
    const [t, licence] = await Promise.all([prendre(f.file, 64e6, 120000), prendre(f.file.replace(/[^/]+$/, 'LICENSE.txt'), 1e6, 20000)]);
    if (!lire(t).glyphes.size) throw new Error(`the file received for ${f.slug} is not a font`);
    await mkdir(d, { recursive: true });
    await writeFile(join(d, `${f.slug}.txt`), t); await writeFile(join(d, 'LICENSE.txt'), licence);
    console.log(`${join(d, `${f.slug}.txt`)}\n${join(d, 'LICENSE.txt')}\nCredit: ${net(f.attribution)}${f.reserved_font_name ? '\nThis name is reserved: give a changed version another name.' : ''}`);
  }
}
