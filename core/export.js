/* Exporter la police : un vrai fichier TrueType (.ttf) et sa version web (.woff2),
 * écrits octet par octet, sans bibliothèque. Chaque groupe de pixels devient un
 * contour (le bord de la tache), pas une pile de carrés : pas de couture visible
 * entre deux pixels voisins quand le navigateur lisse l'image. */
import { grille, hauteur } from './format.js';

const U = 128; // unités de police par pixel

/* Les contours d'un dessin : on suit le bord des pixels allumés. Coordonnées de
 * grille (y vers le bas). Sens horaire à l'écran pour l'extérieur, comme le veut
 * TrueType ; les trous sortent d'eux-mêmes dans l'autre sens. */
function contours(rangs) {
  const on = (x, y) => rangs[y] && rangs[y][x] === '#';
  const sorties = new Map();
  const cle = (x, y) => x + ',' + y;
  const arete = (a, b) => { const k = cle(...a); (sorties.get(k) || sorties.set(k, []).get(k)).push(b); };
  rangs.forEach((r, y) => { for (let x = 0; x < r.length; x++) if (r[x] === '#') {
    if (!on(x, y - 1)) arete([x, y], [x + 1, y]);
    if (!on(x + 1, y)) arete([x + 1, y], [x + 1, y + 1]);
    if (!on(x, y + 1)) arete([x + 1, y + 1], [x, y + 1]);
    if (!on(x - 1, y)) arete([x, y + 1], [x, y]);
  } });
  const boucles = [];
  while (sorties.size) {
    const [k0] = sorties.keys();
    const depart = k0.split(',').map(Number);
    const pts = [depart];
    let prec = null, cur = depart;
    for (;;) {
      const k = cle(...cur);
      const s = sorties.get(k);
      let n = s[0];
      if (s.length > 1 && prec) {
        // deux pixels qui se touchent par un coin : tourner à droite pour les garder séparés
        const dx = cur[0] - prec[0], dy = cur[1] - prec[1];
        n = s.find((q) => q[0] - cur[0] === -dy && q[1] - cur[1] === dx) || s[0];
      }
      s.splice(s.indexOf(n), 1);
      if (!s.length) sorties.delete(k);
      prec = cur; cur = n;
      if (cur[0] === depart[0] && cur[1] === depart[1]) break;
      pts.push(cur);
    }
    // ne garder que les coins
    const coins = pts.filter((b, i) => {
      const a = pts[(i - 1 + pts.length) % pts.length], c = pts[(i + 1) % pts.length];
      return (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]) !== 0;
    });
    boucles.push(coins);
  }
  return boucles;
}

class Ecrit {
  constructor() { this.o = []; }
  u8(v) { this.o.push(v & 255); return this; }
  u16(v) { this.o.push((v >> 8) & 255, v & 255); return this; }
  i16(v) { return this.u16(v < 0 ? v + 65536 : v); }
  u32(v) { this.o.push((v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255); return this; }
  tag(s) { for (const c of s) this.o.push(c.charCodeAt(0)); return this; }
  octets(a) { for (const b of a) this.o.push(b); return this; }
  pad(n = 4) { while (this.o.length % n) this.o.push(0); return this; }
  get length() { return this.o.length; }
  fin() { return Uint8Array.from(this.o); }
}

const somme = (a) => {
  let s = 0;
  for (let i = 0; i < a.length; i += 4) s = (s + ((a[i] << 24) | ((a[i + 1] || 0) << 16) | ((a[i + 2] || 0) << 8) | (a[i + 3] || 0))) >>> 0;
  return s;
};

const ascii = (s) => s.normalize('NFD').replace(/[^\x20-\x7e]/g, '');

export function ttf(p) {
  const H = hauteur(p), A = p.meta.ascent || 9, D = p.meta.descent ?? 2, esp = p.meta.spacing ?? 1;
  // les glyphes : .notdef, puis un par caractère (dessinés et composés)
  const noms = [...p.glyphes.keys(), ...p.composes.keys()];
  const car = (n) => (n === 'space' ? ' ' : [...n].length === 1 ? n : null);
  const items = [{ nom: '.notdef', rangs: null, code: null }];
  for (const n of noms) {
    const ch = car(n);
    const rangs = grille(p, n);
    if (!rangs) continue;
    items.push({ nom: n, rangs, code: ch ? ch.codePointAt(0) : null });
  }
  // .notdef : le carré creux
  const w0 = 4;
  items[0].rangs = Array.from({ length: H }, (_, y) => (y < 2 || y >= A ? '....' : y === 2 || y === A - 1 ? '####' : '#..#'));

  const glyf = new Ecrit(), loca = [], hmtx = new Ecrit();
  let maxPts = 0, maxCont = 0, xMin = 1e9, yMin = 1e9, xMax = -1e9, yMax = -1e9, advMax = 0, minL = 1e9, minR = 1e9, maxExt = 0, somAv = 0;
  for (const it of items) {
    loca.push(glyf.length);
    const w = it.rangs[0].length;
    const av = (w + esp) * U;
    advMax = Math.max(advMax, av); somAv += av;
    const bs = contours(it.rangs).map((b) => b.map(([x, y]) => [x * U, (A - y) * U]));
    if (!bs.length) { hmtx.u16(av).i16(0); minL = Math.min(minL, 0); continue; }
    const xs = bs.flat().map((q) => q[0]), ys = bs.flat().map((q) => q[1]);
    const gx0 = Math.min(...xs), gy0 = Math.min(...ys), gx1 = Math.max(...xs), gy1 = Math.max(...ys);
    xMin = Math.min(xMin, gx0); yMin = Math.min(yMin, gy0); xMax = Math.max(xMax, gx1); yMax = Math.max(yMax, gy1);
    minL = Math.min(minL, gx0); minR = Math.min(minR, av - gx1); maxExt = Math.max(maxExt, gx1);
    hmtx.u16(av).i16(gx0);
    const n = bs.reduce((s, b) => s + b.length, 0);
    maxPts = Math.max(maxPts, n); maxCont = Math.max(maxCont, bs.length);
    glyf.i16(bs.length).i16(gx0).i16(gy0).i16(gx1).i16(gy1);
    let fin = -1;
    for (const b of bs) { fin += b.length; glyf.u16(fin); }
    glyf.u16(0);                          // pas d'instructions
    for (let i = 0; i < n; i++) glyf.u8(1); // tous les points sur la courbe
    let px = 0; for (const [x] of bs.flat()) { glyf.i16(x - px); px = x; }
    let py = 0; for (const [, y] of bs.flat()) { glyf.i16(y - py); py = y; }
    glyf.pad(4);
  }
  loca.push(glyf.length);
  if (xMin > xMax) { xMin = yMin = 0; xMax = yMax = U; }

  const tables = {};
  tables.glyf = glyf.fin();
  const lo = new Ecrit(); loca.forEach((o) => lo.u32(o)); tables.loca = lo.fin();
  tables.hmtx = hmtx.fin();

  const now = BigInt(Math.floor(Date.now() / 1000)) + 2082844800n;
  const head = new Ecrit().u32(0x00010000).u32(0x00010000).u32(0).u32(0x5f0f3cf5).u16(0x0009).u16(H * U);
  head.u32(Number(now >> 32n)).u32(Number(now & 0xffffffffn)).u32(Number(now >> 32n)).u32(Number(now & 0xffffffffn));
  head.i16(xMin).i16(yMin).i16(xMax).i16(yMax).u16(0).u16(H).i16(2).i16(1).i16(0);
  tables.head = head.fin();

  tables.hhea = new Ecrit().u32(0x00010000).i16(A * U).i16(-D * U).i16(0).u16(advMax).i16(minL).i16(minR).i16(maxExt)
    .i16(1).i16(0).i16(0).i16(0).i16(0).i16(0).i16(0).i16(0).u16(items.length).fin();

  tables.maxp = new Ecrit().u32(0x00010000).u16(items.length).u16(maxPts).u16(maxCont).u16(0).u16(0).u16(2)
    .u16(0).u16(0).u16(0).u16(0).u16(0).u16(0).u16(0).u16(0).fin();

  // cmap : des plages où codes et glyphes se suivent (format 12, tout Unicode, et format 4 pour
  // le plan de base). Un segment par caractère dépassait la taille d'une table format 4 au-delà
  // de 8 000 caractères environ, et Chrome refusait alors la police (corrigé le 3 décembre 2026).
  const paires = items.map((it, gid) => [it.code, gid]).filter(([c]) => c !== null && c <= 0x10ffff);
  // l'espace insécable (« 5 € », guillemets français) prend le dessin de l'espace s'il n'a pas le sien
  { const sp = paires.find(([c]) => c === 32); if (sp && !paires.some(([c]) => c === 0xa0)) paires.push([0xa0, sp[1]]); }
  paires.sort((a, b) => a[0] - b[0]);
  const plages = [];
  for (const [c, g] of paires) {
    const d = plages.at(-1);
    if (d && c === d[1] + 1 && g === d[2] + (c - d[0])) d[1] = c; else plages.push([c, c, g]);
  }
  const f12 = new Ecrit().u16(12).u16(0).u32(16 + 12 * plages.length).u32(0).u32(plages.length);
  plages.forEach(([a, z, g]) => f12.u32(a).u32(z).u32(g));
  const base = [];
  for (const [a, z, g] of plages) if (a < 0xffff) base.push([a, Math.min(z, 0xfffe), (g - a + 65536) % 65536]);
  const segs = base.concat([[0xffff, 0xffff, 1]]);
  const n = segs.length, sr = 2 * 2 ** Math.floor(Math.log2(n));
  const sous = [];
  if (16 + 8 * n <= 0xffff) {
    const f4 = new Ecrit().u16(4).u16(16 + 8 * n).u16(0).u16(2 * n).u16(sr).u16(Math.log2(sr / 2)).u16(2 * n - sr);
    segs.forEach((s) => f4.u16(s[1])); f4.u16(0);
    segs.forEach((s) => f4.u16(s[0]));
    segs.forEach((s) => f4.u16(s[2]));
    segs.forEach(() => f4.u16(0));
    sous.push([3, 1, f4.fin()]);
  }
  sous.push([3, 10, f12.fin()]);
  const cm = new Ecrit().u16(0).u16(sous.length);
  let posCmap = 4 + 8 * sous.length;
  for (const [pl, en, t] of sous) { cm.u16(pl).u16(en).u32(posCmap); posCmap += t.length; }
  for (const [, , t] of sous) cm.octets(t);
  tables.cmap = cm.fin();

  // name
  const famille = (p.meta.name || 'Pixel').toString();
  const ps = ascii(famille).replace(/[^A-Za-z0-9-]/g, '') || 'Pixel';
  const version = `Version ${Number(p.meta.version || 1).toFixed(3)}`;
  const champs = [
    [0, p.meta.copyright || (p.meta.author ? `Copyright ${new Date().getFullYear()} ${p.meta.author}` : '')],
    [1, famille], [2, 'Regular'], [3, `${ps}-Regular ${version}`], [4, `${famille} Regular`],
    [5, version], [6, `${ps}-Regular`], [13, p.meta.license || ''],
  ].filter(([, v]) => v);
  const chaine = new Ecrit();
  const rec = new Ecrit().u16(0).u16(champs.length).u16(6 + 12 * champs.length);
  for (const [id, v] of champs) {
    const off = chaine.length;
    for (const c of v) chaine.u16(c.charCodeAt(0));
    rec.u16(3).u16(1).u16(0x409).u16(id).u16(chaine.length - off).u16(off);
  }
  tables.name = rec.octets(chaine.fin()).fin();

  const codes = paires.map(([c]) => c);
  const xh = (p.meta['x-height'] || 5) * U, ch = (p.meta['cap-height'] || 7) * U;
  tables['OS/2'] = new Ecrit().u16(4).i16(Math.round(somAv / items.length)).u16(400).u16(5).u16(0)
    .i16(U * 4).i16(U * 4).i16(0).i16(U).i16(U * 4).i16(U * 4).i16(0).i16(U * 4).i16(U).i16(U * 3).i16(0)
    .octets([0, 0, 0, 0, 0, 0, 0, 0, 0, 0]).u32(3).u32(0).u32(0).u32(0).tag('PXFT').u16(0x00c0)
    .u16(Math.min(...codes)).u16(Math.min(0xffff, Math.max(...codes))).i16(A * U).i16(-D * U).i16(0).u16(A * U).u16(D * U)
    .u32(1).u32(0).i16(xh).i16(ch).u16(0).u16(32).u16(2).fin();

  tables.post = new Ecrit().u32(0x00030000).u32(0).i16(-U).i16(U).u32(0).u32(0).u32(0).u32(0).u32(0).fin();

  // crénage (table kern, format 0)
  const gid = new Map(items.map((it, i) => [it.nom, i]));
  const kp = [...p.crenages].map(([k, v]) => { const [a, b] = k.split(' '); return [gid.get(a), gid.get(b), v * U]; })
    .filter(([a, b]) => a !== undefined && b !== undefined).sort((x, y) => x[0] - y[0] || x[1] - y[1]);
  if (kp.length) {
    const sr2 = 6 * 2 ** Math.floor(Math.log2(kp.length));
    const k = new Ecrit().u16(0).u16(1).u16(0).u16(14 + 6 * kp.length).u16(1).u16(kp.length).u16(sr2).u16(Math.floor(Math.log2(kp.length))).u16(kp.length * 6 - sr2);
    kp.forEach(([a, b, v]) => k.u16(a).u16(b).i16(v));
    tables.kern = k.fin();
  }

  // l'assemblage : répertoire trié par nom de table, tables alignées sur 4 octets
  const tags = Object.keys(tables).sort();
  const nt = tags.length, s2 = 2 ** Math.floor(Math.log2(nt));
  const f = new Ecrit().u32(0x00010000).u16(nt).u16(s2 * 16).u16(Math.log2(s2)).u16(nt * 16 - s2 * 16);
  let off = 12 + 16 * nt;
  const pos = {};
  for (const t of tags) { pos[t] = off; f.tag(t).u32(somme(tables[t])).u32(off).u32(tables[t].length); off += Math.ceil(tables[t].length / 4) * 4; }
  for (const t of tags) f.octets(tables[t]).pad(4);
  const out = f.fin();
  const adj = (0xb1b0afba - somme(out)) >>> 0;
  new DataView(out.buffer).setUint32(pos.head + 8, adj);
  return { octets: out, tables, tags, glyphes: items.length };
}

/* WOFF2 : la version web. Le format demande un flux Brotli ; on l'écrit en blocs
 * « non compressés », que tout décodeur Brotli accepte. Le fichier reste petit
 * parce qu'une police pixel l'est. */
function brotliBrut(data) {
  const o = [];
  let acc = 0, nb = 0;
  const bits = (v, n) => { for (let i = 0; i < n; i++) { acc |= ((v >> i) & 1) << nb; nb++; if (nb === 8) { o.push(acc); acc = 0; nb = 0; } } };
  const aligner = () => { if (nb) { o.push(acc); acc = 0; nb = 0; } };
  bits(0, 1); // WBITS = 16
  for (let i = 0; i < data.length; i += 65536) {
    const part = data.subarray(i, i + 65536);
    const m = part.length - 1;
    const nib = m < 1 << 16 ? 4 : m < 1 << 20 ? 5 : 6;
    bits(0, 1); bits(nib - 4, 2); bits(m, nib * 4); bits(1, 1);
    aligner();
    for (const b of part) o.push(b);
  }
  bits(1, 1); bits(1, 1); aligner(); // dernier bloc, vide
  return Uint8Array.from(o);
}

const CONNUES = ['cmap', 'head', 'hhea', 'hmtx', 'maxp', 'name', 'OS/2', 'post', 'cvt ', 'fpgm', 'glyf', 'loca', 'prep', 'CFF ', 'VORG', 'EBDT', 'EBLC', 'gasp', 'hdmx', 'kern'];
const b128 = (v) => { const o = []; do { o.unshift(v & 127); v >>>= 7; } while (v); return o.map((b, i) => (i < o.length - 1 ? b | 128 : b)); };

// `compresser` (optional) turns the table stream into a real Brotli stream: zlib in Node, the
// browser's CompressionStream where it knows Brotli. Without it the stream is stored, still valid.
export async function woff2(t, compresser) {
  const dir = new Ecrit();
  const morceaux = [];
  for (const tag of t.tags) {
    const i = CONNUES.indexOf(tag);
    const nulle = tag === 'glyf' || tag === 'loca' ? 0xc0 : 0; // transformation nulle
    dir.u8((i < 0 ? 63 : i) | nulle);
    if (i < 0) dir.tag(tag);
    dir.octets(b128(t.tables[tag].length));
    morceaux.push(t.tables[tag]);
  }
  const brut = new Uint8Array(morceaux.reduce((s, m) => s + m.length, 0));
  let o = 0; for (const m of morceaux) { brut.set(m, o); o += m.length; }
  let flux = null;
  if (compresser) { try { flux = await compresser(brut); } catch { flux = null; } }
  if (!flux || !flux.length) flux = brotliBrut(brut);
  const total = Math.ceil((48 + dir.length + flux.length) / 4) * 4;
  const h = new Ecrit().tag('wOF2').u32(0x00010000).u32(total).u16(t.tags.length).u16(0).u32(t.octets.length).u32(flux.length)
    .u16(1).u16(0).u32(0).u32(0).u32(0).u32(0).u32(0);
  h.octets(dir.fin()).octets(flux).pad(4);
  return h.fin();
}

export async function exporter(p, compresser) {
  const t = ttf(p);
  return { ttf: t.octets, woff2: await woff2(t, compresser), glyphes: t.glyphes };
}
