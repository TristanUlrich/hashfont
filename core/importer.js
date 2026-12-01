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
    nom: props.FAMILY_NAME || 'Imported', auteur: auteur || props.FOUNDRY || '', licence: licence || '',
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
    nom: props.family || props.name || 'Imported', auteur: auteur || props.author || props.foundry || '', licence: licence || '',
    ascent, descent, cap: +(props['cap-height'] || m.cap || 0), x: +(props['x-height'] || m.x || 0), espacement: +(props['right-bearing'] || 0), glyphes,
    note: 'imported from YAFF',
  });
}

export function importer(nomFichier, texte, opts) {
  if (/\.bdf$/i.test(nomFichier) || /^STARTFONT/m.test(texte)) return depuisBDF(texte, opts);
  if (/\.yaff$/i.test(nomFichier) || /^yaff:/m.test(texte)) return depuisYAFF(texte, opts);
  return null;
}
