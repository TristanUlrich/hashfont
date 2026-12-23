/* Le moteur commun aux directions : lire le format texte, le modifier sur place,
 * dessiner une phrase. Aucune dépendance. Le texte reste la source : modifier un
 * pixel remplace un caractère dans la bonne ligne, les commentaires et l'ordre
 * du fichier ne bougent pas. */

const RANGEE = /^[#.]+$/;

/* Un commentaire // commence en début de ligne, ou après un espace. Parcours linéaire : une
 * expression régulière ici repartait de chaque espace et gelait sur une longue ligne. */
export function sansCommentaire(b) {
  let j = b.indexOf('//');
  if (j < 0) return b;
  if (!b.slice(0, j).trim()) return '';
  while (j >= 0) { if (j > 0 && (b[j - 1] === ' ' || b[j - 1] === '\t')) return b.slice(0, j); j = b.indexOf('//', j + 1); }
  return b;
}
export function lire(texte) {
  const lignes = texte.split('\n');
  const meta = {};
  const glyphes = new Map();     // nom -> { debut, rangs: [indices de lignes] }
  const composes = new Map();    // nom -> [{ nom, dx, dy }]
  const crenages = new Map();    // 'A B' -> n, groupes dépliés : ce que le rendu et l'export appliquent
  const groupes = new Map();     // 'round' -> { membres: ['o', 'c'], ligne }
  const kerns = [];              // les lignes kern telles qu'écrites : { a, b, v, ligne }
  const erreurs = [];
  let courant = null;
  lignes.forEach((brute, i) => {
    // une ligne démesurée (plus de 2000 caractères) n'est pas une police : ignorée, sans la parcourir
    if (brute.length > 2000) { erreurs.push({ ligne: i + 1, message: 'Line too long (over 2000 characters), ignored.' }); courant = null; return; }
    const l = sansCommentaire(brute).trimEnd();
    if (!l.trim()) { courant = null; return; }
    if (courant && RANGEE.test(l.trim())) { courant.rangs.push(i); return; }
    // une rangée avec une faute de frappe (« ...X. ») reste dans sa lettre : une seule erreur, pas une par rangée qui suit (retour de Jens)
    const fr = l.trim();
    if (courant && /^\S+$/.test(fr) && /[#.]/.test(fr) && !/[:=@]/.test(fr) && (!courant.rangs.length || lignes[courant.rangs[0]].trim().length === fr.length)) {
      erreurs.push({ ligne: i + 1, texte: brute, glyphe: courant.nom, message: `${courant.nom}, row ${courant.rangs.length + 1}: "${fr.slice(0, 80)}" has a character other than # and . (it counts as empty).` });
      courant.rangs.push(i); return;
    }
    const t = l.trim();
    const entete = t.match(/^(.+):$/);
    if (entete && !RANGEE.test(t)) {
      const n = entete[1].trimEnd(); // « 1 : » se lit comme « 1: »
      if (glyphes.has(n)) erreurs.push({ ligne: i + 1, texte: n, glyphe: n, code: 'duplicate', message: `${n} is drawn twice: here and on line ${glyphes.get(n).debut + 1}. Keep one; the later one is used.` });
      courant = { nom: n, debut: i, rangs: [] };
      glyphes.set(n, courant);
      return;
    }
    courant = null;
    // un groupe de crénage : @round = o c e d q (des noms séparés par des espaces, sans +)
    const grp = t.match(/^@([\p{L}\p{N}_-]+)\s*=\s*([^+]*)$/u);
    if (grp) { groupes.set(grp[1], { membres: grp[2].split(/\s+/).filter(Boolean), ligne: i }); return; }
    const comp = t.match(/^(\S+)\s*=\s*(.+)$/);
    if (comp) {
      const parts = comp[2].split('+').map((p) => {
        const m = p.trim().split(/\s+/);
        const c = { nom: m[0], dx: 0, dy: 0 };
        for (let k = 1; k + 1 < m.length; k += 2) {
          const n = +m[k + 1];
          if (m[k] === 'up') { c.dy -= n; c.v = true; } else if (m[k] === 'down') { c.dy += n; c.v = true; }
          else if (m[k] === 'left') c.dx -= n; else if (m[k] === 'right') c.dx += n;
        }
        return c;
      });
      composes.set(comp[1], parts);
      return;
    }
    const kern = t.match(/^kern\s+(\S+)\s+(\S+)\s+(-?\d+)$/);
    if (kern) { kerns.push({ a: kern[1], b: kern[2], v: +kern[3], ligne: i }); return; }
    const kv = t.match(/^([a-z-]+)\s+(.+)$/);
    if (kv) {
      const n = /^-?\d+$/.test(kv[2]) ? +kv[2] : NaN;
      // the size keys must be whole numbers between 0 and 1000: anything else is reported and ignored
      if (NOMBRES.has(kv[1])) { if (n >= 0 && n <= 1000) meta[kv[1]] = n; else erreurs.push({ ligne: i + 1, texte: brute, message: `${kv[1]} must be a whole number of pixels.` }); return; }
      meta[kv[1]] = Number.isNaN(n) ? kv[2] : n; return;
    }
    erreurs.push({ ligne: i + 1, texte: brute });
  });
  for (const g of glyphes.values()) {
    const ws = new Set(g.rangs.map((r) => lignes[r].trim().length));
    if (ws.size > 1) erreurs.push({ ligne: g.debut + 1, texte: g.nom, glyphe: g.nom, code: 'width', message: `The rows of ${g.nom} have different lengths: every row of a glyph must be as wide as the others.` });
  }
  // les paires de groupes d'abord, dans l'ordre du fichier ; une paire écrite lettre à lettre l'emporte
  const membres = (n, k) => {
    if (!/^@./.test(n)) return [n];
    const g = groupes.get(n.slice(1));
    if (!g) { erreurs.push({ ligne: k.ligne + 1, texte: lignes[k.ligne], code: 'kern-group', message: `The kerning group ${n} is not defined: add a line like "${n} = o c e".` }); return []; }
    return g.membres;
  };
  const deGroupe = new Map();
  for (const k of kerns) if (/^@./.test(k.a) || /^@./.test(k.b)) for (const x of membres(k.a, k)) for (const y of membres(k.b, k)) deGroupe.set(x + ' ' + y, k.v);
  for (const [c, v] of deGroupe) crenages.set(c, v);
  for (const k of kerns) if (!/^@./.test(k.a) && !/^@./.test(k.b)) crenages.set(k.a + ' ' + k.b, k.v);
  for (const [c, v] of crenages) if (!v) crenages.delete(c);
  return { lignes, meta, glyphes, composes, crenages, groupes, kerns, deGroupe, erreurs };
}

export const nomDe = (ch) => (ch === ' ' ? 'space' : ch === ' ' ? 'space' : ch);

/** Hauteur d'une marque posée. Sans « up » ni « down » écrit, une marque dessinée au-dessus du x monte
 * juste assez pour garder au-dessus de la lettre l'écart dessiné au-dessus du x (une rangée au plus) :
 * « É = E + acute » suffit. `lettre` : la lettre telle que composée jusque-là (accents empilés compris). */
export function poseY(p, lettre, m, s) {
  const xh = p.meta['x-height'];
  if (s.v || !xh) return s.dy;
  const encre = (r) => (typeof r === 'string' ? r : r.join('')).includes('#');
  const haut = lettre.findIndex(encre);
  let bas = -1; m.forEach((r, y) => { if (encre(r)) bas = y; });
  const x = (p.meta.ascent || 9) - xh;
  if (bas < 0 || haut < 0 || bas >= x) return s.dy;
  return s.dy - Math.max(0, bas - (haut - 1 - Math.min(1, x - 1 - bas)));
}

/** La grille d'un glyphe, composés résolus : tableau de chaînes '#.' */
export function grille(p, nom, prof = 0) {
  const g = p.glyphes.get(nom);
  if (g) return g.rangs.length ? g.rangs.map((r) => p.lignes[r].trim()) : null; // un glyphe sans rangée : comme absent
  const c = p.composes.get(nom);
  if (!c || prof > 3) return null;
  const base = grille(p, c[0].nom, prof + 1);
  if (!base) return null;
  const w = base[0].length;
  const out = base.map((r) => [...r]);
  for (const s of c.slice(1)) {
    const m = grille(p, s.nom, prof + 1);
    if (!m) continue;
    const mw = m[0].length;
    const ox = Math.round((w - mw) / 2) + s.dx, dy = poseY(p, out, m, s);
    m.forEach((r, y) => [...r].forEach((ch, x) => {
      const yy = y + dy, xx = x + ox;
      if (ch === '#' && out[yy] && xx >= 0 && xx < w) out[yy][xx] = '#';
    }));
  }
  return out.map((r) => r.join(''));
}

const NOMBRES = new Set(['ascent', 'descent', 'cap-height', 'x-height', 'spacing', 'fixed-width']);
export function hauteur(p) { return (p.meta.ascent || 9) + (p.meta.descent ?? 2); }

/** Une case vide (le carré creux des vieux écrans), pour une lettre absente. */
function absent(p) {
  const h = hauteur(p), a = p.meta.ascent || 9, c = p.meta['cap-height'] || 7;
  return Array.from({ length: h }, (_, y) => {
    if (y < a - c + 2 || y >= a) return '....';
    if (y === a - c + 2 || y === a - 1) return '####';
    return '#..#';
  });
}

/** Mise en page d'une ligne : [{ nom, x, rangs, absent }] en pixels de police. */
export function poser(p, texte) {
  const esp = p.meta.spacing ?? 1;
  const out = [];
  let x = 0, prec = null;
  for (const ch of texte) {
    const nom = nomDe(ch);
    let rangs = grille(p, nom);
    const manque = !rangs;
    if (manque) rangs = absent(p);
    if (prec) x += p.crenages.get(prec + ' ' + nom) || 0;
    out.push({ nom, x, rangs, absent: manque });
    x += rangs[0].length + esp;
    prec = nom;
  }
  return { cases: out, largeur: Math.max(0, x - esp) };
}

/** Dessiner une ligne. `pixel(ctx, x, y, taille, absent)` dessine un pixel allumé. */
export function ecrire(ctx, p, texte, x0, y0, t, pixel) {
  const { cases } = poser(p, texte);
  for (const c of cases) c.rangs.forEach((r, y) => {
    for (let x = 0; x < r.length; x++) if (r[x] === '#') pixel(ctx, x0 + (c.x + x) * t, y0 + y * t, t, c.absent);
  });
}

/** Modifier un pixel dans le texte source. Renvoie le nouveau texte. */
export function basculer(p, nom, x, y, valeur) {
  const g = p.glyphes.get(nom);
  if (!g || !g.rangs[y]) return null;
  const i = g.rangs[y];
  const brute = p.lignes[i];
  const debut = brute.length - brute.trimStart().length;
  const r = [...brute];
  const ancien = r[debut + x];
  if (ancien === undefined) return null;
  const nv = valeur ?? (ancien === '#' ? '.' : '#');
  if (nv === ancien) return null;
  r[debut + x] = nv;
  p.lignes[i] = r.join('');
  return p.lignes.join('\n');
}

/** Ajouter ou retirer une colonne à droite d'un glyphe. */
export function largeurGlyphe(p, nom, delta) {
  const g = p.glyphes.get(nom);
  if (!g) return null;
  for (const i of g.rangs) {
    const l = p.lignes[i];
    p.lignes[i] = delta > 0 ? l + '.'.repeat(delta) : l.slice(0, Math.max(1, l.length + delta));
  }
  return p.lignes.join('\n');
}

/** Le bloc de texte d'un glyphe (en-tête compris) et ses numéros de lignes. */
export function bloc(p, nom) {
  const g = p.glyphes.get(nom);
  if (!g) return null;
  const fin = g.rangs.length ? g.rangs[g.rangs.length - 1] : g.debut;
  return { debut: g.debut, fin, texte: p.lignes.slice(g.debut, fin + 1).join('\n') };
}

/** Dessiner sur une grille (canvas) au doigt ou à la souris : un appui choisit
 * d'allumer ou d'éteindre selon le pixel touché, le glissé continue pareil. */
export function grilleTactile(el, { case: taille, rangs, changer, fin }) {
  let peint = null, vu = new Set();
  const pos = (e) => {
    const r = el.getBoundingClientRect();
    const t = taille();
    return [Math.floor((e.clientX - r.left) / t), Math.floor((e.clientY - r.top) / t)];
  };
  el.style.touchAction = 'none';
  el.addEventListener('pointerdown', (e) => {
    const [x, y] = pos(e);
    const r = rangs();
    if (!r[y] || r[y][x] === undefined) return;
    el.setPointerCapture(e.pointerId);
    peint = r[y][x] === '#' ? '.' : '#';
    vu = new Set([x + ',' + y]);
    changer(x, y, peint);
  });
  el.addEventListener('pointermove', (e) => {
    if (!peint) return;
    const [x, y] = pos(e);
    const r = rangs();
    if (!r[y] || r[y][x] === undefined || vu.has(x + ',' + y)) return;
    vu.add(x + ',' + y);
    changer(x, y, peint);
  });
  const stop = () => { if (peint) { peint = null; fin && fin(); } };
  el.addEventListener('pointerup', stop);
  el.addEventListener('pointercancel', stop);
}

/** Historique simple : annuler, rétablir. */
export function historique(initial) {
  const pile = [initial];
  let i = 0;
  return {
    pousser(t) { if (t === pile[i]) return; pile.splice(i + 1); pile.push(t); i = pile.length - 1; if (pile.length > 200) { pile.shift(); i--; } },
    annuler() { if (i > 0) i--; return pile[i]; },
    retablir() { if (i < pile.length - 1) i++; return pile[i]; },
    get actuel() { return pile[i]; },
    get peutAnnuler() { return i > 0; },
    get peutRetablir() { return i < pile.length - 1; },
  };
}

/** Charger l'exemple. */
export async function charger(url = '../fonts/carreau.txt') {
  return (await fetch(url)).text();
}

/** Ordre d'affichage des glyphes : ceux qu'on dessine, puis les composés. */
export function liste(p) {
  return [...p.glyphes.keys()];
}

/** Télécharger un texte. */
export function telecharger(nom, texte, type = 'text/plain') {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([texte], { type }));
  a.download = nom;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/** Écran haute densité : canvas net. */
export function net(canvas, w, h) {
  const d = window.devicePixelRatio || 1;
  canvas.width = Math.round(w * d);
  canvas.height = Math.round(h * d);
  canvas.style.width = w + 'px';
  canvas.style.height = h + 'px';
  const ctx = canvas.getContext('2d');
  ctx.setTransform(d, 0, 0, d, 0, 0);
  return ctx;
}

/** Couper une phrase en lignes qui tiennent dans `max` pixels de police. */
export function couper(p, texte, max) {
  const lignes = [];
  for (const para of texte.split('\n')) {
    let cur = '';
    for (const m of para.split(/ +/)) {
      const essai = cur ? cur + ' ' + m : m;
      if (!cur || poser(p, essai).largeur <= max) cur = essai;
      else { lignes.push(cur); cur = m; }
    }
    lignes.push(cur);
  }
  return lignes;
}

/** Dessiner un paragraphe à la plus grande taille entière qui tienne en `maxLignes`. */
export function paragraphe(canvas, p, texte, largeurPx, { min = 2, max = 8, maxLignes = 3, interligne = 2, pixel, couleur } = {}) {
  const H = hauteur(p);
  let t = max, lignes;
  for (; t > min; t--) { lignes = couper(p, texte, Math.floor(largeurPx / t)); if (lignes.length <= maxLignes) break; }
  lignes = couper(p, texte, Math.floor(largeurPx / t));
  const ctx = net(canvas, largeurPx, lignes.length * (H + interligne) * t - interligne * t);
  if (couleur) ctx.fillStyle = couleur;
  const pose = [];
  lignes.forEach((l, i) => {
    ecrire(ctx, p, l, 0, i * (H + interligne) * t, t, pixel || ((c, x, y, s) => c.fillRect(x, y, s, s)));
    pose.push({ texte: l, y: i * (H + interligne) * t });
  });
  return { t, lignes: pose, ctx, H, interligne };
}

/** Remplacer toutes les rangées d'un glyphe (la largeur peut changer). */
export function remplacer(p, nom, rangs) {
  const g = p.glyphes.get(nom);
  if (!g || rangs.length !== g.rangs.length) return null;
  g.rangs.forEach((i, k) => {
    const brute = p.lignes[i];
    const retrait = brute.slice(0, brute.length - brute.trimStart().length);
    p.lignes[i] = retrait + rangs[k];
  });
  return p.lignes.join('\n');
}

/** Les jeux de caractères pour la couverture par langue. Règle : part des caractères
 * du jeu qui existent dans la police (dessinés ou composés). */
export const JEUX = {
  'Basic Latin': [...' !"#$%&\'()*+,-./0123456789:;<=>?@ABCDEFGHIJKLMNOPQRSTUVWXYZ[\\]^_`abcdefghijklmnopqrstuvwxyz{|}~'],
  French: [...'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZàâæçéèêëîïôœùûüÿÀÂÆÇÉÈÊËÎÏÔŒÙÛÜŸ«»’€'],
  German: [...'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZäöüÄÖÜß„“'],
  Spanish: [...'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZáéíóúñüÁÉÍÓÚÑÜ¿¡'],
  Portuguese: [...'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZáâãàçéêíóôõúÁÂÃÀÇÉÊÍÓÔÕÚ'],
};
// d'autres langues, pour le contrôle et les agents (le panneau de l'éditeur garde les cinq premières)
const viet = (() => { const b = 'aăâeêioôơuưy', t = ['', '\u0300', '\u0309', '\u0303', '\u0301', '\u0323']; const s = [...b].flatMap((c) => t.map((x) => (c + x).normalize('NFC'))); return [...s, ...s.map((c) => c.toUpperCase()), 'đ', 'Đ']; })();
const AZ = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';
export const JEUX_PLUS = {
  ...JEUX,
  Polish: [...AZ + 'ąćęłńóśźżĄĆĘŁŃÓŚŹŻ'],
  Czech: [...AZ + 'áčďéěíňóřšťúůýžÁČĎÉĚÍŇÓŘŠŤÚŮÝŽ'],
  Turkish: [...AZ + 'çğıöşüÇĞİÖŞÜ'],
  Vietnamese: [...new Set([...AZ, ...viet])],
  Greek: [...'αβγδεζηθικλμνξοπρστυφχψωςάέήίόύώΑΒΓΔΕΖΗΘΙΚΛΜΝΞΟΠΡΣΤΥΦΧΨΩ'],
  Russian: [...'абвгдеёжзийклмнопрстуфхцчшщъыьэюяАБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯ'],
};
export function couverture(p, jeux = JEUX) {
  // un glyphe déclaré mais vide ne compte pas, sauf pour les espaces (qui sont vides par nature)
  const encre = (g) => g.rangs.some((r) => p.lignes[r].includes('#'));
  const a = (ch) => { const g = p.glyphes.get(nomDe(ch)); return (g && (encre(g) || /\s/u.test(ch))) || p.composes.has(ch); };
  return Object.entries(jeux).map(([nom, cs]) => {
    const manque = cs.filter((c) => !a(c));
    return { nom, total: cs.length, ok: cs.length - manque.length, manque };
  });
}

/** Ajouter un glyphe (vide ou dessiné) après le dernier glyphe dessiné. */
export function ajouterGlyphe(p, nom, rangs) {
  if (p.glyphes.has(nom) || p.composes.has(nom)) return null;
  const H = hauteur(p);
  const r = rangs || Array.from({ length: H }, () => '.'.repeat(Math.max(2, Math.round((p.meta['x-height'] || 5) * 0.8))));
  let fin = 0;
  for (const g of p.glyphes.values()) fin = Math.max(fin, g.rangs.length ? g.rangs.at(-1) : g.debut);
  const lignes = [...p.lignes];
  lignes.splice(fin + 1, 0, '', `${nom}:`, ...r);
  return lignes.join('\n');
}
/** Fusionner : ajouter à `p` les glyphes de `q` qui lui manquent, sans jamais remplacer un glyphe
 * existant. Les compositions venues de `q` emportent les pièces qui leur manquent, et les paires de
 * crénage dont les deux lettres sont nouvelles suivent. Une note dit d'où vient le bloc ajouté, avec
 * l'auteur et la licence de `q`. Renvoie { texte, ajoutes, erreur }. */
export function fusionner(p, q, nomQ = 'another font') {
  if (hauteur(p) !== hauteur(q) || (p.meta.ascent || 9) !== (q.meta.ascent || 9)) {
    return { erreur: `${nomQ} is ${hauteur(q)} px tall with ${q.meta.ascent || 9} above the baseline; this font is ${hauteur(p)} px with ${p.meta.ascent || 9}. Fonts merge only at the same height and baseline.` };
  }
  const a = (n) => p.glyphes.has(n) || p.composes.has(n);
  const dessin = new Set([...q.glyphes.keys()].filter((n) => !a(n)));
  const composes = [...q.composes.keys()].filter((n) => !a(n) && !dessin.has(n));
  // une composition nouvelle a besoin de ses pièces : celles qui manquent à p viennent de q
  for (const n of composes) for (const s of q.composes.get(n)) if (!a(s.nom) && q.glyphes.has(s.nom)) dessin.add(s.nom);
  const ajoutes = [...dessin, ...composes];
  if (!ajoutes.length) return { texte: null, ajoutes };
  const bloc = (n) => { const g = q.glyphes.get(n); return q.lignes.slice(g.debut, (g.rangs.at(-1) ?? g.debut) + 1); };
  const ligneCompo = (n) => q.lignes.find((l) => sansCommentaire(l).trim().startsWith(n + ' =')) || '';
  const neuf = new Set(ajoutes);
  const kerns = [...q.crenages].filter(([k]) => k.split(' ').every((n) => neuf.has(n)) && !p.crenages.has(k)).map(([k, v]) => `kern ${k} ${v}`);
  const qui = [q.meta.name || nomQ, q.meta.author && 'by ' + q.meta.author].filter(Boolean).join(' ');
  const lignes = [...p.lignes];
  while (lignes.length && !lignes.at(-1).trim()) lignes.pop();
  lignes.push('', `// Merged from ${qui}${q.meta.license ? ', license ' + q.meta.license : ''}. The glyphs below come from it.`);
  for (const n of [...q.glyphes.keys()].filter((n) => dessin.has(n))) lignes.push('', ...bloc(n));
  if (composes.length) lignes.push('', ...composes.map(ligneCompo).filter(Boolean));
  if (kerns.length) lignes.push('', ...kerns);
  lignes.push('');
  return { texte: lignes.join('\n'), ajoutes };
}

/** Supprimer un glyphe (son bloc et la ligne vide qui suit). */
export function supprimerGlyphe(p, nom) {
  const g = p.glyphes.get(nom);
  const lignes = [...p.lignes];
  if (g) {
    let fin = g.rangs.length ? g.rangs.at(-1) : g.debut;
    if (lignes[fin + 1] !== undefined && !lignes[fin + 1].trim()) fin++;
    lignes.splice(g.debut, fin - g.debut + 1);
    return sortirDesGroupes(lignes, nom);
  }
  if (p.composes.has(nom)) return sortirDesGroupes(lignes.filter((l) => !l.trim().startsWith(nom + ' =')), nom);
  return null;
}
/** Le groupe de crénage d'un glyphe (son nom sans @), ou null. */
export function groupeDe(p, nom) {
  for (const [g, { membres }] of p.groupes || []) if (membres.includes(nom)) return g;
  return null;
}
/** « nom crène comme modele » : nom rejoint le groupe de modele, créé au besoin, et quitte son ancien groupe. */
export function rejoindreGroupe(p, nom, modele) {
  if (nom === modele) return null;
  let lignes = sortirDesGroupes(p.lignes, nom).split('\n');
  const q = lire(lignes.join('\n'));
  const g = groupeDe(q, modele);
  if (g) {
    const { ligne, membres } = q.groupes.get(g);
    lignes[ligne] = lignes[ligne].replace(/^(\s*@[\p{L}\p{N}_-]+\s*=\s*)[^/]*?(\s*(\/\/.*)?)$/u, (_, d, f) => `${d}${[...membres, nom].join(' ')}${f}`);
    return sansDoublons(lignes, nom);
  }
  // un nouveau groupe porte le nom de son modèle quand c'est possible (@o), sinon un numéro
  let n = /^[\p{L}\p{N}_-]+$/u.test(modele) ? modele : 'group';
  for (let k = 2; q.groupes.has(n); k++) n = (/^[\p{L}\p{N}_-]+$/u.test(modele) ? modele : 'group') + '-' + k;
  const neuve = `@${n} = ${modele} ${nom}`;
  // « crène comme o » : les paires que o avait déjà passent au groupe, et valent pour la nouvelle lettre
  for (const k of q.kerns) if (k.a === modele || k.b === modele) lignes[k.ligne] = lignes[k.ligne].replace(/^(\s*kern\s+)(\S+)(\s+)(\S+)/, (_, d, x, e, y) => d + (x === modele ? '@' + n : x) + e + (y === modele ? '@' + n : y));
  const avant = q.kerns.length ? Math.min(...q.kerns.map((k) => k.ligne)) : -1;
  if (avant >= 0) lignes.splice(avant, 0, neuve);
  else { while (lignes.length && !lignes.at(-1).trim()) lignes.pop(); lignes.push('', neuve, ''); }
  return sansDoublons(lignes, nom);
}
// les paires de la lettre qui donnent déjà la valeur de son groupe ne sont plus des exceptions : elles partent
function sansDoublons(lignes, nom) {
  const q = lire(lignes.join('\n'));
  const ote = new Set(q.kerns.filter((k) => (k.a === nom || k.b === nom) && !k.a.startsWith('@') && !k.b.startsWith('@') && q.deGroupe.get(k.a + ' ' + k.b) === k.v).map((k) => k.ligne));
  return q.lignes.filter((_, i) => !ote.has(i)).join('\n');
}
/** Sortir un glyphe de son groupe ; un groupe qui reste vide part avec ses paires. */
export function quitterGroupe(p, nom) {
  const g = groupeDe(p, nom); if (!g) return null;
  const q = lire(sortirDesGroupes(p.lignes, nom)), reste = q.groupes.get(g).membres;
  if (reste.length > 1) return q.lignes.join('\n');
  // un groupe d'une seule lettre n'en est plus un : ses paires passent à cette lettre, ou partent s'il est vide
  const regles = q.kerns.filter((k) => k.a === '@' + g || k.b === '@' + g);
  const L = q.lignes.map((l, i) => {
    const k = regles.find((r) => r.ligne === i);
    if (!k || !reste.length) return l;
    return l.replace(/^(\s*kern\s+)(\S+)(\s+)(\S+)/, (_, d, a, e, b) => d + (a === '@' + g ? reste[0] : a) + e + (b === '@' + g ? reste[0] : b));
  });
  // une paire déjà écrite lettre à lettre était l'exception : elle reste, la règle du groupe part
  const ecrites = new Set(q.kerns.filter((k) => !regles.includes(k)).map((k) => k.a + ' ' + k.b));
  const doublon = (k) => ecrites.has((k.a === '@' + g ? reste[0] : k.a) + ' ' + (k.b === '@' + g ? reste[0] : k.b));
  const ote = new Set([q.groupes.get(g).ligne, ...regles.filter((k) => !reste.length || doublon(k)).map((k) => k.ligne)]);
  return L.filter((_, i) => !ote.has(i)).join('\n');
}
// un glyphe supprimé quitte les groupes de crénage où il était
function sortirDesGroupes(lignes, nom) {
  return lignes.map((l) => {
    const m = sansCommentaire(l).match(/^(\s*@[\p{L}\p{N}_-]+\s*=\s*)([^+]*?)(\s*)$/u);
    if (!m || !m[2].split(/\s+/).includes(nom)) return l;
    return m[1] + m[2].split(/\s+/).filter((x) => x !== nom).join(' ') + l.slice(m[0].length - m[3].length);
  }).join('\n');
}
/** Renommer : l'en-tête, et toutes les compositions et paires qui s'en servent. */
export function renommerGlyphe(p, ancien, nouveau) {
  if (!nouveau || p.glyphes.has(nouveau) || p.composes.has(nouveau)) return null;
  const g = p.glyphes.get(ancien);
  const echap = ancien.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const mot = new RegExp(`(^|\\s)${echap}(?=\\s|$)`, 'g');
  return p.lignes.map((l, i) => {
    if (g && i === g.debut) return l.replace(ancien + ':', nouveau + ':');
    const t = l.trim();
    if (/^kern\s/.test(t) || /^\S+\s*=/.test(t)) return l.replace(mot, (m, a) => a + nouveau);
    return l;
  }).join('\n');
}

/** Régler l'écart d'une paire (crénage) : la ligne `kern a b n` est réécrite en gardant sa note,
 * retirée si l'écart revient à 0, sinon ajoutée après les autres paires (à la fin s'il n'y en a pas). */
export function reglerCrenage(p, a, b, valeur) {
  const lignes = [...p.lignes];
  const base = p.deGroupe?.get(a + ' ' + b) || 0; // ce que donnent les groupes : la ligne de la paire n'est qu'une exception
  const i = lignes.findIndex((l) => { const m = sansCommentaire(l).trim().match(/^kern\s+(\S+)\s+(\S+)\s+-?\d+$/); return m && m[1] === a && m[2] === b; });
  if (i >= 0) {
    if (valeur !== base) lignes[i] = lignes[i].replace(/^(\s*kern\s+\S+\s+\S+\s+)-?\d+/, `$1${valeur}`); else lignes.splice(i, 1);
    return lignes.join('\n');
  }
  if (valeur === base) return null;
  let apres = -1;
  lignes.forEach((l, k) => { if (/^kern\s/.test(sansCommentaire(l).trim())) apres = k; });
  if (apres >= 0) lignes.splice(apres + 1, 0, `kern ${a} ${b} ${valeur}`);
  else { while (lignes.length && !lignes.at(-1).trim()) lignes.pop(); lignes.push('', `kern ${a} ${b} ${valeur}`, ''); }
  return lignes.join('\n');
}

/** Changer un réglage de la police (name, author, license, version, spacing…) :
 * la ligne existante est réécrite en gardant sa note, sinon elle est ajoutée après les autres. */
export function reglerMeta(p, cle, valeur) {
  const lignes = [...p.lignes];
  const re = new RegExp(`^(\\s*)${cle.replace(/[-]/g, '\\-')}(\\s+)([^/]*?)(\\s*//.*)?$`);
  const i = lignes.findIndex((l) => re.test(l));
  if (i >= 0) {
    lignes[i] = lignes[i].replace(re, (_, a, esp, __, note) => `${a}${cle}${esp}${valeur}${note || ''}`);
  } else {
    let apres = -1;
    lignes.forEach((l, k) => { if (/^[a-z-]+\s+\S/.test(l.trim()) && !/^kern\s/.test(l.trim()) && !l.includes('=') && k < (p.glyphes.values().next().value?.debut ?? 1e9)) apres = k; });
    lignes.splice(apres + 1, 0, `${cle.padEnd(11)} ${valeur}`);
  }
  return lignes.join('\n');
}
