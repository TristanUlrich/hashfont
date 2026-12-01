/* L'atelier : la feuille de calcul pour dessiner, le diff pour relire, le spécimen
 * pour voir, l'export pour emporter. Tout part du texte source et y revient. */
import { lire, grille, basculer, largeurGlyphe, remplacer, ajouterGlyphe, supprimerGlyphe, renommerGlyphe, reglerMeta, historique, telecharger, net, poser, ecrire, couper, hauteur, couverture } from '../core/format.js';
import { exporter } from '../core/export.js';
import { bdf, yaff, planche, css as cssFont } from '../core/formats.js';
import { PRESETS as PRESETS_POLICE, vierge, doubler } from '../core/creer.js';
import { PRESETS as ESSAIS, texteEssai } from './textes.js';
import { controler } from '../core/controle.js';
import { Feuille } from './feuille.js';
let memoCtrl = null;
const controlerMemo = () => { if (!memoCtrl || memoCtrl.t !== texte) memoCtrl = { t: texte, r: controler(p) }; return memoCtrl.r; };

const $ = (id) => document.getElementById(id);
const v = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const COL = (k) => { let s = ''; k++; while (k) { s = String.fromCharCode(65 + ((k - 1) % 26)) + s; k = Math.floor((k - 1) / 26); } return s; };
const ESC = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
const stock = { lire(k) { try { return localStorage.getItem('hashfont.' + k.replace(/^pp\./, '')); } catch { return null; } }, ecrire(k, x) { try { localStorage.setItem('hashfont.' + k.replace(/^pp\./, ''), x); } catch {} } };

/* Les icônes, dessinées en pixels comme le reste. */
const ICONES = {
  gauche: ['..#....', '.##....', '#######', '.##....', '..#....'],
  droite: ['....#..', '....##.', '#######', '....##.', '....#..'],
  haut: ['...#...', '..###..', '.#####.', '#..#..#', '...#...', '...#...', '...#...'],
  bas: ['...#...', '...#...', '...#...', '#..#..#', '.#####.', '..###..', '...#...'],
  plus: ['...#...', '...#...', '...#...', '#######', '...#...', '...#...', '...#...'],
  moins: ['.......', '.......', '.......', '#######'],
  annuler: ['..#....', '.##....', '######.', '.##...#', '..#...#', '......#', '.#####.'],
  retablir: ['....#..', '....##.', '.######', '#...##.', '#...#..', '#......', '.#####.'],
  aide: ['.#####.', '##...##', '.....##', '...###.', '...##..', '.......', '...##..'],
  ouvrir: ['###....', '#..####', '#.....#', '#######', '#.....#', '#.....#', '#######'],
  crayon: ['.......#.', '......###', '.....###.', '....###..', '...###...', '..###....', '.###.....', '.##......', '#........'],
  gomme: ['.....#...', '....###..', '...#####.', '..#.#####', '.#...###.', '#.....#..', '.#...#...', '..###....', '.........'],
  ligne: ['........#', '.......#.', '......#..', '.....#...', '....#....', '...#.....', '..#......', '.#.......', '#........'],
  cadre: ['#########', '#.......#', '#.......#', '#.......#', '#.......#', '#.......#', '#.......#', '#.......#', '#########'],
  seau: ['....#....', '....#....', '...###...', '...###...', '..#####..', '.#######.', '.#######.', '..#####..', '...###...'],
  marque: ['.#.#.', '#####', '.#.#.', '#####', '.#.#.'],
  menu: ['.........', '#########', '.........', '.........', '#########', '.........', '.........', '#########', '.........'],
  symetrie: ['....#....', '#...#...#', '##..#..##', '###.#.###', '####.####', '###.#.###', '##..#..##', '#...#...#', '....#....'],
  fermer: ['#.......#', '.#.....#.', '..#...#..', '...#.#...', '....#....', '...#.#...', '..#...#..', '.#.....#.', '#.......#'],
};
/* Les icônes en traits : une seule épaisseur, mêmes arrondis, grille de 24. */
const TRAITS = {
  crayon: '<path d="M4 20l1.2-4.4L15.6 5.2a2.1 2.1 0 0 1 3 0l.2.2a2.1 2.1 0 0 1 0 3L8.4 18.8z"/><path d="M13.8 7l3.2 3.2"/>',
  gomme: '<path d="M20 20H9.4l-4.8-4.9a1.6 1.6 0 0 1 0-2.3l8.5-8.5a1.6 1.6 0 0 1 2.3 0l4.4 4.4a1.6 1.6 0 0 1 0 2.3L11.7 19"/><path d="M17.6 13.2l-6.6-6.6"/>',
  ligne: '<path d="M6 18L18 6"/><circle cx="5.5" cy="18.5" r="1.7" fill="currentColor" stroke="none"/><circle cx="18.5" cy="5.5" r="1.7" fill="currentColor" stroke="none"/>',
  cadre: '<rect x="4.5" y="4.5" width="15" height="15" rx="1.5"/>',
  seau: '<path d="M4.4 12.2l7.3-7.3 7 7-6.9 6.9a1.6 1.6 0 0 1-2.3 0l-5.1-5.1a1.6 1.6 0 0 1 0-2.3z"/><path d="M5 11.6h13.4"/><path d="M8.6 7.9L6.2 5.5"/><path d="M20.3 15.2s1.6 1.9 1.6 3a1.6 1.6 0 0 1-3.2 0c0-1.1 1.6-3 1.6-3z" fill="currentColor" stroke="none"/>',
  symetrie: '<path d="M12 3.5v17" stroke-dasharray="2 2.5"/><path d="M8.5 7.5L4 16.5h4.5z"/><path d="M15.5 7.5l4.5 9h-4.5z"/>',
  selection: '<path d="M4.5 8V5.5a1 1 0 0 1 1-1H8M11 4.5h2M16 4.5h2.5a1 1 0 0 1 1 1V8M19.5 11v2M19.5 16v2.5a1 1 0 0 1-1 1H16M13 19.5h-2M8 19.5H5.5a1 1 0 0 1-1-1V16M4.5 13v-2"/>',
  annuler: '<path d="M9 14L4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
  retablir: '<path d="M15 14l5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/>',
  gauche: '<path d="M19 12H5"/><path d="M11 6l-6 6 6 6"/>',
  droite: '<path d="M5 12h14"/><path d="M13 6l6 6-6 6"/>',
  haut: '<path d="M12 19V5"/><path d="M6 11l6-6 6 6"/>',
  bas: '<path d="M12 5v14"/><path d="M6 13l6 6 6-6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  moins: '<path d="M5 12h14"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  fermer: '<path d="M6 6l12 12M18 6L6 18"/>',
  aide: '<circle cx="12" cy="12" r="8.5"/><path d="M9.6 9.5a2.5 2.5 0 1 1 3.4 2.3c-.6.3-1 .8-1 1.5v.5"/><circle cx="12" cy="16.8" r=".9" fill="currentColor" stroke="none"/>',
};
document.querySelectorAll('svg[data-ico]').forEach((s) => {
  const n = s.dataset.ico;
  if (TRAITS[n]) {
    s.setAttribute('viewBox', '0 0 24 24');
    s.setAttribute('fill', 'none'); s.setAttribute('stroke', 'currentColor'); s.setAttribute('stroke-width', '1.75');
    s.setAttribute('stroke-linecap', 'round'); s.setAttribute('stroke-linejoin', 'round');
    s.classList.add('trait');
    s.innerHTML = TRAITS[n];
    return;
  }
  const r = ICONES[n];
  const t = +s.getAttribute('viewBox').split(' ')[3];
  const y0 = Math.floor((t - r.length) / 2);
  s.innerHTML = r.flatMap((row, y) => [...row].map((c, x) => (c === '#' ? `<rect x="${x}" y="${y + y0}" width="1" height="1"/>` : ''))).join('');
});

/* L'état */
let texte, p, base, pb, hist, nom = 'a', outil = 'crayon', ici = [0, 0], vue = 'diff', onglet = 'glyphe', sectionLearn = 'glyph';
let symetrie = false, filtreCtrl = 'all';
let essai = { mode: 'auto', custom: 'Sphinx of black quartz, judge my vow.' }, zoom = 1, direct = false;
function texteCourant() {
  if (essai.mode === 'custom') return essai.custom || ' ';
  const a = (c) => p.glyphes.has(c === ' ' ? 'space' : c) || p.composes.has(c);
  return texteEssai(essai.mode, nom, a);
}
let FICHIER = 'carreau';

function changer(t, { garder = true, rendu = 'tout' } = {}) {
  texte = t; p = lire(t);
  if (garder) hist.pousser(t);
  stock.ecrire('pp.texte', t);
  ecrireDisque();
  rendre(rendu);
}

/* Ce qui a changé depuis la version enregistrée, glyphe par glyphe. */
let memoCh = null;
function changes() {
  if (memoCh && memoCh.t === texte && memoCh.b === base) return memoCh.r;
  const r = calculerChanges();
  memoCh = { t: texte, b: base, r };
  return r;
}
function calculerChanges() {
  const out = [];
  let tp = 0, tm = 0;
  for (const n of p.glyphes.keys()) {
    const a = pb.glyphes.has(n) ? grille(pb, n) : null, b = grille(p, n);
    if (a && a.join() === b.join()) continue;
    let plus = 0, moins = 0;
    const W = Math.max(b[0].length, a ? a[0].length : 0);
    for (let y = 0; y < b.length; y++) for (let x = 0; x < W; x++) {
      const A = a && a[y] && a[y][x] === '#', B = b[y][x] === '#';
      if (B && !A) plus++; if (A && !B) moins++;
    }
    out.push({ n, plus, moins, nouveau: !a });
    tp += plus; tm += moins;
  }
  return { liste: out, plus: tp, moins: tm };
}

/* ---------- La colonne des glyphes ---------- */
const GROUPES = [
  ['Uppercase', (n) => /^[A-Z]$/.test(n)],
  ['Lowercase', (n) => /^[a-zß]$/.test(n)],
  ['Figures', (n) => /^[0-9]$/.test(n)],
  ['Punctuation', (n) => [...n].length === 1 && !/^[A-Za-z0-9]$/.test(n) && !/\p{L}/u.test(n)],
  ['Letters with marks', (n) => [...n].length === 1 && /\p{L}/u.test(n) && !/^[A-Za-zß]$/.test(n)],
  ['Marks and parts', (n) => [...n].length > 1],
];
function tousLesNoms() { return [...p.glyphes.keys(), ...p.composes.keys()]; }
/* Dessiner des pixels de police sur un nombre entier de pixels d'écran. Sur un écran à
 * densité non entière (2,625 sur beaucoup d'Android), dessiner en points CSS fait tomber
 * certains pixels sur 2 pixels réels et d'autres sur 3 : écarts irréguliers et fines
 * lignes blanches dans les lettres. Ici chaque pixel de police vaut exactement pp pixels réels. */
function toile(cv, cols, rangs, t) {
  const d = window.devicePixelRatio || 1;
  const pp = Math.max(1, Math.round(t * d));
  cv.width = Math.max(1, cols * pp); cv.height = Math.max(1, rangs * pp);
  cv.style.width = cv.width / d + 'px'; cv.style.height = cv.height / d + 'px';
  const k = cv.getContext('2d');
  k.setTransform(1, 0, 0, 1, 0, 0);
  return { k, pp, d };
}
const colsPour = (wCss, t) => { const d = window.devicePixelRatio || 1; return Math.floor((wCss * d) / Math.max(1, Math.round(t * d))); };
function vignette(cv, n, actif, t = 2) {
  const r = grille(p, n);
  if (!r) return;
  const { k, pp } = toile(cv, r[0].length, r.length, t);
  k.fillStyle = actif ? v('--fond') : v('--encre');
  r.forEach((row, y) => [...row].forEach((c, x) => c === '#' && k.fillRect(x * pp, y * pp, pp, pp)));
}
let cleColonne = '';
function colonne(filtre = '') {
  const box = $('groupes');
  const cle = tousLesNoms().join('\u0001') + '|' + filtre;
  if (cle === cleColonne) { majColonne(); return; }
  cleColonne = cle;
  const ch = new Set(changes().liste.map((c) => c.n));
  const f = filtre.trim().toLowerCase();
  const tous = tousLesNoms().filter((n) => !f || n.toLowerCase().includes(f) || (n.codePointAt(0).toString(16) === f.replace(/^u\+/, '')));
  box.innerHTML = '';
  for (const [titre, test] of GROUPES) {
    const ns = tous.filter((n) => test(n) && n !== 'space').concat(titre === 'Punctuation' && tous.includes('space') ? ['space'] : []);
    if (!ns.length) continue;
    const g = document.createElement('section');
    g.className = 'groupe';
    g.innerHTML = `<h3>${titre} <span>${ns.length}</span></h3><div class="cases"></div>`;
    const cases = g.lastChild;
    for (const n of ns) {
      const b = document.createElement('button');
      b.className = 'case' + (p.composes.has(n) ? ' compose' : '') + (ch.has(n) ? ' change' : '');
      b.title = (n === 'space' ? 'Space' : n) + (p.composes.has(n) ? ' (composed)' : '');
      b.setAttribute('aria-label', b.title);
      b.toggleAttribute('aria-current', n === nom);
      b.dataset.n = n;
      b.append(document.createElement('canvas'));
      b.onclick = () => choisir(n);
      cases.append(b);
      vignette(b.firstChild, n, n === nom);
    }
    box.append(g);
  }
  // la couverture par langue, avec sa règle : caractères du jeu présents dans la police
  const cv = document.createElement('div');
  cv.className = 'couverture';
  cv.innerHTML = '<h3 style="margin:0;font-size:12px;font-weight:500;color:var(--gris)">Coverage</h3>' + couverture(p).map((c) =>
    `<div class="l" title="${c.manque.length ? 'Missing: ' + ESC(c.manque.join(' ')) : 'Complete'}"><b>${c.nom}</b><span>${c.ok}/${c.total}</span><div class="jauge"><i style="width:${(100 * c.ok) / c.total}%"></i></div></div>`).join('');
  box.append(cv);
}
let cleOnglets = '';
function onglets() {
  const box = $('tabsMobile');
  const cle = [...p.glyphes.keys()].join('\u0001');
  if (cle === cleOnglets && box.children.length) { const ch = new Set(changes().liste.map((c) => c.n)); for (const b of box.children) { const n = b.getAttribute('aria-label'); b.toggleAttribute('aria-current', n === nom); b.classList.toggle('change', ch.has(n)); } box.querySelector('[aria-current]')?.scrollIntoView({ inline: 'nearest', block: 'nearest' }); return; }
  cleOnglets = cle;
  const ch = new Set(changes().liste.map((c) => c.n));
  box.innerHTML = '';
  for (const n of [...p.glyphes.keys()].filter((n) => [...n].length === 1 || n === 'space')) {
    const b = document.createElement('button');
    b.textContent = n === 'space' ? '␣' : n;
    b.setAttribute('aria-label', n);
    b.toggleAttribute('aria-current', n === nom);
    if (ch.has(n)) b.classList.add('change');
    b.onclick = () => choisir(n);
    box.append(b);
  }
  box.querySelector('[aria-current]')?.scrollIntoView({ inline: 'center', block: 'nearest' });
}
function choisir(n) {
  selection = null;
  nom = n; ici = [Math.min(ici[0], (grille(p, n)?.[0].length || 1) - 1), ici[1]];
  rendre('tout');
}

/* Mise à jour légère de la colonne : la vignette de la lettre en cours, les points de
 * changement et la lettre active, sans tout redessiner. */
function majColonne() {
  const ch = new Set(changes().liste.map((c) => c.n));
  for (const b of $('groupes').querySelectorAll('.case')) {
    const n = b.dataset.n, actif = n === nom;
    const etaitActif = b.hasAttribute('aria-current');
    b.toggleAttribute('aria-current', actif);
    b.classList.toggle('change', ch.has(n));
    if (actif || etaitActif || p.composes.has(n) || ch.has(n)) vignette(b.firstChild, n, actif);
  }
  const cv = $('groupes').querySelector('.couverture');
  if (cv) cv.innerHTML = '<h3 style="margin:0;font-size:12px;font-weight:500;color:var(--gris)">Coverage</h3>' + couverture(p).map((c) =>
    `<div class="l" title="${c.manque.length ? 'Missing: ' + ESC(c.manque.join(' ')) : 'Complete'}"><b>${c.nom}</b><span>${c.ok}/${c.total}</span><div class="jauge"><i style="width:${(100 * c.ok) / c.total}%"></i></div></div>`).join('');
}
/* ---------- La feuille (canvas, voir feuille.js) ---------- */
let selection = null, fantome = 'off', imageRef = null, geste = null;
const feuilleCv = new Feuille($('feuille'), {
  bas: (x, y, e) => toucherBas(x, y, e),
  deplace: (x, y) => toucherDeplace(x, y),
  haut: (x, y) => toucherHaut(x, y),
  survol: (x, y) => survoler(x, y),
  annulerGeste: () => { if (geste) { texte = geste.avant; p = lire(texte); geste = null; feuilleCv.regler({ trace: null, flottant: null }); rendre('leger'); } },
  zoom: () => majZoom(),
});
function majZoom() { const f = feuilleCv; $('zVal').textContent = f.cAjuste ? Math.round((f.c / f.cAjuste) * 100) + '%' : '100%'; $('zVal').title = `${Math.round(f.c)} screen pixels per cell. Click to fit.`; }
function feuille() {
  const lectureSeule = !p.glyphes.has(nom) || vue === 'avant';
  const r = vue === 'avant' && pb.glyphes.has(nom) ? grille(pb, nom) : grille(p, nom);
  const H = r.length, W = r[0].length;
  const A = p.meta.ascent || 9, cap = p.meta['cap-height'] || 7, xh = p.meta['x-height'] || 5;
  const a = pb.glyphes.has(nom) ? grille(pb, nom) : null;
  let fant = null;
  if (fantome === 'saved') fant = a;
  else if (fantome === 'reference') { const ref = /^[A-Z0-9]$/.test(nom) ? 'H' : 'n'; fant = ref !== nom ? grille(p, ref) : null; }
  const cle = nom + '|' + W + '|' + H;
  if (feuilleCv.cle !== cle) { feuilleCv.cle = cle; feuilleCv.d.rangs = r; feuilleCv.ajuster(); }
  feuilleCv.regler({
    rangs: r, base: a, montrer: vue === 'diff' && !!a, lecture: lectureSeule, ici,
    metrique: { cap: A - cap, x: A - xh, base: A },
    axe: symetrie ? W / 2 : null, selection, fantome: fant, image: imageRef,
  });
  // une lettre composée ne se dessine pas : on dit de quoi elle est faite
  const cp = p.composes.get(nom);
  $('compose').hidden = !cp;
  if (cp) {
    $('compose').innerHTML = `<b>${ESC(nom)}</b> is composed: ${cp.map((s, k) => `<button data-aller="${ESC(s.nom)}">${ESC(s.nom)}</button>${k === 0 ? '' : s.dy ? ` raised ${-s.dy}` : ''}`).join(' + ')}. Edit its parts and it follows.`;
    $('compose').querySelectorAll('[data-aller]').forEach((b) => b.onclick = () => choisir(b.dataset.aller));
  }
  $('largeur').textContent = W + ' px';
  const u = $('unUn'); const { k: cx, pp: up } = toile(u, W, H, 1); cx.fillStyle = v('--encre'); r.forEach((row, y) => [...row].forEach((q, x) => q === '#' && cx.fillRect(x * up, y * up, up, up)));
  majZoom();
  formule();
}
function formule() {
  const r = grille(p, nom);
  const [x, y] = ici;
  $('adresse').textContent = COL(x) + (y + 1);
  if (document.activeElement !== $('rangee')) $('rangee').value = r[y] ?? '';
  $('rangee').disabled = !p.glyphes.has(nom);
  $('aideRangee').className = 'aide-rangee';
  $('aideRangee').textContent = selection ? `selection ${selection.w} × ${selection.h}, arrows move it, Delete clears it` : x < r[0].length ? `${r[y][x] === '#' ? 'filled' : 'empty'}, row ${y + 1} of ${r.length}` : 'outside the glyph: paint here to widen it';
}
function survoler(x, y) {
  if (x === null) { $('sous').textContent = ''; return; }
  const r = grille(p, nom);
  if (y < 0 || y >= r.length || x < 0) { $('sous').textContent = ''; return; }
  $('sous').textContent = `${COL(x)}${y + 1}  ${x < r[0].length ? (r[y][x] === '#' ? 'filled' : 'empty') : 'outside'}`;
}

/* Dessiner : chaque outil ne fait que réécrire des rangées du texte source. */
function rangsDe() { return grille(p, nom).map((r) => [...r]); }
function ecrireRangs(rs, opts) {
  const t = remplacer(p, nom, rs.map((r) => r.join('')));
  if (t) changer(t, opts);
}
function elargirJusqua(x) {
  const W = grille(p, nom)[0].length;
  if (x < W) return;
  const t = largeurGlyphe(p, nom, x - W + 1);
  if (t) { texte = t; p = lire(t); }
}
function segment(x0, y0, x1, y1) {
  const pts = []; const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let e = dx + dy;
  for (;;) { pts.push([x0, y0]); if (x0 === x1 && y0 === y1) break; const e2 = 2 * e; if (e2 >= dy) { e += dy; x0 += sx; } if (e2 <= dx) { e += dx; y0 += sy; } }
  return pts;
}
function cadre(x0, y0, x1, y1) {
  const pts = [];
  const [a, b] = [Math.min(x0, x1), Math.max(x0, x1)], [c, d] = [Math.min(y0, y1), Math.max(y0, y1)];
  for (let x = a; x <= b; x++) pts.push([x, c], [x, d]);
  for (let y = c; y <= d; y++) pts.push([a, y], [b, y]);
  return pts;
}
const H_ = () => grille(p, nom).length;
const dedans = (x, y) => y >= 0 && y < H_() && x >= 0;
function toucherBas(x, y, e) {
  if (!p.glyphes.has(nom) || vue === 'avant' || !dedans(x, y)) return;
  ici = [x, y];
  if (outil === 'seau') { remplir(x, y); return; }
  if (outil === 'selection') {
    if (selection && x >= selection.x && x < selection.x + selection.w && y >= selection.y && y < selection.y + selection.h) {
      const rs = grille(p, nom);
      const rangs = [], masque = [];
      for (let j = 0; j < selection.h; j++) { let r = ''; const m = []; for (let i = 0; i < selection.w; i++) { const q = rs[selection.y + j]?.[selection.x + i] === '#'; r += q ? '#' : '.'; m.push(q); } rangs.push(r); masque.push(m); }
      geste = { mode: 'deplace', x0: x, y0: y, avant: texte, rangs, sel: { ...selection } };
      feuilleCv.regler({ flottant: { x: selection.x, y: selection.y, x0: selection.x, y0: selection.y, w: selection.w, h: selection.h, rangs, masque } });
    } else { geste = { mode: 'cadre', x0: x, y0: y, avant: texte }; selection = { x, y, w: 1, h: 1 }; feuille(); }
    return;
  }
  elargirJusqua(x);
  const r = grille(p, nom);
  const valeur = e.button === 2 || outil === 'gomme' ? '.' : outil === 'crayon' ? (r[y][x] === '#' ? '.' : '#') : '#';
  geste = { x0: x, y0: y, valeur, avant: texte, vu: new Set() };
  if (outil === 'crayon' || outil === 'gomme') poserPixel(x, y, valeur);
  else apercuForme(x, y);
}
function toucherDeplace(x, y) {
  if (!geste) return;
  const H = H_();
  y = Math.max(0, Math.min(H - 1, y)); x = Math.max(0, x);
  if (geste.mode === 'cadre') { selection = { x: Math.min(geste.x0, x), y: Math.min(geste.y0, y), w: Math.abs(x - geste.x0) + 1, h: Math.abs(y - geste.y0) + 1 }; feuille(); return; }
  if (geste.mode === 'deplace') { const f = feuilleCv.d.flottant; feuilleCv.regler({ flottant: { ...f, x: geste.sel.x + x - geste.x0, y: geste.sel.y + y - geste.y0 } }); return; }
  if (outil === 'crayon' || outil === 'gomme') { if (!geste.vu.has(x + ',' + y)) { elargirJusqua(x); poserPixel(x, y, geste.valeur); } }
  else apercuForme(x, y);
}
function toucherHaut(x, y) {
  if (!geste) return;
  const g = geste; geste = null;
  if (g.mode === 'cadre') { formule(); return; }
  if (g.mode === 'deplace') {
    const f = feuilleCv.d.flottant;
    feuilleCv.regler({ flottant: null });
    deplacerSelection(f.x - g.sel.x, f.y - g.sel.y);
    return;
  }
  if (outil === 'ligne' || outil === 'cadre') {
    y = Math.max(0, Math.min(H_() - 1, y)); x = Math.max(0, x);
    const pts = outil === 'ligne' ? segment(g.x0, g.y0, x, y) : cadre(g.x0, g.y0, x, y);
    feuilleCv.regler({ trace: null });
    elargirJusqua(Math.max(...pts.map((q) => q[0])));
    const rs = rangsDe();
    for (const [px, py] of pts) if (rs[py] && px >= 0 && px < rs[py].length) { rs[py][px] = '#'; if (symetrie) rs[py][rs[py].length - 1 - px] = '#'; }
    ecrireRangs(rs);
    return;
  }
  hist.pousser(texte);
  stock.ecrire('pp.texte', texte);
  ecrireDisque();
  rendre('tout');
}
/* Déplacer les pixels sélectionnés : on les retire, puis on les repose plus loin
 * (les vides de la sélection ne recouvrent rien). */
function deplacerSelection(dx, dy) {
  if (!selection || (!dx && !dy)) return;
  const rs = rangsDe(), H = rs.length, W = rs[0].length, s = selection;
  const pris = [];
  for (let j = 0; j < s.h; j++) for (let i = 0; i < s.w; i++) { const y = s.y + j, x = s.x + i; if (rs[y]?.[x] === '#') { pris.push([x, y]); rs[y][x] = '.'; } }
  for (const [x, y] of pris) { const nx = x + dx, ny = y + dy; if (ny >= 0 && ny < H && nx >= 0 && nx < W) rs[ny][nx] = '#'; }
  selection = { ...s, x: s.x + dx, y: s.y + dy };
  ecrireRangs(rs);
}
function viderSelection() {
  if (!selection) return;
  const rs = rangsDe();
  for (let j = 0; j < selection.h; j++) for (let i = 0; i < selection.w; i++) { const r = rs[selection.y + j]; if (r && selection.x + i < r.length) r[selection.x + i] = '.'; }
  ecrireRangs(rs);
}
function poserPixel(x, y, val) {
  geste.vu.add(x + ',' + y);
  ici = [x, y];
  // basculer() change déjà la ligne en place : la structure ne bouge pas, inutile de relire le fichier
  const t = basculer(p, nom, x, y, val);
  if (t) texte = t;
  if (symetrie) { const W = grille(p, nom)[0].length; const t2 = basculer(p, nom, W - 1 - x, y, val); if (t2) texte = t2; }
  rendre('leger');
}
function apercuForme(x, y) {
  ici = [x, y];
  y = Math.max(0, Math.min(H_() - 1, y));
  feuilleCv.regler({ trace: outil === 'ligne' ? segment(geste.x0, geste.y0, x, y) : cadre(geste.x0, geste.y0, x, y), ici });
}
function remplir(x, y) {
  const rs = rangsDe();
  if (x >= rs[0].length) return;
  const cible = rs[y][x], val = cible === '#' ? '.' : '#';
  const pile = [[x, y]];
  while (pile.length) {
    const [a, b] = pile.pop();
    if (!rs[b] || rs[b][a] !== cible) continue;
    rs[b][a] = val;
    pile.push([a + 1, b], [a - 1, b], [a, b + 1], [a, b - 1]);
  }
  ecrireRangs(rs);
}

const TRANSFORMS = {
  gauche: (rs) => rs.map((r) => [...r.slice(1), '.']),
  droite: (rs) => rs.map((r) => ['.', ...r.slice(0, -1)]),
  haut: (rs) => [...rs.slice(1), rs[0].map(() => '.')],
  bas: (rs) => [rs[0].map(() => '.'), ...rs.slice(0, -1)],
  miroir: (rs) => rs.map((r) => [...r].reverse()),
  inverser: (rs) => rs.map((r) => r.map((c) => (c === '#' ? '.' : '#'))),
  vider: (rs) => rs.map((r) => r.map(() => '.')),
  retourner: (rs) => [...rs].reverse(),
  gras: (rs) => rs.map((r) => { const o = [...r, '.']; r.forEach((c, x) => { if (c === '#') o[x + 1] = '#'; }); return o; }),
};
document.querySelectorAll('[data-tr]').forEach((b) => b.onclick = () => {
  if (!p.glyphes.has(nom)) return;
  const k = b.dataset.tr;
  if (k === 'plus' || k === 'moins') { const t = largeurGlyphe(p, nom, k === 'plus' ? 1 : -1); if (t) changer(t); return; }
  ecrireRangs(TRANSFORMS[k](rangsDe()));
});
function choisirOutil(o) {
  outil = o;
  document.querySelectorAll('[data-outil]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.outil === o));
}
document.querySelectorAll('[data-outil]').forEach((b) => b.onclick = () => choisirOutil(b.dataset.outil));
function basculerSymetrie() { symetrie = !symetrie; $('symetrie').setAttribute('aria-pressed', symetrie); feuille(); }
$('symetrie').onclick = basculerSymetrie;
$('zMoins').onclick = () => zoomer(0.8); $('zPlus').onclick = () => zoomer(1.25); $('zVal').onclick = () => zoomer(0);

/* La barre de formule : on tape la rangée elle-même. */
$('rangee').addEventListener('input', () => {
  const val = $('rangee').value.trim();
  const W = grille(p, nom)[0].length;
  const ok = /^[#.]+$/.test(val) && val.length === W;
  $('rangee').classList.toggle('faux', !ok);
  $('aideRangee').className = 'aide-rangee' + (ok ? '' : ' faux');
  $('aideRangee').textContent = ok ? 'Enter to apply' : !/^[#.]*$/.test(val) ? 'only # and .' : `${val.length} of ${W} cells`;
});
$('rangee').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    const val = $('rangee').value.trim();
    const rs = rangsDe();
    if (/^[#.]+$/.test(val) && val.length === rs[0].length) { rs[ici[1]] = [...val]; ici[1] = Math.min(rs.length - 1, ici[1] + 1); ecrireRangs(rs); }
    $('rangee').classList.remove('faux');
    e.preventDefault();
  }
  if (e.key === 'Escape') { $('rangee').blur(); formule(); }
});

/* ---------- L'inspecteur ---------- */
function inspecteur() {
  const box = $('insp');
  const ch = changes();
  $('nbChanges').textContent = ch.liste.length || '';
  const nc = controlerMemo().filter((c) => c.niveau !== 'info').length; $('nbCtrl').textContent = nc || '';
  document.querySelectorAll('[data-insp]').forEach((b) => b.setAttribute('aria-selected', b.dataset.insp === onglet));
  if (onglet === 'changes') {
    let h = ch.liste.length
      ? `<p class="resume"><i>+${ch.plus}</i> <u>−${ch.moins}</u> pixels in ${ch.liste.length} glyph${ch.liste.length > 1 ? 's' : ''}</p><div class="liste-ch" id="listeCh"></div>`
      : '<p class="vide">No changes since the saved version. Draw something and it appears here, line by line, as git will record it.</p>';
    h += patch();
    if (ch.liste.length) h += '<div class="rangee-btn"><button class="btn" id="revenir">Revert this glyph</button><button class="btn" id="enregistrer" data-astuce="Accept changes|Make the current drawing the new reference: the blue and orange marks disappear.">Accept changes</button></div>';
    const V = versions();
    h += `<h4>Versions</h4>${V.length ? `<div class="versions">${V.map((x, i) => `<button data-v="${i}"><span>${ESC(x.nom)}</span><small>${new Date(x.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</small></button>`).join('')}</div>` : ''}<button class="btn" id="nvVersion">Save a version</button>`;
    box.innerHTML = h;
    box.querySelectorAll('[data-v]').forEach((b) => b.onclick = () => comparerAvec(+b.dataset.v));
    $('nvVersion').onclick = () => enregistrerVersion();
    const l = $('listeCh');
    if (l) for (const c of ch.liste) {
      const b = document.createElement('button');
      b.toggleAttribute('aria-current', c.n === nom);
      b.innerHTML = `<canvas></canvas><span>${ESC(c.n === 'space' ? 'Space' : c.n)}</span><small><i>+${c.plus}</i> <u>−${c.moins}</u></small>`;
      b.onclick = () => choisir(c.n);
      l.append(b);
      vignette(b.firstChild, c.n, false, 2);
    }
    $('revenir') && ($('revenir').onclick = () => { if (pb.glyphes.has(nom)) { const t = remplacer(p, nom, grille(pb, nom)); t && changer(t); } });
    $('enregistrer') && ($('enregistrer').onclick = () => { base = texte; pb = lire(base); stock.ecrire('pp.base', base); rendre('tout'); });
    return;
  }
  if (onglet === 'glyphe') {
    const r = grille(p, nom);
    const W = r[0].length, H = r.length, esp = p.meta.spacing ?? 1;
    const encre = r.join('').split('#').length - 1;
    const cols = [...Array(W).keys()].filter((x) => r.some((row) => row[x] === '#'));
    const g = cols.length ? cols[0] : W, d = cols.length ? W - 1 - cols.at(-1) : 0;
    const ch1 = nom === 'space' ? ' ' : [...nom].length === 1 ? nom : null;
    const utilise = [...p.composes].filter(([, c]) => c.some((s) => s.nom === nom)).map(([k]) => k);
    const kerns = [...p.crenages].filter(([k]) => k.split(' ').includes(nom));
    const compose = p.composes.get(nom);
    box.innerHTML = `<div class="g-tete"><canvas class="g-nom-cv" aria-label="${ESC(nom)}"></canvas><span class="g-code">${ch1 ? 'U+' + ch1.codePointAt(0).toString(16).toUpperCase().padStart(4, '0') : 'part'}${compose ? ' · composed' : ''}</span></div>
    <div class="g-tailles" data-astuce="The glyph at its real size, then twice and four times: what people will see on screen.">${[1, 2, 4].map((k) => `<figure><canvas data-k="${k}"></canvas><figcaption>${H * k} px</figcaption></figure>`).join('')}</div>
    <h4 class="aide-h">Source <button class="insp-q" data-learn="file" aria-label="About the source">?</button></h4>
    ${compose ? `<pre class="code-lu"><span class="c-e">${ESC(nom)}</span> = ${compose.map((s, k) => `${ESC(s.nom)}${s.dy ? (s.dy < 0 ? ' up ' + -s.dy : ' down ' + s.dy) : ''}`).join(' + ')}</pre><p class="vide">A composed glyph is not drawn: it is a letter plus a mark. Edit the parts and it follows.</p>`
      : `<div class="code" id="code"><div class="gouttiere" id="gouttiere"></div><div class="zone"><pre id="codeRendu" aria-hidden="true"></pre><textarea id="codeTxt" spellcheck="false" autocomplete="off" autocapitalize="off" aria-label="Source of ${ESC(nom)}"></textarea></div></div><p class="code-etat" id="codeEtat" aria-live="polite"></p>`}
    <h4 class="aide-h">Measures <button class="insp-q" data-learn="width" aria-label="About widths">?</button></h4>
    <dl class="faits">
      <dt data-astuce="Columns of the drawing, empty ones included.">Width</dt><dd>${W} px</dd>
      <dt data-astuce="Room the glyph takes in a line: its width plus the letter spacing.">Advance</dt><dd>${W + esp} px</dd>
      <dt data-astuce="Empty columns on each side of the ink. They set how close neighbours come.">Side space</dt><dd>${g} px left, ${d} px right</dd>
      <dt>In the file</dt><dd><code>line ${(p.glyphes.get(nom)?.debut ?? 0) + 1}</code></dd>
    </dl>
    <h4 class="aide-h">Used by <button class="insp-q" data-learn="compose" aria-label="About composed glyphs">?</button></h4>${utilise.length ? `<div class="liens">${utilise.map((k) => `<button data-aller="${ESC(k)}" data-astuce="Open ${ESC(k)}" aria-label="${ESC(k)}"><canvas></canvas></button>`).join('')}</div>` : '<p class="vide">No composed letter uses it.</p>'}
    <h4 class="aide-h">Kerning <button class="insp-q" data-learn="width" aria-label="About kerning">?</button></h4>${kerns.length ? '<div class="paires" id="paires"></div>' : '<p class="vide">No pair. Kerning moves two letters closer when they look apart, like T and o.</p>'}`;
    box.querySelectorAll('[data-aller]').forEach((b) => { b.onclick = () => choisir(b.dataset.aller); const cv = b.querySelector('canvas'); if (cv) vignette(cv, b.dataset.aller, false, 2); });
    vignette(box.querySelector('.g-nom-cv'), nom, false, 4);
    box.querySelectorAll('.g-tailles canvas').forEach((cv) => { const { k: ctx, pp } = toile(cv, W, H, +cv.dataset.k); ctx.fillStyle = v('--encre'); r.forEach((row, y) => [...row].forEach((q, x) => q === '#' && ctx.fillRect(x * pp, y * pp, pp, pp))); });
    if (!compose) brancherCode();
    const pr = $('paires');
    if (pr) for (const [k, val] of kerns) {
      const [a, b] = k.split(' ');
      const bt = document.createElement('button');
      bt.dataset.astuce = `${a} then ${b}: ${val} px. Click to test this pair in the preview.`;
      bt.append(document.createElement('canvas'));
      pr.append(bt);
      dessinerLigne(bt.firstChild, (a === 'space' ? ' ' : a) + (b === 'space' ? ' ' : b), 2, v('--encre'));
      bt.onclick = () => { essai = { mode: 'custom', custom: `${a}${b}${a}${b} ${a}${b} ${a === 'space' ? '' : a}o${b}` }; apercu(); specimen(); };
    }
    return;
  }
  if (onglet === 'learn') { apprendre(box); return; }
  if (onglet === 'controle') {
    const cs = controlerMemo();
    const n = { error: 0, warn: 0, info: 0 }; cs.forEach((c) => n[c.niveau]++);
    const NOMS = { error: ['Errors', 'Fix these before exporting.'], warn: ['Warnings', ''], info: ['Notes', ''] };
    const vus = filtreCtrl === 'all' ? cs : cs.filter((c) => c.niveau === filtreCtrl);
    let h = `<div class="ck-bilan ${n.error ? 'ck-mal' : 'ck-bien'}"><b>${n.error ? `${n.error} error${n.error > 1 ? 's' : ''} to fix` : 'Ready to export'}</b><span>${n.error ? 'Click a problem to open the glyph.' : `${n.warn} warning${n.warn === 1 ? '' : 's'}, ${n.info} note${n.info === 1 ? '' : 's'}. Every glyph is readable.`}</span></div>`;
    h += `<div class="seg ck-filtres" role="group" aria-label="Filter">${[['all', 'All', cs.length], ['error', 'Errors', n.error], ['warn', 'Warnings', n.warn], ['info', 'Notes', n.info]].filter(([k, , c]) => k === 'all' || c).map(([k, t, c]) => `<button data-f="${k}" aria-pressed="${filtreCtrl === k}">${t} <b>${c}</b></button>`).join('')}</div>`;
    for (const niv of ['error', 'warn', 'info']) {
      const L = vus.filter((c) => c.niveau === niv);
      if (!L.length) continue;
      h += `<h4 class="aide-h">${NOMS[niv][0]} <span class="ck-n">${L.length}</span></h4>${NOMS[niv][1] ? `<p class="ck-quoi">${NOMS[niv][1]}</p>` : ''}<div class="ck-liste">`;
      h += L.map((c) => `<button class="ck-ligne ck-${niv}" data-i="${cs.indexOf(c)}"${c.glyphe ? ` data-astuce="Open ${ESC(c.glyphe)}|Line ${c.ligne} of the file."` : ''}><span class="ck-point"></span><span class="ck-msg">${ESC(c.message)}</span><span class="ck-ou">${c.glyphe ? `<code>${ESC(c.glyphe === 'space' ? 'Space' : c.glyphe)}</code>` : ''}${c.code === 'coverage' ? '' : `<small>line ${c.ligne}</small>`}</span></button>`).join('');
      h += '</div>';
    }
    if (!vus.length) h += '<p class="vide">Nothing in this filter.</p>';
    h += `<h4 class="aide-h">From the command line</h4><pre class="code-lu">npx hashfont check ${ESC(FICHIER)}.txt --json</pre><p class="f-note">The same checks as JSON, for AI agents and CI.</p>`;
    box.innerHTML = h;
    box.querySelectorAll('.ck-ligne').forEach((b) => b.onclick = () => { const c = cs[+b.dataset.i]; if (c.glyphe && (p.glyphes.has(c.glyphe) || p.composes.has(c.glyphe))) choisir(c.glyphe); });
    box.querySelectorAll('[data-f]').forEach((b) => b.onclick = () => { filtreCtrl = b.dataset.f; inspecteur(); });
    return;
  }
  if (onglet === 'police') { policeOnglet(box); return; }
  const c = couverture(p);
  box.innerHTML = `<dl class="faits">
    <dt>Name</dt><dd>${ESC(p.meta.name || 'Untitled')}</dd>
    <dt>Author</dt><dd>${ESC(p.meta.author || '')}</dd>
    <dt>License</dt><dd>${ESC(p.meta.license || 'none')}</dd>
    <dt>Line height</dt><dd>${hauteur(p)} px</dd>
    <dt>Ascent, descent</dt><dd>${p.meta.ascent}, ${p.meta.descent} px</dd>
    <dt>Cap height, x-height</dt><dd>${p.meta['cap-height']}, ${p.meta['x-height']} px</dd>
    <dt>Letter spacing</dt><dd>${p.meta.spacing ?? 1} px</dd>
    <dt>Drawn glyphs</dt><dd>${p.glyphes.size}</dd>
    <dt>Composed glyphs</dt><dd>${p.composes.size}</dd>
    <dt>Kerning pairs</dt><dd>${p.crenages.size}</dd>
    <dt>Sharp sizes</dt><dd>${[1, 2, 3, 4].map((k) => hauteur(p) * k).join(', ')} px</dd>
  </dl>
  <h4>Coverage</h4>
  <dl class="faits">${c.map((x) => `<dt>${x.nom}</dt><dd title="${x.manque.length ? 'Missing: ' + ESC(x.manque.join(' ')) : 'Complete'}">${Math.round((100 * x.ok) / x.total)} %</dd>`).join('')}</dl>
  ${p.erreurs.length ? `<h4>Problems</h4><p class="vide">${p.erreurs.map((e) => `line ${e.ligne}: ${ESC(e.texte)}`).join('<br>')}</p>` : ''}`;
}

/* Le morceau du fichier que git montrera pour ce glyphe. */
function patch() {
  const g = p.glyphes.get(nom), gb = pb.glyphes.get(nom);
  if (!g) return '';
  const a = gb ? gb.rangs.map((i) => pb.lignes[i]) : [];
  const b = g.rangs.map((i) => p.lignes[i]);
  if (a.join() === b.join()) return '';
  const marque = (l, autre) => [...l].map((c, k) => (autre && autre[k] !== c ? `<em>${ESC(c)}</em>` : ESC(c))).join('');
  let h = `<div class="l tete"><span class="n"></span><span class="s"></span><span>@@ -${(gb ? gb.debut : 0) + 1},${a.length + 1} +${g.debut + 1},${b.length + 1} @@ ${ESC(nom)}:</span></div>`;
  for (let k = 0; k < b.length; k++) {
    const n = g.rangs[k] + 1;
    if (a[k] === b[k]) h += `<div class="l"><span class="n">${n}</span><span class="s"> </span><span>${ESC(b[k])}</span></div>`;
    else {
      if (a[k] !== undefined) h += `<div class="l moins"><span class="n"></span><span class="s">-</span><span>${marque(a[k], b[k])}</span></div>`;
      h += `<div class="l plus"><span class="n">${n}</span><span class="s">+</span><span>${marque(b[k], a[k])}</span></div>`;
    }
  }
  return `<h4>${ESC(nom === 'space' ? 'Space' : nom)}, lines ${g.debut + 1} to ${g.rangs.at(-1) + 1}</h4><div class="patch"><header><span>${FICHIER}.txt</span><span>${b.filter((l, k) => l !== a[k]).length} rows</span></header><pre>${h}</pre></div>`;
}
document.querySelectorAll('[data-insp]').forEach((b) => b.onclick = () => { onglet = b.dataset.insp; inspecteur(); });



/* ---------- Onglet Font : les réglages de la police, modifiables ---------- */
const LICENCES = ['OFL-1.1', 'MIT', 'CC0-1.0', 'CC-BY-4.0', 'All rights reserved'];
function policeOnglet(box) {
  const c = couverture(p);
  const m = p.meta;
  const champ = (cle, lab, aide, type = 'text') => `<label class="f-champ" data-astuce="${ESC(lab)}|${ESC(aide)}"><span>${lab}</span><input name="${cle}" type="${type}" value="${ESC(m[cle] ?? '')}" autocomplete="off" spellcheck="false"${type === 'number' ? ' min="0" max="16"' : ''}></label>`;
  box.innerHTML = `<form class="f-form" id="fForm">
    ${champ('name', 'Name', 'The family name written into the exported font. Apps list the font under this name.')}
    ${champ('author', 'Author', 'Your name, written into the font files.')}
    <label class="f-champ" data-astuce="License|How others may use your font. OFL is the usual open license for fonts."><span>License</span><select name="license">${[...new Set([...LICENCES, m.license || 'OFL-1.1'])].map((l) => `<option${l === (m.license || 'OFL-1.1') ? ' selected' : ''}>${ESC(l)}</option>`).join('')}</select></label>
    ${champ('version', 'Version', 'A number like 1.0, raised when you publish changes.')}
    ${champ('spacing', 'Spacing (px)', 'Empty columns added after every glyph, in pixels.', 'number')}
  </form>
  <h4 class="aide-h">Grid <button class="insp-q" data-learn="lines" aria-label="About the grid">?</button></h4>
  <dl class="faits">
    <dt>Line height</dt><dd>${hauteur(p)} px</dd>
    <dt>Above, below the baseline</dt><dd>${m.ascent}, ${m.descent} px</dd>
    <dt>Cap height, x-height</dt><dd>${m['cap-height']}, ${m['x-height']} px</dd>
    <dt>Sharp at</dt><dd>${[1, 2, 3, 4].map((k) => hauteur(p) * k).join(', ')} px</dd>
  </dl>
  <div class="rangee-btn"><button class="btn" id="fDouble" data-astuce="Double the resolution|Every pixel becomes four: the font gets twice as many rows to add detail.">Double the resolution</button><button class="btn" id="fNouveau">New font…</button></div>
  <h4 class="aide-h">Contents</h4>
  <dl class="faits">
    <dt>Drawn glyphs</dt><dd>${p.glyphes.size}</dd>
    <dt>Composed glyphs</dt><dd>${p.composes.size}</dd>
    <dt>Kerning pairs</dt><dd>${p.crenages.size}</dd>
    <dt>Source file</dt><dd>${texte.split('\n').length} lines, ${(new Blob([texte]).size / 1024).toFixed(1)} KB</dd>
  </dl>
  <h4 class="aide-h">Languages <button class="insp-q" data-learn="langues" aria-label="About languages">?</button></h4>
  <div class="couv">${c.map((x) => `<div class="couv-l" data-astuce="${ESC(x.nom)}|${x.manque.length ? 'Missing: ' + ESC(x.manque.map((q) => (q === ' ' ? 'space' : q)).join(' ')) : 'Every character is there.'}"><span>${x.nom}</span><span class="couv-j"><i style="width:${(100 * x.ok) / x.total}%"></i></span><b>${x.ok}/${x.total}</b></div>`).join('')}</div>`;
  $('fDouble').onclick = () => changer(doubler(texte));
  $('fNouveau').onclick = () => ouvrirNouveau();
  const f = $('fForm');
  f.addEventListener('submit', (e) => e.preventDefault());
  f.addEventListener('change', (e) => {
    const k = e.target.name, val = String(e.target.value).trim();
    if (!k || (k === 'spacing' && !/^\d+$/.test(val))) return;
    const t = reglerMeta(p, k, val);
    if (t) changer(t);
  });
}
async function renommerFichier() {
  const n = await demander('Rename file', FICHIER + '.txt', direct ? 'Names your downloads and exports. The file on disk keeps its name while hashfont edit is running.' : 'Names the source file and every export: .txt, .ttf, .woff2 and the others.');
  if (!n) return;
  FICHIER = n.trim().replace(/\.txt$/i, '').replace(/[^\w.-]+/g, '-').replace(/^-+|-+$/g, '') || 'untitled';
  stock.ecrire('pp.fichier', FICHIER);
  $('nomFichier').textContent = FICHIER + '.txt';
  etat(); export_();
}
$('nomFichier').onclick = renommerFichier;
$('marque').onclick = () => ouvrirLearn('about');

/* ---------- La source de la lettre, en code, modifiable ---------- */
function colorerCode(lignes, avant) {
  return lignes.map((l, i) => {
    const t = ESC(l);
    if (i === 0) return `<span class="c-e">${t}</span>`;
    const ok = /^[#.]+$/.test(l);
    const h = ok ? t.replace(/#+/g, (m) => `<b>${m}</b>`).replace(/\.+/g, (m) => `<i>${m}</i>`) : `<u>${t || ' '}</u>`;
    return avant && avant[i] !== undefined && avant[i] !== l ? `<span class="c-ch">${h}</span>` : h;
  }).join('\n');
}
function brancherCode() {
  const g = p.glyphes.get(nom);
  if (!g) return;
  const ta = $('codeTxt'), pre = $('codeRendu'), gout = $('gouttiere');
  const lignes = [p.lignes[g.debut].trim(), ...g.rangs.map((i) => p.lignes[i].trim())];
  const gb = pb.glyphes.get(nom);
  const avant = gb ? [pb.lignes[gb.debut].trim(), ...gb.rangs.map((i) => pb.lignes[i].trim())] : null;
  ta.value = lignes.join('\n');
  ta.rows = lignes.length;
  pre.innerHTML = colorerCode(lignes, avant);
  gout.innerHTML = [g.debut, ...g.rangs].map((i) => i + 1).join('<br>');
  ta.addEventListener('input', () => {
    const L = ta.value.split('\n');
    pre.innerHTML = colorerCode(L, avant);
    const H = g.rangs.length, rangs = L.slice(1).map((x) => x.trim());
    const larg = rangs[0]?.length;
    let err = '';
    if (L[0].trim() !== nom + ':') err = `The first line must stay "${nom}:".`;
    else if (rangs.length !== H) err = `${rangs.length} rows: this font needs ${H}.`;
    else { const k = rangs.findIndex((x) => !/^[#.]+$/.test(x)); const k2 = rangs.findIndex((x) => x.length !== larg); if (k >= 0) err = `Row ${k + 1}: only # and . are allowed.`; else if (k2 >= 0) err = `Row ${k2 + 1} has ${rangs[k2].length} cells, the first row has ${larg}.`; }
    $('codeEtat').textContent = err;
    $('codeEtat').classList.toggle('faux', !!err);
    if (!err) { const t = remplacer(p, nom, rangs); if (t) { texte = t; hist.pousser(t); stock.ecrire('pp.texte', t); ecrireDisque(); feuille(); apercu(); etat(); majColonne(); } }
  });
}

/* ---------- Learn : apprendre sans quitter l'outil ---------- */
const LECONS = [
  ['Basics', 'glyph', 'What is a glyph?', () => `<p>A <b>glyph</b> is the drawing of one character: <code>A</code>, <code>a</code>, <code>7</code>, <code>é</code> or <code>?</code>. A <b>font</b> is a set of glyphs that share the same height and the same lines, so they look like one family when you write with them.</p><p>A <b>pixel font</b> (or bitmap font) draws every glyph on a grid of squares. It looks sharpest at its own size and at whole multiples of it.</p><p>Pick a glyph in the left column (or press <kbd>/</kbd> and type it), draw it in the sheet, and watch every word that uses it change below the sheet.</p>`],
  ['Basics', 'lines', 'The lines of a font', () => `<canvas id="schema"></canvas><dl class="faits lexique"><dt><span style="color:var(--encre)">Baseline</span></dt><dd>where letters sit</dd><dt><span style="color:var(--ajout)">x-height</span></dt><dd>top of small letters like x</dd><dt><span style="color:var(--gris)">Cap height</span></dt><dd>top of capitals and figures</dd><dt>Ascender</dt><dd>the part of b, d, h, k, l above the x-height</dd><dt>Descender</dt><dd>below the baseline: g, j, p, q, y</dd></dl><p>This font: ${hauteur(p)} rows per glyph, ${p.meta.ascent} above the baseline and ${p.meta.descent} below. The sheet shows the same lines, named on the left.</p>`],
  ['Basics', 'first', 'Your first font in ten minutes', () => `<ol class="etapes"><li><b>Start</b> from a preset: File, New font. Classic (5 by 7) is the easiest; Carreau is a finished font to change.</li><li><b>Draw n and o first.</b> They set the stem width, the shape of rounds and the spacing for every other lowercase letter.</li><li><b>Copy to go faster</b>: copy n (<kbd>${MOD}C</kbd>), open h, paste (<kbd>${MOD}V</kbd>), then add the ascender. Same for m, u, r.</li><li><b>Then H and O</b> for capitals, and <b>0 and 1</b> for figures.</li><li><b>Check spacing</b> with the Spacing sample: <code>nn?nn oo?oo</code> should look evenly grey.</li><li><b>Draw each mark once</b> (acute, grave…). Every accented letter follows.</li><li><b>Open Checks</b>, fix the errors, then <b>export</b> at the bottom of the page.</li></ol>`],
  ['Drawing', 'draw', 'Drawing tools', () => `<dl class="faits lexique"><dt><kbd>P</kbd> Pen</dt><dd>click to fill, click again to empty, drag to draw</dd><dt><kbd>E</kbd> Erase</dt><dd>or right click with any tool</dd><dt><kbd>L</kbd> Line</dt><dd>drag from one cell to another</dd><dt><kbd>B</kbd> Box</dt><dd>drag a rectangle outline</dd><dt><kbd>F</kbd> Fill</dt><dd>fills a closed area, or empties a filled one</dd><dt><kbd>M</kbd> Select</dt><dd>drag a box, then drag it or use the arrows; Delete clears it</dd><dt><kbd>Y</kbd> Mirror</dt><dd>draws both halves of O, H, M at once</dd></dl><p>Paint past the right edge to widen the glyph. In the formula bar you can type a whole row: <code>##..##</code> then Enter. <kbd>${MOD}</kbd> + scroll or pinch to zoom, Space + drag to move, <kbd>0</kbd> to fit.</p>`],
  ['Drawing', 'rules', 'Rules of a good pixel font', () => `<ul class="regles"><li><b>One stem width.</b> If n has 2-pixel stems, so do h, m, u and every capital.</li><li><b>One corner style.</b> Rounds cut their corners the same way everywhere (o, c, e, O, 0).</li><li><b>Even diagonals.</b> Steps of 1 by 1 or 2 by 1, the same along the whole line; uneven steps look jagged.</li><li><b>No lone pixels</b> touching a stroke only by a corner, unless it is a diagonal.</li><li><b>Shared widths.</b> Letters of the same shape (n h u, o b d p q) usually share a width.</li><li><b>Space before detail.</b> Even spacing matters more than any single beautiful letter.</li></ul><p>Draw two letters, then type them in the Custom sample next to each other: problems show in context, not alone.</p>`],
  ['Drawing', 'small', 'Readable at small sizes', () => `<p>At small sizes every pixel counts. Keep the <b>x-height</b> generous, keep <b>counters</b> (the holes in o, e, a) at least one pixel wide, and make look-alikes different:</p><pre>Il1 O0 rn m cl d 5S 8B</pre><p>The Custom sample is the place to test them. Look at the result at its real size (the 1:1 glyph in the status bar and the first line of the cascade).</p>`],
  ['Drawing', 'compose', 'Composed letters', () => `<p>Accented letters are not drawn twice. <code>é = e + acute</code> puts the acute mark, drawn once, centred above the e. Change the e and every é, è, ê, ë follows.</p><p>Marks for capitals are raised: <code>É = E + acute up 2</code>. Faded glyphs in the left column are composed; open one to see what it is made of.</p>`],
  ['Spacing and testing', 'width', 'Width, spacing, kerning', () => `<p>Each glyph has its own <b>width</b>. The <b>letter spacing</b> (${p.meta.spacing ?? 1} px here, in the Font tab) is added after every glyph, so a glyph's <b>advance</b> is its width plus the spacing. The empty columns inside a glyph are its <b>side space</b>.</p><p><b>Kerning</b> fixes pairs that look too far apart, like <code>T</code> then <code>o</code>: one line in the file, <code>kern T o -1</code>, moves the o one pixel closer. The Kerning sample shows the usual suspects.</p>`],
  ['Spacing and testing', 'testing', 'Testing a font', () => `<dl class="faits lexique"><dt>Auto</dt><dd>words that contain the glyph you draw</dd><dt>Spacing</dt><dd>the glyph between n and o, or H and O</dd><dt>Kerning</dt><dd>pairs like To, AV, LT</dd><dt>Pangram</dt><dd>every letter in one sentence</dd><dt>Figures</dt><dd>numbers, times, prices</dd><dt>Custom</dt><dd>anything you type</dd></dl><p>The dark section shows the same text at every sharp size. View, Ghost lays a reference letter under the one you draw; File, Place reference image puts a picture under the grid to trace.</p>`],
  ['Using your font', 'web', 'On a website', () => `<p>Download the WOFF2 and the CSS at the bottom of the page, put them next to your page, and use the class:</p><pre>${ESC(`<link rel="stylesheet" href="${FICHIER}.css">\n<h1 class="${(p.meta.name || 'font').toLowerCase().replace(/[^a-z0-9]/g, '')}">Hello</h1>`)}</pre><p>Use sizes that are whole multiples of ${hauteur(p)} px (${hauteur(p)}, ${hauteur(p) * 2}, ${hauteur(p) * 3}…) and the pixels stay sharp.</p>`],
  ['Using your font', 'games', 'In a game', () => `<p>Most engines (Godot, Unity, GameMaker, Phaser) load the <b>TTF</b> directly; set the font size to a multiple of ${hauteur(p)} and turn off smoothing or filtering.</p><p>For your own text renderer, take the <b>sprite sheet</b> (PNG) and its <b>JSON</b>: for every character it gives its position, its width and its advance. Small screens and microcontrollers usually read <b>BDF</b>.</p>`],
  ['Using your font', 'export', 'Export formats', () => `<dl class="faits lexique"><dt>WOFF2</dt><dd>websites</dd><dt>TTF</dt><dd>computers, apps, games</dd><dt>BDF</dt><dd>terminals, X11, small screens</dd><dt>YAFF</dt><dd>text bitmap format; monobit converts it to sixty more</dd><dt>PNG + JSON</dt><dd>sprite sheet for game engines</dd><dt>CSS</dt><dd>@font-face ready to paste</dd><dt>TXT</dt><dd>the source itself</dd></dl><p>Each pixel island becomes one outline, so no seams appear between pixels.</p>`],
  ['Using your font', 'langues', 'Languages and accents', () => `<p>The Font tab measures how many characters of each language your font has, and lists the missing ones when you hover a line. To add one, use Glyph, Add glyph and type it, or its code like <code>U+00DF</code>.</p><p>Accented letters are usually one line each: <code>ü = u + dieresis</code>. Draw the mark once and compose.</p>`],
  ['Working together', 'file', 'The file is the font', () => `<p>Everything you draw is written to one text file. Each glyph is a block: its name, a colon, then one row per line of pixels, <code>#</code> filled and <code>.</code> empty. Change a glyph here in the Source, or in any text editor.</p><pre>${ESC([p.lignes[p.glyphes.get('A')?.debut ?? 0], ...(p.glyphes.get('A')?.rangs || []).map((i) => p.lignes[i])].join('\n'))}</pre><p>Because the font is text, git shows exactly which glyph and which row changed, and an AI agent can read and write it.</p>`],
  ['Working together', 'changes', 'Changes and versions', () => `<p>The sheet shows what changed since the saved version: <span style="color:var(--ajout)">blue</span> pixels were added, <span style="color:var(--retrait)">orange</span> squares were removed. The Changes tab shows the same change as git will record it.</p><p>Save named versions (File, Save a version) and compare with any of them. Press <kbd>D</kbd> to switch between changes, the saved version and no marks.</p>`],
  ['Working together', 'git', 'Fonts in git', () => `<p>Keep the <code>.txt</code> in your repository. A pull request then shows the glyphs that changed, row by row, and two people drawing two glyphs never conflict. To have git name the glyph in every change:</p><pre>git config diff.hashfont.xfuncname '^([^#. ].*):$'\necho '*.txt diff=hashfont' >> .gitattributes</pre>`],
  ['Working together', 'ai', 'With an AI agent', () => `<p>Open the editor next to your agent; both work on the same file.</p><pre>npx hashfont edit ${ESC(FICHIER)}.txt</pre><p>Your agent edits the file, this page updates by itself. You draw here, the file is written back. Try asking it:</p><pre>Draw a 7 px tall pixel font for a space game, capitals and figures only. Run hashfont check after each change.</pre><p>It can also check, look and export:</p><pre>npx hashfont check ${ESC(FICHIER)}.txt --json\nnpx hashfont render ${ESC(FICHIER)}.txt "Hello" -o hello.png\nnpx hashfont build ${ESC(FICHIER)}.txt -o dist</pre><p>Give it the skill in <code>skill/SKILL.md</code> so it knows the rules of a good pixel font.</p>`],
  ['Reference', 'glossary', 'Glossary', () => `<dl class="faits lexique">${[['Advance', 'room a glyph takes in a line: width plus spacing'], ['Ascent', 'rows above the baseline'], ['Baseline', 'the line letters sit on'], ['Bitmap font', 'a font drawn with pixels, like this one'], ['Cap height', 'height of capitals'], ['Composed glyph', 'a letter built from others, like é from e and acute'], ['Counter', 'the hole inside o, e, a'], ['Descent', 'rows below the baseline'], ['Glyph', 'the drawing of one character'], ['Kerning', 'a correction of the space between two specific glyphs'], ['Mark', 'an accent drawn once and placed on letters'], ['Monospaced', 'every glyph has the same width'], ['Outline', 'the vector shape a font file stores; here, one per pixel island'], ['Side space', 'empty columns at the sides of a glyph'], ['Spacing', 'empty columns added after every glyph'], ['Stem', 'a vertical stroke, like in n or H'], ['x-height', 'height of lowercase letters such as x']].map(([t, d]) => `<dt>${t}</dt><dd>${d}</dd>`).join('')}</dl>`],
  ['Reference', 'keys', 'Keyboard shortcuts', () => $('raccourcis').querySelector('dl').outerHTML.replace('<dl>', '<dl class="faits lexique">')],
  ['Reference', 'cli', 'Command line', () => `<pre>npx hashfont edit   font.txt\nnpx hashfont check  font.txt [--json]\nnpx hashfont render font.txt "Text" [-o a.png] [--scale 4]\nnpx hashfont build  font.txt [-o dist]</pre><p><b>edit</b> opens this editor live-synced with the file. <b>check</b> lists problems with line numbers and exits with an error while errors remain. <b>render</b> draws text to a PNG. <b>build</b> writes TTF, WOFF2, BDF, YAFF and CSS. Node 18 or newer, no dependencies.</p>`],
  ['Reference', 'about', 'About hashfont', () => `<p><b>hashfont</b> 0.1 draws pixel fonts written as text. No account, no server, no tracking; your work stays in this browser and in your files.</p><p>Code under the MIT license. The Carreau demo font under the SIL Open Font License. Interface fonts Ronzino and Necto Mono by Collletttivo.</p>`],
];
function apprendre(box) {
  const groupes = [...new Set(LECONS.map((l) => l[0]))];
  box.innerHTML = `<label class="champ l-cherche"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4 4"/></svg><input placeholder="Search the guide" aria-label="Search the guide" autocomplete="off" spellcheck="false"></label>
  <div class="lecons">${groupes.map((g) => `<div class="l-groupe"><h4>${g}</h4>${LECONS.filter((l) => l[0] === g).map(([, id, t]) => `<details data-l="${id}"${id === sectionLearn ? ' open' : ''}><summary>${t}</summary><div class="lecon"></div></details>`).join('')}</div>`).join('')}</div>`;
  const remplir = (d) => { if (!d.open) return; d.querySelector('.lecon').innerHTML = LECONS.find((l) => l[1] === d.dataset.l)[3](); if (d.dataset.l === 'lines') schema(); };
  box.querySelectorAll('details').forEach((d) => {
    d.addEventListener('toggle', () => { if (d.open) { sectionLearn = d.dataset.l; box.querySelectorAll('details').forEach((o) => { if (o !== d) o.open = false; }); } remplir(d); });
    remplir(d);
  });
  const q = box.querySelector('.l-cherche input');
  q.addEventListener('input', () => {
    const t = q.value.trim().toLowerCase();
    box.querySelectorAll('details').forEach((d) => { const L = LECONS.find((l) => l[1] === d.dataset.l); const ok = !t || (L[2] + ' ' + L[3]().replace(/<[^>]+>/g, ' ')).toLowerCase().includes(t); d.hidden = !ok; });
    box.querySelectorAll('.l-groupe').forEach((g) => { g.hidden = ![...g.querySelectorAll('details')].some((d) => !d.hidden); });
  });
  box.querySelector('details[open]')?.scrollIntoView({ block: 'nearest' });
}
function schema() {
  const cv = $('schema'); if (!cv) return;
  const lettres = ['H', 'x', 'g'].filter((n) => p.glyphes.has(n));
  const H = hauteur(p), A = p.meta.ascent || 9, cap = p.meta['cap-height'] || 7, xh = p.meta['x-height'] || 5;
  const t = Math.max(4, Math.floor(Math.min(240 / H, 300 / 24)));
  let x = 2; const pos = lettres.map((n) => { const r = grille(p, n); const p0 = x; x += r[0].length + 2; return [n, r, p0]; });
  const W = x + 1;
  const ctx = net(cv, W * t, H * t);
  ctx.fillStyle = v('--blanc'); ctx.fillRect(0, 0, W * t, H * t);
  const ligne = (y, c, ep = 1) => { ctx.fillStyle = c; ctx.fillRect(0, y * t - (ep > 1 ? 1 : 0), W * t, ep); };
  ligne(A - cap, v('--gris-2')); ligne(A - xh, v('--ajout')); ligne(A, v('--encre'), 2);
  ctx.fillStyle = v('--encre');
  for (const [, r, x0] of pos) r.forEach((row, y) => [...row].forEach((q, i) => q === '#' && ctx.fillRect((x0 + i) * t, y * t, t, t)));
}
function ouvrirLearn(section) { sectionLearn = section || sectionLearn; onglet = 'learn'; MISE.dR = false; appliquerMise(); inspecteur(); if (innerWidth < 1100) $('colInsp').scrollIntoView({ behavior: 'smooth' }); }
document.addEventListener('click', (e) => { const b = e.target.closest('[data-learn]'); if (b) { e.preventDefault(); ouvrirLearn(b.dataset.learn); } });

/* ---------- Aperçu, spécimen, export ---------- */
function dessinerLigne(cv, txt, t, couleur, police = p) {
  const { largeur } = poser(police, txt || ' ');
  const { k, pp } = toile(cv, Math.max(1, largeur), hauteur(police), t);
  k.fillStyle = couleur;
  ecrire(k, police, txt, 0, 0, pp, (c, x, y, s, abs) => { c.globalAlpha = abs ? .35 : 1; c.fillRect(x, y, s, s); });
}
function apercu() {
  const el = document.querySelector('.apercu');
  const txt = texteCourant();
  document.querySelectorAll('.ap-texte').forEach((i) => { if (document.activeElement !== i) i.value = txt; });
  document.querySelectorAll('[data-chips] button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.mode === essai.mode));
  const w = el.clientWidth - 24;
  const t = innerWidth >= 1100 ? 3 : 2;
  const cols = colsPour(w, t);
  const lignes = couper(p, txt, cols).slice(0, 2);
  const H = hauteur(p);
  const cv = el.querySelector('canvas');
  const { k, pp } = toile(cv, cols, lignes.length * (H + 2) - 2, t);
  k.fillStyle = v('--encre');
  lignes.forEach((l, i) => ecrire(k, p, l, 0, i * (H + 2) * pp, pp, (c, x, y, s, abs) => { c.globalAlpha = abs ? .3 : 1; c.fillRect(x, y, s, s); }));
}
document.querySelectorAll('[data-chips]').forEach((box) => {
  box.innerHTML = ESSAIS.map(([m, n]) => `<button data-mode="${m}" title="${m === 'auto' ? 'Words with the glyph you are drawing' : n}">${n}</button>`).join('');
  box.querySelectorAll('button').forEach((b) => b.onclick = () => { if (b.dataset.mode === 'custom') essai.custom = texteCourant(); essai.mode = b.dataset.mode; apercu(); specimen(); });
});
document.querySelectorAll('.ap-texte').forEach((i) => i.addEventListener('input', () => { essai = { mode: 'custom', custom: i.value }; apercu(); specimen(); }));
function specimen() {
  const box = $('cascade');
  box.innerHTML = '';
  const w = box.clientWidth;
  for (const k of [1, 2, 3, 4]) {
    const d = document.createElement('div');
    d.className = 't';
    d.innerHTML = `<b>${hauteur(p) * k} px</b>`;
    const cv = document.createElement('canvas');
    d.append(cv); box.append(d);
    const cols = colsPour(w, k);
    const lignes = couper(p, texteCourant(), cols);
    const H = hauteur(p);
    const { k: ctx, pp } = toile(cv, cols, lignes.length * (H + 2) - 2, k);
    ctx.fillStyle = v('--sur-sombre');
    lignes.forEach((l, i) => ecrire(ctx, p, l, 0, i * (H + 2) * pp, pp, (c, x, y, s) => c.fillRect(x, y, s, s)));
  }
}
let fichiers = null;
const ko = (n) => (n < 1024 ? n + ' B' : (n / 1024).toFixed(1) + ' KB');
async function export_() {
  const f = await exporter(p);
  const pl = await planche(p, 1);
  fichiers = {
    woff2: [f.woff2, 'font/woff2', 'WOFF2', 'For the web'],
    ttf: [f.ttf, 'font/ttf', 'TrueType', 'Install on a computer, use in apps and games'],
    bdf: [bdf(p), 'text/plain', 'BDF', 'Bitmap font for terminals, X11, embedded screens'],
    yaff: [yaff(p), 'text/plain', 'YAFF', 'Text bitmap format, opens 60 more formats with monobit'],
    png: [pl.png, 'image/png', 'Sprite sheet', 'PNG with a JSON map of every glyph, for game engines'],
    json: [pl.json, 'application/json', 'Sprite map', 'Positions and advances for the sheet'],
    css: [cssFont(p, FICHIER), 'text/css', 'CSS', '@font-face, ready to paste'],
    txt: [texte, 'text/plain', 'Source', 'The file itself, to keep in git'],
  };
  $('formats').innerHTML = Object.entries(fichiers).map(([ext, [d, , titre, quoi]]) =>
    `<div class="format"><div><b>${titre}</b><small>${quoi}</small></div><span>${ko(typeof d === 'string' ? new Blob([d]).size : d.length)}</span><button data-ext="${ext}" class="${ext === 'woff2' ? '' : 'second'}">.${ext}</button></div>`).join('');
  $('formats').querySelectorAll('button').forEach((b) => b.onclick = () => { const [d, type] = fichiers[b.dataset.ext]; telecharger(`${FICHIER}.${b.dataset.ext}`, d, type); });
}

/* ---------- Tout redessiner ---------- */
function etat() {
  const ch = changes();
  $('etat').innerHTML = ch.liste.length ? `${ch.liste.length} changed, <i>+${ch.plus}</i> <u>−${ch.moins}</u>` : 'saved';
  $('annuler').disabled = !hist.peutAnnuler;
  $('retablir').disabled = !hist.peutRetablir;
  document.title = `${ch.liste.length ? '● ' : ''}${FICHIER}.txt · hashfont`;
}
let attenteApercu = false;
function rendre(quoi = 'tout') {
  feuille();
  if (!attenteApercu) { attenteApercu = true; requestAnimationFrame(() => { attenteApercu = false; apercu(); }); }
  if (quoi === 'leger') return;
  etat(); inspecteur(); colonne($('chercher').value); onglets();
  clearTimeout(rendre._t);
  // le spécimen et l'export (le plus lourd) attendent que la main se repose
  rendre._t = setTimeout(() => (window.requestIdleCallback || setTimeout)(() => { specimen(); export_(); }), 400);
}

/* ---------- Clavier, fichiers ---------- */
const ORDRE = () => tousLesNoms();
addEventListener('keydown', (e) => {
  const dansChamp = e.target.closest('input, textarea');
  if ((e.metaKey || e.ctrlKey) && (e.key.toLowerCase() === 'k' || (e.shiftKey && e.key.toLowerCase() === 'p'))) { e.preventDefault(); palette(); return; }
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && !dansChamp) { e.preventDefault(); annulerRetablir(e.shiftKey ? 1 : -1); return; }
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'a' && !dansChamp) { e.preventDefault(); const r = grille(p, nom); selection = { x: 0, y: 0, w: r[0].length, h: r.length }; choisirOutil('selection'); feuille(); return; }
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') { e.preventDefault(); telecharger(`${FICHIER}.txt`, texte); return; }
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'o') { e.preventDefault(); $('fichierIn').click(); return; }
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'c' && !dansChamp && !getSelection().toString()) { e.preventDefault(); copierTexte(); return; }
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'v' && !dansChamp) { e.preventDefault(); collerTexte(); return; }
  if ((e.metaKey || e.ctrlKey) && e.key === '\\') { e.preventDefault(); basculerFocus(); return; }
  if (e.altKey && e.code === 'KeyN') { e.preventDefault(); ouvrirNouveau(); return; }
  if (dansChamp || e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.key === 'Escape') { $('raccourcis').hidden = true; $('nouveau').hidden = true; fermerMenu(); if (selection) { selection = null; feuille(); } return; }
  if ((e.key === 'Delete' || e.key === 'Backspace') && selection) { e.preventDefault(); viderSelection(); return; }
  if (!$('nouveau').hidden) return;
  if (e.key === '+' || e.key === '=') { zoomer(1.25); return; }
  if (e.key === '-') { zoomer(0.8); return; }
  if (e.key === '0') { zoomer(0); return; }
  if (e.key === '?') { $('raccourcis').hidden = !$('raccourcis').hidden; return; }
  const r = grille(p, nom);
  const mv = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
  if (mv && selection) { e.preventDefault(); deplacerSelection(mv[0], mv[1]); return; }
  if (mv) { e.preventDefault(); setTimeout(() => { const rr = grille(p, nom); $('annonce').textContent = `${COL(ici[0])}${ici[1] + 1}, ${rr[ici[1]]?.[ici[0]] === '#' ? 'filled' : 'empty'}`; }); ici = [Math.max(0, Math.min(r[0].length + 2, ici[0] + mv[0])), Math.max(0, Math.min(r.length - 1, ici[1] + mv[1]))]; feuille(); return; }
  if ((e.key === ' ' || e.key === '#' || e.key === '.') && p.glyphes.has(nom)) {
    e.preventDefault();
    elargirJusqua(ici[0]);
    const cur = grille(p, nom)[ici[1]][ici[0]];
    const val = e.key === ' ' ? (cur === '#' ? '.' : '#') : e.key;
    const t = basculer(p, nom, ici[0], ici[1], val);
    if (t) changer(t);
    if (e.key !== ' ') { ici[0]++; feuille(); }
    return;
  }
  const k = e.key.toLowerCase();
  if (k === 'y') { basculerSymetrie(); return; }
  if (e.key === '/') { e.preventDefault(); MISE.gR = false; appliquerMise(); $('chercher').focus(); return; }
  const o = { p: 'crayon', e: 'gomme', l: 'ligne', b: 'cadre', f: 'seau', m: 'selection' }[k];
  if (o) { choisirOutil(o); return; }
  if (k === '[' || k === ']') { const L = ORDRE(); const i = L.indexOf(nom); choisir(L[(i + (k === ']' ? 1 : -1) + L.length) % L.length]); return; }
  if (k === 'd') { const ordre = ['diff', 'avant', 'off']; vue = ordre[(ordre.indexOf(vue) + 1) % 3]; vues(); feuille(); }
});
function vues() { document.querySelectorAll('[data-vue]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.vue === vue)); }
document.querySelectorAll('[data-vue]').forEach((b) => b.onclick = () => { vue = b.dataset.vue; vues(); feuille(); });
$('chercher').addEventListener('input', () => colonne($('chercher').value));
$('chercher').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    // la lettre tapée exactement d'abord (g et non G), sinon le premier résultat
    const q = $('chercher').value.trim();
    const exact = [...document.querySelectorAll('#groupes .case')].find((b) => b.dataset.n === q || (q === ' ' && b.dataset.n === 'space'));
    const b = exact || document.querySelector('#groupes .case');
    $('chercher').value = '';
    if (b) choisir(b.dataset.n); else colonne('');
    $('chercher').blur();
  }
  if (e.key === 'Escape') { $('chercher').value = ''; colonne(''); $('chercher').blur(); }
});
$('annuler').onclick = () => annulerRetablir(-1);
$('retablir').onclick = () => annulerRetablir(1);
$('fermerR').onclick = () => { $('raccourcis').hidden = true; };
$('raccourcis').onclick = (e) => { if (e.target === $('raccourcis')) $('raccourcis').hidden = true; };
async function ouvrirFichier(f) {
  const t = await f.text();
  if (!lire(t).glyphes.size) { $('etat').textContent = 'no glyph found in ' + f.name; return; }
  ouvrirTexte(t, f.name);
}
$('fichierIn').onchange = () => $('fichierIn').files[0] && ouvrirFichier($('fichierIn').files[0]);
addEventListener('dragover', (e) => e.preventDefault());
addEventListener('drop', (e) => { e.preventDefault(); const f = e.dataTransfer.files[0]; f && ouvrirFichier(f); });
let lw = innerWidth, lh = innerHeight;
addEventListener('resize', () => { if (innerWidth !== lw || (innerWidth >= 1100 && innerHeight !== lh)) { lw = innerWidth; lh = innerHeight; rendre('tout'); } });


/* ---------- Menus, à la manière des outils de création ---------- */
const MOD = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘' : 'Ctrl ';
function annulerRetablir(sens) { const t = sens > 0 ? hist.retablir() : hist.annuler(); texte = t; p = lire(t); stock.ecrire('pp.texte', t); ecrireDisque(); rendre('tout'); }
function transformer(k) { if (!p.glyphes.has(nom)) return; if (k === 'plus' || k === 'moins') { const t = largeurGlyphe(p, nom, k === 'plus' ? 1 : -1); if (t) changer(t); return; } ecrireRangs(TRANSFORMS[k](rangsDe())); }
let pressePapier = null;
const MENUS = [
  ['File', [
    ['New font…', 'Alt N', () => ouvrirNouveau()],
    ['Open…', MOD + 'O', () => $('fichierIn').click()],
    ['Save source (.txt)', MOD + 'S', () => telecharger(`${FICHIER}.txt`, texte)],
    ['Rename file…', '', () => renommerFichier()],
    ['Save a version…', '', () => enregistrerVersion()],
    ['Copy share link', '', () => partager()],
    '-',
    ['Place reference image…', '', () => placerReference()],
    ['Export', '', null, null, [
      ['Show all formats', '', () => { $('export').scrollIntoView({ behavior: 'smooth' }); }],
      '-',
      ...['woff2', 'ttf', 'bdf', 'yaff', 'png', 'json', 'css', 'txt'].map((x) => [`Download .${x}`, '', () => fichiers && telecharger(`${FICHIER}.${x}`, fichiers[x][0], fichiers[x][1])]),
    ]],
    '-',
    ['Revert to saved version', '', () => { changer(base); }],
  ]],
  ['Edit', [
    ['Undo', MOD + 'Z', () => annulerRetablir(-1), () => hist.peutAnnuler],
    ['Redo', MOD + '⇧Z', () => annulerRetablir(1), () => hist.peutRetablir],
    '-',
    ['Copy glyph as text', MOD + 'C', () => copierTexte()],
    ['Paste glyph', MOD + 'V', () => collerTexte()],
    '-',
    ['Select all', MOD + 'A', () => { const r = grille(p, nom); selection = { x: 0, y: 0, w: r[0].length, h: r.length }; choisirOutil('selection'); feuille(); }],
    ['Deselect', 'Esc', () => { selection = null; feuille(); }, () => !!selection],
    ['Clear selection', 'Del', () => viderSelection(), () => !!selection],
    '-',
    ['Command palette…', MOD + 'K', () => palette()],
    '-',
    ['Accept all changes', '', () => { base = texte; pb = lire(base); stock.ecrire('pp.base', base); rendre('tout'); }],
  ]],
  ['Glyph', [
    ['Previous glyph', '[', () => aller(-1)],
    ['Next glyph', ']', () => aller(1)],
    ['Find glyph…', '/', () => { MISE.gR = false; appliquerMise(); $('chercher').focus(); }],
    '-',
    ['Add glyph…', '', () => ajouter()],
    ['Manage', '', null, null, [
      ['Duplicate glyph…', '', () => dupliquer()],
      ['Rename glyph…', '', () => renommer()],
      ['Delete glyph', '', () => supprimer()],
    ]],
    ['Transform', '', null, null, [
      ['Shift left', '', () => transformer('gauche')], ['Shift right', '', () => transformer('droite')],
      ['Shift up', '', () => transformer('haut')], ['Shift down', '', () => transformer('bas')],
      '-',
      ['Mirror left to right', '', () => transformer('miroir')], ['Flip upside down', '', () => transformer('retourner')],
      ['Bold', '', () => transformer('gras')], ['Invert', '', () => transformer('inverser')], ['Clear', '', () => transformer('vider')],
    ]],
    ['Width', '', null, null, [
      ['Wider', '', () => transformer('plus')], ['Narrower', '', () => transformer('moins')],
    ]],
    '-',
    ['Trace an image into this glyph…', '', () => tracerImage()],
    ['Revert glyph', '', () => { if (pb.glyphes.has(nom)) { const t = remplacer(p, nom, grille(pb, nom)); t && changer(t); } }],
  ]],
  ['Font', [
    ['Font info', '', () => { onglet = 'police'; inspecteur(); }],
    ['Double the resolution', '', () => { changer(doubler(texte)); }],
    ['Check the font', '', () => { MISE.dR = false; appliquerMise(); onglet = 'controle'; inspecteur(); }],
    '-',
    ['Coverage', '', () => { onglet = 'police'; inspecteur(); }],
  ]],
  ['View', [
    ['Changes', '', null, null, [
      ['Show changes', 'D', () => { vue = 'diff'; vues(); feuille(); }],
      ['Show saved version', 'D', () => { vue = 'avant'; vues(); feuille(); }],
      ['Hide changes', 'D', () => { vue = 'off'; vues(); feuille(); }],
    ]],
    ['Zoom', '', null, null, [
      ['Zoom in', '+', () => zoomer(1.25)], ['Zoom out', '-', () => zoomer(0.8)], ['Fit the glyph', '0', () => zoomer(0)],
    ]],
    ['Ghost', '', null, null, [
      ['Off', '', () => regardFantome('off')],
      ['Reference letter (n or H)', '', () => regardFantome('reference')],
      ['Saved version', '', () => regardFantome('saved')],
    ]],
    ['Hide reference image', '', () => { imageRef = null; feuille(); }, () => !!imageRef],
    '-',
    ['Layout', '', null, null, [
      ['Draw', '', () => mise('draw')], ['Review changes', '', () => mise('review')], ['Wide sheet', '', () => mise('wide')],
      '-',
      ['Show or hide glyph list', '', () => { MISE.gR = !MISE.gR; appliquerMise(); }],
      ['Show or hide inspector', '', () => { MISE.dR = !MISE.dR; appliquerMise(); }],
    ]],
    ['Focus mode', MOD + '\\', () => basculerFocus()],
  ]],
  ['Help', [
    ['What is a glyph?', '', () => ouvrirLearn('glyph')],
    ['The lines of a font', '', () => ouvrirLearn('lines')],
    ['Drawing tools', '', () => ouvrirLearn('draw')],
    ['The file is the font', '', () => ouvrirLearn('file')],
    ['Working with an AI agent', '', () => ouvrirLearn('ai')],
    ['Export formats', '', () => ouvrirLearn('export')],
    '-',
    ['Keyboard shortcuts', '?', () => { $('raccourcis').hidden = false; }],
    ['About hashfont', '', () => ouvrirLearn('about')],
  ]],
];
function aller(d) { const L = tousLesNoms(); const i = L.indexOf(nom); choisir(L[(i + d + L.length) % L.length]); }
function zoomer(f) { if (f) feuilleCv.zoomer(f); else feuilleCv.ajuster(); majZoom(); }
function remplirMenu(liste, titre) {
  const m = $('menuFlottant');
  let h = '';
  const actions = [], sousMenus = [];
  $('menuSous') && $('menuSous').remove();
  for (const [t, items] of liste) {
    if (titre) h += `<div class="mt">${ESC(t)}</div>`;
    for (const it of items) {
      if (it === '-') { h += '<hr>'; continue; }
      const [lab, touche, fn, actif, sous] = it;
      if (sous) {
        if (titre) { h += `<div class="mt mt2">${lab}</div>`; for (const s2 of sous) { if (s2 === '-') continue; actions.push(s2[2]); h += `<button class="mi retrait" role="menuitem" data-i="${actions.length - 1}"><span>${s2[0]}</span>${s2[1] ? `<kbd>${s2[1]}</kbd>` : ''}</button>`; } continue; }
        sousMenus.push(sous);
        h += `<button class="mi a-sous" role="menuitem" aria-haspopup="menu" data-sous="${sousMenus.length - 1}"><span>${lab}</span><svg class="fl" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg></button>`;
        continue;
      }
      actions.push(fn);
      h += `<button class="mi" role="menuitem" data-i="${actions.length - 1}"${actif && !actif() ? ' disabled' : ''}><span>${lab}</span>${touche ? `<kbd>${touche}</kbd>` : ''}</button>`;
    }
    if (titre) h += '<hr>';
  }
  m.innerHTML = h.replace(/<hr>$/, '');
  m.querySelectorAll('.mi[data-i]').forEach((b) => b.onclick = () => { fermerMenu(); actions[+b.dataset.i](); });
  m.querySelectorAll('.a-sous').forEach((b) => {
    const ouvrirSous = () => {
      $('menuSous') && $('menuSous').remove();
      m.querySelectorAll('.a-sous').forEach((o) => o.classList.toggle('ouvert', o === b));
      const sm = document.createElement('div'); sm.id = 'menuSous'; sm.className = 'menu-flottant'; sm.setAttribute('role', 'menu');
      const acts = [];
      sm.innerHTML = sousMenus[+b.dataset.sous].map((it) => { if (it === '-') return '<hr>'; acts.push(it[2]); return `<button class="mi" role="menuitem" data-j="${acts.length - 1}"${it[3] && !it[3]() ? ' disabled' : ''}><span>${it[0]}</span>${it[1] ? `<kbd>${it[1]}</kbd>` : ''}</button>`; }).join('');
      document.body.append(sm);
      const r = b.getBoundingClientRect();
      const x = r.right + 4 + sm.offsetWidth > innerWidth ? r.left - sm.offsetWidth - 4 : r.right + 4;
      Object.assign(sm.style, { left: x + 'px', top: Math.min(r.top - 6, innerHeight - sm.offsetHeight - 8) + 'px' });
      sm.querySelectorAll('.mi').forEach((x2) => x2.onclick = () => { fermerMenu(); acts[+x2.dataset.j](); });
    };
    b.onmouseenter = ouvrirSous; b.onclick = ouvrirSous;
  });
  m.querySelectorAll('.mi[data-i]').forEach((b) => b.addEventListener('mouseenter', () => { $('menuSous') && $('menuSous').remove(); m.querySelectorAll('.a-sous').forEach((o) => o.classList.remove('ouvert')); }));
}
let menuOuvert = null;
function fermerMenu() { $('menuSous') && $('menuSous').remove(); $('menuFlottant').hidden = true; menuOuvert?.setAttribute('aria-expanded', 'false'); menuOuvert = null; }
$('menus').innerHTML = MENUS.map(([t], i) => `<button data-m="${i}" aria-haspopup="menu" aria-expanded="false">${t}</button>`).join('');
$('menus').querySelectorAll('button').forEach((b) => {
  const ouvrir = () => {
    if (menuOuvert === b) { fermerMenu(); return; }
    fermerMenu();
    remplirMenu([MENUS[+b.dataset.m]], false);
    const r = b.getBoundingClientRect();
    Object.assign($('menuFlottant').style, { left: r.left + 'px', top: r.bottom + 6 + 'px' });
    $('menuFlottant').hidden = false; b.setAttribute('aria-expanded', 'true'); menuOuvert = b;
  };
  b.onclick = ouvrir;
  b.onmouseenter = () => { if (menuOuvert && menuOuvert !== b) ouvrir(); };
});
$('menuTel').onclick = () => {
  if (!$('menuFlottant').hidden) { fermerMenu(); return; }
  remplirMenu(MENUS, true);
  $('menuFlottant').hidden = false; menuOuvert = $('menuTel'); $('menuTel').setAttribute('aria-expanded', 'true');
};
addEventListener('pointerdown', (e) => { if (menuOuvert && !e.target.closest('#menuFlottant, #menuSous, #menus, #menuTel')) fermerMenu(); });

/* Infobulles partout : un nom, une phrase qui dit ce que ça fait, le raccourci.
 * Une seule logique, déléguée : tout élément avec data-astuce (ou un title, converti). */
const ASTUCES = {
  '[data-tr="gauche"]': ['Shift left', ''],
  '[data-tr="droite"]': ['Shift right', ''],
  '[data-tr="haut"]': ['Shift up', ''],
  '[data-tr="bas"]': ['Shift down', ''],
  '[data-tr="miroir"]': ['Flip', 'Turn the glyph left to right. Glyph menu, Transform, for upside down.'],
  '[data-tr="gras"]': ['Bold', 'Grow every filled pixel one step to the right: a quick bold version.'],
  '[data-tr="inverser"]': ['Invert', 'Filled pixels become empty and empty ones filled.'],
  '[data-tr="vider"]': ['Clear', 'Empty the whole glyph. Undo brings it back.'],
  '[data-tr="moins"]': ['Narrower', 'Remove the last column of the glyph.'],
  '[data-tr="plus"]': ['Wider', 'Add an empty column on the right.'],
  '#largeur': ['Width', 'Width of this glyph, in pixels.'],
  '#annuler': ['Undo', 'Step back one change.', MOD + 'Z'],
  '#retablir': ['Redo', 'Redo the change you undid.', MOD + '⇧Z'],
  '#versExport': ['Export', 'Download the font: web, desktop, games, terminals.'],
  '#marque': ['hashfont', 'About hashfont and how it works.'],
  '#menuTel': ['Menu', 'Every command of hashfont.'],
  '#adresse': ['Cell', 'Column letter and row number of the cursor, like in a spreadsheet.'],
  '#rangee': ['Row', 'This row as it is written in the file. Type # and . then press Enter.'],
  '#unUn': ['Actual size', 'The glyph at one screen pixel per pixel.'],
  '#zMoins': ['Zoom out', '', '-'], '#zPlus': ['Zoom in', '', '+'], '#zVal': ['Fit', 'Show the whole glyph.', '0'],
  '[data-vue="diff"]': ['Show changes', 'Added pixels in blue, removed ones in orange.', 'D'],
  '[data-vue="avant"]': ['Saved version', 'Show the glyph as it was when last saved.', 'D'],
  '[data-vue="off"]': ['Hide changes', 'Draw without colour marks.', 'D'],
  '#chercher': ['Find a glyph', 'Type a character, a name or a code like U+00E9.', '/'],
  '#pG': ['Resize', 'Drag to widen or narrow the glyph list. Double click to reset.'],
  '#pD': ['Resize', 'Drag to widen or narrow the inspector. Double click to reset.'],
};
const CHIPS = { auto: 'Words that use the glyph you are drawing, then its spacing test.', spacing: 'The glyph between n and o (or H and O): the classic spacing test.', pangram: 'A sentence with every letter of the alphabet.', kerning: 'Pairs that often need kerning, like To, AV and LT.', figures: 'Numbers, times and prices.', custom: 'Your own text: type anything in the field.' };
function poserAstuces() {
  for (const [sel, [t, d, k]] of Object.entries(ASTUCES)) document.querySelectorAll(sel).forEach((e) => { e.dataset.astuce = d ? `${t}|${d}` : t; if (k) e.dataset.touche = k; e.removeAttribute('title'); });
  document.querySelectorAll('[data-chips] button').forEach((b) => { b.dataset.astuce = `${b.textContent}|${CHIPS[b.dataset.mode]}`; b.removeAttribute('title'); });
  document.querySelectorAll('[data-outil]').forEach((b) => { const d = { selection: 'Drag a box around pixels, then drag it or use the arrows to move them.', crayon: 'Click to fill a pixel, click a filled one to empty it. Drag to draw.', gomme: 'Empty pixels. Right click erases with any tool.', ligne: 'Drag from one cell to another to draw a straight line.', cadre: 'Drag to draw a rectangle outline.', seau: 'Fill a closed area, or empty a filled one.' }[b.dataset.outil]; if (d && !b.dataset.astuce.includes('|')) b.dataset.astuce += '|' + d; });
  const sy = $('symetrie'); if (sy && !sy.dataset.astuce.includes('|')) sy.dataset.astuce += '|Draw both halves at once, for symmetric letters like O, H, M.';
}
let astuceT = null, astuceEl = null, astuceVue = 0;
function montrerAstuce(el) {
  const [t, d] = el.dataset.astuce.split('|');
  const a = $('astuce');
  a.innerHTML = `<span><b>${ESC(t)}</b>${d ? `<small>${ESC(d)}</small>` : ''}</span>${el.dataset.touche ? `<kbd>${ESC(el.dataset.touche)}</kbd>` : ''}`;
  a.hidden = false;
  const r = el.getBoundingClientRect(), w = a.offsetWidth, h = a.offsetHeight;
  let x = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2));
  let y = r.bottom + 8; if (y + h > innerHeight - 8) y = r.top - h - 8;
  Object.assign(a.style, { left: x + 'px', top: y + 'px' });
  astuceVue = Date.now();
}
document.addEventListener('pointerover', (e) => {
  if (e.pointerType !== 'mouse') return;
  const t0 = e.target.closest('[title]');
  if (t0 && !t0.closest('#menuFlottant')) { t0.dataset.astuce = t0.dataset.astuce || t0.title; t0.removeAttribute('title'); }
  const el = e.target.closest('[data-astuce]');
  if (el === astuceEl) return;
  clearTimeout(astuceT); $('astuce').hidden = true; astuceEl = el;
  if (!el) return;
  astuceT = setTimeout(() => montrerAstuce(el), Date.now() - astuceVue < 800 ? 60 : 420);
});
document.addEventListener('pointerdown', () => { clearTimeout(astuceT); $('astuce').hidden = true; astuceEl = null; }, true);

/* ---------- Petites fenêtres : question, message ---------- */
function demander(titre, valeur = '', aide = '') {
  return new Promise((ok) => {
    const v_ = document.createElement('div');
    v_.className = 'voile';
    v_.innerHTML = `<form class="carte-q" role="dialog" aria-label="${ESC(titre)}"><h2>${ESC(titre)}</h2><input value="${ESC(valeur)}" autocomplete="off" spellcheck="false">${aide ? `<p>${aide}</p>` : ''}<div class="n-actions"><button type="button" class="btn">Cancel</button><button class="btn plein">OK</button></div></form>`;
    document.body.append(v_);
    const i = v_.querySelector('input'); i.focus(); i.select();
    const fin = (r) => { v_.remove(); ok(r); };
    v_.querySelector('form').onsubmit = (e) => { e.preventDefault(); fin(i.value); };
    v_.querySelector('button[type=button]').onclick = () => fin(null);
    v_.onclick = (e) => { if (e.target === v_) fin(null); };
    i.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); fin(null); } });
  });
}
function dire(msg) {
  let t = document.querySelector('.toast');
  if (!t) { t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); document.body.append(t); }
  t.textContent = msg; t.hidden = false;
  clearTimeout(dire._t); dire._t = setTimeout(() => { t.hidden = true; }, 2600);
}

/* ---------- Lettres : ajouter, dupliquer, renommer, supprimer ---------- */
const nomDeSaisie = (x) => { x = (x || '').trim(); if (!x) return null; if (/^u\+[0-9a-f]{4,6}$/i.test(x)) return String.fromCodePoint(parseInt(x.slice(2), 16)); return x === ' ' ? 'space' : x; };
async function ajouter() {
  const n = nomDeSaisie(await demander('Add a glyph', '', 'Type the character (ß, ¿, →), its code (U+00DF), or a name for a part (bar, dot).'));
  if (!n) return;
  const t = ajouterGlyphe(p, n);
  if (!t) { dire(`"${n}" is already in the font.`); return; }
  nom = n; changer(t);
}
async function dupliquer() {
  const n = nomDeSaisie(await demander(`Duplicate ${nom} as`, '', 'The new glyph starts as a copy you can change.'));
  if (!n) return;
  const t = ajouterGlyphe(p, n, grille(p, nom));
  if (!t) { dire(`"${n}" is already in the font.`); return; }
  nom = n; changer(t);
}
async function renommer() {
  const n = nomDeSaisie(await demander(`Rename ${nom}`, nom, 'Compositions and kerning pairs that use it are renamed too.'));
  if (!n || n === nom) return;
  const t = renommerGlyphe(p, nom, n);
  if (!t) { dire(`"${n}" is already in the font.`); return; }
  nom = n; changer(t);
}
function supprimer() {
  const t = supprimerGlyphe(p, nom);
  if (!t) return;
  const ancien = nom;
  const L = tousLesNoms(); nom = L[Math.max(0, L.indexOf(nom) - 1)];
  changer(t);
  dire(`${ancien} deleted. ${MOD}Z brings it back.`);
}

/* ---------- Image de référence, fantôme ---------- */
function choisirImage() {
  return new Promise((ok) => { const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*'; i.onchange = async () => ok(i.files[0] ? await createImageBitmap(i.files[0]) : null); i.click(); });
}
async function placerReference() { const im = await choisirImage(); if (!im) return; imageRef = im; feuille(); dire('Reference image placed under the grid. View > Hide reference image to remove it.'); }
async function tracerImage() {
  if (!p.glyphes.has(nom)) return;
  const im = await choisirImage(); if (!im) return;
  const r = grille(p, nom), W = r[0].length, H = r.length;
  const cv = new OffscreenCanvas(W, H), k = cv.getContext('2d');
  k.fillStyle = '#fff'; k.fillRect(0, 0, W, H); k.drawImage(im, 0, 0, W, H);
  const d = k.getImageData(0, 0, W, H).data;
  const rs = Array.from({ length: H }, (_, y) => Array.from({ length: W }, (_, x) => { const i = (y * W + x) * 4; return (d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11) < 128 ? '#' : '.'; }));
  ecrireRangs(rs);
  dire(`Image traced into ${nom}, ${W} by ${H} pixels.`);
}
function regardFantome(m) { fantome = m; feuille(); }

/* ---------- Partage par lien : la police entière dans l'adresse ---------- */
const b64 = (u8) => btoa(String.fromCharCode(...u8)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const deb64 = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
async function compresser(t) { return new Uint8Array(await new Response(new Blob([t]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer()); }
async function decompresser(u8) { return new Response(new Blob([u8]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text(); }
async function partager() {
  const u8 = await compresser(texte);
  let s = ''; for (let i = 0; i < u8.length; i += 8192) s += String.fromCharCode(...u8.subarray(i, i + 8192));
  const lien = location.origin + location.pathname + '#f=' + btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  try { await navigator.clipboard.writeText(lien); dire(`Link copied: the whole font fits in it (${(lien.length / 1024).toFixed(1)} KB). No account, no server.`); }
  catch { await demander('Share link', lien, 'Copy this link. The font is inside it.'); }
}

/* ---------- Versions nommées ---------- */
function versions() { try { return JSON.parse(stock.lire('pp.versions') || '[]'); } catch { return []; } }
async function enregistrerVersion() {
  const n = await demander('Save a version', new Date().toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' }), 'A named copy you can compare with later, kept in this browser.');
  if (!n) return;
  const L = versions(); L.unshift({ nom: n, date: Date.now(), texte }); stock.ecrire('pp.versions', JSON.stringify(L.slice(0, 30)));
  dire(`Version "${n}" saved.`); inspecteur();
}
function comparerAvec(i) { const L = versions(); if (!L[i]) return; base = L[i].texte; pb = lire(base); dire(`Changes are now shown against "${L[i].nom}".`); rendre('tout'); }

/* ---------- Copier une lettre comme texte, pour la coller ailleurs ---------- */
async function copierTexte() { pressePapier = grille(p, nom); try { await navigator.clipboard.writeText(pressePapier.join('\n')); dire(`${nom} copied as text: paste it in any editor, chat or AI prompt.`); } catch { dire(`${nom} copied.`); } }
async function collerTexte() {
  let rs = pressePapier;
  try { const t = (await navigator.clipboard.readText()).trim().split('\n').map((l) => l.trim()).filter((l) => /^[#.]+$/.test(l)); if (t.length) rs = t; } catch {}
  if (!rs || !p.glyphes.has(nom)) return;
  const H = grille(p, nom).length;
  if (rs.length !== H) { dire(`The copied glyph has ${rs.length} rows, this font has ${H}.`); return; }
  const tx = remplacer(p, nom, rs); tx && changer(tx);
}

/* ---------- Palette de commandes : toutes les actions et toutes les lettres ---------- */
function palette() {
  const cmds = [];
  for (const [menu, items] of MENUS) for (const it of items) { if (it === '-') continue; if (it[4]) { for (const s2 of it[4]) if (s2 !== '-') cmds.push({ t: s2[0].replace(/…$/, ''), m: `${menu} › ${it[0]}`, k: s2[1], f: s2[2], actif: s2[3] }); } else cmds.push({ t: it[0].replace(/…$/, ''), m: menu, k: it[1], f: it[2], actif: it[3] }); }
  for (const n of tousLesNoms()) cmds.push({ t: `Go to ${n === 'space' ? 'Space' : n}`, m: 'Glyph', f: () => choisir(n), g: n });
  let recents = []; try { recents = JSON.parse(stock.lire('pp.recents') || '[]'); } catch {}
  const v_ = document.createElement('div');
  v_.className = 'voile palette-v';
  v_.innerHTML = `<div class="palette" role="dialog" aria-label="Commands"><input placeholder="Search commands and glyphs" autocomplete="off" spellcheck="false"><div class="pl-liste" role="listbox"></div></div>`;
  document.body.append(v_);
  const i = v_.querySelector('input'), L = v_.querySelector('.pl-liste');
  let choix = 0, vus = [];
  const fermer = () => v_.remove();
  const lancer = (c) => { fermer(); recents = [c.t, ...recents.filter((x) => x !== c.t)].slice(0, 6); stock.ecrire('pp.recents', JSON.stringify(recents)); c.f(); };
  const maj = () => {
    const q = i.value.trim().toLowerCase();
    if (!q) vus = [...recents.map((r) => cmds.find((c) => c.t === r)).filter(Boolean), ...cmds.filter((c) => !c.g && !recents.includes(c.t))];
    else {
      const exact = q.length === 1 ? cmds.filter((c) => c.g === i.value.trim()) : [];
      vus = [...exact, ...cmds.filter((c) => !exact.includes(c) && (c.t.toLowerCase().includes(q) || c.m.toLowerCase().startsWith(q)))];
    }
    vus = vus.slice(0, 40); choix = Math.min(choix, Math.max(0, vus.length - 1));
    L.innerHTML = vus.map((c, k) => `<button role="option" aria-selected="${k === choix}" data-k="${k}"><span>${ESC(c.t)}</span><small>${c.k ? `<kbd>${ESC(c.k)}</kbd>` : ESC(c.m)}</small></button>`).join('') || '<p class="vide">Nothing matches.</p>';
    L.querySelectorAll('button').forEach((b) => b.onclick = () => lancer(vus[+b.dataset.k]));
    L.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' });
  };
  i.addEventListener('input', () => { choix = 0; maj(); });
  i.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') { choix = Math.min(vus.length - 1, choix + 1); maj(); e.preventDefault(); }
    else if (e.key === 'ArrowUp') { choix = Math.max(0, choix - 1); maj(); e.preventDefault(); }
    else if (e.key === 'Enter') { vus[choix] && lancer(vus[choix]); e.preventDefault(); }
    else if (e.key === 'Escape') { fermer(); e.stopPropagation(); }
  });
  v_.onclick = (e) => { if (e.target === v_) fermer(); };
  i.focus(); maj();
}

/* ---------- Panneaux : tailles, replis, mises en page ---------- */
const MISE = { g: 244, d: 372, gR: false, dR: false, focus: false };
try { Object.assign(MISE, JSON.parse(stock.lire('pp.mise') || '{}')); } catch {}
function appliquerMise(sauver = true) {
  const R = document.documentElement.style;
  R.setProperty('--g', (MISE.gR ? 0 : MISE.g) + 'px');
  R.setProperty('--d', (MISE.dR ? 0 : MISE.d) + 'px');
  document.body.classList.toggle('replie-g', MISE.gR);
  document.body.classList.toggle('replie-d', MISE.dR);
  document.body.classList.toggle('focus', MISE.focus);
  $('rG').hidden = !MISE.gR; $('rD').hidden = !MISE.dR;
  for (const [id, k, min, max] of [['pG', 'g', 180, 520], ['pD', 'd', 280, 720]]) { const e = $(id); e.setAttribute('aria-valuemin', min); e.setAttribute('aria-valuemax', max); e.setAttribute('aria-valuenow', MISE[k]); }
  if (sauver) stock.ecrire('pp.mise', JSON.stringify(MISE));
}
function poignee(id, k, min, max, sens) {
  const e = $(id);
  e.addEventListener('pointerdown', (ev) => {
    e.setPointerCapture(ev.pointerId); e.classList.add('tire');
    const x0 = ev.clientX, v0 = MISE[k];
    const bouge = (m) => { MISE[k] = Math.max(min, Math.min(max, v0 + sens * (m.clientX - x0))); appliquerMise(false); };
    const fin = () => { e.classList.remove('tire'); e.removeEventListener('pointermove', bouge); appliquerMise(); };
    e.addEventListener('pointermove', bouge);
    e.addEventListener('pointerup', fin, { once: true });
  });
  e.addEventListener('dblclick', () => { MISE[k] = k === 'g' ? 244 : 372; appliquerMise(); });
  e.addEventListener('keydown', (ev) => {
    const pas = ev.shiftKey ? 40 : 10;
    if (ev.key === 'ArrowLeft') MISE[k] = Math.max(min, MISE[k] - sens * pas);
    else if (ev.key === 'ArrowRight') MISE[k] = Math.min(max, MISE[k] + sens * pas);
    else if (ev.key === 'Home') MISE[k] = min;
    else if (ev.key === 'End') MISE[k] = max;
    else if (ev.key === 'Enter') MISE[k + 'R'] = !MISE[k + 'R'];
    else return;
    ev.preventDefault(); ev.stopPropagation(); appliquerMise();
  });
}
poignee('pG', 'g', 180, 520, 1);
poignee('pD', 'd', 280, 720, -1);
$('rG').onclick = () => { MISE.gR = false; appliquerMise(); };
$('rD').onclick = () => { MISE.dR = false; appliquerMise(); };
const MISES = {
  draw: { g: 244, d: 372, gR: false, dR: false, focus: false },
  review: { g: 220, d: 560, gR: false, dR: false, focus: false },
  wide: { g: 244, d: 372, gR: true, dR: true, focus: false },
  focus: { gR: true, dR: true, focus: true },
};
function mise(nomM) { Object.assign(MISE, MISES[nomM]); appliquerMise(); }
function basculerFocus() { if (MISE.focus) mise('draw'); else mise('focus'); }
appliquerMise(false);

/* ---------- Nouvelle police : préréglages et taille de grille ---------- */
let choixPreset = 'classic';
function ouvrirNouveau() {
  $('nListe').innerHTML = PRESETS_POLICE.map((q) => `<button type="button" role="option" data-id="${ESC(q.id)}"><b>${ESC(q.nom)}</b><span>${q.fichier ? '13 px' : q.ascent + q.descent + ' px'}</span><small>${ESC(q.quoi)}</small></button>`).join('');
  $('nListe').querySelectorAll('button').forEach((b) => b.onclick = () => { choixPreset = b.dataset.id; majNouveau(); });
  majNouveau();
  $('nouveau').hidden = false;
  $('nForm').nom.focus();
}
function majNouveau() {
  const q = PRESETS_POLICE.find((x) => x.id === choixPreset);
  $('nListe').querySelectorAll('button').forEach((b) => b.setAttribute('aria-selected', b.dataset.id === choixPreset));
  const f = $('nForm');
  const champs = ['ascent', 'descent', 'cap', 'x', 'w', 'esp'];
  champs.forEach((k) => { f[k].disabled = !!q.fichier; if (!q.fichier) f[k].value = q[k]; });
  f.accents.disabled = !!q.fichier;
  const H = q.fichier ? 13 : +f.ascent.value + +f.descent.value;
  $('nInfo').textContent = q.fichier ? 'A finished font to start from: every glyph is drawn, ready to change.' : `${H} rows per letter, ${f.w.value} columns wide. Sharp at ${H}, ${H * 2}, ${H * 3} px. Every glyph starts empty with the guides in place.`;
  apercuGrille();
}
function apercuGrille() {
  const q = PRESETS_POLICE.find((x) => x.id === choixPreset), f = $('nForm');
  const A = q.fichier ? 11 : +f.ascent.value, D = q.fichier ? 2 : +f.descent.value, cap = q.fichier ? 8 : +f.cap.value, xh = q.fichier ? 6 : +f.x.value, w = q.fichier ? 6 : +f.w.value;
  const H = A + D, cols = w * 3 + 4;
  const t = Math.max(3, Math.min(14, Math.floor(Math.min(($('nForm').clientWidth - 34) / cols, 150 / H))));
  const ctx = net($('nApercu'), cols * t + 1, H * t + 1);
  ctx.fillStyle = v('--blanc'); ctx.fillRect(0, 0, cols * t, H * t);
  ctx.fillStyle = v('--trait');
  for (let x = 0; x <= cols; x++) ctx.fillRect(x * t, 0, 1, H * t);
  for (let y = 0; y <= H; y++) ctx.fillRect(0, y * t, cols * t, 1);
  ctx.fillStyle = 'rgba(23,24,28,.06)';
  for (let k = 0; k < 3; k++) ctx.fillRect((1 + k * (w + 1)) * t, (A - cap) * t, w * t, cap * t);
  ctx.fillStyle = v('--ajout'); ctx.fillRect(0, (A - xh) * t, cols * t, 1);
  ctx.fillStyle = v('--encre'); ctx.fillRect(0, A * t - 1, cols * t, 2);
}
$('nForm').addEventListener('input', (e) => { if (e.target.name !== 'nom') { $('nInfo').textContent = ''; apercuGrille(); } });
$('nForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const q = PRESETS_POLICE.find((x) => x.id === choixPreset), f = $('nForm');
  let t;
  if (q.fichier) t = await (await fetch(q.fichier)).text();
  else t = vierge({ nom: f.nom.value.trim() || 'Untitled', ascent: +f.ascent.value, descent: +f.descent.value, cap: +f.cap.value, x: +f.x.value, w: +f.w.value, esp: +f.esp.value, accents: f.accents.checked });
  const nomF = (f.nom.value.trim() || 'untitled').toLowerCase().replace(/[^a-z0-9]+/g, '-');
  $('nouveau').hidden = true;
  ouvrirTexte(t, nomF + '.txt');
});
document.querySelectorAll('[data-fermer]').forEach((b) => b.onclick = () => { $('nouveau').hidden = true; });
$('nouveau').onclick = (e) => { if (e.target === $('nouveau')) $('nouveau').hidden = true; };
function ouvrirTexte(t, nomF) {
  const q = lire(t);
  base = t; pb = q; hist = historique(t); stock.ecrire('pp.base', t);
  $('nomFichier').textContent = nomF;
  FICHIER = nomF.replace(/\.txt$/i, ''); stock.ecrire('pp.fichier', FICHIER);
  nom = q.glyphes.has('a') ? 'a' : [...q.glyphes.keys()][0];
  feuilleCv.cle = null;
  changer(t, { garder: false });
}

/* ---------- En direct avec le fichier sur le disque ----------
 * Lancé par `node cli/serve.mjs police.txt`, l'atelier lit et écrit ce fichier :
 * quand un agent IA le modifie, la page se met à jour ; quand on dessine, le
 * fichier est réécrit. Les deux travaillent sur la même source. */
let dernierEcrit = null, minuteur = null;
function ecrireDisque() {
  if (!direct) return;
  clearTimeout(minuteur);
  minuteur = setTimeout(async () => {
    dernierEcrit = texte;
    try { await fetch('/api/font', { method: 'PUT', body: texte, headers: { 'x-hashfont-token': jetonDirect, 'content-type': 'text/plain' } }); $('direct').textContent = 'Live'; } catch { $('direct').textContent = 'Offline'; }
  }, 250);
}
let jetonDirect = '';
async function brancherDisque() {
  // le jeton donné par `hashfont edit` dans l'adresse ; on le garde pour la session et on l'efface de l'adresse
  const q = new URLSearchParams(location.search);
  jetonDirect = q.get('t') || sessionStorage.getItem('hashfont.jeton') || '';
  if (q.get('t')) { try { sessionStorage.setItem('hashfont.jeton', jetonDirect); } catch {} q.delete('t'); history.replaceState(null, '', location.pathname + (q.toString() ? '?' + q : '') + location.hash); }
  if (!jetonDirect) return false;
  let r;
  try { r = await fetch('/api/font', { cache: 'no-store', headers: { 'x-hashfont-token': jetonDirect } }); } catch { return false; }
  if (!r.ok) return false;
  let info = {}; try { info = JSON.parse(decodeURIComponent(r.headers.get('x-font-info') || '%7B%7D')); } catch {}
  const t = await r.text();
  direct = true;
  $('direct').hidden = false;
  base = t; texte = t; FICHIER = (info.nom || 'font.txt').replace(/\.txt$/, '');
  $('nomFichier').textContent = info.nom || 'font.txt';
  const ev = new EventSource('/api/events?t=' + jetonDirect);
  ev.onmessage = async () => {
    const t2 = await (await fetch('/api/font', { cache: 'no-store', headers: { 'x-hashfont-token': jetonDirect } })).text();
    if (t2 === texte || t2 === dernierEcrit) return;
    texte = t2; p = lire(t2); hist.pousser(t2);
    $('direct').textContent = 'Updated from disk';
    setTimeout(() => { $('direct').textContent = 'Live'; }, 1800);
    rendre('tout');
  };
  return true;
}

/* ---------- Départ ---------- */
const initial = await (await fetch('../fonts/carreau.txt')).text();
base = stock.lire('pp.base') || initial;
texte = stock.lire('pp.texte') || base;
const params = new URLSearchParams(location.search);
if (params.has('neuf')) { base = initial; texte = initial; }
if (params.has('demo')) {
  // quelques retouches de travail, pour voir le diff à l'ouverture
  base = initial; texte = initial;
  const q = lire(texte);
  const rs = grille(q, 'a').map((r) => [...r]);
  ['.#####', '##..##', '##..##', '##..##', '##..##', '.#####'].forEach((r, k) => { rs[5 + k] = [...r]; });
  texte = remplacer(q, 'a', rs.map((r) => r.join('')));
  const q2 = lire(texte);
  const g = grille(q2, 'g').map((r) => [...r]);
  g[12] = [...'#####.']; g[11] = [...'....##'];
  texte = remplacer(q2, 'g', g.map((r) => r.join('')));
}
if (location.hash.startsWith('#f=')) { try { base = texte = await decompresser(deb64(location.hash.slice(3))); FICHIER = 'shared'; } catch { console.warn('bad share link'); } }
else if (!params.has('demo')) await brancherDisque();
if (!direct && FICHIER === 'carreau' && stock.lire('pp.fichier')) FICHIER = stock.lire('pp.fichier');
$('nomFichier').textContent = FICHIER + '.txt';
pb = lire(base);
p = lire(texte);
hist = historique(texte);
choisirOutil('crayon');
poserAstuces();
rendre('tout');
window.__texte = () => texte;
/* Quand on élargit ou réduit une colonne, l'aperçu et le spécimen se recomposent. */
const largeurs = new Map();
const suivre = (el, f) => new ResizeObserver(() => { const w = Math.round(el.clientWidth); if (largeurs.get(el) === w) return; largeurs.set(el, w); requestAnimationFrame(f); }).observe(el);
suivre(document.querySelector('.apercu'), apercu);
suivre($('cascade'), specimen);
/* Hors ligne et installable, seulement quand la page est servie en ligne (pas par hashfont edit). */
if ('serviceWorker' in navigator && !direct && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
window.__feuille = feuilleCv;
window.__ouvrir = ouvrirTexte;
/* La feuille suit la place dont elle dispose (fenêtre, aperçu qui change de hauteur). */

