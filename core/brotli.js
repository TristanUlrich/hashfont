/* Brotli, the compression WOFF2 requires, written for browsers that cannot do it themselves
 * (Chrome and Edge in 2026: CompressionStream knows gzip and deflate, not Brotli).
 * RFC 7932, kept small: LZ77 with a hash chain, one prefix code per alphabet and per meta-block,
 * no static dictionary, no context modelling. A pixel font compresses about as well as with
 * zlib's Brotli at a middle quality. */

const INS = [[0, 0], [0, 1], [0, 2], [0, 3], [0, 4], [0, 5], [1, 6], [1, 8], [2, 10], [2, 14], [3, 18], [3, 26], [4, 34], [4, 50], [5, 66], [5, 98], [6, 130], [7, 194], [8, 322], [9, 578], [10, 1090], [12, 2114], [14, 6210], [24, 22594]];
const COPIE = [[0, 2], [0, 3], [0, 4], [0, 5], [0, 6], [0, 7], [0, 8], [0, 9], [1, 10], [1, 12], [2, 14], [2, 18], [3, 22], [3, 30], [4, 38], [4, 54], [5, 70], [5, 102], [6, 134], [7, 198], [8, 326], [9, 582], [10, 1094], [24, 2118]];
const code = (T, n) => { let c = T.length - 1; while (T[c][1] > n) c--; return c; };
// the 704 insert-and-copy symbols, by cell of 64 (RFC 7932, 5)
const CELLULE = (ic, cc, implicite) => {
  const i = ic >> 3, c = cc >> 3;
  if (implicite) return c === 0 ? 0 : 64;
  return [[128, 192, 384], [256, 320, 512], [448, 576, 640]][i][c];
};
const symbole = (ic, cc, implicite) => CELLULE(ic, cc, implicite) + ((ic & 7) << 3) + (cc & 7);

class Bits {
  constructor(n) { this.o = new Uint8Array(Math.max(64, n)); this.i = 0; this.acc = 0; this.nb = 0; }
  ecrire(v, n) {
    while (n > 0) {
      const k = Math.min(n, 16);
      this.acc |= (v & ((1 << k) - 1)) << this.nb; this.nb += k; v = Math.floor(v / (1 << k)); n -= k;
      while (this.nb >= 8) { this.pousser(this.acc & 255); this.acc >>>= 8; this.nb -= 8; }
    }
  }
  pousser(b) { if (this.i === this.o.length) { const x = new Uint8Array(this.o.length * 2); x.set(this.o); this.o = x; } this.o[this.i++] = b; }
  fin() { if (this.nb) this.pousser(this.acc & 255); this.acc = 0; this.nb = 0; return this.o.subarray(0, this.i); }
}

// code lengths of a prefix code, at most `max` bits, from symbol counts
function longueurs(freq, max) {
  const n = freq.length, L = new Uint8Array(n);
  let f = Array.from(freq);
  for (;;) {
    const noeuds = [];
    for (let s = 0; s < n; s++) if (f[s]) noeuds.push({ p: f[s], s });
    if (noeuds.length === 1) { L[noeuds[0].s] = 1; return L; }
    const tas = noeuds.slice().sort((a, b) => a.p - b.p);
    // two queues: leaves sorted, merged nodes appended in order
    const fusion = []; let a = 0, b = 0;
    const prendre = () => (b >= fusion.length || (a < tas.length && tas[a].p <= fusion[b].p) ? tas[a++] : fusion[b++]);
    while (tas.length - a + fusion.length - b > 1) { const x = prendre(), y = prendre(); fusion.push({ p: x.p + y.p, g: x, d: y }); }
    const racine = fusion[fusion.length - 1];
    let trop = false; L.fill(0);
    const pile = [[racine, 0]];
    while (pile.length) { const [m, d] = pile.pop(); if (m.g) { pile.push([m.g, d + 1], [m.d, d + 1]); } else { L[m.s] = d; if (d > max) trop = true; } }
    if (!trop) return L;
    f = f.map((x) => (x ? Math.max(1, x >> 1) : 0));
  }
}
// canonical codes, bit-reversed so they can be written least significant bit first
function codes(L) {
  const max = Math.max(...L), compte = new Uint16Array(max + 2), suivant = new Uint16Array(max + 2), C = new Uint16Array(L.length);
  for (const l of L) if (l) compte[l]++;
  for (let b = 1, c = 0; b <= max; b++) { c = (c + compte[b - 1]) << 1; suivant[b] = c; }
  for (let s = 0; s < L.length; s++) if (L[s]) {
    let c = suivant[L[s]]++, r = 0;
    for (let i = 0; i < L[s]; i++) { r = (r << 1) | (c & 1); c >>= 1; }
    C[s] = r;
  }
  return C;
}

const ORDRE = [1, 2, 3, 4, 0, 5, 17, 6, 16, 7, 8, 9, 10, 11, 12, 13, 14, 15];
const FIXE = [[0, 2], [7, 4], [3, 3], [2, 2], [1, 2], [15, 4]]; // the code for code-length code lengths

// writes the prefix code of an alphabet, returns { L, C, seul } to write its symbols
function ecrireCode(w, freq, bitsAlpha) {
  const utilises = []; for (let s = 0; s < freq.length; s++) if (freq[s]) utilises.push(s);
  if (utilises.length === 0) utilises.push(0);
  if (utilises.length === 1) { w.ecrire(1, 2); w.ecrire(0, 2); w.ecrire(utilises[0], bitsAlpha); return { seul: true }; }
  const L = longueurs(freq, 15), C = codes(L);
  // the lengths, as code-length symbols: 0 to 15, and 17 for runs of zeros
  let fin = L.length; while (!L[fin - 1]) fin--;
  const sym = []; let i = 0, avant17 = false;
  while (i < fin) {
    if (L[i]) { sym.push([L[i], 0]); i++; avant17 = false; continue; }
    let r = 0; while (i + r < fin && !L[i + r]) r++;
    while (r > 0) {
      if (r < 3 || avant17) { sym.push([0, 0]); r--; i++; avant17 = false; } // a 17 right after a 17 would multiply
      else { const k = Math.min(r, 10); sym.push([17, k - 3]); r -= k; i += k; avant17 = true; }
    }
  }
  const fl = new Uint32Array(18); for (const [s] of sym) fl[s]++;
  const nUtil = fl.reduce((a, x) => a + (x ? 1 : 0), 0);
  const LL = nUtil === 1 ? fl.map((x) => (x ? 1 : 0)) : longueurs(fl, 5), CL = codes(LL);
  w.ecrire(0, 2); // HSKIP 0: a complex code
  let espace = 32;
  for (const s of ORDRE) {
    const l = LL[s]; w.ecrire(FIXE[l][0], FIXE[l][1]);
    if (l) { espace -= 32 >> l; if (espace <= 0 && nUtil > 1) break; }
  }
  for (const [s, extra] of sym) {
    if (nUtil > 1) w.ecrire(CL[s], LL[s]);
    if (s === 17) w.ecrire(extra, 3);
  }
  return { L, C };
}
const mettre = (w, T, s) => { if (!T.seul) w.ecrire(T.C[s], T.L[s]); };

const FENETRE = 22, DIST_MAX = (1 << FENETRE) - 16, BLOC = 1 << 20;

export function brotli(data) {
  const n = data.length, w = new Bits(n + 64);
  w.ecrire(1, 1); w.ecrire(FENETRE - 17, 3); // WBITS
  if (!n) { w.ecrire(1, 1); w.ecrire(1, 1); return w.fin(); }
  const HB = 16, tete = new Int32Array(1 << HB).fill(-1), prec = new Int32Array(n);
  const hache = (p) => (Math.imul(data[p] | (data[p + 1] << 8) | (data[p + 2] << 16) | (data[p + 3] << 24), 0x1e35a7bd) >>> (32 - HB));
  const inserer = (p) => { if (p + 3 < n) { const h = hache(p); prec[p] = tete[h]; tete[h] = p; } };
  let dernier = 4; // the last distance, as the decoder starts
  for (let debut = 0; debut < n; debut += BLOC) {
    const finB = Math.min(n, debut + BLOC), cmds = [];
    let p = debut, lit = p;
    while (p < finB) {
      let lon = 0, dist = 0;
      if (p + 3 < finB) {
        const lim = finB - p; let q = tete[hache(p)], tours = 48;
        while (q >= 0 && p - q <= DIST_MAX && tours--) {
          if (data[q + lon] === data[p + lon]) { let l = 0; while (l < lim && data[q + l] === data[p + l]) l++; if (l > lon) { lon = l; dist = p - q; if (l === lim) break; } }
          q = prec[q];
        }
      }
      if (lon >= 4) {
        cmds.push([p - lit, lit, lon, dist]);
        for (let k = 0; k < lon; k++) inserer(p + k);
        p += lon; lit = p;
      } else { inserer(p); p++; }
    }
    if (lit < finB) cmds.push([finB - lit, lit, 0, 0]);
    // symbols and counts
    const fLit = new Uint32Array(256), fCmd = new Uint32Array(704), fDist = new Uint32Array(64), ecrits = [];
    for (const [ins, de, lon, dist] of cmds) {
      const ic = code(INS, ins), cc = code(COPIE, Math.max(2, lon));
      let ds = -1, dx = 0, dn = 0, implicite = false;
      if (lon) {
        if (dist === dernier) { if (ic < 8 && cc < 16) implicite = true; else ds = 0; }
        else { const d = dist + 3, nb = 31 - Math.clz32(d) - 1; ds = 16 + 2 * (nb - 1) + ((d >> nb) & 1); dx = d & ((1 << nb) - 1); dn = nb; dernier = dist; }
      } else implicite = ic < 8 && cc < 16;
      const sc = symbole(ic, cc, implicite);
      fCmd[sc]++; if (ds >= 0) fDist[ds]++;
      for (let k = 0; k < ins; k++) fLit[data[de + k]]++;
      ecrits.push([sc, ic, ins, cc, Math.max(2, lon), de, ds, dx, dn, lon > 0]);
    }
    // meta-block header
    const m = finB - debut - 1, dernierBloc = finB === n;
    const nib = m < 1 << 16 ? 4 : m < 1 << 20 ? 5 : 6;
    w.ecrire(dernierBloc ? 1 : 0, 1); if (dernierBloc) w.ecrire(0, 1);
    w.ecrire(nib - 4, 2); w.ecrire(m, nib * 4);
    if (!dernierBloc) w.ecrire(0, 1);
    w.ecrire(0, 1); w.ecrire(0, 1); w.ecrire(0, 1); // one block type for literals, commands, distances
    w.ecrire(0, 2); w.ecrire(0, 4); // NPOSTFIX 0, NDIRECT 0
    w.ecrire(0, 2); // context mode
    w.ecrire(0, 1); w.ecrire(0, 1); // one literal tree, one distance tree
    const TL = ecrireCode(w, fLit, 8), TC = ecrireCode(w, fCmd, 10), TD = ecrireCode(w, fDist, 6);
    for (const [sc, ic, ins, cc, lon, de, ds, dx, dn, copie] of ecrits) {
      mettre(w, TC, sc);
      w.ecrire(ins - INS[ic][1], INS[ic][0]); w.ecrire(lon - COPIE[cc][1], COPIE[cc][0]);
      for (let k = 0; k < ins; k++) mettre(w, TL, data[de + k]);
      if (copie && ds >= 0) { mettre(w, TD, ds); if (dn) w.ecrire(dx, dn); }
    }
  }
  return w.fin();
}
