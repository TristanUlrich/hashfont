/* Importer une police existante au format hashfont : BDF (le format historique des
 * polices bitmap sous Unix, celui des terminaux) et YAFF (le format texte de monobit).
 * Le résultat est un texte hashfont complet : réglages, puis un bloc par caractère, en
 * pleine hauteur, comme si la police avait été dessinée ici. */

const nomCar = (cp) => (cp === 32 ? 'space' : String.fromCodePoint(cp));
// caractères visibles seulement : pas de contrôle, pas d'espace autre que l'espace ordinaire
const imprimable = (cp) => cp <= 0xffff && !(cp >= 0xd800 && cp < 0xe000) && (cp === 32 || !/[\p{C}\p{Z}]/u.test(String.fromCodePoint(cp)));

function ecrire({ nom, auteur, licence, ascent, descent, cap, x, espacement = 0, glyphes, note }) {
  let t = `// ${nom}${note ? `, ${note}` : ''}\n\nname        ${nom}\n`;
  if (auteur) t += `author      ${auteur}\n`;
  if (licence) t += `license     ${licence}\n`;
  t += `ascent      ${ascent}\ndescent     ${descent}\n`;
  if (cap) t += `cap-height  ${cap}\n`;
  if (x) t += `x-height    ${x}\n`;
  t += `spacing     ${espacement}\n\n`;
  for (const [n, rangs] of glyphes) t += `${n}:\n${rangs.join('\n')}\n\n`;
  return t;
}

/* Hauteur des capitales et des minuscules mesurée sur H et x quand la police ne les dit pas. */
function mesurer(glyphes, ascent) {
  const haut = (n) => { const r = glyphes.get(n); if (!r) return null; const y = r.findIndex((l) => l.includes('#')); return y < 0 ? null : ascent - y; };
  return { cap: haut('H') ?? haut('I'), x: haut('x') ?? haut('o') };
}

// la licence écrite par l'export (COPYRIGHT en BDF, notice en YAFF) revient à l'import quand c'est bien une licence
const licenceLue = (s) => (s && /\b(OFL|SIL|MIT|BSD|CC[ -]?BY|CC0|Apache|GPL|Unlicense|WTFPL|public domain)\b/i.test(s) ? String(s).replace(/^"|"$/g, '').slice(0, 80) : '');
export function depuisBDF(texte, { licence, auteur } = {}) {
  const L = texte.split(/\r?\n/);
  const props = {};
  let bbox = null, i = 0;
  for (; i < L.length; i++) {
    const l = L[i].trim();
    if (l.startsWith('FONTBOUNDINGBOX')) bbox = l.split(/\s+/).slice(1).map(Number);
    if (l === 'STARTPROPERTIES' || l.startsWith('STARTPROPERTIES')) {
      for (i++; i < L.length && !L[i].startsWith('ENDPROPERTIES'); i++) {
        const m = L[i].trim().match(/^(\S+)\s+(.*)$/);
        if (m) props[m[1]] = m[2].replace(/^"|"$/g, '');
      }
    }
    if (l.startsWith('CHARS ')) break;
  }
  const ascent = +(props.FONT_ASCENT ?? (bbox ? bbox[1] + bbox[3] : 8));
  const descent = +(props.FONT_DESCENT ?? (bbox ? -bbox[3] : 0));
  const H = ascent + descent;
  // a pixel font is never taller than 256 rows: past that the header is wrong or forged
  if (!(H > 0 && H <= 256 && ascent >= 0 && descent >= 0)) throw new Error('This BDF file gives a height of ' + H + ' rows; a pixel font has between 1 and 256.');
  const unicode = /10646/.test(props.CHARSET_REGISTRY || '') || !props.CHARSET_REGISTRY;
  const glyphes = new Map();
  let cur = null;
  for (; i < L.length; i++) {
    const l = L[i].trim();
    if (l.startsWith('STARTCHAR')) cur = { enc: -1, dw: 0, bbx: [0, 0, 0, 0], bits: [] };
    else if (!cur) continue;
    else if (l.startsWith('ENCODING')) cur.enc = +l.split(/\s+/)[1];
    else if (l.startsWith('DWIDTH')) cur.dw = +l.split(/\s+/)[1];
    else if (l.startsWith('BBX')) cur.bbx = l.split(/\s+/).slice(1).map(Number);
    else if (l === 'BITMAP') { for (i++; i < L.length && !L[i].startsWith('ENDCHAR'); i++) cur.bits.push(L[i].trim()); i--; }
    else if (l === 'ENDCHAR') {
      const cp = cur.enc;
      if (cp >= 0 && (unicode || cp < 256) && imprimable(cp)) {
        const [w, h, xo, yo] = cur.bbx;
        if (!(w >= 0 && w <= 256 && h >= 0 && h <= 256)) { cur = null; continue; }
        const largeur = Math.max(cur.dw || w + Math.max(0, xo), w + Math.max(0, xo), 1);
        const rangs = Array.from({ length: H }, () => Array(largeur).fill('.'));
        cur.bits.forEach((hex, r) => {
          const y = ascent - (yo + h) + r;
          if (y < 0 || y >= H) return;
          let v = BigInt('0x' + (hex || '0'));
          const nb = hex.length * 4;
          for (let c = 0; c < w; c++) {
            const on = (v >> BigInt(nb - 1 - c)) & 1n;
            const x = xo + c;
            if (on && x >= 0 && x < largeur) rangs[y][x] = '#';
          }
        });
        glyphes.set(nomCar(cp), rangs.map((r) => r.join('')));
      }
      cur = null;
    }
  }
  if (!glyphes.has('space')) glyphes.set('space', Array.from({ length: H }, () => '.'.repeat(Math.max(2, Math.round((bbox ? bbox[0] : 6) / 2)))));
  const m = mesurer(glyphes, ascent);
  return ecrire({
    nom: props.FAMILY_NAME || 'Imported', auteur: auteur || props.FOUNDRY || '', licence: licence || licenceLue(props.COPYRIGHT),
    ascent, descent, cap: +(props.CAP_HEIGHT || m.cap || 0), x: +(props.X_HEIGHT || m.x || 0), espacement: 0, glyphes,
    note: 'imported from BDF',
  });
}

export function depuisYAFF(texte, { licence, auteur } = {}) {
  const L = texte.split(/\r?\n/);
  const props = {};
  const glyphes = new Map();
  let labels = [], rangs = [];
  const finir = () => {
    if (!labels.length || !rangs.length) { labels = []; rangs = []; return; }
    for (const lab of labels) {
      let cp = null;
      const u = lab.match(/^u\+([0-9a-f]+)$/i), q = lab.match(/^'(.+)'$/), h = lab.match(/^0x([0-9a-f]+)$/i), d = lab.match(/^(\d+)$/);
      if (u) cp = parseInt(u[1], 16); else if (q && [...q[1]].length === 1) cp = q[1].codePointAt(0); else if (h) cp = parseInt(h[1], 16); else if (d) cp = +d[1];
      if (cp !== null && imprimable(cp)) glyphes.set(nomCar(cp), rangs.map((r) => r.replace(/@/g, '#').replace(/[^#]/g, '.')));
    }
    labels = []; rangs = [];
  };
  for (const brut of L) {
    if (/^#/.test(brut)) continue;
    const ind = /^\s+/.test(brut), t = brut.trim();
    if (!t) { continue; }
    if (!ind) {
      const m = t.match(/^(.+?):\s*(.*)$/);
      if (!m) continue;
      if (rangs.length) finir();
      if (m[2] === '' ) labels.push(m[1]);
      else props[m[1].toLowerCase()] = m[2];
      continue;
    }
    if (/^[@.\-]+$/.test(t)) { if (t !== '-') rangs.push(t); }
  }
  finir();
  const hauteurs = [...glyphes.values()].map((r) => r.length);
  const H = Math.max(...hauteurs, 1);
  for (const [n, r] of glyphes) if (r.length < H) glyphes.set(n, [...Array.from({ length: H - r.length }, () => '.'.repeat(r[0].length)), ...r]);
  const descent = Math.max(0, -(+props['shift-up'] || 0));
  const ascent = H - descent;
  const m = mesurer(glyphes, ascent);
  if (!glyphes.has('space')) glyphes.set('space', Array.from({ length: H }, () => '...'));
  return ecrire({
    nom: props.family || props.name || 'Imported', auteur: auteur || props.author || props.foundry || '', licence: licence || licenceLue(props.notice),
    ascent, descent, cap: +(props['cap-height'] || m.cap || 0), x: +(props['x-height'] || m.x || 0), espacement: +(props['right-bearing'] || 0), glyphes,
    note: 'imported from YAFF',
  });
}

export function importer(nomFichier, texte, opts) {
  if (/\.bdf$/i.test(nomFichier) || /^STARTFONT/m.test(texte)) return depuisBDF(texte, opts);
  if (/\.yaff$/i.test(nomFichier) || /^yaff:/m.test(texte)) return depuisYAFF(texte, opts);
  return null;
}

/* Une planche d'image : les glyphes rangés en cases régulières, de gauche à droite puis de
 * haut en bas, comme les moteurs de jeu les lisent. `image` est { largeur, hauteur, rgba }.
 * Options : cellule [largeur, hauteur] en pixels d'image (obligatoire) ; caracteres (la suite
 * des caractères, case par case) ou premier (le point de code de la première case) ;
 * echelle (un pixel de police en pixels d'image, trouvée seule sinon) ; chasse (avance fixe,
 * sinon chaque glyphe est rogné à son encre et suivi d'un pixel d'espace) ; decalage [x, y]. */
export function depuisPlanche(image, { cellule, caracteres, premier = 32, echelle, chasse, decalage = [0, 0], nom = 'Imported', auteur = '', licence = '', note = 'imported from an image' } = {}) {
  const { largeur: W, hauteur: H, rgba } = image;
  const [cw, ch] = cellule, [ox, oy] = decalage;
  // le fond est la couleur la plus fréquente ; l'encre, tout ce qui s'en écarte nettement
  const comptes = new Map();
  for (let i = 0; i < W * H; i += 7) { const k = (rgba[i * 4] << 16) | (rgba[i * 4 + 1] << 8) | rgba[i * 4 + 2] | (rgba[i * 4 + 3] < 128 ? 1 << 24 : 0); comptes.set(k, (comptes.get(k) || 0) + 1); }
  const fond = [...comptes].sort((a, b) => b[1] - a[1])[0][0];
  const fr = (fond >> 16) & 255, fg = (fond >> 8) & 255, fb = fond & 255, fondTransparent = fond >> 24;
  const encre = (x, y) => {
    const i = (y * W + x) * 4;
    if (rgba[i + 3] < 128) return !fondTransparent ? false : false;
    if (fondTransparent) return true;
    return Math.abs(rgba[i] - fr) + Math.abs(rgba[i + 1] - fg) + Math.abs(rgba[i + 2] - fb) > 96;
  };
  // l'échelle : le plus grand diviseur commun des longueurs de traits d'encre, en ligne
  let e = echelle;
  if (!e) {
    const pgcd = (a, b) => (b ? pgcd(b, a % b) : a);
    let g = 0;
    for (let y = 0; y < H && g !== 1; y += 1) { let n = 0; for (let x = 0; x <= W; x++) { const v = x < W && encre(x, y); if (v) n++; else if (n) { g = pgcd(g, n); n = 0; } } }
    e = Math.max(1, g || 1);
  }
  const cols = Math.floor((W - ox) / cw), rows = Math.floor((H - oy) / ch);
  const cl = Math.floor(cw / e), chh = Math.floor(ch / e);
  const liste = caracteres ? [...caracteres] : Array.from({ length: cols * rows }, (_, i) => String.fromCodePoint(premier + i));
  const brut = [];
  liste.forEach((car, i) => {
    if (i >= cols * rows) return;
    const cx = ox + (i % cols) * cw, cy = oy + Math.floor(i / cols) * ch;
    const r = Array.from({ length: chh }, (_, y) => Array.from({ length: cl }, (_, x) => (encre(cx + x * e + (e >> 1), cy + y * e + (e >> 1)) ? '#' : '.')).join(''));
    const cp = car.codePointAt(0);
    if (car === ' ' || imprimable(cp)) brut.push([car, r]);
  });
  // les lignes communes : de la plus haute encre à la plus basse, sur toute la planche
  let haut = chh, bas = -1;
  for (const [, r] of brut) r.forEach((l, y) => { if (l.includes('#')) { haut = Math.min(haut, y); bas = Math.max(bas, y); } });
  if (bas < 0) throw new Error('no ink found: check the cell size and the image');
  // la ligne de base : le bas de H, de A ou de 0, sinon le bas de l'encre
  const basDe = (c) => { const g = brut.find(([k]) => k === c); if (!g) return null; let b = -1; g[1].forEach((l, y) => { if (l.includes('#')) b = y; }); return b < 0 ? null : b; };
  const base = basDe('H') ?? basDe('A') ?? basDe('0') ?? bas;
  const ascent = base - haut + 1, descent = Math.max(0, bas - base);
  const glyphes = new Map();
  for (const [car, r] of brut) {
    let rangs = r.slice(haut, bas + 1);
    if (chasse) rangs = rangs.map((l) => (l + '.'.repeat(chasse)).slice(0, chasse));
    else if (car !== ' ') {
      const g = Math.min(...rangs.map((l) => (l.indexOf('#') < 0 ? cl : l.indexOf('#'))));
      const d = Math.max(...rangs.map((l) => l.lastIndexOf('#')));
      rangs = d < 0 ? rangs.map(() => '..') : rangs.map((l) => l.slice(g, d + 1) + '.');
    }
    const n = nomCar(car.codePointAt(0));
    if (car === ' ') rangs = rangs.map(() => '.'.repeat(chasse || Math.max(2, Math.round(cl / 2))));
    glyphes.set(n, rangs);
  }
  if (!glyphes.has('space')) glyphes.set('space', Array.from({ length: ascent + descent }, () => '.'.repeat(chasse || Math.max(2, Math.round(cl / 2)))));
  const m = mesurer(glyphes, ascent);
  return ecrire({ nom, auteur, licence, ascent, descent, cap: m.cap, x: m.x, espacement: 0, glyphes, note });
}

/* BMFont, le format des moteurs de jeu (AngelCode) : un fichier .fnt, en texte ou en XML, qui
 * dit où chaque caractère se trouve dans une ou plusieurs images PNG. `lireBMFont` donne les
 * réglages et les noms des images ; `depuisBMFont` reçoit les images décodées, dans l'ordre des
 * pages ({ largeur, hauteur, rgba }), et rend le texte hashfont. Un pixel est de l'encre quand
 * il est opaque à plus de moitié (ou, image sans transparence, plus clair que la moitié). */
export function lireBMFont(texte) {
  const attrs = (s) => { const o = {}; for (const m of s.matchAll(/([A-Za-z]+)\s*=\s*(?:"([^"]*)"|(\S+))/g)) o[m[1]] = m[2] ?? m[3]; return o; };
  const xml = /^\s*(<\?xml|<font)/.test(texte);
  const lignes = xml
    ? [...texte.matchAll(/<(info|common|page|char|kerning)\b([^>]*)\/?>/g)].map((m) => [m[1], attrs(m[2])])
    : texte.split(/\r?\n/).map((l) => l.match(/^(info|common|page|char|kerning)\s+(.*)$/)).filter(Boolean).map((m) => [m[1], attrs(m[2])]);
  const f = { info: {}, common: {}, pages: [], chars: [], kernings: [] };
  for (const [k, a] of lignes) {
    if (k === 'info') f.info = a; else if (k === 'common') f.common = a;
    else if (k === 'page') f.pages[+a.id || 0] = a.file;
    else if (k === 'char') f.chars.push(a); else if (k === 'kerning') f.kernings.push(a);
  }
  if (!f.chars.length) return null;
  return f;
}

export function depuisBMFont(texte, images, { nom, auteur = '', licence = '', note = 'imported from BMFont' } = {}) {
  const f = typeof texte === 'string' ? lireBMFont(texte) : texte;
  if (!f) return null;
  const lh = Math.max(1, Math.min(256, +f.common.lineHeight || 0)), base = Math.max(1, Math.min(lh, +f.common.base || lh));
  // la transparence d'une image : si tout est opaque, on lit la clarté
  const opaque = images.map((im) => { if (!im) return true; for (let i = 3; i < im.rgba.length; i += 4) if (im.rgba[i] < 250) return false; return true; });
  const encre = (p, x, y) => {
    const im = images[p]; if (!im || x < 0 || y < 0 || x >= im.largeur || y >= im.hauteur) return false;
    const i = (y * im.largeur + x) * 4;
    return opaque[p] ? im.rgba[i] + im.rgba[i + 1] + im.rgba[i + 2] > 382 : im.rgba[i + 3] > 127;
  };
  const glyphes = new Map();
  for (const c of f.chars.slice(0, 70000)) {
    const cp = +c.id;
    if (!(cp >= 32) || !imprimable(cp)) continue;
    const w = Math.max(0, Math.min(512, +c.width || 0)), h = Math.max(0, Math.min(512, +c.height || 0));
    const ox = +c.xoffset || 0, oy = +c.yoffset || 0, av = Math.max(1, Math.min(512, +c.xadvance || w + ox));
    const larg = Math.max(1, av, ox + w);
    const rangs = Array.from({ length: lh }, () => Array(larg).fill('.'));
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const yy = oy + y, xx = ox + x;
      if (yy >= 0 && yy < lh && xx >= 0 && xx < larg && encre(+c.page || 0, +c.x + x, +c.y + y)) rangs[yy][xx] = '#';
    }
    glyphes.set(nomCar(cp), rangs.map((r) => r.join('')));
  }
  if (!glyphes.size) return null;
  if (!glyphes.has('space')) glyphes.set('space', Array(lh).fill('.'.repeat(Math.max(1, Math.round(lh / 3)))));
  const { cap, x } = mesurer(glyphes, base);
  let t = ecrire({ nom: nom || f.info.face || 'Imported', auteur, licence, ascent: base, descent: lh - base, cap, x, espacement: 0, glyphes, note });
  // crénage : seulement entre caractères importés
  const k = f.kernings.filter((a) => glyphes.has(nomCar(+a.first)) && glyphes.has(nomCar(+a.second)) && +a.amount).slice(0, 5000);
  if (k.length) t += '// Kerning from the BMFont file\n' + k.map((a) => `kern ${nomCar(+a.first)} ${nomCar(+a.second)} ${+a.amount}`).join('\n') + '\n';
  return t;
}
