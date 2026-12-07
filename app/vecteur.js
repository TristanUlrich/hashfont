/* Ouvrir une police vectorielle (TTF, OTF, WOFF, WOFF2) dessinée sur une grille de pixels.
 * Le navigateur la charge et la dessine lui-même ; on cherche la taille où chaque pixel de la
 * police tombe sur un pixel de l'écran (aucun gris sur les bords), puis on relit chaque lettre
 * pixel par pixel. La liste des caractères vient de la table cmap de la police. Le WOFF2 n'est
 * pas lu (compression Brotli). Le crénage de la police d'origine n'est pas repris. */

const MAX = 30000;

const nomCar = (cp) => (cp === 32 ? 'space' : String.fromCodePoint(cp));
const imprimable = (cp) => cp === 32 || !/[\p{C}\p{Z}]/u.test(String.fromCodePoint(cp));


/* La table cmap (caractère vers glyphe) d'un TTF, OTF ou WOFF : la liste exacte des caractères.
 * Le WOFF2 est compressé en Brotli, que le navigateur ne sait pas décompresser : null. */
async function caracteres(octets) {
  const v = new DataView(octets), tag = (o) => String.fromCharCode(v.getUint8(o), v.getUint8(o + 1), v.getUint8(o + 2), v.getUint8(o + 3));
  const sig = tag(0);
  let cmap = null;
  if (sig === 'wOFF') {
    const n = v.getUint16(12);
    for (let i = 0; i < n; i++) {
      const e = 44 + 20 * i;
      if (tag(e) !== 'cmap') continue;
      const off = v.getUint32(e + 4), comp = v.getUint32(e + 8), orig = v.getUint32(e + 12);
      const brut = new Uint8Array(octets, off, comp);
      cmap = comp < orig ? new DataView(await new Response(new Blob([brut]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer()) : new DataView(octets, off, comp);
    }
  } else if (sig === '\0\x01\0\0' || sig === 'OTTO' || sig === 'true') {
    const n = v.getUint16(4);
    for (let i = 0; i < n; i++) { const e = 12 + 16 * i; if (tag(e) === 'cmap') cmap = new DataView(octets, v.getUint32(e + 8), v.getUint32(e + 12)); }
  } else return null;
  if (!cmap) return [];
  const sous = [];
  for (let i = 0, n = cmap.getUint16(2); i < n; i++) sous.push({ pf: cmap.getUint16(4 + 8 * i), enc: cmap.getUint16(6 + 8 * i), off: cmap.getUint32(8 + 8 * i) });
  const fmt = (x) => cmap.getUint16(x.off);
  const choix = sous.find((x) => fmt(x) === 12) || sous.find((x) => fmt(x) === 4 && (x.pf === 3 || x.pf === 0)) || sous.find((x) => fmt(x) === 4);
  if (!choix) return [];
  const o = choix.off, out = new Set();
  if (fmt(choix) === 12) {
    for (let g = 0, n = cmap.getUint32(o + 12); g < n && out.size < MAX; g++) {
      const a = cmap.getUint32(o + 16 + 12 * g), b = cmap.getUint32(o + 20 + 12 * g), gid = cmap.getUint32(o + 24 + 12 * g);
      for (let c = a; c <= b && out.size < MAX; c++) if (gid + c - a) out.add(c);
    }
  } else {
    const seg = cmap.getUint16(o + 6) / 2, fin = o + 14, deb = fin + 2 * seg + 2, del = deb + 2 * seg, ro = del + 2 * seg;
    for (let i = 0; i < seg; i++) {
      const e = cmap.getUint16(fin + 2 * i), d = cmap.getUint16(deb + 2 * i), dl = cmap.getInt16(del + 2 * i), r = cmap.getUint16(ro + 2 * i);
      for (let c = d; c <= e && c !== 0xffff && out.size < MAX; c++) {
        let gid;
        if (!r) gid = (c + dl) & 0xffff;
        else { const at = ro + 2 * i + r + 2 * (c - d); gid = at + 2 <= cmap.byteLength ? cmap.getUint16(at) : 0; if (gid) gid = (gid + dl) & 0xffff; }
        if (gid) out.add(c);
      }
    }
  }
  return [...out].sort((a, b) => a - b);
}

export async function depuisVecteur(octets, nomFichier, avancer = () => {}) {
  const fam = 'hfimport' + Math.random().toString(36).slice(2, 8);
  const ff = new FontFace(fam, octets);
  try { await ff.load(); } catch { return { erreur: `${nomFichier} could not be read as a font.` }; }
  document.fonts.add(ff);
  try {
    const cv = document.createElement('canvas'), k = cv.getContext('2d', { willReadFrequently: true });
    // 1. les caractères présents
    let cps = await caracteres(octets).catch(() => null);
    if (!cps) return { erreur: `${nomFichier}: WOFF2 is compressed in a way browsers cannot read back. Open the TTF, OTF or WOFF version of the font.` };
    cps = cps.filter((cp) => cp >= 32 && cp <= 0xffff && !(cp >= 0xd800 && cp < 0xe000) && imprimable(cp));
    if (!cps.length) return { erreur: `No character found in ${nomFichier}.` };

    // 2. le pas de la grille. Chaque lettre d'essai est dessinée en grand (R pixels) ; les bords
    // de l'encre tombent sur des multiples d'un pixel de police, compté depuis l'origine et la
    // ligne de base. La plus petite taille s dont le pas (R / s) explique presque tous les
    // bords est la bonne.
    const essai = [...'HOxgaMe8@#'].map((c) => c.codePointAt(0)).filter((cp) => cps.includes(cp));
    if (!essai.length) essai.push(...cps.slice(0, 8));
    const dessiner = (cp, taille) => {
      // un accent combinant ne se dessine pas seul : on le pose sur une espace insécable
      const marque = /\p{M}/u.test(String.fromCodePoint(cp)), c = (marque ? '\u00a0' : '') + String.fromCodePoint(cp);
      k.font = `${taille}px "${fam}"`;
      const dx = marque ? k.measureText('\u00a0').width : 0;
      const m = k.measureText(c);
      const W = Math.ceil(Math.max(m.width, m.actualBoundingBoxRight || 0)) + 2 * taille, H = 4 * taille;
      if (cv.width < W) cv.width = W; if (cv.height < H) cv.height = H;
      k.clearRect(0, 0, cv.width, cv.height);
      k.font = `${taille}px "${fam}"`; k.fillStyle = '#000'; k.textBaseline = 'alphabetic';
      k.fillText(c, taille - dx, 2 * taille);
      return { data: k.getImageData(0, 0, W, H).data, W, H, av: m.width - dx, marque };
    };
    const R = 480, bords = [];
    for (const cp of essai) {
      const { data, W, H } = dessiner(cp, R), A = (x, y) => data[(y * W + x) * 4 + 3] > 127;
      for (let y = 0; y < H; y += 3) for (let x = 1; x < W; x++) if (A(x, y) !== A(x - 1, y)) bords.push(x - R);
      for (let x = 0; x < W; x += 3) for (let y = 1; y < H; y++) if (A(x, y) !== A(x, y - 1)) bords.push(y - 2 * R);
    }
    if (!bords.length) return { erreur: `${nomFichier} draws nothing.` };
    let meilleur = null;
    for (let t = 4; t <= 96; t++) {
      const pas = R / t;
      const bon = bords.filter((b) => { const q = b / pas; return Math.abs(q - Math.round(q)) < 0.2; }).length / bords.length;
      if (!meilleur || bon > meilleur.bon + 0.01) meilleur = { s: t, bon };
      if (bon >= 0.97) { meilleur = { s: t, bon }; break; }
    }
    const s = meilleur.s, net = meilleur.bon >= 0.97;

    // 3. chaque lettre, dessinée F fois plus grande, relue au centre de chaque pixel de police
    const F = 5, lus = new Map();
    let haut = 0, bas = 0;
    k.font = `${s}px "${fam}"`;
    const fm = k.measureText('H');
    const asc0 = Math.round(fm.fontBoundingBoxAscent ?? s * 0.8), desc0 = Math.round(fm.fontBoundingBoxDescent ?? s * 0.2);
    for (let n = 0; n < cps.length; n++) {
      const cp = cps[n];
      if (n % 300 === 0) { avancer(n / cps.length); await new Promise((r) => setTimeout(r)); }
      const T = s * F, { data, W, H, av, marque } = dessiner(cp, T);
      const larg = Math.max(1, Math.round(av / F));
      const ink = [];
      let xmax = larg - 1;
      // la toile couvre de -s à +3s autour de l'origine : on lit chaque case de F pixels
      for (let py = -2 * s; py < 2 * s; py++) for (let px = marque ? -s : 0; (px + 1) * F + T <= W; px++) {
        const x = T + px * F + (F >> 1), y = 2 * T + py * F + (F >> 1);
        if (x >= 0 && y >= 0 && y < H && data[(y * W + x) * 4 + 3] > 127) ink.push([px, py]);
      }
      // un accent sans chasse déborde à gauche de son origine : on le ramène au début de sa case
      if (marque && ink.length) { const x0 = Math.min(...ink.map((q) => q[0])); for (const q of ink) q[0] -= x0; }
      for (const [px] of ink) xmax = Math.max(xmax, px);
      for (const [, y] of ink) { haut = Math.max(haut, -y); bas = Math.max(bas, y + 1); }
      lus.set(cp, { ink, larg: Math.min(256, xmax + 1) });
    }
    const ascent = Math.min(200, Math.max(asc0, haut, 1)), descent = Math.min(100, Math.max(desc0, bas, 0));
    const glyphes = new Map();
    for (const [cp, { ink, larg }] of lus) {
      const r = Array.from({ length: ascent + descent }, () => Array(larg).fill('.'));
      for (const [x, y] of ink) { const yy = y + ascent; if (x >= 0 && x < larg && yy >= 0 && yy < r.length) r[yy][x] = '#'; }
      glyphes.set(nomCar(cp), r.map((l) => l.join('')));
    }
    if (!glyphes.has('space')) glyphes.set('space', Array(ascent + descent).fill('.'.repeat(Math.max(1, Math.round(s / 3)))));
    const sommet = (n) => { const r = glyphes.get(n); if (!r) return null; const y = r.findIndex((l) => l.includes('#')); return y < 0 ? null : ascent - y; };
    const nom = nomFichier.replace(/\.(ttf|otf|woff2?)$/i, '').replace(/[-_]+/g, ' ').trim() || 'Imported';
    let t = `// ${nom}, imported from ${nomFichier} at ${s} px${net ? '' : ' (not drawn on a pixel grid: check the result)'}.\n// The original kerning is not imported.\n\nname        ${nom}\nascent      ${ascent}\ndescent     ${descent}\n`;
    const cap = sommet('H') ?? sommet('I'), x = sommet('x') ?? sommet('o');
    if (cap) t += `cap-height  ${cap}\n`;
    if (x) t += `x-height    ${x}\n`;
    t += 'spacing     0\n\n';
    for (const [n, r] of glyphes) t += `${n}:\n${r.join('\n')}\n\n`;
    return { texte: t, taille: s, net, n: glyphes.size };
  } finally { document.fonts.delete(ff); }
}
