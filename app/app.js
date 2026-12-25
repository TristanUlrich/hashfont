/* L'atelier : la feuille de calcul pour dessiner, le diff pour relire, le spécimen
 * pour voir, l'export pour emporter. Tout part du texte source et y revient. */
import { lire, grille, basculer, largeurGlyphe, remplacer, ajouterGlyphe, supprimerGlyphe, renommerGlyphe, reglerMeta, reglerCrenage, groupeDe, rejoindreGroupe, quitterGroupe, fusionner, historique, telecharger, net, poser, ecrire, couper, hauteur, couverture, JEUX_PLUS } from '../core/format.js';
import { exporter } from '../core/export.js';
import { bdf, yaff, planche, css as cssFont, minecraft, playdate, fntWindows } from '../core/formats.js';
import { atlas, png as pngAtlas, bmfont, bmfontXML, adafruitGFX } from '../core/moteurs.js';
import { PRESETS as PRESETS_POLICE, vierge, doubler, ajouterAccents, lettreComposee, regrille } from '../core/creer.js';
import { deriver, STYLES } from '../core/styles.js';
import { PRESETS as ESSAIS, texteEssai } from './textes.js';
import { controler, cibles } from '../core/controle.js';
import { COLLECTIONS } from '../core/collections.js';
import { Feuille } from './feuille.js';
import { logoVivant } from './logo-vivant.js';
import { htmlPied, animerPied } from './pied.js';
import { arriver as arriverRideau, fermer as fermerRideau, brancherLiens } from './rideau.js';
let demarre = false;   // vrai une fois l'outil construit : le rideau ne joue pas pendant le démarrage
import { importer, depuisPlanche, lireBMFont, depuisBMFont } from '../core/importer.js';
let memoCtrl = null;
const controlerMemo = () => { if (!memoCtrl || memoCtrl.t !== texte) memoCtrl = { t: texte, r: controler(p) }; return memoCtrl.r; };

const $ = (id) => document.getElementById(id);
const VERSION_HF = '0.17.0';
const v = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const COL = (k) => { let s = ''; k++; while (k) { s = String.fromCharCode(65 + ((k - 1) % 26)) + s; k = Math.floor((k - 1) / 26); } return s; };
const ESC = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
const stock = { lire(k) { try { return localStorage.getItem('hashfont.' + k.replace(/^pp\./, '')); } catch { return null; } }, ecrire(k, x) { try { localStorage.setItem('hashfont.' + k.replace(/^pp\./, ''), x); return true; } catch { return false; } } };
/* Les grandes polices (chinois, coréen, Unifont) dépassent les 5 Mo environ que le stockage
 * local garde par site. Elles vont alors dans la base du navigateur (IndexedDB), et une marque
 * dans le stockage local dit où les relire à la visite suivante. */
const IDB = {
  ouvrir() { return this.db || (this.db = new Promise((ok, ko) => { const r = indexedDB.open('hashfont', 1); r.onupgradeneeded = () => r.result.createObjectStore('textes'); r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); })); },
  async lire(k) { try { const db = await this.ouvrir(); return await new Promise((ok) => { const q = db.transaction('textes').objectStore('textes').get(k); q.onsuccess = () => ok(q.result ?? null); q.onerror = () => ok(null); }); } catch { return null; } },
  async ecrire(k, v) { try { const db = await this.ouvrir(); return await new Promise((ok) => { const tx = db.transaction('textes', 'readwrite'); tx.objectStore('textes').put(v, k); tx.oncomplete = () => ok(true); tx.onerror = tx.onabort = () => ok(false); }); } catch { return false; } }, // vrai si c'est écrit
};
const enAttenteIdb = {};
// une grande police ne passe pas par le stockage local, donc pas par son événement : les autres fenêtres sont prévenues ici
const canal = 'BroadcastChannel' in window ? new BroadcastChannel('hashfont') : null;
const grande = () => { try { return !!localStorage.getItem('hashfont.texte@idb'); } catch { return false; } };
const partirIdb = async (cle, v) => { if (await IDB.ecrire(cle, v) && grande()) canal?.postMessage(cle); };
function plusTardIdb(cle, v) {
  clearTimeout(enAttenteIdb[cle]?.t);
  enAttenteIdb[cle] = { v, t: setTimeout(() => { delete enAttenteIdb[cle]; partirIdb(cle, v); }, 400) };
}
function garderTexte(cle, t) {
  if (cle === 'texte') poSuivre();
  if (stock.ecrire('pp.' + cle, t)) { try { localStorage.removeItem('hashfont.' + cle + '@idb'); } catch {} return true; }
  try { localStorage.removeItem('hashfont.' + cle); localStorage.setItem('hashfont.' + cle + '@idb', '1'); } catch {}
  plusTardIdb(cle, t);
  return false;
}
// quitter la page n'attend pas : ce qui reste à écrire part tout de suite
addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') for (const [k, e] of Object.entries(enAttenteIdb)) { clearTimeout(e.t); delete enAttenteIdb[k]; partirIdb(k, e.v); } });
const depuisIdb = async (cle) => { try { return localStorage.getItem('hashfont.' + cle + '@idb') ? await IDB.lire(cle) : null; } catch { return null; } };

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
  fantome: '<rect x="4.5" y="8" width="10.5" height="11.5" rx="1.5" stroke-dasharray="2 2.2"/><rect x="9" y="4.5" width="10.5" height="11.5" rx="1.5"/>',
  image: '<rect x="4" y="5" width="16" height="14" rx="1.5"/><path d="M4.5 16.5l4.5-4.5 4 4 2.5-2.5 4 4"/><circle cx="15.5" cy="9.5" r="1.4"/>',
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
  // le navigateur garde environ 5 Mo par site : une police plus lourde n'y tient pas, on le dit une fois
  garderTexte('texte', t);
  ecrireDisque();
  rendre(rendu);
}

function accepterTout() { base = texte; pb = lire(base); garderTexte('base', base); poSuivre(); rendre('tout'); }

/* Ce qui a changé depuis la version enregistrée, glyphe par glyphe. */
let memoCh = null;
function changes() {
  if (memoCh && memoCh.t === texte && memoCh.b === base) return memoCh.r;
  const r = calculerChanges();
  memoCh = { t: texte, b: base, r };
  return r;
}
// Pour chaque ligne du fichier, le glyphe dont elle est une rangée (calculé une fois par lecture).
const proprios = new WeakMap();
function proprietaires(q) {
  let o = proprios.get(q);
  if (!o) { o = new Array(q.lignes.length); for (const [n, g] of q.glyphes) for (const r of g.rangs) o[r] = n; proprios.set(q, o); }
  return o;
}
function comparerGlyphe(n) {
  const a = pb.glyphes.has(n) ? grille(pb, n) : null, b = grille(p, n);
  if (a && a.join() === b.join()) return null;
  let plus = 0, moins = 0;
  const W = Math.max(b[0].length, a ? a[0].length : 0);
  for (let y = 0; y < b.length; y++) for (let x = 0; x < W; x++) {
    const A = a && a[y] && a[y][x] === '#', B = b[y][x] === '#';
    if (B && !A) plus++; if (A && !B) moins++;
  }
  return { n, plus, moins, nouveau: !a };
}
function calculerChanges() {
  // Le plus souvent seules des rangées ont bougé (un pixel, un trait) : on ne compare que les
  // glyphes de ces lignes, au lieu des 57 000 d'Unifont (2,6 s par pixel avant). Si autre chose a
  // changé (un nom, un réglage, des lignes en plus), on compare tout.
  let noms = null;
  if (p.lignes.length === pb.lignes.length && p.glyphes.size === pb.glyphes.size) {
    const L = p.lignes, B = pb.lignes, oP = proprietaires(p), oB = proprietaires(pb), vus = new Set();
    noms = [];
    for (let i = 0; i < L.length; i++) {
      if (L[i] === B[i]) continue;
      const n = oP[i];
      if (n === undefined || oB[i] !== n) { noms = null; break; }
      if (!vus.has(n)) { vus.add(n); noms.push(n); }
    }
  }
  const out = [];
  let tp = 0, tm = 0;
  for (const n of noms || p.glyphes.keys()) {
    const c = comparerGlyphe(n);
    if (!c) continue;
    out.push(c); tp += c.plus; tm += c.moins;
  }
  // même ordre que le fichier, comme avant
  if (noms) { const rang = new Map([...p.glyphes.keys()].map((n, i) => [n, i])); out.sort((x, y) => rang.get(x.n) - rang.get(y.n)); }
  return { liste: out, plus: tp, moins: tm };
}

/* ---------- La colonne des glyphes ---------- */
const GROUPES = [
  ['Uppercase', (n) => /^[A-Z]$/.test(n)],
  ['Lowercase', (n) => /^[a-zß]$/.test(n)],
  ['Figures', (n) => /^[0-9]$/.test(n)],
  ['Punctuation', (n) => [...n].length === 1 && !/^[A-Za-z0-9]$/.test(n) && !/\p{L}/u.test(n)],
  ['Letters with marks', (n) => [...n].length === 1 && /\p{L}/u.test(n) && /\p{Script=Latin}/u.test(n) && !/^[A-Za-zß]$/.test(n)],
  ['Greek', (n) => [...n].length === 1 && /\p{L}/u.test(n) && /\p{Script=Greek}/u.test(n)],
  ['Cyrillic', (n) => [...n].length === 1 && /\p{L}/u.test(n) && /\p{Script=Cyrillic}/u.test(n)],
  ['Other letters', (n) => [...n].length === 1 && /\p{L}/u.test(n) && !/[\p{Script=Latin}\p{Script=Greek}\p{Script=Cyrillic}]/u.test(n)],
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
  k.fillStyle = v('--encre');
  r.forEach((row, y) => [...row].forEach((c, x) => c === '#' && k.fillRect(x * pp, y * pp, pp, pp)));
}
let cleColonne = '', vuColonne = null;
const groupesOuverts = new Set();
function colonne(filtre = '') {
  const box = $('groupes');
  const cle = tousLesNoms().join('\u0001') + '|' + filtre;
  if (cle === cleColonne) { majColonne(); return; }
  cleColonne = cle;
  const ch = new Set(changes().liste.map((c) => c.n));
  const f = filtre.trim().toLowerCase();
  const tous = tousLesNoms().filter((n) => !f || n.toLowerCase().includes(f) || (n.codePointAt(0).toString(16) === f.replace(/^u\+/, '')));
  box.innerHTML = '';
  if (vuColonne) vuColonne.disconnect();
  vuColonne = new IntersectionObserver((es) => es.forEach((e) => { if (!e.isIntersecting) return; const b = e.target; vuColonne.unobserve(b); b._vu = true; vignette(b.firstChild, b.dataset.n, b.dataset.n === nom); }), { root: box, rootMargin: '400px 0px' });
  for (const [titre, test] of GROUPES) {
    const ns = tous.filter((n) => test(n) && n !== 'space').concat(titre === 'Punctuation' && tous.includes('space') ? ['space'] : []);
    if (!ns.length) continue;
    const g = document.createElement('section');
    g.className = 'groupe';
    g.innerHTML = `<h3>${titre} <span>${ns.length}</span></h3><div class="cases"></div>`;
    const cases = g.lastChild;
    // les très grandes polices (chinois, coréen) : 400 cases par groupe, le reste sur demande
    const montres = ns.length > 400 && !groupesOuverts.has(titre) ? ns.slice(0, 400) : ns;
    if (montres.length < ns.length) {
      const plus = document.createElement('button');
      plus.className = 'btn tous-g'; plus.textContent = `Show all ${ns.length.toLocaleString('en-US')}`;
      plus.onclick = () => { groupesOuverts.add(titre); cleColonne = ''; colonne($('chercher').value); };
      g.append(plus);
    }
    for (const n of montres) {
      const b = document.createElement('button');
      b.className = 'case' + (p.composes.has(n) ? ' compose' : '') + (ch.has(n) ? ' change' : '');
      b.title = (n === 'space' ? 'Space' : n) + (p.composes.has(n) ? ' (composed)' : '');
      b.setAttribute('aria-label', b.title);
      b.toggleAttribute('aria-current', n === nom);
      b.dataset.n = n;
      b.append(document.createElement('canvas'));
      b.onclick = () => choisir(n);
      cases.append(b);
      // la place de la vignette est réservée tout de suite, le dessin attend qu'elle soit à l'écran
      const r = grille(p, n), cv = b.firstChild;
      if (r) { cv.width = 1; cv.height = 1; cv.style.width = r[0].length * 2 + 'px'; cv.style.height = r.length * 2 + 'px'; }
      vuColonne.observe(b);
    }
    box.append(g);
  }
  // la couverture par langue, avec sa règle : caractères du jeu présents dans la police
  const cv = document.createElement('div');
  cv.className = 'couverture';
  cv.innerHTML = couvertureCol();
  box.append(cv);
}
// tant que l'alphabet n'est pas fini, il passe devant : un premier but plus proche que les 95 signes de Basic Latin
function couvertureCol() {
  const lettres = couverture(p, { Letters: [...'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz'] }).filter((c) => c.manque.length);
  return '<h3 style="margin:0;font-size:12px;font-weight:500;color:var(--gris)">Coverage</h3>' + [...lettres, ...couverture(p)].map((c) =>
    `<div class="l" title="${c.manque.length ? 'Missing: ' + ESC(c.manque.join(' ')) : 'Complete'}"><b>${c.nom}</b><span>${c.ok}/${c.total}</span><div class="jauge"><i style="width:${(100 * c.ok) / c.total}%"></i></div></div>`).join('');
}
let cleOnglets = '';
matchMedia('(max-width: 1099px)').addEventListener('change', (e) => { if (e.matches) { cleOnglets = ''; onglets(); } });
function onglets() {
  const box = $('tabsMobile');
  if (innerWidth >= 1100) return; // la barre n'existe que sur téléphone et tablette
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
    if (b._vu && (actif || etaitActif || p.composes.has(n) || ch.has(n))) vignette(b.firstChild, n, actif);
  }
  const cv = $('groupes').querySelector('.couverture');
  if (cv) cv.innerHTML = couvertureCol();
}
/* ---------- La feuille (canvas, voir feuille.js) ---------- */
let selection = null, fantome = 'off', imageRef = null, geste = null;
// pour les démos filmées (outils/video) : le centre d'une case de la grille, en pixels d'écran
window.__case = (x, y) => { const f = feuilleCv, r = f.cv.getBoundingClientRect(), k = r.width / f.cv.offsetWidth; return [r.left + k * (f.G + f.ox + (x + 0.5) * f.c), r.top + k * (f.T + f.oy + (y + 0.5) * f.c)]; };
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
  $('fantomeBtn')?.setAttribute('aria-pressed', fantome !== 'off'); $('imageRefBtn')?.setAttribute('aria-pressed', !!imageRef);
  const lectureSeule = !p.glyphes.has(nom) || vue === 'avant';
  const r = vue === 'avant' && pb.glyphes.has(nom) ? grille(pb, nom) : grille(p, nom);
  const H = r.length, W = r[0].length;
  const A = p.meta.ascent || 9, cap = p.meta['cap-height'] || 7, xh = p.meta['x-height'] || 5;
  const a = pb.glyphes.has(nom) ? grille(pb, nom) : null;
  let fant = null;
  if (fantome === 'saved') fant = a;
  else if (fantome === 'police') fant = voFantome(r, A);
  else if (fantome === 'reference') { const ref = /^[A-Z0-9]$/.test(nom) ? 'H' : 'n'; fant = ref !== nom ? grille(p, ref) : null; }
  const cle = nom + '|' + W + '|' + H;
  if (feuilleCv.cle !== cle) { feuilleCv.rangsAvant = feuilleCv.d.rangs; feuilleCv.cle = cle; feuilleCv.d.rangs = r; feuilleCv.ajuster(); }
  feuilleCv.regler({
    nom, rangs: r, base: a, montrer: vue === 'diff' && !!a, lecture: lectureSeule, ici,
    metrique: { cap: A - cap, x: A - xh, base: A, fixe: p.meta['fixed-width'] || null },
    axe: symetrie ? W / 2 : null, selection, fantome: fant, fantomeBleu: fantome === 'police', image: imageRef,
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
  // la rangée du curseur, éclairée aussi dans la source : une ligne de la grille = une ligne de texte
  const rg = $('codeRendu')?.querySelectorAll('.c-rg');
  if (rg) rg.forEach((e, i) => e.classList.toggle('c-ici', i === y));
  // la ligne du bas suit le dessin : sans ça, elle gardait l'état d'avant le clic (retour de Maya)
  if (survoler.xy) survoler(...survoler.xy);
  $('aideRangee').className = 'aide-rangee';
  $('aideRangee').textContent = selection ? `selection ${selection.w} × ${selection.h}, arrows move it, Delete clears it` : x < r[0].length ? `${r[y][x] === '#' ? 'filled' : 'empty'}, row ${y + 1} of ${r.length}` : 'outside the glyph: paint here to widen it';
}
function survoler(x, y) {
  survoler.xy = x === null ? null : [x, y];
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
    feuilleCv.regler({ flottant: null }); feuilleCv.sansAnim = true;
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
  garderTexte('texte', texte);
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
$('fantomeBtn').onclick = () => regardFantome(fantome === 'off' ? 'reference' : 'off');
$('imageRefBtn').onclick = () => { if (imageRef) { imageRef = null; feuille(); } else placerReference(); };
$('versImport').onclick = () => $('fichierIn').click();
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
  const box = $('insp'); box.dataset.onglet = onglet;
  const ch = changes();
  $('nbChanges').textContent = ch.liste.length || '';
  if (p.glyphes.size <= 5000 || onglet === 'controle') { const nc = controlerMemo().filter((c) => c.niveau !== 'info').length; $('nbCtrl').textContent = nc || ''; }
  else { clearTimeout(inspecteur._c); inspecteur._c = setTimeout(() => (window.requestIdleCallback || setTimeout)(() => { const nc = controlerMemo().filter((c) => c.niveau !== 'info').length; $('nbCtrl').textContent = nc || ''; }), 1500); }
  document.querySelectorAll('[data-insp]').forEach((b) => b.setAttribute('aria-selected', b.dataset.insp === onglet));
  if (onglet === 'changes') {
    let h = ch.liste.length
      ? `<p class="resume">${ch.plus ? `<i>+${ch.plus}</i>` : ''} ${ch.moins ? `<u>−${ch.moins}</u>` : ''} pixels in ${ch.liste.length} glyph${ch.liste.length > 1 ? 's' : ''}</p><div class="liste-ch" id="listeCh"></div>`
      : '<p class="vide">No changes since the saved version. Draw something and it appears here, line by line, as git will record it.</p>';
    h += patch();
    if (ch.liste.length) h += `<div class="rangee-btn"><button class="btn" id="revenir">Revert this glyph</button><button class="btn" id="enregistrer" data-astuce="Accept the changes|Every glyph's current drawing becomes the new reference: the blue and orange marks disappear.">Accept all ${ch.liste.length}</button></div>`;
    const V = versions();
    h += `${V.length ? '<h4>Versions</h4>' : ''}${V.length ? `<div class="versions">${V.map((x, i) => `<button data-v="${i}"><span>${ESC(x.nom)}</span><small>${new Date(x.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</small></button>`).join('')}</div>` : ''}<button class="btn" id="nvVersion">Save a version</button>`;
    box.innerHTML = h;
    box.querySelectorAll('[data-v]').forEach((b) => b.onclick = () => comparerAvec(+b.dataset.v));
    $('nvVersion').onclick = () => enregistrerVersion();
    const l = $('listeCh');
    if (l) for (const c of ch.liste) {
      const b = document.createElement('button');
      b.toggleAttribute('aria-current', c.n === nom);
      b.innerHTML = `<canvas></canvas><span>${ESC(c.n === 'space' ? 'Space' : c.n)}</span><small>${c.plus ? `<i>+${c.plus}</i>` : ''} ${c.moins ? `<u>−${c.moins}</u>` : ''}</small>`;
      b.onclick = () => choisir(c.n);
      l.append(b);
      vignette(b.firstChild, c.n, false, 2);
    }
    $('revenir') && ($('revenir').onclick = () => { if (pb.glyphes.has(nom)) { const t = remplacer(p, nom, grille(pb, nom)); t && changer(t); } });
    $('enregistrer') && ($('enregistrer').onclick = accepterTout);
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
    // les règles de crénage qui touchent ce glyphe : lettre à lettre, ou par son groupe
    const grp = groupeDe(p, nom);
    const regles = (p.kerns || []).filter((k) => [k.a, k.b].some((x) => x === nom || (grp && x === '@' + grp)));
    const compose = p.composes.get(nom);
    const dessines = [...p.glyphes.keys()], ici = dessines.indexOf(nom);
    const voisins = ici < 0 || compose ? [] : [dessines[ici - 1], dessines[ici + 1]].map((k) => (k ? { k, r: grille(p, k) } : null));
    const avecVoisins = voisins.length && Math.max(W, ...voisins.filter(Boolean).map((x) => x.r[0].length)) <= 10;
    const voisin = (x, cote) => (x ? `<button class="gi-voisin" data-aller="${ESC(x.k)}" data-astuce="${cote === 'avant' ? 'Before' : 'After'} in the file|Open ${ESC(x.k === 'space' ? 'Space' : x.k)}"><b>${ESC(x.k === 'space' ? 'Space' : x.k)}</b><pre>${x.r.join('\n')}</pre></button>` : '<span class="gi-voisin vide-v"></span>');
    box.innerHTML = `<div class="gi-carte gi-hero"><div class="g-tete"><span class="g-nom-t">${ESC(nom === 'space' ? 'Space' : nom)}</span><span class="g-code">${ch1 ? 'U+' + ch1.codePointAt(0).toString(16).toUpperCase().padStart(4, '0') : 'part'}${compose ? ' · composed' : ''}</span></div>
    <div class="g-tailles" data-astuce="The glyph at its real size, then at every whole multiple that fits: what people will see on screen.">${[1, 2, 3, 4, 6, 8].map((k) => `<figure><canvas data-k="${k}"></canvas><figcaption>${H * k} px</figcaption></figure>`).join('')}</div>
    <dl class="gi-mesures">
      <div data-astuce="Width|Columns of the drawing, empty ones included."><dt>Width</dt><dd>${W}<small>px</small></dd></div>
      <div data-astuce="Advance|Room the glyph takes in a line: its width plus the letter spacing."><dt>Advance</dt><dd>${W + esp}<small>px</small></dd></div>
      <div data-astuce="Side space|Empty columns on each side of the ink: ${g} px left, ${d} px right. They set how close neighbours come."><dt>Sides</dt><dd>${g}<i>·</i>${d}<small>px</small></dd></div>
    </dl></div>
    <div class="gi-carte gi-source"><h4 class="aide-h"><button class="aide-lien" data-learn="file" data-astuce="Source|Open the lesson in Learn.">Source</button></h4>
    ${compose ? `<pre class="code-lu"><span class="c-e">${ESC(nom)}</span> = ${compose.map((s, k) => `${ESC(s.nom)}${s.dy ? (s.dy < 0 ? ' up ' + -s.dy : ' down ' + s.dy) : ''}`).join(' + ')}</pre><p class="vide">A composed glyph is not drawn: it is a letter plus a mark. Edit the parts and it follows.</p>`
      : `<div class="gi-src${avecVoisins ? ' trois' : ''}">${avecVoisins ? voisin(voisins[0], 'avant') : ''}<div class="code" id="code"><div class="gouttiere" id="gouttiere"></div><div class="zone"><pre id="codeRendu" aria-hidden="true"></pre><textarea id="codeTxt" spellcheck="false" autocomplete="off" autocapitalize="off" aria-label="Source of ${ESC(nom)}"></textarea></div></div>${avecVoisins ? voisin(voisins[1], 'apres') : ''}</div><p class="code-etat" id="codeEtat" aria-live="polite"></p>`}</div>
    <div class="gi-carte gi-liens">
      <div class="gi-rang"><h4 class="aide-h"><button class="aide-lien" data-learn="compose" data-astuce="Used by|Letters built from this one, like é from e. Open the lesson in Learn.">Used by</button></h4>${utilise.length ? `<div class="liens">${utilise.map((k) => `<button data-aller="${ESC(k)}" data-astuce="Open ${ESC(k)}" aria-label="${ESC(k)}"><canvas></canvas></button>`).join('')}</div>` : '<span class="gi-aucun">None</span>'}</div>
    </div>
    <div class="gi-carte gi-liens gi-cren" aria-label="Kerning">
      <h4 class="aide-h gc-titre"><button class="aide-lien" data-learn="width" data-astuce="Kerning|Pairs moved closer when they look apart, like T and o. Open the lesson in Learn.">Kerning</button></h4>
      <div class="gi-rang"><span class="gc-l">Kerns like</span><div class="gc-comme" id="gcComme"></div></div>
      <div class="gi-rang gc-haut"><span class="gc-l">Pairs</span>${regles.length ? '<div class="paires" id="paires"></div>' : '<span class="gi-aucun">None</span>'}</div>
    </div>`;
    box.querySelectorAll('[data-aller]').forEach((b) => { b.onclick = () => choisir(b.dataset.aller); const cv = b.querySelector('canvas'); if (cv) vignette(cv, b.dataset.aller, false, 2); });

    box.querySelectorAll('.g-tailles canvas').forEach((cv) => { const { k: ctx, pp } = toile(cv, W, H, +cv.dataset.k); ctx.fillStyle = v('--encre'); r.forEach((row, y) => [...row].forEach((q, x) => q === '#' && ctx.fillRect(x * pp, y * pp, pp, pp))); });
    { // autant de tailles que la place en tient (trois au moins), chacune au centre de sa colonne,
      // colonnes égales, donc à trois tailles chacune tombe au-dessus d'une carte de mesure
      const t = box.querySelector('.g-tailles'); if (t) {
        const L = t.clientWidth, larg = () => [...t.children].reduce((n, f) => n + f.querySelector('canvas').offsetWidth + 12, 0);
        while (t.children.length > 3) t.lastElementChild.remove();
        while (t.children.length > 1 && larg() > L) t.lastElementChild.remove();
        t.style.gridTemplateColumns = `repeat(${t.children.length}, minmax(0, 1fr))`;
      } }
    if (!compose) brancherCode();
    carteCrenage(grp, regles);
    voPoser(box);
    return;
  }
  if (onglet === 'learn') { apprendre(box); return; }
  if (onglet === 'controle') {
    const cs = controlerMemo();
    const n = { error: 0, warn: 0, info: 0 }; cs.forEach((c) => n[c.niveau]++);
    const NOMS = { error: ['Errors', 'Fix these before exporting.'], warn: ['Warnings', ''], info: ['Notes', ''] };
    if (filtreCtrl !== 'all' && !n[filtreCtrl]) filtreCtrl = 'all'; // tout corrigé dans ce filtre : ses boutons s'en vont, les autres problèmes doivent rester visibles
    const vus = filtreCtrl === 'all' ? cs : cs.filter((c) => c.niveau === filtreCtrl);
    let h = `<div class="ck-bilan ${n.error ? 'ck-mal' : 'ck-bien'}"><b>${n.error ? `${n.error} error${n.error > 1 ? 's' : ''} to fix` : 'Ready to export'}</b><span>${n.error ? 'Click a problem to open the glyph.' : [n.warn && `${n.warn} warning${n.warn === 1 ? '' : 's'}`, n.info && `${n.info} note${n.info === 1 ? '' : 's'}`].filter(Boolean).join(', ') || 'Nothing to report.'}</span></div>`;
    // pour quoi la police est prête : ce que l'export donnera, cible par cible
    const ascii = couverture(p)[0], langues = couverture(p).slice(1).filter((x) => !x.manque.length).map((x) => x.nom);
    const OUI = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 8.5l3 3 6-7"/></svg>', NON = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="8" cy="8" r="5.5"/></svg>';
    const pret = (ok, titre, detail) => `<div class="${ok ? 'ck-oui' : 'ck-non'}">${ok ? OUI : NON}<b>${titre}</b><small>${detail}</small></div>`;
    h += `<h4 class="aide-h">Ready for</h4><div class="ck-pret">${pret(!n.error, 'Websites, apps and game engines', n.error ? 'Fix the errors first.' : 'TTF, WOFF2 and BMFont export as they are.')}${pret(!n.error && !ascii.manque.length, 'Arduino and small screens', ascii.manque.length ? `${ascii.ok} of ${ascii.total} printable ASCII characters. The others print as nothing.` : 'Every printable ASCII character is there.')}${pret(langues.length > 0, 'Languages', langues.length ? `Complete for ${langues.join(', ')}.` : 'No language complete yet. See Font > Languages.')}</div>`;
    const categories = ['error', 'warn', 'info'].filter((k) => n[k]).length;
    if (categories > 1) h += `<div class="seg ck-filtres" role="group" aria-label="Filter">${[['all', 'All', cs.length], ['error', 'Errors', n.error], ['warn', 'Warnings', n.warn], ['info', 'Notes', n.info]].filter(([k, , c]) => k === 'all' || c).map(([k, t, c]) => `<button data-f="${k}" aria-pressed="${filtreCtrl === k}">${t} <b>${c}</b></button>`).join('')}</div>`;
    for (const niv of ['error', 'warn', 'info']) {
      const L = vus.filter((c) => c.niveau === niv);
      if (!L.length) continue;
      h += `<h4 class="aide-h">${NOMS[niv][0]} <span class="ck-n">${L.length}</span></h4>`;
      h += `${NOMS[niv][1] ? `<p class="ck-quoi">${NOMS[niv][1]}</p>` : ''}<div class="ck-liste">`;
      h += L.map((c) => `<button class="ck-ligne ck-${niv}" data-i="${cs.indexOf(c)}"${c.glyphe ? ` data-astuce="Open ${ESC(c.glyphe)}|Line ${c.ligne} of the file."` : ''}><span class="ck-point"></span><span class="ck-msg">${c.code === 'coverage' ? ESC(c.message.replace(/ Missing .*$/, ' Missing')) + ' ' + c.message.replace(/^.* Missing /, '').replace(/\.$/, '').split(' ').map((x) => `<span class="ck-creer" role="button" tabindex="0" data-creer="${ESC(x === 'space' ? ' ' : x)}" data-astuce="Add ${ESC(x)}|Creates the glyph and opens it.">${ESC(x)}</span>`).join(' ') : ESC(c.message)}</span><span class="ck-ou">${c.glyphe ? `<code>${ESC(c.glyphe === 'space' ? 'Space' : c.glyphe)}</code>` : ''}${c.code === 'coverage' ? '' : `<small>line ${c.ligne}</small>`}</span></button>`).join('');
      h += '</div>';
    }
    h += `<h4 class="aide-h">From the command line</h4><div class="cmd-copie"><code>hashfont check ${ESC(FICHIER)}.txt --json</code><button class="btn" data-copier-cmd>Copy</button></div>`;
    box.innerHTML = h;
    box.querySelector('[data-copier-cmd]').onclick = async (e) => { try { await navigator.clipboard.writeText(e.target.previousSibling.textContent); e.target.textContent = 'Copied'; setTimeout(() => { e.target.textContent = 'Copy'; }, 1400); } catch {} };
    // un caractère manquant se crée d'un clic
    box.querySelectorAll('[data-creer]').forEach((x) => { const go = (e) => { e.stopPropagation(); const n = x.dataset.creer === ' ' ? 'space' : x.dataset.creer; creerLettre(n); }; x.onclick = go; x.onkeydown = (e) => { if (e.key === 'Enter') go(e); }; });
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
    <dt>Ascent, descent</dt><dd>${ESC(p.meta.ascent ?? 9)}, ${ESC(p.meta.descent ?? 2)} px</dd>
    <dt>Cap height, x-height</dt><dd>${p.meta['cap-height']}, ${p.meta['x-height']} px</dd>
    <dt>Letter spacing</dt><dd>${p.meta.spacing ?? 1} px</dd>
    <dt>Drawn glyphs</dt><dd>${p.glyphes.size}</dd>
    <dt>Composed glyphs</dt><dd>${p.composes.size}</dd>
    <dt>Kerning pairs</dt><dd>${p.crenages.size}</dd>
    <dt>Sharp sizes</dt><dd>${[1, 2, 3, 4].map((k) => hauteur(p) * k).join(', ')} px</dd>
  </dl>
  <h4>Coverage</h4>
  <dl class="faits">${c.map((x) => `<dt>${x.nom}</dt><dd title="${x.manque.length ? 'Missing: ' + ESC(x.manque.join(' ')) : 'Complete'}">${Math.round((100 * x.ok) / x.total)} %</dd>`).join('')}</dl>
  ${p.erreurs.length ? `<h4>Problems</h4><p class="vide">${p.erreurs.map((e) => `line ${e.ligne}: ${ESC(e.message || e.texte)}`).join('<br>')}</p>` : ''}`;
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
  return `<h4>${ESC(nom === 'space' ? 'Space' : nom)}, lines ${g.debut + 1} to ${g.rangs.at(-1) + 1}</h4><div class="patch"><header><span>${ESC(FICHIER)}.txt</span><span>${b.filter((l, k) => l !== a[k]).length} rows</span></header><pre>${h}</pre></div>`;
}
document.querySelectorAll('[data-insp]').forEach((b) => b.onclick = () => { onglet = b.dataset.insp; inspecteur(); });



/* ---------- Onglet Font : les réglages de la police, modifiables ---------- */
const LICENCES = ['OFL-1.1', 'MIT', 'CC0-1.0', 'CC-BY-4.0', 'All rights reserved'];
function policeOnglet(box) {
  const c = couverture(p, JEUX_PLUS), langueOuverte = box.querySelector('.couv-d[open]')?.dataset.l;
  const m = p.meta, H = hauteur(p);
  const champ = (cle, lab, aide, type = 'text') => `<label class="f-champ" data-astuce="${ESC(lab)}|${ESC(aide)}"><span>${lab}</span><input name="${cle}" type="${type}" value="${ESC(m[cle] ?? '')}" autocomplete="off" spellcheck="false"></label>`;
  const nombre = (cle, lab, aide, val, min, max) => `<label class="fo-n" data-astuce="${ESC(lab)}|${ESC(aide)}"><span>${lab}</span><input name="${cle}" type="number" inputmode="numeric" value="${val}" min="${min}" max="${max}"${cle === 'fixed-width' ? ' placeholder="Off"' : ''}></label>`;
  const acc = ajouterAccents(p);
  const lic = m.license || 'none';
  box.innerHTML = `<div class="fo-tete"><canvas id="foNom" aria-label="${ESC(m.name || 'Untitled')}"></canvas><p>${H} px line · ${p.glyphes.size + p.composes.size} glyphs · ${ESC(lic)}</p></div>
  <form class="f-form" id="fForm">
    ${champ('name', 'Name', 'The family name written into the exported font. Apps list the font under this name.')}
    ${champ('author', 'Author', 'Your name, written into the font files.')}
    <label class="f-champ" data-astuce="License|How others may use your font. OFL is the usual open license for fonts."><span>License</span><select name="license">${[...new Set([...LICENCES, m.license || 'OFL-1.1'])].map((l) => `<option${l === (m.license || 'OFL-1.1') ? ' selected' : ''}>${ESC(l)}</option>`).join('')}</select></label>
    ${champ('version', 'Version', 'A number like 1.0, raised when you publish changes.')}
  </form>
  <h4 class="aide-h"><button class="aide-lien" data-learn="lines" data-astuce="Grid|Open the lesson in Learn.">Grid</button></h4>
  <form class="fo-grille" id="foGrille">
    ${nombre('ascent', 'Above the baseline', 'Rows above the baseline, accents included. Raising it adds empty rows on top of every glyph.', m.ascent ?? 9, 1, 200)}
    ${nombre('descent', 'Below the baseline', 'Rows for descenders like g, p and y. Raising it adds empty rows under every glyph.', m.descent ?? 2, 0, 100)}
    ${nombre('cap-height', 'Cap height', 'Height of capitals like H. A guide on the sheet; the pixels do not move.', m['cap-height'] ?? '', 1, 200)}
    ${nombre('x-height', 'x-height', 'Height of lowercase letters like x. A guide on the sheet; the pixels do not move.', m['x-height'] ?? '', 1, 200)}
    ${nombre('spacing', 'Spacing', 'Empty columns added after every glyph, in pixels.', m.spacing ?? 1, 0, 32)}
    ${nombre('fixed-width', 'Fixed width', 'Every glyph this many columns wide, for terminals and text grids. A guide on the sheet and a check; the pixels do not move. Empty: off.', m['fixed-width'] ?? '', 1, 200)}
  </form>
  <p class="fo-net">Line height ${H} px. Sharp at ${[1, 2, 3, 4].map((k) => H * k).join(', ')} px.</p>
  <div class="rangee-btn"><button class="btn" id="fDouble" data-astuce="Double the resolution|Every pixel becomes four: the font gets twice as many rows to add detail.">Double the resolution</button><button class="btn" id="fNouveau">New font…</button></div>
  <h4 class="aide-h">Styles</h4>
  <div class="rangee-btn">${Object.entries(STYLES).map(([k, x]) => `<button class="btn" data-style="${k}" data-astuce="${x.nom}|${x.quoi}. The whole font changes; undo brings the drawing back.">${x.nom}</button>`).join('')}</div>
  <h4 class="aide-h"><button class="aide-lien" data-learn="langues" data-astuce="Languages|Open the lesson in Learn.">Languages</button></h4>
  <div class="couv">${c.map((x) => `<details class="couv-d" data-l="${x.nom}"${x.nom === langueOuverte ? ' open' : ''}${x.manque.length ? '' : ' data-plein'}><summary class="couv-l"><span>${x.nom}</span><span class="couv-j"><i style="width:${(100 * x.ok) / x.total}%"></i></span><b>${x.ok}/${x.total}</b></summary>${x.manque.length ? `<p class="fo-manque">${x.manque.map((q) => `<button class="ck-creer" data-creer="${ESC(q)}" data-astuce="Add ${ESC(q === ' ' ? 'space' : q)}|Creates the glyph and opens it.">${ESC(q === ' ' ? 'space' : q)}</button>`).join('')}</p>${x.manque.length > 1 && p.glyphes.size < 3000 ? `<button class="btn fo-tout" data-tout="${x.nom}" data-astuce="Add them all|Accented letters are composed from the letter and the mark when both are drawn. The others arrive empty, to draw.">Add all ${x.manque.length}</button>` : ''}` : '<p class="fo-manque fo-ok">Every character is there.</p>'}</details>`).join('')}</div>
  ${acc ? `<button class="btn fo-accents" id="foAccents" data-astuce="Add accented letters|Draws the accent marks once and builds each letter from its base and its mark, like é = e + acute. Redraw a mark and every letter that uses it follows.">Add ${acc.ajoutes.length} accented letters</button>` : ''}
  <h4 class="aide-h">Contents</h4>
  <dl class="faits">
    <dt>Drawn glyphs</dt><dd>${p.glyphes.size}</dd>
    <dt>Composed glyphs</dt><dd>${p.composes.size}</dd>
    <dt>Kerning pairs</dt><dd>${p.crenages.size}</dd>
    <dt>Source file</dt><dd>${texte.split('\n').length} lines, ${(new Blob([texte]).size / 1024).toFixed(1)} KB</dd>
  </dl>`;
  // le nom de la police, écrit avec elle
  const cv = $('foNom'), nomP = m.name || 'Untitled';
  const lw = Math.max(1, poser(p, nomP).largeur);
  dessinerLigne(cv, nomP, Math.max(1, Math.min(5, Math.floor((box.clientWidth - 24) / lw))), v('--encre'));
  $('fDouble').onclick = () => changer(doubler(texte));
  $('fNouveau').onclick = () => ouvrirNouveau();
  box.querySelectorAll('[data-style]').forEach((x) => x.onclick = () => styler(x.dataset.style));
  box.querySelectorAll('[data-creer]').forEach((x) => x.onclick = () => { const n = x.dataset.creer === ' ' ? 'space' : x.dataset.creer; creerLettre(n); });
  box.querySelectorAll('[data-tout]').forEach((x) => x.onclick = () => creerLettres(c.find((y) => y.nom === x.dataset.tout).manque));
  if (acc) $('foAccents').onclick = () => {
    let t = acc.texte, plus = '';
    if (acc.place) { const r = regrille(lire(t), (m.ascent ?? 9) + acc.place, m.descent ?? 2); if (r.texte) { t = r.texte; plus = ` and ${acc.place} row${acc.place > 1 ? 's' : ''} on top so capital accents fit`; } }
    changer(t); dire(`Added ${acc.ajoutes.length} accented letters${plus}. Redraw a mark to change them all.`);
  };
  const f = $('fForm');
  f.addEventListener('submit', (e) => e.preventDefault());
  f.addEventListener('change', (e) => {
    const k = e.target.name, val = String(e.target.value).trim();
    if (!k) return;
    const t = reglerMeta(p, k, val);
    if (t) changer(t);
  });
  const g = $('foGrille');
  g.addEventListener('submit', (e) => e.preventDefault());
  g.addEventListener('change', (e) => {
    const k = e.target.name, val = String(e.target.value).trim();
    // la chasse fixe se coupe en vidant le champ : sa ligne disparaît du fichier
    if (k === 'fixed-width' && !val) { const t = p.lignes.filter((l) => !/^\s*fixed-width\s/.test(l)).join('\n'); if (t !== texte) changer(t); return; }
    if (!/^\d+$/.test(val)) { e.target.value = m[k] ?? ''; return; }
    if (k === 'ascent' || k === 'descent') {
      const r = regrille(p, k === 'ascent' ? +val : m.ascent ?? 9, k === 'descent' ? +val : m.descent ?? 2);
      if (r.erreur) { dire(r.erreur); e.target.value = m[k]; return; }
      changer(r.texte); return;
    }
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
  if (!direct) poGarder();
}
$('nomFichier').onclick = renommerFichier;
// La marque ramène à l'accueil du site (le site public quand l'éditeur tourne sur le serveur local de la CLI)
$('marque').onclick = () => fermerRideau(() => { location.href = jetonDirect ? 'https://tristanulrich.github.io/hashfont/' : '../'; });
$('marque').querySelectorAll('rect').forEach((r) => r.style.setProperty('--d', +r.getAttribute('x') + +r.getAttribute('y')));
$('marque').classList.add('pose'); setTimeout(() => $('marque').classList.remove('pose'), 1100);
// le logo : le même partout, il s'écrit puis change seul de police, à un rythme irrégulier
logoVivant($('marqueMot'), { boite: () => [95, 17] });

// le bas de page de l'accueil, aussi sous la bibliothèque et sous chaque page de police
let policesPied = null;
function poserPied(f) {
  f.innerHTML = htmlPied(jetonDirect ? 'https://tristanulrich.github.io/hashfont/' : '../', VERSION_HF);
  animerPied(f, { polices: (policesPied ||= fetch('accueil-polices.json').then((r) => r.json()).catch(() => [])), lienPolice: (s) => '#font/' + s });
}
setTimeout(() => poserPied($('piedBi')));

/* ---------- La source de la lettre, en code, modifiable ---------- */
function colorerCode(lignes, avant, flash) {
  return lignes.map((l, i) => {
    const t = ESC(l);
    if (i === 0) return `<span class="c-e">${t}</span>`;
    const ok = /^[#.]+$/.test(l);
    const fl = flash && flash.get(i);
    const h = ok && fl ? [...l].map((q, x) => { const tag = q === '#' ? 'b' : 'i'; return fl.has(x) ? `<${tag} class="c-flash">${q}</${tag}>` : `<${tag}>${q}</${tag}>`; }).join('')
      : ok ? t.replace(/#+/g, (m) => `<b>${m}</b>`).replace(/\.+/g, (m) => `<i>${m}</i>`) : `<u>${t || ' '}</u>`;
    return `<span class="c-rg${avant && avant[i] !== undefined && avant[i] !== l ? ' c-ch' : ''}">${h}</span>`;
  }).join('\n');
}
let codePrec = { nom: null, lignes: [] };
function brancherCode() {
  const g = p.glyphes.get(nom);
  if (!g) return;
  const ta = $('codeTxt'), pre = $('codeRendu'), gout = $('gouttiere');
  const lignes = [p.lignes[g.debut].trim(), ...g.rangs.map((i) => p.lignes[i].trim())];
  const gb = pb.glyphes.get(nom);
  const avant = gb ? [pb.lignes[gb.debut].trim(), ...gb.rangs.map((i) => pb.lignes[i].trim())] : null;
  ta.value = lignes.join('\n');
  ta.rows = lignes.length;
  // un pixel changé dans la grille : son caractère s'allume dans la source, le temps de faire le lien
  let flash = null;
  if (codePrec.nom === nom && codePrec.lignes.length === lignes.length && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    flash = new Map();
    lignes.forEach((l, i) => { const a = codePrec.lignes[i]; if (i && a !== l && a.length === l.length) { const st = new Set(); for (let x = 0; x < l.length; x++) if (a[x] !== l[x]) st.add(x); flash.set(i, st); } });
  }
  codePrec = { nom, lignes };
  pre.innerHTML = colorerCode(lignes, avant, flash);
  pre.querySelectorAll('.c-rg')[ici[1]]?.classList.add('c-ici');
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
    if (!err) { const t = remplacer(p, nom, rangs); if (t) { texte = t; hist.pousser(t); garderTexte('texte', t); ecrireDisque(); feuille(); apercu(); etat(); majColonne(); } }
  });
}

/* ---------- Learn : apprendre sans quitter l'outil ---------- */
const LECONS = [
  ['Basics', 'glyph', 'What is a glyph?', () => `<p>A <b>glyph</b> is the drawing of one character: <code>A</code>, <code>a</code>, <code>7</code>, <code>é</code> or <code>?</code>. A <b>font</b> is a set of glyphs that share the same height and the same lines, so they look like one family when you write with them.</p><p>A <b>pixel font</b> (or bitmap font) draws every glyph on a grid of squares. It looks sharpest at its own size and at whole multiples of it.</p><p>Pick a glyph in the left column (or press <kbd>/</kbd> and type it), draw it in the sheet, and watch every word that uses it change below the sheet.</p>`],
  ['Basics', 'lines', 'The lines of a font', () => `<canvas id="schema"></canvas><dl class="faits lexique"><dt><span style="color:var(--encre)">Baseline</span></dt><dd>where letters sit</dd><dt><span style="color:var(--ajout)">x-height</span></dt><dd>top of small letters like x</dd><dt><span style="color:var(--gris)">Cap height</span></dt><dd>top of capitals and figures</dd><dt>Ascender</dt><dd>the part of b, d, h, k, l above the x-height</dd><dt>Descender</dt><dd>below the baseline: g, j, p, q, y</dd></dl><p>This font: ${hauteur(p)} rows per glyph, ${p.meta.ascent} above the baseline and ${p.meta.descent} below. The sheet shows the same lines, named on the left.</p>`],
  ['Basics', 'first', 'Your first font in ten minutes', () => `<ol class="etapes"><li><b>Start</b> from a preset: File, New font. Classic (5 by 7) is the easiest; Carreau is a finished font to change.</li><li><b>Draw n and o first.</b> They set the stem width, the shape of rounds and the spacing for every other lowercase letter.</li><li><b>Copy to go faster</b>: copy n (<kbd>${MOD}C</kbd>), open h, paste (<kbd>${MOD}V</kbd>), then add the ascender. Same for m, u, r.</li><li><b>Then H and O</b> for capitals, and <b>0 and 1</b> for figures.</li><li><b>Check spacing</b> with the Spacing sample: <code>nn?nn oo?oo</code> should look evenly grey.</li><li><b>Draw each mark once</b> (acute, grave…). Every accented letter follows.</li><li><b>Open Checks</b>, fix the errors, then <b>export</b> at the bottom of the page.</li></ol>`],
  ['Drawing', 'draw', 'Drawing tools', () => `<dl class="faits lexique"><dt><kbd>B</kbd> Pen</dt><dd>click to fill, click again to empty, drag to draw</dd><dt><kbd>E</kbd> Erase</dt><dd>or right click with any tool</dd><dt><kbd>L</kbd> Line</dt><dd>drag from one cell to another</dd><dt><kbd>U</kbd> Box</dt><dd>drag a rectangle outline</dd><dt><kbd>G</kbd> Fill</dt><dd>fills a closed area, or empties a filled one</dd><dt><kbd>M</kbd> Select</dt><dd>drag a box, then drag it or use the arrows; Delete clears it</dd><dt><kbd>Y</kbd> Mirror</dt><dd>draws both halves of O, H, M at once</dd></dl><p>Paint past the right edge to widen the glyph. In the formula bar you can type a whole row: <code>##..##</code> then Enter. <kbd>${MOD}</kbd> + scroll or pinch to zoom, Space + drag to move, <kbd>0</kbd> to fit.</p>`],
  ['Drawing', 'rules', 'Rules of a good pixel font', () => `<ul class="regles"><li><b>One stem width.</b> If n has 2-pixel stems, so do h, m, u and every capital.</li><li><b>One corner style.</b> Rounds cut their corners the same way everywhere (o, c, e, O, 0).</li><li><b>Even diagonals.</b> Steps of 1 by 1 or 2 by 1, the same along the whole line; uneven steps look jagged.</li><li><b>No lone pixels</b> touching a stroke only by a corner, unless it is a diagonal.</li><li><b>Shared widths.</b> Letters of the same shape (n h u, o b d p q) usually share a width.</li><li><b>Space before detail.</b> Even spacing matters more than any single beautiful letter.</li></ul><p>Draw two letters, then type them in the Custom sample next to each other: problems show in context, not alone.</p>`],
  ['Drawing', 'small', 'Readable at small sizes', () => `<p>At small sizes every pixel counts. Keep the <b>x-height</b> generous, keep <b>counters</b> (the holes in o, e, a) at least one pixel wide, and make look-alikes different:</p><pre>Il1 O0 rn m cl d 5S 8B</pre><p>The Custom sample is the place to test them. Look at the result at its real size (the 1:1 glyph in the status bar and the first line of the cascade).</p>`],
  ['Drawing', 'compose', 'Composed letters', () => `<p>Accented letters are not drawn twice. <code>é = e + acute</code> puts the acute mark, drawn once, centred above the e. Change the e and every é, è, ê, ë follows.</p><p>On a taller letter the mark rises on its own: <code>É = E + acute</code>. Faded glyphs in the left column are composed; open one to see what it is made of.</p>`],
  ['Spacing and testing', 'width', 'Width, spacing, kerning', () => `<p>Each glyph has its own <b>width</b>. The <b>letter spacing</b> (${p.meta.spacing ?? 1} px here, in the Font tab) is added after every glyph, so a glyph's <b>advance</b> is its width plus the spacing. The empty columns inside a glyph are its <b>side space</b>.</p><p><b>Kerning</b> fixes pairs that look too far apart, like <code>T</code> then <code>o</code>: one line in the file, <code>kern T o -1</code>, moves the o one pixel closer. In the preview, drag the gap between two letters and the line is written for you. The Kerning sample shows the usual suspects.</p><p>Letters with the same sides can share their kerning: in the Glyph tab, <b>Kerns like</b> puts c with o, and the bar under the preview then sets T with every round letter at once. A pair set on its own stays an exception.</p>`],
  ['Spacing and testing', 'testing', 'Testing a font', () => `<dl class="faits lexique"><dt>Auto</dt><dd>words that contain the glyph you draw</dd><dt>Spacing</dt><dd>the glyph between n and o, or H and O</dd><dt>Kerning</dt><dd>pairs like To, AV, LT</dd><dt>Pangram</dt><dd>every letter in one sentence</dd><dt>Figures</dt><dd>numbers, times, prices</dd><dt>Accents</dt><dd>é, ü, ñ, ç, å in real words</dd><dt>Look-alikes</dt><dd>Il1, O0, rn and m: each must stay distinct</dd><dt>Custom</dt><dd>anything you type</dd></dl><p>The dark section shows the same text at every sharp size. View, Ghost lays a reference letter under the one you draw; In other fonts, in the Glyph tab, does it with the fonts of the library; File, Place reference image puts a picture under the grid to trace.</p>`],
  ['Using your font', 'web', 'On a website', () => `<p>Download the WOFF2 and the CSS at the bottom of the page, put them next to your page, and use the class:</p><pre>${ESC(`<link rel="stylesheet" href="${FICHIER}.css">\n<h1 class="${(p.meta.name || 'font').toLowerCase().replace(/[^a-z0-9]/g, '')}">Hello</h1>`)}</pre><p>Use sizes that are whole multiples of ${hauteur(p)} px (${hauteur(p)}, ${hauteur(p) * 2}, ${hauteur(p) * 3}…) and the pixels stay sharp.</p>`],
  ['Using your font', 'games', 'In a game', () => `<p>Download <b>BMFont</b> from Export: a <code>.fnt</code> (and an <code>.xml</code>) with its PNG. Godot, Phaser, LÖVE, libGDX, MonoGame, Defold and Cocos read it as is. Set the texture filter to <b>Nearest</b> and use a size of ${hauteur(p)}, ${hauteur(p) * 2} or ${hauteur(p) * 3}.</p><p>Unity and GameMaker load the <b>TTF</b>: turn off antialiasing and use the same sizes. For a text renderer of your own, the <b>sprite sheet</b> and its <b>JSON</b> give the position, width and advance of every character.</p><p>Under Export, <b>Use it in</b> shows the exact lines for each engine with this font's name and size.</p>`],
  ['Using your font', 'export', 'Export formats', () => `<dl class="faits lexique"><dt>WOFF2</dt><dd>websites</dd><dt>TTF</dt><dd>computers, apps, Unity, GameMaker</dd><dt>BMFont</dt><dd>Godot, Phaser, LÖVE, libGDX, MonoGame</dd><dt>Arduino (.h)</dt><dd>Adafruit GFX screens: SSD1306, ST7789, ILI9341</dd><dt>BDF</dt><dd>U8g2, ESPHome, terminals, X11</dd><dt>YAFF</dt><dd>text bitmap format; monobit converts it to sixty more</dd><dt>PNG + JSON</dt><dd>sprite sheet with the place of every glyph</dd><dt>CSS</dt><dd>@font-face ready to paste</dd><dt>TXT</dt><dd>the source itself</dd></dl><p><b>Characters</b> above the list keeps only what you need: ASCII, Latin-1 or your own list. Every file shrinks to match, which matters on a microcontroller.</p><p>Each pixel island becomes one outline, so no seams appear between pixels.</p>`],
  ['Using your font', 'ecrans', 'On small screens', () => `<p>For an Arduino or ESP32 with an OLED or TFT screen, download <b>Arduino (.h)</b>. Put it next to your sketch, then:</p><pre>#include "${FICHIER}.h"\ndisplay.setFont(&amp;…);\ndisplay.setCursor(0, ${p.meta.ascent || 9});\ndisplay.print("Hello");</pre><p>The cursor is the <b>baseline</b>, ${p.meta.ascent || 9} pixels below the top of the line. Glyphs are cropped to their ink to save flash memory; keep only the characters you print (a clock needs <code>0123456789:</code>).</p><p><b>U8g2</b> converts the BDF with its <code>bdfconv</code> tool, <b>ESPHome</b> reads the BDF directly, and <b>LVGL</b> converts the TTF with <code>lv_font_conv</code>.</p>`],
  ['Using your font', 'nettete', 'Keeping it sharp', () => `<p>A pixel font is sharp only at <b>whole multiples of its height</b>. This one is ${hauteur(p)} pixels tall: use ${hauteur(p)}, ${hauteur(p) * 2}, ${hauteur(p) * 3} or ${hauteur(p) * 4} px, never something in between.</p><p>Turn off smoothing: <code>-webkit-font-smoothing: none</code> and, for Firefox on a Mac, <code>-moz-osx-font-smoothing: grayscale</code> on the web, a <b>Nearest</b> texture filter in game engines, no antialiasing in design tools. On screens that scale the page (a phone at 2.5×), the result can still blur a little: whole sizes keep it to a minimum.</p>`],
  ['Using your font', 'langues', 'Languages and accents', () => `<p>The Font tab measures how many characters of each language your font has, from French to Greek, Russian and Vietnamese. Click a language to see the missing ones, then click one to add it, or add them all. For any other character, use Glyph, Add glyph and type it, or its code like <code>U+00DF</code>.</p><p>Accented letters are usually one line each: <code>ü = u + dieresis</code>. Draw the mark once and compose.</p>`],
  ['Working together', 'file', 'The file is the font', () => `<p>Everything you draw is written to one text file. Each glyph is a block: its name, a colon, then one row per line of pixels, <code>#</code> filled and <code>.</code> empty. Change a glyph here in the Source, or in any text editor.</p><pre>${ESC([p.lignes[p.glyphes.get('A')?.debut ?? 0], ...(p.glyphes.get('A')?.rangs || []).map((i) => p.lignes[i])].join('\n'))}</pre><p>Because the font is text, git shows exactly which glyph and which row changed, and an AI agent can read and write it.</p>`],
  ['Working together', 'changes', 'Changes and versions', () => `<p>The sheet shows what changed since the saved version: <span style="color:var(--ajout)">blue</span> pixels were added, <span style="color:var(--retrait)">orange</span> squares were removed. The Changes tab shows the same change as git will record it.</p><p>Save named versions (File, Save a version) and compare with any of them. Press <kbd>D</kbd> to switch between changes, the saved version and no marks.</p>`],
  ['Working together', 'git', 'Fonts in git', () => `<p>Keep the <code>.txt</code> in your repository. A pull request then shows the glyphs that changed, row by row, and two people drawing two glyphs never conflict. To have git name the glyph in every change:</p><pre>git config diff.hashfont.xfuncname '^([^#. ].*):$'\necho '*.txt diff=hashfont' >> .gitattributes</pre>`],
  ['Working together', 'ai', 'With an AI agent', () => `<p>Open the editor next to your agent; both work on the same file.</p><pre>npx hashfont edit ${ESC(FICHIER)}.txt</pre><p>Your agent edits the file, this page updates by itself. You draw here, the file is written back. Try asking it:</p><pre>Draw a 7 px tall pixel font for a space game, capitals and figures only. Run hashfont check after each change.</pre><p>It can also check, look and export:</p><pre>npx hashfont check ${ESC(FICHIER)}.txt --json\nnpx hashfont render ${ESC(FICHIER)}.txt "Hello" -o hello.png\nnpx hashfont build ${ESC(FICHIER)}.txt -o dist</pre><p>Or connect hashfont to your agent as an MCP server, so it draws, checks and exports with tools of its own (setup in <a href="https://github.com/TristanUlrich/hashfont/blob/main/docs/MCP.md" target="_blank" rel="noopener">docs/MCP.md</a>):</p><pre>claude mcp add hashfont -- npx -y hashfont mcp</pre><p>Give it the skill in <code>skill/SKILL.md</code> so it knows the rules of a good pixel font.</p>`],
  ['Questions', 'faq-free', 'Is it free?', () => `<p>Yes. hashfont is open source under the MIT license, with no account, no limit and no tracking. Fonts you draw are yours: choose any license for them.</p><p>Fonts from the library keep their own license (OFL, MIT, BSD, CC0, public domain and others). All of them allow commercial use; keep the author's name and the license file with the font.</p>`],
  ['Questions', 'faq-stockage', 'Where is my work kept?', () => `<p>In this browser, on this device: nothing is sent to a server. Large fonts go to the browser's database. Use <b>File, Save source</b> to keep the <code>.txt</code> on your disk, and <b>Save a version</b> for named copies you can compare with later.</p><p>The editor works offline once opened. With <code>npx hashfont edit font.txt</code>, it reads and writes a file on your disk instead.</p>`],
  ['Questions', 'faq-flou', 'Why does my font look blurry?', () => `<p>Almost always the size: ${hauteur(p)} px fonts must be shown at ${hauteur(p)}, ${hauteur(p) * 2}, ${hauteur(p) * 3} px. Then smoothing: turn it off (see <b>Keeping it sharp</b>). In a game engine, set the texture filter to Nearest.</p>`],
  ['Questions', 'faq-licence', 'Licenses and renaming', () => `<p>If you change a font from the library, keep its license. Fonts under the SIL Open Font License may <b>reserve their name</b>: a changed version must take a new one. The library already renamed those it converted (Terminus became Limes) and says what each is based on.</p><p>The credit line to copy is on every font's page in the library. For a font you import from elsewhere, its rights are yours to check: hashfont does not.</p>`],
  ['Questions', 'faq-import', 'Bring a font in', () => `<p><b>File, Open</b> reads a hashfont <code>.txt</code>, a <b>BDF</b>, a <b>YAFF</b>, a font drawn as a <b>PNG sprite sheet</b> (give the size of one cell and the grid is laid over the image), a <b>BMFont</b> from a game engine (select the <code>.fnt</code> or <code>.xml</code> together with its PNG images), or a pixel font as <b>TTF, OTF or WOFF</b>: hashfont finds the size where every pixel of the font falls on the grid, then reads each letter back pixel by pixel.</p><p>WOFF2 cannot be read back in a browser: open the TTF or WOFF version. The original kerning of a TTF is not imported; a BMFont's kerning is. Unifont <code>.hex</code> files are converted by the library's tools.</p><p><b>File, Merge a font</b> adds the glyphs another font of the same height has and yours lacks. Nothing of yours is replaced, and a note in the file says where the new glyphs come from and under which license.</p>`],
  ['Questions', 'faq-biblio', 'Add a font to the library', () => `<p>File, Submit to the library lists what is left to fix, then downloads the <code>.txt</code> and opens a form on GitHub, where you need an account.</p><p>You can also send a pull request to <a href="https://github.com/TristanUlrich/hashfont-library" target="_blank" rel="noopener">hashfont-library</a> with three files in <code>fonts/&lt;name&gt;/</code>: the <code>.txt</code>, a short <code>font.json</code> and the license. Every font is checked automatically, and the license must allow sharing and changes.</p>`],
  ['Questions', 'faq-bug', 'Something does not work', () => `<p>Tell us on <a href="https://github.com/TristanUlrich/hashfont/issues" target="_blank" rel="noopener">GitHub</a>: what you did, what you expected, and your browser. If a font is involved, attach its <code>.txt</code> (File, Save source).</p>`],
  ['Reference', 'glossary', 'Glossary', () => `<dl class="faits lexique">${[['Advance', 'room a glyph takes in a line: width plus spacing'], ['Ascent', 'rows above the baseline'], ['Baseline', 'the line letters sit on'], ['Bitmap font', 'a font drawn with pixels, like this one'], ['Cap height', 'height of capitals'], ['Composed glyph', 'a letter built from others, like é from e and acute'], ['Counter', 'the hole inside o, e, a'], ['Descent', 'rows below the baseline'], ['Glyph', 'the drawing of one character'], ['Kerning', 'a correction of the space between two specific glyphs'], ['Mark', 'an accent drawn once and placed on letters'], ['Monospaced', 'every glyph has the same width'], ['Outline', 'the vector shape a font file stores; here, one per pixel island'], ['Side space', 'empty columns at the sides of a glyph'], ['Spacing', 'empty columns added after every glyph'], ['Stem', 'a vertical stroke, like in n or H'], ['x-height', 'height of lowercase letters such as x']].map(([t, d]) => `<dt>${t}</dt><dd>${d}</dd>`).join('')}</dl>`],
  ['Reference', 'keys', 'Keyboard shortcuts', () => $('raccourcis').querySelector('dl').outerHTML.replace('<dl>', '<dl class="faits lexique">')],
  ['Reference', 'cli', 'Command line', () => `<pre>npx hashfont edit   font.txt\nnpx hashfont check  font.txt [--json]\nnpx hashfont render font.txt "Text" [-o a.png] [--scale 4]\nnpx hashfont build  font.txt [-o dist]\nnpx hashfont import font.bdf [-o font.txt]\nnpx hashfont style  font.txt bold\nnpx hashfont diff   old.txt new.txt\nnpx hashfont mcp</pre><p><b>edit</b> opens this editor live-synced with the file. <b>check</b> lists problems with line numbers and exits with an error while errors remain. <b>render</b> draws text to a PNG. <b>build</b> writes TTF, WOFF2, BDF, YAFF, CSS, BMFont and an Arduino header. <b>import</b> reads BDF, YAFF and sprite sheets, <b>style</b> derives bold, italic, outline or wide, <b>diff</b> draws the glyphs that changed, and <b>mcp</b> runs the server for AI agents. Node 18 or newer, no dependencies.</p>`],
  ['Reference', 'about', 'About hashfont', () => `<p><b>hashfont</b> ${VERSION_HF} draws pixel fonts written as text, and takes them to every engine and screen. No account, no server, no tracking; your work stays in this browser and in your files (<a href="../legal.html" target="_blank" rel="noopener">legal notice and privacy</a>).</p><p>Code under the MIT license (<a href="https://github.com/TristanUlrich/hashfont" target="_blank" rel="noopener">GitHub</a>, <a href="https://github.com/TristanUlrich/hashfont/blob/main/CHANGELOG.md" target="_blank" rel="noopener">what's new</a>). The Carreau demo font under the SIL Open Font License. Interface fonts Ronzino and Necto Mono by Collletttivo.</p>`],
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
/* ---------- La carte Kerning de l'onglet Glyph ---------- */
const carLettre = (n) => (n === 'space' ? ' ' : [...n].length === 1 ? n : '');
function carteCrenage(grp, regles) {
  const comme = $('gcComme'); if (!comme) return;
  // « crène comme » : les autres lettres de son groupe, ou un bouton pour en choisir une
  if (grp) {
    const autres = p.groupes.get(grp).membres.filter((n) => n !== nom);
    comme.innerHTML = `<div class="liens">${autres.map((k) => `<button data-aller="${ESC(k)}" data-astuce="Open ${ESC(k)}" aria-label="${ESC(k)}"><canvas></canvas></button>`).join('')}</div><button class="gc-quitter" data-astuce="Leave|${ESC(nom)} keeps only its own pairs.">Leave</button>`;
    comme.querySelectorAll('[data-aller]').forEach((b) => { b.onclick = () => choisir(b.dataset.aller); vignette(b.querySelector('canvas'), b.dataset.aller, false, 2); });
    comme.querySelector('.gc-quitter').onclick = () => { const t = quitterGroupe(p, nom); if (t != null) changer(t); };
  } else {
    comme.innerHTML = `<button class="gc-choisir" data-astuce="Kerns like|${ESC(nom)} takes the kerning of a letter with the same sides, like c with o.">Choose a letter</button>`;
    comme.querySelector('.gc-choisir').onclick = async () => {
      const n = nomDeSaisie(await demander(`${nom} kerns like`, '', 'A letter with the same sides, like o for c.'));
      if (!n) return;
      if (!p.glyphes.has(n) && !p.composes.has(n)) { dire(`"${n}" is not in the font.`); return; }
      const t = rejoindreGroupe(p, nom, n); if (t != null) changer(t);
    };
  }
  // les paires : une règle par tuile, le côté groupe en bleu avec toutes ses lettres
  const pr = $('paires'); if (!pr) return;
  const lettres = (x) => (x.startsWith('@') ? (p.groupes.get(x.slice(1))?.membres || []) : [x]);
  for (const k of regles) {
    const bt = document.createElement('button');
    const cotes = [k.a, k.b].map((x) => ({ groupe: x.startsWith('@'), txt: lettres(x).map(carLettre).join('') }));
    const val = k.v > 0 ? '+' + k.v : k.v < 0 ? '−' + -k.v : '0';
    // une paire écrite lettre à lettre qui diffère de son groupe : l'exception se voit
    const duGroupe = !k.a.startsWith('@') && !k.b.startsWith('@') ? p.deGroupe?.get(k.a + ' ' + k.b) : undefined;
    if (duGroupe !== undefined && duGroupe !== k.v) bt.classList.add('gc-exc');
    bt.dataset.astuce = duGroupe !== undefined && duGroupe !== k.v ? `Exception|${cotes[0].txt} then ${cotes[1].txt}: ${val} px, where the group gives ${duGroupe > 0 ? '+' + duGroupe : '−' + -duGroupe}.` : `${cotes[0].txt} then ${cotes[1].txt}: ${val} px|Click to test in the preview.`;
    bt.setAttribute('aria-label', `Kerning ${cotes[0].txt} then ${cotes[1].txt}: ${val} px`);
    for (const c of cotes) { const cv = document.createElement('canvas'); bt.append(cv); dessinerLigne(cv, c.txt || '?', 2, c.groupe ? v('--ajout') : v('--encre')); }
    const o = document.createElement('output'); o.textContent = val; bt.append(o);
    pr.append(bt);
    const paires = lettres(k.a).flatMap((x) => lettres(k.b).map((y) => carLettre(x) + carLettre(y))).filter((s) => s.trim().length === 2);
    bt.onclick = () => { essai = { mode: 'custom', custom: paires.slice(0, 8).join(' ') }; apercu(); specimen(); };
  }
}
function dessinerLigne(cv, txt, t, couleur, police = p) {
  const { largeur } = poser(police, txt || ' ');
  const { k, pp } = toile(cv, Math.max(1, largeur), hauteur(police), t);
  k.fillStyle = couleur;
  ecrire(k, police, txt, 0, 0, pp, (c, x, y, s, abs) => { c.globalAlpha = abs ? .35 : 1; c.fillRect(x, y, s, s); });
}
/* ---------- La même lettre dans les autres polices ----------
 * files/letters/<code>.json (bibliothèque, tools/letters.mjs) donne tous les dessins différents d'un
 * caractère : « haut largeur rangées » vers la liste des polices qui le dessinent ainsi. La carte montre
 * ceux dont les lettres ont la taille des nôtres ; un clic pose le dessin sous la grille, en bleu, et il
 * suit la police choisie d'une lettre à l'autre. */
const voCache = new Map();
let voPolice = null, voCombien = 12, voCarte = null, voMontre = null, voListe = [];
const voSigne = () => (nom !== 'space' && [...nom].length === 1 ? nom : null);
const voLire = (cle) => { const [haut, l, bits] = cle.split(' '); return { haut: +haut, l: +l, rangs: bits.split('.').map((h) => BigInt('0x' + h).toString(2).padStart(+l, '0').replace(/0/g, '.').replace(/1/g, '#')) }; };
function voDessins(ch) {
  if (!voCache.has(ch)) voCache.set(ch, (async () => {
    await (chargerBiblio.p ||= chargerBiblio());
    if (!biblio) throw new Error('library');
    const r = await fetch(`${BIBLIO}files/letters/${ch.codePointAt(0).toString(16).padStart(4, '0')}.json`);
    if (r.status === 404) return [];
    if (!r.ok) throw new Error(r.status);
    const parSlug = (voDessins.parSlug ||= new Map(biblio.fonts.map((f) => [f.slug, f])));
    const d = Object.entries(await r.json()).map(([cle, slugs]) => ({ cle, ...voLire(cle), polices: slugs.map((x) => parSlug.get(x)).filter(Boolean) })).filter((x) => x.polices.length);
    d.pret = true; voCache.get(ch).liste = d;
    return d;
  })().catch((e) => { voCache.delete(ch); throw e; }));
  return voCache.get(ch);
}
/* Les dessins à la taille des nôtres, le plus partagé d'abord. Les polices de PC de la grande collection
 * se ressemblent presque toutes : ensemble, elles comptent pour une. */
function voTrier(d, ch) {
  const cle = /^\p{Ll}$/u.test(ch) ? 'x-height' : 'cap-height', moi = p.meta[cle] || (cle === 'x-height' ? 5 : 7);
  const L = d.map((x) => {
    const rang = x.polices.map((f) => ({ f, e: Math.abs((f[cle] || f.height * (cle === 'x-height' ? .45 : .65)) - moi) })).sort((a, b) => a.e - b.e || !!a.f.collection - !!b.f.collection || a.f.name.length - b.f.name.length);
    const fams = [...new Set(rang.map((q) => q.f.family))];
    return { ...x, f: rang[0].f, e: Math.round(rang[0].e), fams, poids: new Set(rang.map((q) => q.f.collection || q.f.family)).size };
  }).sort((a, b) => a.e - b.e || b.poids - a.poids || a.f.name.localeCompare(b.f.name));
  const pres = L.filter((x) => x.e <= 1), garde = pres.length >= 12 ? pres : L.filter((x) => x.e <= 3);
  // une famille d'abord une seule fois : les douze premiers dessins viennent de douze familles
  const vues = new Set(), un = garde.filter((x) => !vues.has(x.f.family) && vues.add(x.f.family));
  return [...un, ...garde.filter((x) => !un.includes(x))];
}
const voCleDe = (r) => { const A = p.meta.ascent ?? 9, ys = r.map((l, y) => (l.includes('#') ? y : -1)).filter((y) => y >= 0); if (!ys.length) return null; const x0 = Math.min(...ys.map((y) => r[y].indexOf('#'))), x1 = Math.max(...ys.map((y) => r[y].lastIndexOf('#'))) + 1; return [ys[0] - A, x1 - x0, r.slice(ys[0], ys.at(-1) + 1).map((l) => BigInt('0b' + l.slice(x0, x1).replace(/#/g, '1').replace(/\./g, '0')).toString(16)).join('.')].join(' '); };
/* le dessin de la police choisie, calé sur notre ligne de base et sur le bord gauche de notre encre */
function voFantome(r, A) {
  const ch = voSigne(), d = ch && voCache.get(ch)?.liste;
  if (!d) { if (ch && voPolice) voDessins(ch).then(() => { if (ch === voSigne() && voPolice) { feuille(); voBarre(); } }).catch(() => {}); return null; }
  const x = d.find((q) => q.polices.some((f) => f.slug === voPolice));
  if (!x) return null;
  const x0 = Math.max(0, Math.min(...r.map((l) => (l.includes('#') ? l.indexOf('#') : 99))) % 99), y0 = A + x.haut;
  return r.map((_, y) => '.'.repeat(x0) + (x.rangs[y - y0] || '.'.repeat(x.l)));
}
/* la police posée sous la grille, dite sur la feuille : passer à la suivante, l'enlever */
function voBarre() {
  let b = $('voBarre');
  if (!voPolice) { b?.remove(); return; }
  if (!b) {
    b = document.createElement('div'); b.id = 'voBarre'; b.className = 'vo-barre'; b.setAttribute('role', 'group'); b.setAttribute('aria-label', 'Font under the grid');
    b.innerHTML = `<button class="ico" data-pas="-1" aria-label="Previous font">${ICO_BI.retour}</button><span aria-live="polite"></span><button class="ico" data-pas="1" aria-label="Next font">${ICO_BI.retour}</button><button class="ico" data-fin aria-label="Remove it">${ICO_BI.x}</button>`;
    b.querySelectorAll('[data-pas]').forEach((x) => x.onclick = () => { if (!voListe.length) return; const i = voListe.findIndex((q) => q.polices.some((f) => f.slug === voPolice)); voPrendre(voListe[(i + +x.dataset.pas + voListe.length) % voListe.length]); });
    b.querySelector('[data-fin]').onclick = () => regardFantome('off');
    // au doigt, sous la feuille : posée dessus, elle cacherait le bas de la lettre
    if (matchMedia('(pointer: coarse)').matches) $('feuille').after(b); else $('feuille').append(b);
  }
  const f = biblio.fonts.find((x) => x.slug === voPolice), ch = voSigne(), d = ch && voCache.get(ch)?.liste;
  const absente = !ch || (d && !d.some((x) => x.polices.some((q) => q.slug === voPolice)));
  b.querySelector('span').textContent = absente ? `${f.name} has no ${nom === 'space' ? 'ink here' : nom}` : f.name;
  b.classList.toggle('vo-absente', !!absente);
}
function voPrendre(x) {
  if (voPolice && x.polices.some((f) => f.slug === voPolice)) { regardFantome('off'); return; }
  voPolice = x.f.slug; fantome = 'police'; const i = voListe.indexOf(x);
  if (i >= voCombien) { voCombien = Math.ceil((i + 1) / 12) * 12; voDessiner(); }
  feuille(); voBarre(); voMarquer();
}
function voMarquer() {
  if (!voCarte) return;
  const ici = p.glyphes.has(nom) || p.composes.has(nom) ? voCleDe(grille(p, nom)) : null;
  let pris = null;
  voCarte.querySelectorAll('.vo-g button').forEach((b) => { const x = voListe[+b.dataset.i], oui = !!voPolice && x.polices.some((f) => f.slug === voPolice); if (oui) pris = x; b.setAttribute('aria-pressed', oui); b.classList.toggle('vo-moi', x.cle === ici); b.querySelector('small').textContent = x.cle === ici ? 'yours' : x.fams.length > 1 ? `and ${x.fams.length - 1} more` : ''; });
  const q = voCarte.querySelector('.vo-qui'), f = pris?.f;
  q.innerHTML = f ? `<b>${ESC(f.name)}</b><span>${ESC(f.author)}, ${ESC(f.license)}</span><a href="#font/${ESC(f.slug)}">Open its page</a>` : '';
}
function voDessiner() {
  const g = voCarte.querySelector('.vo-g'), L = voListe.slice(0, voCombien);
  const haut = Math.min(...L.map((x) => x.haut)), bas = Math.max(...L.map((x) => x.haut + x.rangs.length)), H = Math.max(1, bas - haut);
  // une seule échelle pour toutes, la même ligne de base : on compare les tailles aussi
  const large = [...L].map((x) => x.l).sort((a, b) => a - b)[Math.floor(L.length * .9)] || 1, t = Math.max(1, Math.min(6, Math.floor(56 / H), Math.floor(60 / large)));
  g.replaceChildren(...L.map((x, i) => {
    const b = document.createElement('button'), cv = document.createElement('canvas'); b.dataset.i = i;
    const { k, pp } = toile(cv, x.l, H, t); k.fillStyle = v('--encre');
    x.rangs.forEach((l, y) => [...l].forEach((q, c) => { if (q === '#') k.fillRect(c * pp, (y + x.haut - haut) * pp, pp, pp); }));
    b.append(cv); b.insertAdjacentHTML('beforeend', `<span>${ESC(x.f.family)}</span><small></small>`);
    const autres = x.fams.filter((n) => n !== x.f.family);
    b.dataset.astuce = `${x.f.name}|${autres.length ? `Same drawing in ${autres.slice(0, 3).join(', ')}${autres.length > 3 ? ` and ${autres.length - 3} more` : ''}.` : 'The only family that draws it this way.'}`;
    b.onclick = () => voPrendre(x);
    return b;
  }));
  const plus = voCarte.querySelector('.vo-plus'); plus.hidden = voListe.length <= voCombien;
  voMarquer();
}
async function voCharger() {
  const ch = voSigne(), cle = [ch, p.meta['x-height'], p.meta['cap-height']].join('|');
  if (voMontre === cle) { voMarquer(); return; }
  voMontre = cle; voCombien = 12;
  const g = voCarte.querySelector('.vo-g'), dit = voCarte.querySelector('.vo-dit'), n = voCarte.querySelector('.vo-n');
  const vide = (m) => { voListe = []; g.replaceChildren(); n.textContent = ''; dit.textContent = m; dit.hidden = false; voCarte.querySelector('.vo-plus').hidden = true; voMarquer(); };
  if (!ch) return vide('Only single characters can be looked up.');
  let d; try { d = await voDessins(ch); } catch { if (voMontre === cle) { vide('The library could not load. Check your connection.'); voMontre = null; } return; }
  if (voMontre !== cle) return;
  voListe = voTrier(d, ch);
  if (!voListe.length) return vide(`Few fonts of the library draw ${ch} at this size.`);
  dit.hidden = true; n.textContent = `${voListe.length} drawing${voListe.length > 1 ? 's' : ''}`;
  voDessiner(); if (voPolice) voBarre();
}
function voPoser(box) {
  if (!voCarte) {
    voCarte = document.createElement('details'); voCarte.className = 'gi-carte vo-carte'; voCarte.open = stock.lire('pp.voOuvert') === '1';
    voCarte.innerHTML = `<summary data-astuce="In other fonts|How the library draws this letter, at the size of yours. Click a drawing to see it under the grid."><b>In other fonts</b><span class="vo-n"></span>${ICO_BI.bas}</summary><div class="vo-corps"><p class="vide vo-dit" hidden></p><div class="vo-g"></div><p class="vo-qui" aria-live="polite"></p><button class="btn vo-plus" hidden>Show more</button></div>`;
    voCarte.ontoggle = () => { stock.ecrire('pp.voOuvert', voCarte.open ? '1' : '0'); if (voCarte.open) voCharger(); };
    voCarte.querySelector('.vo-plus').onclick = () => { voCombien += 24; voDessiner(); };
  }
  box.querySelector('.gi-source').after(voCarte);
  if (voCarte.open) voCharger();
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
  const { k, pp } = toile(cv, cols, lignes.length * (H + 2), t);
  // en Spacing et Kerning, la lettre dessinée est soulignée d'un trait bleu sous la ligne : on voit
  // entre quelles lettres l'essai la place, sans toucher au gris du texte qu'on juge (en Auto,
  // chaque mot la contient : tout serait souligné, on s'abstient)
  k.fillStyle = v('--ajout');
  const ep = Math.max(1, Math.round(pp / 2));
  if (essai.mode === 'spacing' || essai.mode === 'kerning') lignes.forEach((l, i) => poser(p, l).cases.forEach((c) => { if (c.nom === nom && c.rangs) k.fillRect(c.x * pp, (i * (H + 2) + H) * pp + Math.round(pp / 2), c.rangs[0].length * pp, ep); }));
  k.fillStyle = v('--encre');
  lignes.forEach((l, i) => ecrire(k, p, l, 0, i * (H + 2) * pp, pp, (c, x, y, s, abs) => { c.globalAlpha = abs ? .3 : 1; c.fillRect(x, y, s, s); }));
  miseAp = { lignes, cols, H };
  // la paire choisie : un trait bleu dans l'écart, tant que le texte la contient encore au même endroit
  const pa = paireAp && lignes[paireAp.ligne] !== undefined ? poser(p, lignes[paireAp.ligne]).cases : null;
  if (pa && pa[paireAp.i] && pa[paireAp.i - 1]?.nom === paireAp.a && pa[paireAp.i].nom === paireAp.b) {
    const g = pa[paireAp.i - 1], gx = g.x + g.rangs[0].length, x = Math.round(((gx + pa[paireAp.i].x) / 2) * pp - pp / 4);
    k.globalAlpha = 1; k.fillStyle = v('--ajout');
    k.fillRect(Math.max(0, x), paireAp.ligne * (H + 2) * pp, Math.max(1, Math.round(pp / 2)), H * pp);
    barrePaire();
  } else if (paireAp) { paireAp = null; barrePaire(); }
}
/* Le crénage d'un clic (veille 20, validé) : toucher l'écart entre deux lettres de l'aperçu choisit
 * la paire ; − et + la rapprochent ou l'écartent d'un pixel, et la ligne `kern` s'écrit dans la source. */
let miseAp = null, paireAp = null, porteeAp = 'groupe'; // la barre de paire règle la paire seule, ou tout le groupe
function paireSous(e) {
  const cv = document.querySelector('.apercu canvas');
  if (!miseAp || !cv.clientWidth) return null;
  const r = cv.getBoundingClientRect(), u = r.width / miseAp.cols;
  const fx = (e.clientX - r.left) / u, ligne = Math.floor((e.clientY - r.top) / u / (miseAp.H + 2));
  if (!miseAp.lignes[ligne]) return null;
  const cs = poser(p, miseAp.lignes[ligne]).cases;
  let best = null;
  for (let i = 1; i < cs.length; i++) {
    const a = cs[i - 1], b = cs[i];
    if (a.nom === 'space' || b.nom === 'space' || a.absent || b.absent) continue;
    const d = Math.abs(fx - (a.x + a.rangs[0].length + b.x) / 2);
    // assez près de l'écart : moins de la moitié de la lettre la plus étroite
    if (d <= Math.max(1.5, Math.min(a.rangs[0].length, b.rangs[0].length) / 2) && (!best || d < best.d)) best = { d, ligne, i, a: a.nom, b: b.nom };
  }
  return best;
}
function barrePaire() {
  const bx = $('apPaire');
  bx.closest('.apercu').classList.toggle('a-paire', !!paireAp);
  if (!paireAp) { bx.hidden = true; bx.innerHTML = ''; delete bx.dataset.paire; return; }
  const { a, b } = paireAp;
  // si une des deux lettres a un groupe, la barre peut régler le groupe entier : T avec o c e d q
  const ga = groupeDe(p, a), gb = groupeDe(p, b), aGroupe = !!(ga || gb);
  const enGroupe = aGroupe && porteeAp === 'groupe';
  const A = enGroupe && ga ? '@' + ga : a, B = enGroupe && gb ? '@' + gb : b;
  const regle = (p.kerns || []).filter((k) => k.a === A && k.b === B).at(-1);
  const val = enGroupe ? (regle?.v || 0) : (p.crenages.get(a + ' ' + b) || 0), cle = `${a} ${b} ${A} ${B} ${aGroupe}`;
  // la même paire : on ne met à jour que la valeur, pour garder le bouton sous le doigt et le focus
  if (bx.dataset.paire !== cle) {
    bx.dataset.paire = cle; bx.hidden = false;
    const lettresDe = (g, x) => (g ? p.groupes.get(g).membres : [x]).map(carLettre).join('');
    bx.innerHTML = `<canvas class="ap-p-vue" aria-hidden="true"></canvas><b class="ap-p-nom sr">${ESC(a)} ${ESC(b)}</b>${aGroupe ? `<span class="ap-p-portee" role="radiogroup" aria-label="Kerning applies to"><button role="radio" data-portee="paire" aria-checked="${!enGroupe}" data-astuce="This pair|Only ${ESC(a)} then ${ESC(b)}.">This pair</button><button role="radio" data-portee="groupe" aria-checked="${enGroupe}" data-astuce="Group|${ESC(lettresDe(ga, a))} then ${ESC(lettresDe(gb, b))}, in one setting." aria-label="Group"><canvas></canvas><canvas></canvas></button></span>` : ''}
    <span class="ap-p-reg"><button data-d="-1" aria-label="Closer" data-astuce="Closer|One pixel less between ${ESC(a)} and ${ESC(b)}."><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8h10"/></svg></button><output aria-live="polite"></output><button data-d="1" aria-label="Apart" data-astuce="Apart|One pixel more between ${ESC(a)} and ${ESC(b)}."><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8h10M8 3v10"/></svg></button></span>
    <button class="ap-p-raz">Reset</button><button class="ap-p-x" aria-label="Close" data-astuce="Close"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg></button>`;
    const courant = () => (enGroupe ? ((p.kerns || []).filter((k) => k.a === A && k.b === B).at(-1)?.v || 0) : (p.crenages.get(a + ' ' + b) || 0));
    const regler = (n) => { const t = reglerCrenage(p, A, B, Math.max(-20, Math.min(20, n))); if (t != null) changer(t); };
    bx.querySelectorAll('[data-d]').forEach((bt) => { bt.onclick = () => regler(courant() + +bt.dataset.d); });
    bx.tirer = { courant, regler: (n) => { const t = reglerCrenage(p, A, B, Math.max(-20, Math.min(20, n))); if (t != null && t !== texte) changer(t, { garder: false }); } };
    // Reset : la paire seule revient à ce que donne son groupe ; le groupe revient à 0
    bx.querySelector('.ap-p-raz').onclick = () => regler(enGroupe ? 0 : (p.deGroupe?.get(a + ' ' + b) || 0));
    bx.querySelectorAll('[data-portee]').forEach((bt) => { bt.onclick = () => { porteeAp = bt.dataset.portee; barrePaire(); }; });
    const cvs = bx.querySelectorAll('[data-portee="groupe"] canvas');
    if (cvs.length) { dessinerLigne(cvs[0], lettresDe(ga, a) || '?', 2, ga ? v('--ajout') : v('--encre')); dessinerLigne(cvs[1], lettresDe(gb, b) || '?', 2, gb ? v('--ajout') : v('--encre')); }
    bx.querySelector('.ap-p-x').onclick = () => { paireAp = null; barrePaire(); apercu(); };
  }
  bx.querySelector('output').textContent = `${val > 0 ? '+' + val : val === 0 ? '0' : '−' + -val} px`;
  bx.querySelector('.ap-p-raz').hidden = val === (enGroupe ? 0 : (p.deGroupe?.get(a + ' ' + b) || 0));
  dessinerLigne(bx.querySelector('canvas'), `${a}${b}${a}${b}`, 2, v('--encre'));
}
{
  const cv = document.querySelector('.apercu canvas');
  // tirer l'écart : la paire suit le doigt, un pixel de police à la fois, et l'annulation n'en garde qu'un pas
  let tireAp = null;
  cv.addEventListener('pointerdown', (e) => {
    const pr = paireSous(e); if (!pr || e.button) return;
    paireAp = pr; apercu(); barrePaire();
    const t = $('apPaire').tirer; if (!t) return;
    tireAp = { x0: e.clientX, v0: t.courant(), u: Math.max(12, cv.getBoundingClientRect().width / miseAp.cols), t, bouge: false };
    cv.setPointerCapture(e.pointerId);
  });
  cv.addEventListener('pointermove', (e) => {
    if (!tireAp) return;
    const d = Math.round((e.clientX - tireAp.x0) / tireAp.u);
    if (d || tireAp.bouge) { tireAp.bouge = true; tireAp.t.regler(tireAp.v0 + d); barrePaire(); }
  });
  const lacher = () => { if (tireAp?.bouge) { hist.pousser(texte); cv.dataset.tire = '1'; } tireAp = null; };
  cv.addEventListener('pointerup', lacher); cv.addEventListener('pointercancel', lacher);
  cv.addEventListener('click', (e) => { if (cv.dataset.tire) { delete cv.dataset.tire; return; } paireAp = paireSous(e); apercu(); if (!paireAp) barrePaire(); });
  cv.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') cv.style.cursor = paireSous(e) ? 'col-resize' : ''; });
}
document.querySelectorAll('[data-chips]').forEach((box) => {
  box.innerHTML = ESSAIS.map(([m, n]) => `<button data-mode="${m}" title="${m === 'auto' ? 'Words with the glyph you are drawing' : n}">${n}</button>`).join('');
  box.querySelectorAll('button').forEach((b) => b.onclick = () => { if (b.dataset.mode === 'custom') essai.custom = texteCourant(); essai.mode = b.dataset.mode; apercu(); specimen(); });
});
document.querySelectorAll('.ap-texte').forEach((i) => i.addEventListener('input', () => { essai = { mode: 'custom', custom: i.value }; apercu(); specimen(); }));
function specimen() {
  const box = $('cascade');
  box.innerHTML = '';
  const w = box.clientWidth - (innerWidth > 600 ? 70 : 0); // the size label takes a column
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
    ctx.fillStyle = v('--encre');
    lignes.forEach((l, i) => ecrire(ctx, p, l, 0, i * (H + 2) * pp, pp, (c, x, y, s) => c.fillRect(x, y, s, s)));
  }}
let fichiers = null;
const ko = (n) => (n < 1024 ? n + ' B' : (n / 1024).toFixed(1) + ' KB');
// l'export (TTF, WOFF2, planche...) se calcule quand sa section approche de l'écran, pas à chaque pixel
let exportSale = true;
const exportVu = () => { const r = $('export').getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0 && r.width > 0; };
new IntersectionObserver(([e]) => { if (e.isIntersecting && exportSale) export_(); }).observe($('export'));
const FORMATS_EXPORT = [
  ['woff2', 'WOFF2', 'Websites'], ['ttf', 'TrueType', 'Computers, apps, Unity, GameMaker'], ['css', 'CSS', '@font-face, ready to paste'],
  ['fnt', 'BMFont', 'Godot, Phaser, LÖVE, libGDX'], ['png', 'Sprite sheet', 'Every glyph on one PNG'], ['json', 'Sprite map', 'Where each glyph sits on the sheet'],
  ['minecraft', 'Minecraft', 'Resource pack, Java Edition'], ['playdate', 'Playdate', '.fnt and its table PNG'],
  ['h', 'Arduino', 'Adafruit GFX, OLED and TFT screens'], ['bdf', 'BDF', 'U8g2, ESPHome, terminals, X11'], ['yaff', 'YAFF', 'monobit, 60 more bitmap formats'],
  ['ti84', 'TI-84 Plus CE', 'Windows .FNT for convfont'],
  ['txt', 'Text file', 'The source, for git and AI agents'],
];
// trois colonnes de quatre cartes : la planche et sa carte de positions ne font qu'une carte
const GROUPES_EXPORT = [['Web, apps and source', ['woff2', 'ttf', 'css', 'txt']], ['Games', ['fnt', ['png', 'json'], 'minecraft', 'playdate']], ['Screens and terminals', ['h', 'bdf', 'yaff', 'ti84']]];
const CARTES_EXPORT = { 'png,json': ['Sprite sheet', 'PNG and JSON map'] };
// les sorties en plusieurs fichiers : un .zip à part, et un dossier dans « Download all formats »
const EN_DOSSIER = { fnt: ['bmf', '', 'bmfont'], minecraft: ['mcf', 'minecraft/', 'minecraft'], playdate: ['pdf', 'playdate/', 'playdate'] };
const nomExport = (ext) => (EN_DOSSIER[ext] ? `${FICHIER}-${EN_DOSSIER[ext][2]}.zip` : ext === 'ti84' ? `${FICHIER}-ti84.fnt` : `${FICHIER}.${ext}`);
/* Les cibles : une pastille par machine, point bleu si la police passe,
 * orange si quelque chose bloque ; le détail au survol (bulle) et au clic (ligne dessous). */
function cartesCibles(cib) {
  const n = cib.filter((c) => c.ok).length;
  const detail = (c) => ESC(c.ok ? ['Fits', ...c.note].join(' · ') : c.bloque.join(' · '));
  const pastille = (c) => `<button type="button" class="ex-cible${c.ok ? '' : ' ex-cible-non'}" data-cible="${c.id}" data-detail="${detail(c)}" data-astuce="${ESC(c.nom)}|${detail(c)}" aria-pressed="false"><b>${c.nom}</b></button>`;
  const premier = cib.find((c) => !c.ok) || cib[0];
  return `<div class="ex-groupe ex-cibles"><h4>Targets <small>${n} of ${cib.length} fit</small></h4><div class="ex-cib-l" role="group" aria-label="Targets">${cib.map(pastille).join('')}</div><p class="ex-cib-detail" aria-live="polite"><b>${premier.nom}</b> ${detail(premier)}</p></div>`;
}
const montrerCible = (b) => {
  const box = b.closest('.ex-cibles'); box.querySelectorAll('.ex-cible').forEach((x) => x.setAttribute('aria-pressed', x === b));
  box.querySelector('.ex-cib-detail').innerHTML = `<b>${b.querySelector('b').textContent}</b> ${b.dataset.detail}`;
};
document.addEventListener('click', (e) => { const b = e.target.closest('.ex-cibles .ex-cible'); if (b) montrerCible(b); });
document.addEventListener('pointerover', (e) => { const b = e.target.closest('.ex-cibles .ex-cible'); if (b && e.pointerType === 'mouse') montrerCible(b); });
// la liste est toujours là ; les tailles arrivent quand la section approche, un clic calcule ce qu'il faut
function listeExport() {
  const taille = (ext) => { const d = fichiers && !exportSale && fichiers[ext] ? fichiers[ext][0] : null; return d ? (typeof d === 'string' ? new Blob([d]).size : d.length) : 0; };
  const bouton = (ext) => `<button data-ext="${ext}" class="second"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v11M7 10l5 5 5-5M5 20h14"/></svg>.${EN_DOSSIER[ext] ? 'zip' : ext === 'ti84' ? 'fnt' : ext}</button>`;
  const ligne = (e) => {
    const L = [e].flat(), [titre, quoi] = CARTES_EXPORT[L.join()] || FORMATS_EXPORT.find((x) => x[0] === L[0]).slice(1);
    const t = L.reduce((a, x) => a + taille(x), 0);
    // retour aux lignes serrées d'avant (nom et usage, poids, bouton), le bouton bleu avec son icône
    return `<div class="format ex3${L.length > 1 ? ' deux' : ''}"><div><b>${titre}</b><small>${quoi}</small></div><span>${t ? ko(t) : ''}</span>${L.map(bouton).join('')}</div>`;
  };
  // pour chaque cible, passe ou ce qui bloque, sur les caractères choisis pour l'export
  const cib = p ? cibles(pourExport()) : [];
  $('formats').innerHTML = GROUPES_EXPORT.map(([t, L]) => `<div class="ex-groupe"><h4>${t}</h4>${L.map(ligne).join('')}</div>`).join('')
    + (cib.length ? cartesCibles(cib) : '');
  $('formats').querySelectorAll('[data-ext]').forEach((b) => b.onclick = async () => { if (exportSale || !fichiers || !fichiers[b.dataset.ext]) await export_(true, [b.dataset.ext]); const [d, type] = fichiers[b.dataset.ext]; telecharger(nomExport(b.dataset.ext), d, type); });
  $('toutZip').onclick = async () => {
    if (exportSale || !fichiers || TOUS_EXPORT.some((x) => !fichiers[x])) await export_(true, TOUS_EXPORT);
    const enc = new TextEncoder();
    const seuls = FORMATS_EXPORT.filter(([ext]) => !EN_DOSSIER[ext]).map(([ext]) => [ext === 'ti84' ? `ti84/${FICHIER}.fnt` : `${FICHIER}.${ext}`, typeof fichiers[ext][0] === 'string' ? enc.encode(fichiers[ext][0]) : fichiers[ext][0]]);
    const dossiers = Object.values(EN_DOSSIER).flatMap(([cle, dos]) => fichiers[cle].map(([n, d]) => [dos + n, d]));
    const z = zipper([...seuls, ...dossiers]);
    telecharger(`${FICHIER}.zip`, z, 'application/zip');
  };
}
/* Un .zip sans compression : en-têtes locaux, répertoire central, CRC-32. Assez pour huit fichiers. */
function zipper(fichiersZ) {
  const T = zipper.t || (zipper.t = new Uint32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; }));
  const crc = (b) => { let c = 0xffffffff; for (const x of b) c = T[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const parts = [], central = []; let pos = 0;
  const enc = new TextEncoder();
  // la date du jour au format DOS : sans elle, le Finder montre les fichiers au 31 décembre 1979 (retour de Maya)
  const D = new Date(), heureZ = (D.getHours() << 11) | (D.getMinutes() << 5) | (D.getSeconds() >> 1), jourZ = ((D.getFullYear() - 1980) << 9) | ((D.getMonth() + 1) << 5) | D.getDate();
  for (const [nomZ, donnees] of fichiersZ) {
    const n = enc.encode(nomZ), c = crc(donnees);
    const h = new DataView(new ArrayBuffer(30)); h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(10, heureZ, true); h.setUint16(12, jourZ, true); h.setUint32(14, c, true); h.setUint32(18, donnees.length, true); h.setUint32(22, donnees.length, true); h.setUint16(26, n.length, true);
    const e = new DataView(new ArrayBuffer(46)); e.setUint32(0, 0x02014b50, true); e.setUint16(4, 20, true); e.setUint16(6, 20, true); e.setUint16(12, heureZ, true); e.setUint16(14, jourZ, true); e.setUint32(16, c, true); e.setUint32(20, donnees.length, true); e.setUint32(24, donnees.length, true); e.setUint16(28, n.length, true); e.setUint32(42, pos, true);
    parts.push(new Uint8Array(h.buffer), n, donnees); central.push(new Uint8Array(e.buffer), n);
    pos += 30 + n.length + donnees.length;
  }
  const tailleC = central.reduce((a, b) => a + b.length, 0);
  const fin = new DataView(new ArrayBuffer(22)); fin.setUint32(0, 0x06054b50, true); fin.setUint16(8, fichiersZ.length, true); fin.setUint16(10, fichiersZ.length, true); fin.setUint32(12, tailleC, true); fin.setUint32(16, pos, true);
  const tout = [...parts, ...central, new Uint8Array(fin.buffer)], out = new Uint8Array(tout.reduce((a, b) => a + b.length, 0));
  let o = 0; for (const b of tout) { out.set(b, o); o += b.length; }
  return out;
}
/* Un format à la fois : les très grandes polices (Unifont, CJK) ne construisent que celui qu'on
 * demande, au clic ; les autres construisent tout d'un coup pour afficher les tailles. */
const grossePolice = () => !!p && p.glyphes.size + p.composes.size > 5000;
const PIECES_EXPORT = { woff2: 'fonte', ttf: 'fonte', fnt: 'bmf', bmf: 'bmf', minecraft: 'mcf', mcf: 'mcf', playdate: 'pdf', pdf: 'pdf', png: 'planche', json: 'planche' };
async function construireFormat(q, ext, F) {
  const piece = PIECES_EXPORT[ext] || ext;
  if (piece === 'fonte') { const f = await exporter(q, brotliNav); F.woff2 = [f.woff2, 'font/woff2']; F.ttf = [f.ttf, 'font/ttf']; return; }
  if (piece === 'planche') { const pl = await planche(q, 1); F.png = [pl.png, 'image/png']; F.json = [pl.json, 'application/json']; return; }
  const deflate = async (u8) => new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer());
  if (piece === 'bmf') {
    // BMFont : le .fnt et ses pages PNG, rangés ensemble ; le PNG compressé par le navigateur
    const at = atlas(q);
    F.bmf = [[`${FICHIER}.fnt`, new TextEncoder().encode(bmfont(q, FICHIER, at))], [`${FICHIER}.xml`, new TextEncoder().encode(bmfontXML(q, FICHIER, at))], ...await Promise.all(at.pages.map(async (pg, i) => [`${FICHIER}_${i}.png`, await pngAtlas(pg, deflate)]))];
    F.fnt = [zipper(F.bmf), 'application/zip']; return;
  }
  if (piece === 'mcf') { F.mcf = await minecraft(q, deflate, FICHIER); F.minecraft = [zipper(F.mcf), 'application/zip']; return; }
  if (piece === 'pdf') { F.pdf = await playdate(q, deflate, FICHIER); F.playdate = [zipper(F.pdf), 'application/zip']; return; }
  F[ext] = { h: () => [adafruitGFX(q), 'text/x-c'], ti84: () => [fntWindows(q), 'application/octet-stream'], bdf: () => [bdf(q), 'text/plain'], yaff: () => [yaff(q), 'text/plain'],
    css: () => [cssFont(q, FICHIER), 'text/css'], txt: () => [texte, 'text/plain'] }[ext]();
}
const TOUS_EXPORT = ['woff2', 'fnt', 'minecraft', 'playdate', 'png', 'h', 'ti84', 'bdf', 'yaff', 'css', 'txt'];
// seuls : les formats voulus maintenant (un clic sur une très grande police) ; sinon tous
async function export_(force = false, seuls = null) {
  if (p && !majJeu.fait) { majJeu.fait = true; majJeu(); usage(); }
  if ((!force && !exportVu()) || !p) { exportSale = true; if (!$('formats').children.length) listeExport(); return; }
  if (!force && grossePolice()) { exportSale = true; fichiers = null; listeExport(); return; }
  const q = pourExport();
  if (exportSale || !fichiers) fichiers = {};
  exportSale = false;
  const voulus = seuls && grossePolice() ? seuls : TOUS_EXPORT;
  if (seuls && grossePolice()) { dire('Building the file for a very large font. This can take a minute.'); await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0))); }
  for (const ext of voulus) if (!fichiers[ext]) await construireFormat(q, ext, fichiers);
  listeExport(); usage(); majJeu();
}

/* Les caractères à exporter : tous, l'ASCII, le Latin-1, ou une liste à soi (une horloge n'a
 * besoin que de 0123456789:). Moins de caractères, c'est un fichier plus léger pour un petit écran. */
let jeuEx = stock.lire('pp.jeu') || 'tout', persoEx = stock.lire('pp.jeuPerso') || '0123456789:';
function gardeEx() {
  if (jeuEx === 'ascii') return (c) => c >= 0x20 && c <= 0x7e;
  if (jeuEx === 'latin1') return (c) => (c >= 0x20 && c <= 0x7e) || (c >= 0xa0 && c <= 0xff);
  if (jeuEx === 'perso') { const L = new Set([...persoEx].map((c) => c.codePointAt(0))); L.add(32); return (c) => L.has(c); }
  return null;
}
function pourExport() {
  const g = gardeEx(); if (!g) return p;
  const ok = (n) => (n === 'space' ? g(32) : [...n].length === 1 ? g(n.codePointAt(0)) : null);
  // les glyphes sans caractère (pièces d'accent) restent : les compositions gardées en ont besoin
  return { ...p, glyphes: new Map([...p.glyphes].filter(([n]) => ok(n) !== false)), composes: new Map([...p.composes].filter(([n]) => ok(n) === true)) };
}
function majJeu() {
  $('exJeu').querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.j === jeuEx)));
  $('exPerso').hidden = jeuEx !== 'perso'; $('exPerso').value = persoEx;
  const n = pourExport(), nb = [...n.glyphes.keys(), ...n.composes.keys()].filter((x) => x === 'space' || [...x].length === 1).length;
  $('exJeu').querySelector('[data-j="tout"]').textContent = jeuEx === 'tout' ? `All (${nb})` : 'All';
  $('exJeu').querySelector(`[data-j="${jeuEx}"]`).textContent = { tout: `All (${nb})`, ascii: `ASCII (${nb})`, latin1: `Latin-1 (${nb})`, perso: `Custom (${nb})` }[jeuEx];
}
$('exJeu').querySelectorAll('button').forEach((b) => b.onclick = () => { jeuEx = b.dataset.j; stock.ecrire('pp.jeu', jeuEx); majJeu(); exportSale = true; export_(true); });
$('exPerso').oninput = () => { persoEx = $('exPerso').value; stock.ecrire('pp.jeuPerso', persoEx); majJeu(); clearTimeout(majJeu.t); majJeu.t = setTimeout(() => { exportSale = true; export_(true); }, 400); };

/* Comment s'en servir : les lignes exactes pour chaque moteur et chaque puce, avec le nom du
 * fichier et la taille de cette police. */
let cibleEx = stock.lire('pp.cible') || 'godot';
function lignesUsage(H, A, n, nomP, zip) {
  const base = String(nomP || 'Pixel').replace(/[^A-Za-z0-9]/g, '').replace(/^(\d)/, 'F$1') || 'Pixel';
  const gfx = /\d$/.test(base) ? base : base + H, fam = String(nomP || 'Pixel').replace(/["\\]/g, '');
  // in the library the files come from the family .zip, in its folders; in the editor from Export
  const dBmf = zip ? `From the .zip, folder bmfont/:` : 'Download BMFont (.zip):', dH = zip ? `From the .zip, folder arduino/:` : 'Download Arduino (.h):';
  return {
    godot: ['Godot', `1. ${dBmf} put ${n}.fnt and ${n}_0.png in your project.\n2. Project Settings > Rendering > Textures > Canvas Textures > Default Texture Filter: Nearest.\n3. In a Label or RichTextLabel: Theme Overrides > Fonts > Font: ${n}.fnt\n   Theme Overrides > Font Sizes: ${H} (or ${H * 2}, ${H * 3}: whole multiples stay sharp).\n\nIn code:\n$Label.add_theme_font_override("font", load("res://${n}.fnt"))`],
    phaser: ['Phaser', `// ${dBmf} ${n}.xml and ${n}_0.png next to your game\nconst config = { pixelArt: true, /* ... */ };\n\npreload() {\n  this.load.bitmapFont('${n}', '${n}_0.png', '${n}.xml');\n}\ncreate() {\n  this.add.bitmapText(8, 8, '${n}', 'Hello', ${H});\n}`],
    love: ['LÖVE', `-- ${dBmf} ${n}.fnt and ${n}_0.png next to main.lua\nlove.graphics.setDefaultFilter("nearest", "nearest")\nlocal font = love.graphics.newFont("${n}.fnt")\n\nfunction love.draw()\n  love.graphics.setFont(font)\n  love.graphics.print("Hello", 8, 8)\nend`],
    libgdx: ['libGDX', `// ${dBmf} ${n}.fnt and ${n}_0.png in assets/\nBitmapFont font = new BitmapFont(Gdx.files.internal("${n}.fnt"));\nfont.getRegion().getTexture().setFilter(Texture.TextureFilter.Nearest, Texture.TextureFilter.Nearest);\n\nbatch.begin();\nfont.draw(batch, "Hello", 8, 100);\nbatch.end();`],
    arduino: ['Arduino', `// ${dH} put ${n}.h next to your sketch.\n// Works with Adafruit GFX displays: SSD1306, SH1106, ST7735, ST7789, ILI9341...\n#include <Adafruit_GFX.h>\n#include "${n}.h"\n\ndisplay.setFont(&${gfx});\ndisplay.setCursor(0, ${A});   // the cursor is the baseline: ${A} px below the top\ndisplay.print("Hello");\nhashfontPrint(display, "Café");   // accents up to U+00FF: é, ü, ñ, ß...\ndisplay.display();`],
    u8g2: ['U8g2', `# U8g2 converts BDF fonts with its bdfconv tool (in the U8g2 repository, tools/font/bdfconv)\nbdfconv -f 1 -m '32-127' -n ${n.replace(/[^A-Za-z0-9_]/g, '_')} -o ${n}.c ${n}.bdf\n\n// then, in your sketch, include ${n}.c and:\nu8g2.setFont(${n.replace(/[^A-Za-z0-9_]/g, '_')});\nu8g2.drawStr(0, ${A}, "Hello");`],
    esphome: ['ESPHome', `# Put ${n}.bdf in your ESPHome config folder\nfont:\n  - file: "${n}.bdf"\n    id: pixel\n\ndisplay:\n  - platform: ...\n    lambda: |-\n      it.print(0, 0, id(pixel), "Hello");`],
    lvgl: ['LVGL', `# LVGL converts TTF or WOFF with lv_font_conv (Node.js)\nnpx lv_font_conv --font ${n}.ttf --size ${H} --bpp 1 --no-compress \\\n  --format lvgl --range 0x20-0x7E -o ${n}.c\n\n// then:\nLV_FONT_DECLARE(${n.replace(/[^A-Za-z0-9_]/g, '_')});\nlv_obj_set_style_text_font(label, &${n.replace(/[^A-Za-z0-9_]/g, '_')}, 0);`],
    minecraft: ['Minecraft', `# ${zip ? 'Build it in the editor, Export > Minecraft' : 'Download Minecraft (.zip)'}: a resource pack\n# 1. Put ${n}-minecraft.zip in the resourcepacks folder\n#    (Options > Resource Packs > Open Pack Folder)\n# 2. Turn it on in Options > Resource Packs\n# Characters the font lacks fall back to the game's font.`],
    playdate: ['Playdate', `-- ${zip ? 'Build it in the editor, Export > Playdate' : 'Download Playdate (.zip)'}: ${n}.fnt and its table PNG\n-- put both in source/fonts/ of your project\nlocal font = playdate.graphics.font.new("fonts/${n}")\nplaydate.graphics.setFont(font)\nplaydate.graphics.drawText("Hello", 8, 8)`],
    canva: ['Canva', `${zip ? `From the .zip: ${n}.ttf` : 'Download TrueType (.ttf).'}\n\n1. Brand > Fonts > Upload a font: ${n}.ttf\n   (Pro, Business, Teams, Education or Nonprofits account)\n2. Pick it in the font list of a text box, under Uploaded fonts.\n3. Download your design as PNG.`],
    apps: ['Apps', `${zip ? `From the .zip: ${n}.ttf` : 'Download TrueType (.ttf).'}\n\nMac, Windows\n  Open the file and click Install: your apps list it.\n\niPhone, iPad\n  Install it with a font app from the App Store,\n  then pick it in Pages, Keynote or Word.\n\nAndroid\n  Import it inside the app you design with, if it takes fonts.`],
    ti84: ['TI-84', `# ${zip ? 'Build it in the editor, Export > TI-84 Plus CE' : 'Download TI-84 Plus CE (.fnt)'}\n# convert it with convfont (CE C toolchain), then load it with FontLibC\nconvfont -o carray -f ${n}-ti84.fnt ${n}.inc`],
    web: ['Web', `/* ${n}.woff2 next to your CSS */\n@font-face {\n  font-family: "${fam}";\n  src: url("${n}.woff2") format("woff2");\n  font-display: swap;\n}\n.pixel {\n  font-family: "${fam}", monospace;\n  font-size: ${H * 2}px;   /* whole multiples of ${H} stay sharp */\n  -webkit-font-smoothing: none;\n  -moz-osx-font-smoothing: grayscale;\n}`],
  };
}
function usage() {
  const C = lignesUsage(hauteur(p), p.meta.ascent || 9, FICHIER, p.meta.name, false);
  if (!C[cibleEx]) cibleEx = 'godot';
  $('exCible').innerHTML = Object.entries(C).map(([k, [t]]) => `<button role="tab" data-c="${k}" aria-selected="${k === cibleEx}" aria-pressed="${k === cibleEx}">${t}</button>`).join('');
  $('exCode').textContent = C[cibleEx][1];
  $('exCodeNom').textContent = C[cibleEx][0]; $('exCodeFichier').textContent = FICHIER;
  { const h = hauteur(p); $('exAide').textContent = `The lines use this font's file names. Keep the size at ${h}, ${h * 2} or ${h * 3} px, a whole multiple of its ${h} px, so every pixel stays sharp.`; }
  $('exCible').querySelectorAll('button').forEach((b) => b.onclick = () => { cibleEx = b.dataset.c; stock.ecrire('pp.cible', cibleEx); usage(); });
}
$('exCopie').onclick = async () => { try { await navigator.clipboard.writeText($('exCode').textContent); $('exCopie').querySelector('span').textContent = 'Copied'; $('exCopie').classList.add('fait'); setTimeout(() => { $('exCopie').querySelector('span').textContent = 'Copy'; $('exCopie').classList.remove('fait'); }, 1400); } catch { getSelection().selectAllChildren($('exCode')); } };

/* ---------- Tout redessiner ---------- */
function etat() {
  const ch = changes();
  $('etat').innerHTML = ch.liste.length ? `${ch.liste.length} changed${ch.plus || ch.moins ? ',' : ''} ${ch.plus ? `<i>+${ch.plus}</i>` : ''} ${ch.moins ? `<u>−${ch.moins}</u>` : ''}`.trim() : 'saved';
  $('etat').dataset.change = ch.liste.length ? '1' : '';
  $('etat').setAttribute('aria-label', ch.liste.length ? `${ch.liste.length} glyphs changed` : 'Saved');
  $('annuler').disabled = !hist.peutAnnuler;
  $('retablir').disabled = !hist.peutRetablir;
  document.title = `${ch.liste.length ? '● ' : ''}${FICHIER}.txt · hashfont`;
  poDessiner();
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
// une fenêtre est posée sur l'éditeur : ses touches ne dessinent pas derrière
const fenetre = () => [...document.querySelectorAll('.voile')].findLast((x) => x.checkVisibility());
addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' && fenetre()) return;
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
  // B, U et G comme dans Aseprite et Photoshop ; P et F restent
  const o = { p: 'crayon', b: 'crayon', e: 'gomme', l: 'ligne', u: 'cadre', f: 'seau', g: 'seau', m: 'selection' }[k];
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
/* Avant de fermer un onglet qui a des changements : on demande (rien ne se perd sans le vouloir).
 * Vrai = on peut fermer. `n` = glyphes changés, connu seulement pour l'onglet ouvert. */
function fermerOk(fichier, t, b, n) {
  if (!t || t === b) return Promise.resolve(true);
  return demanderFermer(`Close ${fichier}.txt?`, 'Close', 'Save .txt, then close', fichier, t, n);
}
function demanderFermer(titre, oui, garder, fichier, t, n) {
  return new Promise((ok) => {
    const v_ = document.createElement('div');
    v_.className = 'voile';
    v_.innerHTML = `<form class="carte-q" role="dialog" aria-label="${ESC(titre)}"><h2>${ESC(titre)}</h2>${n ? `<p>${n} changed glyph${n > 1 ? 's' : ''}.</p>` : ''}<div class="n-actions"><button type="button" class="btn" data-r="non">Cancel</button><button type="button" class="btn" data-r="oui">${oui}</button><button class="btn plein" type="submit">${garder}</button></div></form>`;
    document.body.append(v_);
    const fin = (r) => { v_.remove(); ok(r); };
    v_.querySelector('form').onsubmit = (e) => { e.preventDefault(); telecharger(`${fichier}.txt`, t); fin(true); };
    v_.querySelector('[data-r="non"]').onclick = () => fin(false);
    v_.querySelector('[data-r="oui"]').onclick = () => fin(true);
    v_.onclick = (e) => { if (e.target === v_) fin(false); };
    v_.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); fin(false); } });
    v_.querySelector('[type=submit]').focus();
  });
}
async function ouvrirFichier(f, tous = [f]) {
  // BMFont : le .fnt (texte ou XML) et ses images PNG, choisis ou déposés ensemble
  const fnt = tous.find((x) => /\.fnt$/i.test(x.name)) || (tous.length > 1 && tous.find((x) => /\.xml$/i.test(x.name)));
  if (fnt || /\.fnt$/i.test(f.name)) return importerBMFont(fnt || f, tous);
  if (/\.(ttf|otf|woff2?)$/i.test(f.name)) return importerVecteur(f);
  if (/\.png$/i.test(f.name) || f.type === 'image/png') return importerPlanche(f);
  let t = await f.text(), nomF = f.name;
  // une police BDF ou YAFF est convertie au format hashfont à l'ouverture
  const conv = importer(f.name, t);
  if (conv) { t = conv; nomF = f.name.replace(/\.(bdf|yaff)$/i, '.txt'); dire(`${f.name} imported: ${lire(t).glyphes.size} glyphs.`); }
  if (!lire(t).glyphes.size) { dire('No glyph found in ' + f.name + '.'); return; }
  ouvrirTexte(t, nomF);
}
$('fichierIn').onchange = () => { const fs_ = [...$('fichierIn').files]; $('fichierIn').value = ''; if (fs_.length) ouvrirFichier(fs_.find((x) => !/\.png$/i.test(x.name)) || fs_[0], fs_); };

/* Fusionner (veille 20, validé) : les glyphes d'une autre police qui manquent à celle-ci sont
 * ajoutés à la fin, avec une note qui dit d'où ils viennent. Rien n'est remplacé ; Annuler défait tout. */
$('fusionIn').onchange = async () => {
  const f = $('fusionIn').files[0]; $('fusionIn').value = '';
  if (!f) return;
  const t = importer(f.name, await f.text()) || await f.text();
  const q = lire(t);
  if (!q.glyphes.size) { dire('No glyph found in ' + f.name + '.'); return; }
  const r = fusionner(p, q, f.name);
  if (r.erreur) { dire(r.erreur); return; }
  if (!r.texte) { dire(`${f.name} has no glyph that this font is missing.`); return; }
  changer(r.texte);
  const lq = q.meta.license, lp = p.meta.license;
  const vus = r.ajoutes.filter((n) => [...n].length === 1).slice(0, 12).join(' ');
  dire(`${r.ajoutes.length} glyph${r.ajoutes.length > 1 ? 's' : ''} added from ${f.name}${vus ? ': ' + vus : ''}${r.ajoutes.length > 12 ? ` and ${r.ajoutes.length - 12} more` : ''}.${lq && lq !== lp ? ` Its license is ${lq}, this font's is ${lp || 'not set'}: check that both allow mixing.` : ''} ${MOD}Z undoes it.`);
};

async function importerBMFont(f, tous) {
  const t = await f.text();
  const fo = lireBMFont(t);
  if (!fo) { dire(`${f.name} is not a BMFont file.`); return; }
  const noms = fo.pages.map((n) => String(n || '').split(/[\\/]/).pop());
  const pngs = noms.map((n) => tous.find((x) => x.name === n) || (noms.length === 1 && tous.find((x) => /\.png$/i.test(x.name))));
  if (pngs.some((x) => !x)) { dire(`Open ${f.name} together with its image${noms.length > 1 ? 's' : ''}: ${noms.join(', ')}. Select them all at once, or drop them together.`); return; }
  const images = [];
  for (const x of pngs) {
    try { const bmp = await createImageBitmap(x); const c = document.createElement('canvas'); c.width = bmp.width; c.height = bmp.height; const k = c.getContext('2d', { willReadFrequently: true }); k.drawImage(bmp, 0, 0); images.push({ largeur: bmp.width, hauteur: bmp.height, rgba: k.getImageData(0, 0, bmp.width, bmp.height).data }); }
    catch { dire(`${x.name} could not be read as an image.`); return; }
  }
  const r = depuisBMFont(fo, images, { nom: f.name.replace(/\.(fnt|xml)$/i, ''), note: `imported from ${f.name}` });
  if (!r) { dire('No glyph found in ' + f.name + '.'); return; }
  dire(`${f.name} imported: ${lire(r).glyphes.size} glyphs.`);
  ouvrirTexte(r, f.name.replace(/\.(fnt|xml)$/i, '.txt'));
}

async function importerVecteur(f) {
  dire(`Reading ${f.name}…`);
  const { depuisVecteur } = await import('./vecteur.js');
  const r = await depuisVecteur(await f.arrayBuffer(), f.name, (q) => dire(`Reading ${f.name}: ${Math.round(q * 100)} %`));
  if (r.erreur) { dire(r.erreur); return; }
  dire(r.net ? `${f.name} imported at ${r.taille} px: ${r.n} glyphs.` : `${f.name} is not drawn on a pixel grid. Imported at ${r.taille} px: check the result.`);
  ouvrirTexte(r.texte, f.name.replace(/\.(ttf|otf|woff2?)$/i, '.txt'));
}

/* Une police dessinée en image (une planche) : on dit la taille d'une case et le premier
 * caractère, on voit la grille posée sur l'image et une phrase écrite avec le résultat. */
async function importerPlanche(f) {
  let bmp;
  try { bmp = await createImageBitmap(f); } catch { dire(`${f.name} could not be read as an image.`); return; }
  const cv0 = document.createElement('canvas'); cv0.width = bmp.width; cv0.height = bmp.height;
  const k0 = cv0.getContext('2d', { willReadFrequently: true }); k0.drawImage(bmp, 0, 0);
  const image = { largeur: bmp.width, hauteur: bmp.height, rgba: k0.getImageData(0, 0, bmp.width, bmp.height).data };
  // une supposition : 16 colonnes de cases carrées, sinon des cases de 8
  const devine = bmp.width % 16 === 0 && bmp.width / 16 >= 4 ? bmp.width / 16 : 8;
  const v_ = document.createElement('div');
  v_.className = 'voile';
  v_.innerHTML = `<div class="carte-n imp-carte" role="dialog" aria-label="Import a sprite sheet">
    <header><h2>Import a sprite sheet</h2><button class="ico" data-imp="fermer" aria-label="Close"><svg class="trait" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button></header>
    <div class="imp-corps">
      <div class="imp-image"><canvas id="impVue"></canvas><p class="imp-info" id="impInfo"></p></div>
      <form class="imp-reglages" id="impForm">
        <p class="imp-aide">Glyphs drawn in a grid of equal cells, left to right then top to bottom. ${ESC(f.name)}, ${bmp.width} by ${bmp.height} pixels.</p>
        <div class="n-grille">
          <label>Cell width <input name="cw" type="number" min="2" max="512" value="${devine}"></label>
          <label>Cell height <input name="ch" type="number" min="2" max="512" value="${devine}"></label>
          <label>Skip from left <input name="ox" type="number" min="0" value="0"></label>
          <label>Skip from top <input name="oy" type="number" min="0" value="0"></label>
        </div>
        <label>First character <input name="premier" value="space" autocomplete="off" spellcheck="false"></label>
        <label>Or every character, in order <textarea name="cars" rows="2" spellcheck="false" placeholder="Leave empty to count up from the first character"></textarea></label>
        <label>Fixed advance in pixels <input name="chasse" type="number" min="0" max="64" placeholder="Off: each glyph is trimmed to its ink"></label>
        <div class="imp-essai"><canvas id="impEssai"></canvas></div>
        <div class="n-actions"><button type="button" class="btn" data-imp="fermer">Cancel</button><button class="btn plein" type="submit">Import</button></div>
      </form>
    </div></div>`;
  document.body.append(v_);
  const F = $('impForm');
  let resultat = null;
  const premierCp = (s2) => { s2 = s2.trim(); if (!s2 || /^space$/i.test(s2)) return 32; const m = s2.match(/^(?:u\+|0x)([0-9a-f]+)$/i); return m ? parseInt(m[1], 16) : s2.codePointAt(0); };
  const maj = () => {
    const cw = +F.cw.value, ch = +F.ch.value, ox = +F.ox.value || 0, oy = +F.oy.value || 0;
    // l'image et sa grille
    const vue = $('impVue'), larg = Math.min(420, v_.querySelector('.imp-image').clientWidth || 420), z = Math.max(1, Math.floor(larg / bmp.width)) || 1, zf = Math.min(larg / bmp.width, z || 1);
    const d = devicePixelRatio || 1, ech = Math.max(zf, larg / bmp.width);
    vue.width = Math.round(bmp.width * ech * d); vue.height = Math.round(bmp.height * ech * d);
    vue.style.width = vue.width / d + 'px'; vue.style.height = vue.height / d + 'px';
    const k = vue.getContext('2d'); k.imageSmoothingEnabled = false; k.drawImage(bmp, 0, 0, vue.width, vue.height);
    // ce qui est sauté est voilé
    k.fillStyle = 'rgba(251,251,249,.62)';
    if (oy) k.fillRect(0, 0, vue.width, Math.round(oy * ech * d));
    if (ox) k.fillRect(0, Math.round(oy * ech * d), Math.round(ox * ech * d), vue.height);
    k.fillStyle = 'rgba(31,91,255,.75)';
    if (cw > 1 && ch > 1) {
      for (let x = ox; x <= bmp.width; x += cw) k.fillRect(Math.round(x * ech * d), 0, 1, vue.height);
      for (let y = oy; y <= bmp.height; y += ch) k.fillRect(0, Math.round(y * ech * d), vue.width, 1);
    }
    // le résultat
    try {
      resultat = depuisPlanche(image, { cellule: [cw, ch], decalage: [ox, oy], caracteres: F.cars.value || undefined, premier: premierCp(F.premier.value), chasse: +F.chasse.value || undefined, nom: f.name.replace(/\.png$/i, ''), note: `imported from ${f.name}` });
      const q2 = lire(resultat);
      $('impInfo').textContent = `${q2.glyphes.size} glyphs, ${hauteur(q2)} px tall`;
      const essai = $('impEssai'), w = essai.parentNode.clientWidth || 300, H = hauteur(q2), t = Math.max(1, Math.min(4, Math.floor(40 / H)));
      const l = couper(q2, 'Sphinx of black quartz, judge my vow. 0123', colsPour(w, t))[0] || '';
      const { k: k2, pp } = toile(essai, Math.max(1, poser(q2, l).largeur), H, t);
      k2.fillStyle = v('--encre'); ecrire(k2, q2, l, 0, 0, pp, (cx, x, y, s2, abs) => { cx.globalAlpha = abs ? .22 : 1; cx.fillRect(x, y, s2, s2); });
      F.querySelector('[type="submit"]').disabled = false;
    } catch (e) { resultat = null; $('impInfo').textContent = e.message; F.querySelector('[type="submit"]').disabled = true; }
  };
  F.addEventListener('input', maj);
  const fermer = () => v_.remove();
  v_.querySelectorAll('[data-imp="fermer"]').forEach((b) => b.onclick = fermer);
  v_.onclick = (e) => { if (e.target === v_) fermer(); };
  v_.addEventListener('keydown', (e) => { if (e.key === 'Escape') fermer(); e.stopPropagation(); });
  F.onsubmit = (e) => { e.preventDefault(); if (!resultat) return; fermer(); ouvrirTexte(resultat, f.name.replace(/\.png$/i, '.txt')); dire(`${f.name} imported: ${lire(resultat).glyphes.size} glyphs.`); };
  requestAnimationFrame(maj);
  F.cw.focus();
}
addEventListener('dragover', (e) => e.preventDefault());
addEventListener('drop', (e) => { e.preventDefault(); const fs_ = [...e.dataTransfer.files]; if (fs_.length) ouvrirFichier(fs_.find((x) => !/\.png$/i.test(x.name)) || fs_[0], fs_); });
let lw = innerWidth, lh = innerHeight;
addEventListener('resize', () => { if (innerWidth !== lw || (innerWidth >= 1100 && innerHeight !== lh)) { lw = innerWidth; lh = innerHeight; rendre('tout'); } });


/* ---------- Menus, à la manière des outils de création ---------- */
const MOD = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘' : 'Ctrl ';
const ALT = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌥' : 'Alt ';
function annulerRetablir(sens) { const t = sens > 0 ? hist.retablir() : hist.annuler(); texte = t; p = lire(t); garderTexte('texte', t); ecrireDisque(); rendre('tout'); }
function transformer(k) { if (!p.glyphes.has(nom)) return; if (k === 'plus' || k === 'moins') { const t = largeurGlyphe(p, nom, k === 'plus' ? 1 : -1); if (t) changer(t); return; } ecrireRangs(TRANSFORMS[k](rangsDe())); }
let pressePapier = null;
const MENUS = [
  ['File', [
    ['New font…', ALT + 'N', () => ouvrirNouveau()],
    ['Open…', MOD + 'O', () => $('fichierIn').click()],
    ['Merge a font…', '', () => $('fusionIn').click()],
    ['Save source (.txt)', MOD + 'S', () => telecharger(`${FICHIER}.txt`, texte)],
    ['Rename file…', '', () => renommerFichier()],
    ['Save a version…', '', () => enregistrerVersion()],
    ['Copy share link', '', () => partager()],
    ['Submit to the library…', '', () => proposer()],
    '-',
    ['Open from the library…', '', () => { location.hash = '#library'; }],
    ['Place reference image…', '', () => placerReference()],
    ['Export', '', null, null, [
      ['Show all formats', '', () => { $('export').scrollIntoView({ behavior: 'smooth' }); }],
      '-',
      ...['woff2', 'ttf', 'bdf', 'yaff', 'png', 'json', 'css', 'txt'].map((x) => [`Download .${x}`, '', async () => { if (exportSale || !fichiers || !fichiers[x]) await export_(true, [x]); telecharger(`${FICHIER}.${x}`, fichiers[x][0], fichiers[x][1]); }]),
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
    ['Accept all changes', '', accepterTout],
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
    ['Make a style', '', null, null, Object.entries(STYLES).map(([k, x]) => [x.nom, '', () => styler(k)])],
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
    ['Theme', '', null, null, [
      ['Automatic, like the system', '', () => appliquerTheme('auto')],
      ['Light', '', () => appliquerTheme('light')],
      ['Dark', '', () => appliquerTheme('dark')],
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
    ['Use it in a game or on a screen', '', () => { $('exCible').scrollIntoView({ behavior: 'smooth', block: 'center' }); }],
    ['Keeping it sharp', '', () => ouvrirLearn('nettete')],
    ['Questions', '', () => ouvrirLearn('faq-free')],
    '-',
    ['hashfont home page', '', () => $('marque').click()],
    ['What\'s new', '', () => open('https://github.com/TristanUlrich/hashfont/blob/main/CHANGELOG.md', '_blank', 'noopener')],
    ['Report a problem', '', () => open('https://github.com/TristanUlrich/hashfont/issues', '_blank', 'noopener')],
    ['Legal notice and privacy', '', () => open('../legal.html', '_blank', 'noopener')],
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
  '#versImport': ['Import', 'Open a .txt, .bdf, .yaff, .ttf, .otf, .woff or a PNG sheet.', MOD + 'O'],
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
const CHIPS = { auto: 'Words that use the glyph you are drawing, then its spacing test.', spacing: 'The glyph between n and o (or H and O): the classic spacing test.', pangram: 'A sentence with every letter of the alphabet.', kerning: 'Pairs that often need kerning, like To, AV and LT.', figures: 'Numbers, times and prices.', accents: 'Accented letters of Western Europe, in real words.', lookalikes: 'Characters that are easy to confuse at small sizes: Il1, O0, rn and m, 5S, 8B.', custom: 'Your own text: type anything in the field.' };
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
  if (!t) { t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); t.onclick = () => { t.hidden = true; }; document.body.append(t); }
  t.textContent = msg; t.hidden = false;
  // un toucher le ferme ; jamais plus de 6 s, il cachait la ligne Godot de l'export (retour de Maya)
  clearTimeout(dire._t); dire._t = setTimeout(() => { t.hidden = true; }, Math.min(6000, Math.max(2600, msg.length * 45)));
}

/* Proposer sa police à la bibliothèque : le formulaire GitHub s'ouvre rempli, le .txt se télécharge pour y être déposé.
 * Ce qui la ferait refuser (tools/check-submission.mjs de la bibliothèque) se dit avant. */
const LICENCES_LIBRES = ['OFL-1.1', 'CC0-1.0', 'CC-BY-4.0', 'MIT'];
function proposer() {
  const m = p.meta, plat = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ''), erreurs = controlerMemo().filter((c) => c.niveau === 'error').length;
  const vides = [...p.glyphes.keys()].filter((n) => n !== 'space' && [...n].length === 1 && /\S/u.test(n) && !grille(p, n).join('').includes('#')).length;
  const bloque = [
    (!m.name || /^untitled$/i.test(m.name)) && ['police', 'Give the font a name'],
    m.name && biblio?.fonts?.some((f) => plat(f.name) === plat(m.name) || plat(f.family) === plat(m.name)) && ['police', `${m.name} is already in the library`],
    !m.author && ['police', 'Write your name as the author'],
    !LICENCES_LIBRES.includes(m.license) && ['police', `Pick a license: ${LICENCES_LIBRES.join(', ')}`],
    erreurs && ['controle', `Fix ${erreurs} error${erreurs > 1 ? 's' : ''}`],
    vides && ['controle', `Draw or delete ${vides} empty glyph${vides > 1 ? 's' : ''}`],
  ].filter(Boolean);
  const v_ = document.createElement('div'); v_.className = 'voile';
  v_.innerHTML = `<form class="carte-q" role="dialog" aria-label="Submit to the library"><h2>Submit ${ESC(m.name || 'this font')} to the library</h2>${bloque.length
    ? `<div class="pr-l">${bloque.map(([o, t]) => `<button type="button" class="pr-b" data-o="${o}"><span>${ESC(t)}</span></button>`).join('')}</div>`
    : `<p>By ${ESC(m.author)}, under ${ESC(m.license)}. Drop ${ESC(FICHIER)}.txt into the form that opens. It needs a GitHub account.</p>`}<div class="n-actions"><button type="button" class="btn" data-r="non">Cancel</button>${bloque.length ? '' : '<button class="btn plein" type="submit">Download and open the form</button>'}</div></form>`;
  document.body.append(v_);
  const fin = () => v_.remove();
  v_.querySelector('[data-r]').onclick = fin; v_.onclick = (e) => { if (e.target === v_) fin(); };
  v_.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Escape') fin(); });
  v_.querySelectorAll('[data-o]').forEach((b) => b.onclick = () => { fin(); MISE.dR = false; appliquerMise(); onglet = b.dataset.o; inspecteur(); });
  v_.querySelector('form').onsubmit = (e) => {
    e.preventDefault(); if (bloque.length) return;
    telecharger(`${FICHIER}.txt`, texte);
    open('https://github.com/TristanUlrich/hashfont-library/issues/new?' + new URLSearchParams({ template: 'submit-your-font.yml', title: `Font: ${m.name}`, name: m.name, author: m.author, license: m.license }), '_blank', 'noopener');
    fin();
  };
  (v_.querySelector('[type=submit]') || v_.querySelector('[data-o]')).focus();
}

// Tab tourne dans la fenêtre ouverte, quelle qu'elle soit : dehors, Échap ne la fermait plus
addEventListener('keydown', (e) => {
  const v_ = e.key === 'Tab' && fenetre();
  if (!v_) return;
  const L = [...v_.querySelectorAll('button, input, select, textarea, a[href], [tabindex="0"]')].filter((x) => !x.disabled && x.checkVisibility());
  const i = L.indexOf(document.activeElement), but = i < 0 ? L[0] : e.shiftKey ? i === 0 && L.at(-1) : i === L.length - 1 && L[0];
  if (but) { e.preventDefault(); but.focus(); }
}, true);

/* ---------- Lettres : ajouter, dupliquer, renommer, supprimer ---------- */
const nomDeSaisie = (x) => { x = (x || '').trim(); if (!x) return null; if (/^u\+[0-9a-f]{4,6}$/i.test(x)) return String.fromCodePoint(parseInt(x.slice(2), 16)); return x === ' ' ? 'space' : x; };
async function ajouter() {
  const n = nomDeSaisie(await demander('Add a glyph', '', 'Type the character (ß, ¿, →), its code (U+00DF), or a name for a part (bar, dot).'));
  if (!n) return;
  if (!creerLettre(n)) dire(`"${n}" is already in the font.`);
}
// Ś se fait avec S et acute s'ils sont dessinés ; sinon la lettre arrive vide, à dessiner
function creerLettre(n) {
  const c = lettreComposee(p, n), t = c ? c.texte : ajouterGlyphe(p, n);
  if (!t) return false;
  nom = n; changer(t); dire(c ? `${n} = ${c.de}` : `${n} added. Draw it on the sheet.`);
  return true;
}
function creerLettres(L) {
  let q = p, t = texte, faits = 0;
  for (const ch of L) { const n = ch === ' ' ? 'space' : ch, c = lettreComposee(q, n), u = c ? c.texte : ajouterGlyphe(q, n); if (!u) continue; if (c) faits++; t = u; q = lire(t); }
  const vides = L.length - faits, premier = L.find((n) => q.glyphes.has(n) && !p.glyphes.has(n));
  if (premier) nom = premier;
  changer(t); dire([faits && `${faits} composed`, vides && `${vides} to draw`].filter(Boolean).join(', ') + '.');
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
function regardFantome(m) { fantome = m; if (m !== 'police') voPolice = null; feuille(); voBarre(); voMarquer(); }

/* ---------- Partage par lien : la police entière dans l'adresse ---------- */
const b64 = (u8) => btoa(String.fromCharCode(...u8)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const deb64 = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
async function compresser(t) { return new Uint8Array(await new Response(new Blob([t]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer()); }
// a share link never holds more than 4 MB of text: past that it is refused (a decompression bomb would freeze the tab)
const MAX_LIEN = 4 * 1024 * 1024;
async function decompresser(u8) {
  const lecteur = new Blob([u8]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
  const morceaux = []; let n = 0;
  for (;;) {
    const { done, value } = await lecteur.read();
    if (done) break;
    n += value.length;
    if (n > MAX_LIEN) { lecteur.cancel(); throw new Error('share link too large'); }
    morceaux.push(value);
  }
  return new TextDecoder().decode(await new Blob(morceaux).arrayBuffer());
}
async function partager() {
  const u8 = await compresser(texte);
  let s = ''; for (let i = 0; i < u8.length; i += 8192) s += String.fromCharCode(...u8.subarray(i, i + 8192));
  const lien = location.origin + location.pathname + '#f=' + btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  try { await navigator.clipboard.writeText(lien); dire(`Link copied: the whole font fits in it (${(lien.length / 1024).toFixed(1)} KB). No account, no server.`); }
  catch { await demander('Share link', lien, 'Copy this link. The font is inside it.'); }
}

// the files the library builds for every font (TTF, Brotli WOFF2, BDF): taken as they are when
// they exist, built here otherwise
// les très grandes polices (Unifont, CJK) se construisent dans la page : prévenir que ça prend du temps
async function patienceBi(f) { if ((f.glyphs || 0) > 5000) { dire(`Building the file for ${f.glyphs.toLocaleString('en')} glyphs. This can take a minute.`); await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0))); } }
async function fichierBi(f, ext) {
  // only the WOFF2 lives on the website; the TTF and BDF are release downloads, built here instead
  if (ext !== 'woff2') return null;
  try { const r = await fetch(`${BIBLIO}files/${f.slug}/${f.slug}.${ext}`); return r.ok ? new Uint8Array(await r.arrayBuffer()) : null; } catch { return null; }
}
// Brotli in the browser, where CompressionStream knows it: the WOFF2 is then truly compressed
async function brotliNav(u8) {
  let cs; try { cs = new CompressionStream('brotli'); } catch { return null; }
  return new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(cs)).arrayBuffer());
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


/* ---------- La bibliothèque : des polices libres à essayer, ouvrir, modifier ----------
 * Une carte par famille (Spleen et ses cinq tailles, Jersey et ses quatre) : son nom écrit
 * dans la police elle-même, la phrase d'essai, ses tailles. Les filtres sont des menus
 * dont chaque choix dit combien de familles il garde. Un clic ouvre la page de la police,
 * à son adresse (#font/spleen-8x16), avec tout ce qu'il faut pour la choisir. */
const BIBLIO = '/hashfont-library/';
let biblio = null, familles = [], biEssai = 'pangram', biVue = stock.lire('pp.biVue') === 'grille' ? 'grille' : 'liste';
const biFiltre = { pour: null, style: null, taille: null, ecriture: null, chasse: null, graisse: null, largeur: null, licence: null, comme: null, favoris: false, contient: false };
const ECHELLES_BI = { s: [16, 11], m: [22, 16], l: [30, 24] };
let echelleBi = 'm';
const favorisBi = new Set((() => { try { return JSON.parse(stock.lire('pp.favoris') || '[]'); } catch { return []; } })());
const biCache = new Map(), biPolices = new Map();
const ESSAIS_BI = { pangram: ['Pangram', 'Sphinx of black quartz, judge my vow'], alphabet: ['Alphabet', 'ABCDEFGHIJKLMNOPQRSTUVWXYZ abcdefghijklmnopqrstuvwxyz'], chiffres: ['Digits', '0123456789 +-=*/%$#@&'], phrase: ['Sentence', 'The quick brown fox jumps over the lazy dog.'] };
const STYLES_BI = { italic: 'Italic', terminal: 'Terminal', display: 'Display', small: 'Small', blackletter: 'Blackletter', sport: 'Sport', caps: 'Capitals', sans: 'Sans', serif: 'Serif', ui: 'Interface', icons: 'Icons', handwriting: 'Handwriting', retro: 'Retro', game: 'Game', cjk: 'CJK' };
const TAILLES_BI = [['s', 'Up to 8 px'], ['m', '9 to 12 px'], ['l', '13 to 16 px'], ['xl', '17 px and more']];
const seauBi = (h) => (h <= 8 ? 's' : h <= 12 ? 'm' : h <= 16 ? 'l' : 'xl');
const nombreBi = (n) => (Number(n) || 0).toLocaleString('en-US');
// links that come from the library index: only https ones are kept
const httpsBi = (u) => (/^https:\/\//.test(u || '') ? u : '');
// l'aperçu léger (lettres latines) pour la liste ; le fichier complet pour la page, l'ouverture, l'export
const texteBi = async (f, complet = true) => {
  const cle = (complet ? 'c:' : 'a:') + f.slug;
  if (!biCache.has(cle)) biCache.set(cle, fetch(BIBLIO + (complet || !f.preview ? f.file : f.preview)).then((r) => { if (!r.ok) throw new Error(r.status); return r.text(); }));
  return biCache.get(cle);
};
const policeBi = async (f, complet = false) => {
  const cle = (complet ? 'c:' : 'a:') + f.slug;
  if (!biPolices.has(cle)) biPolices.set(cle, texteBi(f, complet).then(lire));
  return biPolices.get(cle);
};
/* Une très grande police (Unifont : 14 Mo), lue au fil de l'eau et seulement jusqu'aux signes cherchés, presque
 * toujours au début du fichier. Au-delà de 2,5 millions de caractères on renonce : la carte garde son aperçu habituel. */
const debutsBi = new Map();
function policeAvecBi(f, signes) {
  const cle = f.slug + '|' + signes;
  if (!debutsBi.has(cle)) debutsBi.set(cle, (async () => {
    const r = await fetch(BIBLIO + f.file); if (!r.ok) throw new Error(r.status);
    const lect = r.body.getReader(), dec = new TextDecoder(), noms = [...new Set([...signes].filter((c) => c.trim()))];
    let t = '';
    for (;;) {
      const { done, value } = await lect.read();
      t += done ? '' : dec.decode(value, { stream: true });
      const ou = noms.map((c) => Math.max(t.indexOf(`\n${c}:`), t.indexOf(`\n${c} =`)));
      const fin = done ? t.length : ou.includes(-1) ? -1 : t.indexOf('\n\n', Math.max(...ou) + 1);
      if (fin >= 0) { lect.cancel().catch(() => {}); return lire(t.slice(0, fin)); }
      if (t.length > 2.5e6) { lect.cancel().catch(() => {}); return null; }
    }
  })());
  return debutsBi.get(cle);
}
const ICO_BI = {
  bas: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>',
  dl: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v11M7 10l5 5 5-5M5 19h14"/></svg>',
  x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17"/></svg>',
  etoile: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linejoin="round" aria-hidden="true"><path d="M12 4.5l2.3 4.7 5.2.8-3.8 3.7.9 5.2-4.6-2.4-4.6 2.4.9-5.2L4.5 10l5.2-.8z"/></svg>',
  comparer: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="5" width="7" height="14" rx="1.5"/><rect x="13" y="5" width="7" height="14" rx="1.5"/></svg>',
  pareil: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="4" width="10" height="10" rx="1.5"/><rect x="10" y="10" width="10" height="10" rx="1.5"/></svg>',
  retour: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg>',
};

// sur téléphone, la barre des glyphes en bas de l'écran se retire quand la bibliothèque est à l'écran
new IntersectionObserver(([e]) => document.body.classList.toggle('en-biblio', e.isIntersecting), { rootMargin: '0px 0px -40% 0px' }).observe($('library'));

async function chargerBiblio() {
  const mesures = fetch(BIBLIO + 'files/mesures.json').then((r) => (r.ok ? r.json() : {})).catch(() => ({})); // en même temps que l'index
  try { biblio = await (window.__depart?.biblio || null); if (!biblio) { const r = await fetch(BIBLIO + 'index.json', { cache: 'no-cache' }); if (!r.ok) throw 0; biblio = await r.json(); } }
  catch { $('biListe').innerHTML = `<p class="bi-vide-t">${navigator.onLine === false ? 'You are offline. The library needs a connection; your own fonts still work.' : 'The library could not load. Check your connection and reload the page.'}</p>`; return; }
  // the measures the collections need (characters per 128-pixel line, digits of one width)
  mesuresBi = await mesures;
  const parNom = new Map();
  for (const f of biblio.fonts) {
    const n = f.family || f.name;
    if (!parNom.has(n)) parNom.set(n, { nom: n, variantes: [] });
    parNom.get(n).variantes.push(f);
  }
  familles = [...parNom.values()].map((fam) => {
    fam.variantes.sort((a, b) => a.height - b.height || /Bold/.test(a.variant) - /Bold/.test(b.variant));
    const vs = fam.variantes;
    fam.auteur = vs[0].author;
    fam.licence = [...new Set(vs.map((f) => f.license))].join(', ');
    fam.tags = new Set(vs.flatMap((f) => f.tags || []));
    fam.scripts = new Set(vs.flatMap((f) => f.scripts || ['Latin']));
    fam.mono = vs.every((f) => f.monospace || (f.tags || []).includes('monospace'));
    fam.glyphes = Math.max(...vs.map((f) => f.glyphs));
    fam.hMin = Math.min(...vs.map((f) => f.height)); fam.hMax = Math.max(...vs.map((f) => f.height));
    fam.ajout = vs.map((f) => f.added || '').sort().pop();
    fam.collection = vs[0].collection || null;
    fam.choix = 0;
    return fam;
  });
  if (!biblio.fonts.every((f) => f.commercial)) $('library').querySelector('.bi-pied p').textContent = 'Every font here is free to use, share and change. Each keeps its license and its author’s name; check the license before using one in a product you sell.';

  $('biEssais').innerHTML = Object.entries(ESSAIS_BI).map(([k, [t]]) => `<button data-e="${k}" aria-pressed="${k === biEssai}">${t}</button>`).join('');
  $('biEssais').querySelectorAll('button').forEach((b) => b.onclick = () => { biEssai = b.dataset.e; $('biTexte').value = ''; presseBi($('biEssais'), b); redessinerBiblio(); ecrireEtatBi(); });
  $('biEchelle').innerHTML = Object.keys(ECHELLES_BI).map((k) => `<button data-z="${k}" aria-pressed="${k === echelleBi}" aria-label="Preview size ${k.toUpperCase()}">${k.toUpperCase()}</button>`).join('');
  $('biEchelle').querySelectorAll('button').forEach((b) => b.onclick = () => { echelleBi = b.dataset.z; presseBi($('biEchelle'), b); redessinerBiblio(); ecrireEtatBi(); });
  $('biTexte').addEventListener('input', () => { presseBi($('biEssais'), $('biTexte').value ? null : $('biEssais').querySelector(`[data-e="${biEssai}"]`)); majContientBi(); if (biFiltre.contient) { clearTimeout(majContientBi.t); majContientBi.t = setTimeout(rangsBiblio, 250); } redessinerBiblio(); ecrireEtatBi(); });
  $('biContient').onclick = () => { biFiltre.contient = !biFiltre.contient; majContientBi(); if (biFiltre.contient && !charsBi) chargerCharsBi(); rangsBiblio(); };
  majContientBi(); if (biFiltre.contient) chargerCharsBi();
  $('biCherche').addEventListener('input', rangsBiblio);
  $('biTri').addEventListener('change', rangsBiblio);
  document.querySelectorAll('[data-vue-bi]').forEach((b) => b.onclick = () => { biVue = b.dataset.vueBi; stock.ecrire('pp.biVue', biVue); rangsBiblio(); });
  $('biReglages').onclick = () => { const o = $('library').classList.toggle('reglages-ouverts'); $('biReglages').setAttribute('aria-expanded', o); };
  let largeurAvant = innerWidth;
  addEventListener('resize', () => { if (Math.abs(innerWidth - largeurAvant) < 40) return; largeurAvant = innerWidth; redessinerBiblio(); $('biPour')?.querySelectorAll('.bi-pour-c').forEach((b) => b._dessin?.()); });
  const depuisAdresse = lireEtatBi();
  presseBi($('biEssais'), $('biTexte').value ? null : $('biEssais').querySelector(`[data-e="${biEssai}"]`)); presseBi($('biEchelle'), $('biEchelle').querySelector(`[data-z="${echelleBi}"]`));
  rangsBiblio();
  routeBi();
}
/* Les filtres, le tri, la vue, la taille et le texte vivent dans l'adresse (#library?weight=bold&sort=gras),
 * pour partager une recherche ; une page de police (#font/...) garde la sienne. */
function ecrireEtatBi() {
  if (!biblio || /^#(font|compare)\//.test(location.hash) || !document.body.classList.contains('vue-biblio')) return;
  const q = new URLSearchParams();
  for (const [k, v2] of Object.entries(biFiltre)) if (v2) q.set(k, v2 === true ? '1' : v2);
  if ($('biCherche').value.trim()) q.set('q', $('biCherche').value.trim());
  if ($('biTri').value !== 'vedette') q.set('sort', $('biTri').value);
  if (biVue !== 'liste') q.set('view', biVue);
  if (echelleBi !== 'm') q.set('size', echelleBi);
  if ($('biTexte').value) q.set('text', $('biTexte').value); else if (biEssai !== 'pangram') q.set('sample', biEssai);
  const h = q.toString() ? '#library?' + q : (location.hash.startsWith('#library') ? '#library' : location.hash);
  if (h !== location.hash) history.replaceState(null, '', location.pathname + location.search + h);
}
function lireEtatBi() {
  const m = location.hash.match(/^#library\?(.*)$/); if (!m) return false;
  const q = new URLSearchParams(m[1]);
  for (const k of Object.keys(biFiltre)) {
    if (!q.has(k)) continue;
    const v = q.get(k), F = FILTRES_BI.find((x) => x.cle === k);
    // a value that is not one of the filter's choices (an old or hand-edited link) is ignored
    if (k === 'favoris' || k === 'contient') biFiltre[k] = v === '1'; else if (!F || F.options().some(([o]) => o === v)) biFiltre[k] = v;
  }
  if (q.has('q')) $('biCherche').value = q.get('q');
  if ([...$('biTri').options].some((o) => o.value === q.get('sort'))) $('biTri').value = q.get('sort');
  if (q.get('view') === 'grille') biVue = 'grille';
  if (ECHELLES_BI[q.get('size')]) echelleBi = q.get('size');
  if (q.has('text')) $('biTexte').value = q.get('text'); else if (ESSAIS_BI[q.get('sample')]) biEssai = q.get('sample');
  // « Preview them all with your own text » (site de la bibliothèque) mène à #library?text= : le champ doit se voir, même sur téléphone (retour de Lucía)
  if (q.has('text')) { $('library').classList.add('reglages-ouverts'); $('biReglages').setAttribute('aria-expanded', true); if (!q.get('text')) setTimeout(() => $('biTexte').focus({ preventScroll: true }), 0); }
  return true;
}
function presseBi(box, b) { box.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', x === b)); }
// une police qui n'écrit pas le latin se montre dans son écriture ; l'hébreu et l'arabe se lisent de droite à gauche
const ECRITURES_BI = [['Japanese kana', 'いろはにほへと ちりぬるを わかよたれそ'], ['Chinese characters', '我能吞下玻璃而不伤身体'], ['Korean', '다람쥐 헌 쳇바퀴에 타고파'],
  ['Devanagari', 'ऋषियों को सताने वाले दुष्ट राक्षसों'], ['Arabic', 'نص حكيم له سر قاطع وذو شأن عظيم'], ['Hebrew', 'דג סקרן שט בים מאוכזב ולפתע מצא חברה'],
  ['Thai', 'เป็นมนุษย์สุดประเสริฐเลิศคุณค่า'], ['Georgian', 'გამარჯობა მსოფლიო'], ['Armenian', 'Բարեւ աշխարհ'], ['Cyrillic', 'Съешь же ещё этих мягких французских булок'], ['Greek', 'Ξεσκεπάζω την ψυχοφθόρα βδελυγμία']];
const absentsBi = (q2, t) => { const L = [...t].filter((c) => c.trim()); return L.filter((c) => !(q2.glyphes.has(c) || q2.composes.has(c))).length / Math.max(1, L.length); };
function essaiPour(fam, q2, texte) {
  const choisi = texte || ESSAIS_BI[biEssai][1];
  // un texte tapé reste tel quel, sauf si la police n'en a presque aucun glyphe : des carrés vides ne montrent rien, on montre son écriture
  if ((texte && absentsBi(q2, choisi) < 0.6) || (!texte && absentsBi(q2, choisi) < 0.4)) return choisi;
  // the script a font is made for comes first (a Korean font also draws kana, but should show Korean)
  const voulu = fam.variantes.find((v) => v.sample)?.sample;
  for (const [sc, t] of [...ECRITURES_BI].sort((a, b) => (b[0] === voulu) - (a[0] === voulu))) if (fam.scripts.has(sc) && absentsBi(q2, t) < 0.3) return t;
  return choisi;
}
// le signe cherché ouvre l'aperçu, si la police lue l'a (seul si la phrase d'essai manque, et en hébreu et en arabe : la ligne s'y lit à l'envers)
const essaiBi = (fam, q2) => {
  const t = $('biTexte').value, s2 = signesBi();
  if (t || !s2 || absentsBi(q2, s2)) return essaiPour(fam, q2, t);
  const suite = ESSAIS_BI[biEssai][1];
  return /[\u0590-\u08ff]/.test(s2) || absentsBi(q2, suite) > 0.1 ? s2 : `${s2} ${suite}`;
};
const visuelBi = (t) => (/[\u0590-\u08ff]/.test(t) ? t.split('\n').map((l) => [...l].reverse().join('')).join('\n') : t);

/* Une ou plusieurs lignes de texte à une hauteur de capitale donnée (en points CSS), coupées
 * au dernier mot qui tient. Les caractères absents de la police restent en gris. */
// la hauteur des capitales mesurée sur l'encre du H (ou du I, du 0), plus sûre que la valeur déclarée
function capVisuelBi(q2) {
  if (q2._cap) return q2._cap;
  for (const c of 'HIE0') { if (!(q2.glyphes.has(c) || q2.composes.has(c))) continue; const r = grille(q2, c); const ys = r.map((l, y) => (l.includes('#') ? y : -1)).filter((y) => y >= 0); if (ys.length) return (q2._cap = ys[ys.length - 1] - ys[0] + 1); }
  return (q2._cap = q2.meta['cap-height'] || Math.round(hauteur(q2) * 0.6));
}
function ligneBi(cv, q2, texte, largeur, cap, maxLignes = 1, interligne = 0.15, tFixe = 0) {
  const capP = capVisuelBi(q2);
  const t = tFixe || Math.max(1, Math.round(cap / capP));
  const H = hauteur(q2), cols = Math.max(1, colsPour(largeur, t));
  const lignes = couper(q2, texte || ' ', cols).slice(0, maxLignes).map(visuelBi);
  const ent = Math.round(H * interligne);
  const { k, pp } = toile(cv, Math.max(1, ...lignes.map((l) => Math.min(cols, poser(q2, l).largeur))), lignes.length * (H + ent) - ent, t);
  k.fillStyle = v('--encre');
  lignes.forEach((l, i) => ecrire(k, q2, l, 0, i * (H + ent) * pp, pp, (cx, x, y, s2, abs) => { cx.globalAlpha = abs ? .22 : 1; cx.fillRect(x, y, s2, s2); }));
  return t;
}

/* ---------- Les filtres : des menus, chaque choix avec son nombre de familles ---------- */
// la licence se filtre par famille de licences, sans juger à la place des gens
const LICENCES_BI = [['libre', 'No conditions (CC0, public domain, 0BSD, WTFPL)'], ['ofl', 'SIL Open Font License'], ['mit', 'MIT, BSD, HPND'], ['ccby', 'CC BY'], ['ccbysa', 'CC BY-SA'], ['autre', 'Other licenses']];
const groupeLicBi = (l) => (['CC0-1.0', 'Public domain', '0BSD', 'WTFPL'].includes(l) ? 'libre' : l === 'OFL-1.1' ? 'ofl' : /^(MIT|BSD-|HPND)/.test(l) ? 'mit' : l === 'CC-BY-4.0' ? 'ccby' : l === 'CC-BY-SA-4.0' ? 'ccbysa' : 'autre');
/* « Has every character » : les caractères de chaque police (files/chars.json, chargé au premier
 * usage) ; une famille reste si un de ses styles dessine tous les caractères du texte d'essai. */
let charsBi = null, charsBiP = null, charsBiFini = false, mesuresBi = {};
// a style passes a collection by its rule in core/collections.js
const dansBi = (id, f) => !!COLLECTIONS.find((C) => C.id === id)?.garde(f, mesuresBi[f.slug]);
const ensemblesBi = new Map();
function chargerCharsBi() {
  return (charsBiP ||= fetch(BIBLIO + 'files/chars.json').then((r) => (r.ok ? r.json() : null)).then((j) => { charsBi = j; }).catch(() => {}).then(() => { charsBiFini = true; rangsBiblio(); }));
}
function couvreBi(slug, cps) {
  const i = charsBi?.fonts[slug]; if (i == null) return false;
  if (!ensemblesBi.has(i)) ensemblesBi.set(i, charsBi.sets[i].split(',').filter(Boolean).map((x) => { const [a, d] = x.split('-'); const a2 = parseInt(a, 36); return [a2, a2 + (d ? parseInt(d, 36) : 0)]; }));
  const R = ensemblesBi.get(i);
  return cps.every((c) => { let lo = 0, hi = R.length - 1; while (lo <= hi) { const m = (lo + hi) >> 1; if (c < R[m][0]) hi = m - 1; else if (c > R[m][1]) lo = m + 1; else return true; } return false; });
}
const caracteresBi = (t = $('biTexte').value) => [...new Set([...t].map((c) => c.codePointAt(0)).filter((c) => c > 32 && !(c >= 0xfe00 && c <= 0xfe0f)))];
const FILTRES_BI = [
  { cle: 'pour', titre: 'Made for', tous: 'Anything', options: () => COLLECTIONS.map((C) => [C.id, C.titre]), garde: (fam, v2) => fam.variantes.some((f) => dansBi(v2, f)) },
  { cle: 'style', titre: 'Style', tous: 'Any style', options: () => Object.keys(STYLES_BI).map((k) => [k, STYLES_BI[k]]), garde: (fam, v2) => (v2 === 'italic' ? fam.variantes.some((f) => f.italic) : fam.tags.has(v2)) },
  { cle: 'taille', titre: 'Height', tous: 'Any height', options: () => TAILLES_BI, garde: (fam, v2) => fam.variantes.some((f) => seauBi(f.height) === v2) },
  { cle: 'ecriture', titre: 'Writing', tous: 'Any writing', options: () => [...new Set(familles.flatMap((f) => [...f.scripts]))].filter((s2) => s2 !== 'Latin').sort().map((s2) => [s2, s2]), garde: (fam, v2) => fam.scripts.has(v2) },
  { cle: 'graisse', titre: 'Weight', tous: 'Any weight', options: () => [['light', 'Light'], ['regular', 'Regular'], ['bold', 'Bold'], ['heavy', 'Heavy']], garde: (fam, v2) => fam.variantes.some((f) => f['weight-class'] === v2) },
  { cle: 'largeur', titre: 'Width', tous: 'Any width', options: () => [['condensed', 'Condensed'], ['normal', 'Normal'], ['wide', 'Wide']], garde: (fam, v2) => fam.variantes.some((f) => f['width-class'] === v2) },
  { cle: 'chasse', titre: 'Spacing', tous: 'Any spacing', options: () => [['mono', 'Monospace'], ['prop', 'Proportional']], garde: (fam, v2) => (v2 === 'mono' ? fam.mono : !fam.mono) },
  { cle: 'licence', titre: 'License', tous: 'Any license', options: () => LICENCES_BI, garde: (fam, v2) => fam.variantes.some((f) => groupeLicBi(f.license) === v2) },
];
// « ° », « →♥ » ou « U+00B0 » dans la recherche : les polices qui dessinent ces signes ; avec une lettre simple ou un chiffre, c'est un nom
function signesBi() {
  const q = $('biCherche').value.trim().normalize('NFC'), u = q.match(/^u\+([0-9a-f]{4,6})$/i);
  if (u && parseInt(u[1], 16) <= 0x10ffff) return String.fromCodePoint(parseInt(u[1], 16));
  return /[a-z0-9]/i.test(q) ? '' : q;
}
const signesOkBi = (f, signes) => !!charsBi && couvreBi(f.slug, caracteresBi(signes));
const chercheBi = (fam, q) => !q || [fam.nom, fam.auteur, fam.licence, ...fam.tags, ...fam.scripts, ...fam.variantes.map((f) => `${f.name} ${f.based_on?.name || ''}`)].join(' ').toLowerCase().includes(q);
function passeBi(fam, sauf) {
  const q = $('biCherche').value.trim().toLowerCase();
  if (biFiltre.favoris && !favorisBi.has(fam.nom)) return false;
  if (biFiltre.comme && !procheDe(biFiltre.comme).has(fam.nom)) return false;
  if (biFiltre.contient && charsBi) { const cps = caracteresBi(); if (cps.length && !fam.variantes.some((f) => couvreBi(f.slug, cps))) return false; }
  const signes = signesBi();
  // le temps que la liste des caractères arrive, rien n'est écarté
  const trouve = chercheBi(fam, q) || (!!signes && (!charsBiFini || fam.variantes.some((f) => signesOkBi(f, signes))));
  return trouve && FILTRES_BI.every((F) => F.cle === sauf || !biFiltre[F.cle] || F.garde(fam, biFiltre[F.cle]));
}
// « ressemble à » : la famille elle-même, puis les familles de ses six voisins, dans cet ordre
function procheDe(slug) {
  const f = biblio.fonts.find((x) => x.slug === slug); if (!f) return new Map();
  const m = new Map([[f.family || f.name, 0]]);
  (f.similar || []).forEach((s2, i) => { const x = biblio.fonts.find((y) => y.slug === s2); if (x && !m.has(x.family || x.name)) m.set(x.family || x.name, i + 1); });
  return m;
}
function basculerFavori(nom) { favorisBi.has(nom) ? favorisBi.delete(nom) : favorisBi.add(nom); stock.ecrire('pp.favoris', JSON.stringify([...favorisBi])); }
function menusBi() {
  const nActifs = Object.values(biFiltre).filter(Boolean).length;
  if ($('biReglages')) $('biReglages').querySelector('b').textContent = nActifs || '';
  $('biMenus').innerHTML = FILTRES_BI.map((F) => {
    const val = biFiltre[F.cle], lab = val ? (F.options().find(([k]) => k === val) || [, val])[1] : '';
    return `<button class="bi-filtre${val ? ' actif' : ''}" data-f="${F.cle}" aria-haspopup="menu" aria-expanded="false">${F.titre}${lab ? `<b>${ESC(lab)}</b>` : ''}${ICO_BI.bas}</button>`;
  }).join('') + `<button class="bi-filtre bi-fav-f${biFiltre.favoris ? ' actif' : ''}" data-favoris aria-pressed="${biFiltre.favoris}" data-astuce="Favorites|The fonts you starred, kept in this browser.">${ICO_BI.etoile}Favorites<b>${favorisBi.size || ''}</b></button>`;
  $('biMenus').querySelector('[data-favoris]').onclick = () => { biFiltre.favoris = !biFiltre.favoris; rangsBiblio(); };
  $('biMenus').querySelectorAll('.bi-filtre[data-f]').forEach((b) => b.onclick = (e) => { e.stopPropagation(); ouvrirPopBi(b); });
  // la ligne des filtres actifs : ce qui est montré, chaque filtre à retirer, tout effacer
  const actifs = FILTRES_BI.filter((F) => biFiltre[F.cle]);
  const q = $('biCherche').value.trim();
  const n = familles.filter((fam) => passeBi(fam)).length;
  const comme = biFiltre.comme && biblio.fonts.find((x) => x.slug === biFiltre.comme);
  $('biActifs').hidden = !actifs.length && !q && !comme && !biFiltre.favoris && !biFiltre.contient;
  $('biActifs').innerHTML = `<span class="bi-compte">${n} of ${familles.length} families</span>${actifs.map((F) => `<button class="bi-pastille" data-f="${F.cle}" aria-label="Remove ${ESC(F.titre)} filter">${ESC((F.options().find(([k]) => k === biFiltre[F.cle]) || [, biFiltre[F.cle]])[1])}${ICO_BI.x}</button>`).join('')}${q ? `<button class="bi-pastille" data-q aria-label="Clear the search">“${ESC(q)}”${ICO_BI.x}</button>` : ''}${comme ? `<button class="bi-pastille" data-comme aria-label="Stop showing look-alikes">Looks like ${ESC(comme.family || comme.name)}${ICO_BI.x}</button>` : ''}${biFiltre.favoris ? `<button class="bi-pastille" data-fav aria-label="Show every font">Favorites${ICO_BI.x}</button>` : ''}${biFiltre.contient ? `<button class="bi-pastille" data-contient aria-label="Stop filtering by characters">${charsBi ? `Has every character of “${ESC($('biTexte').value.trim().slice(0, 24))}”` : 'Loading the characters…'}${ICO_BI.x}</button>` : ''}<button class="bi-effacer" data-tout>Clear all</button>`;
  $('biActifs').querySelectorAll('[data-f]').forEach((b) => b.onclick = () => { biFiltre[b.dataset.f] = null; rangsBiblio(); });
  const bq = $('biActifs').querySelector('[data-q]'); if (bq) bq.onclick = () => { $('biCherche').value = ''; rangsBiblio(); };
  const bc = $('biActifs').querySelector('[data-comme]'); if (bc) bc.onclick = () => { biFiltre.comme = null; rangsBiblio(); };
  const bk = $('biActifs').querySelector('[data-contient]'); if (bk) bk.onclick = () => { biFiltre.contient = false; majContientBi(); rangsBiblio(); };
  const bf = $('biActifs').querySelector('[data-fav]'); if (bf) bf.onclick = () => { biFiltre.favoris = false; rangsBiblio(); };
  $('biActifs').querySelector('[data-tout]').onclick = effacerBi;
}
function effacerBi() { for (const k in biFiltre) biFiltre[k] = k === 'favoris' || k === 'contient' ? false : null; $('biCherche').value = ''; majContientBi(); rangsBiblio(); }
function ouvrirPopBi(b) {
  const pop = $('biPop'), F = FILTRES_BI.find((x) => x.cle === b.dataset.f);
  if (!pop.hidden && pop.dataset.f === F.cle) return fermerPopBi();
  const base = familles.filter((fam) => passeBi(fam, F.cle));
  const opts = F.options().map(([k, t]) => [k, t, base.filter((fam) => F.garde(fam, k)).length]).filter(([k, , c]) => c > 0 || biFiltre[F.cle] === k);
  if (F.cle === 'style' || F.cle === 'ecriture') opts.sort((a, b2) => b2[2] - a[2]);
  pop.innerHTML = `<button role="menuitemradio" aria-checked="${!biFiltre[F.cle]}" data-v="">${F.tous}<span>${base.length}</span></button>` + opts.map(([k, t, c]) => `<button role="menuitemradio" aria-checked="${biFiltre[F.cle] === k}" data-v="${ESC(k)}">${ESC(t)}<span>${c}</span></button>`).join('');
  pop.dataset.f = F.cle; pop.hidden = false;
  pop.classList.remove('avec-ex'); exemplesPopBi(pop, F, base);
  document.querySelectorAll('.bi-filtre').forEach((x) => x.setAttribute('aria-expanded', x === b));
  const r = b.getBoundingClientRect();
  pop.style.left = Math.max(8, Math.min(r.left, innerWidth - pop.offsetWidth - 8)) + 'px';
  pop.style.top = r.bottom + 6 + 'px';
  pop.querySelectorAll('button').forEach((o) => o.onclick = () => { biFiltre[F.cle] = o.dataset.v || null; fermerPopBi(); rangsBiblio(); });
  (pop.querySelector('[aria-checked="true"]') || pop.firstChild).focus({ preventScroll: true });
}
/* Chaque choix d'un menu, montré par l'exemple : un mot dessiné dans une vraie police de la
 * bibliothèque qui passe ce choix. On voit ce que veulent dire Condensed, Heavy ou 9 to 12 px. */
const VARIANTE_POP_BI = {
  style: (f, k) => (k === 'italic' ? f.italic : true), taille: (f, k) => seauBi(f.height) === k,
  graisse: (f, k) => f['weight-class'] === k, largeur: (f, k) => f['width-class'] === k, chasse: () => true, ecriture: () => true,
};
function exemplesPopBi(pop, F, base) {
  const choix = VARIANTE_POP_BI[F.cle]; if (!choix) return;
  pop.classList.add('avec-ex');
  pop.querySelectorAll('button[data-v]').forEach((o) => {
    const k = o.dataset.v; if (!k) return;
    const fams = base.filter((fam) => F.garde(fam, k)).sort((a, b) => !!b.collection - !!a.collection || a.nom.localeCompare(b.nom));
    // largeur et graisse se comparent à hauteur égale : on prend, pour chaque choix, le style le plus proche de 12 px
    const parH = F.cle === 'largeur' || F.cle === 'graisse';
    let fam = fams[0], f = fam && (fam.variantes.find((x) => choix(x, k)) || fam.variantes[0]);
    if (parH) for (const y of fams) for (const x of y.variantes) if (choix(x, k) && Math.abs(x.height - 12) < Math.abs(f.height - 12)) { fam = y; f = x; }
    if (!fam) return;
    const cv = document.createElement('canvas'); cv.className = 'bi-pop-ex'; cv.setAttribute('aria-hidden', 'true');
    cv.title = f.name; o.querySelector('span')?.before(cv);
    const AUTRES = { 'Latin Extended': 'Ŝçøłž', 'Box drawing': '┌─┬─┐', Braille: '⠓⠑⠇⠇⠕' };
    const ecr = F.cle === 'ecriture' && (ECRITURES_BI.find(([sc]) => sc === k) || (AUTRES[k] && [k, AUTRES[k]]));
    policeBi(f, !!ecr).then((q2) => {
      if (!cv.isConnected) return;
      const mot = ecr ? [...ecr[1]].slice(0, 5).join('').trim() : F.cle === 'style' && k === 'icons' ? '' : 'Pixel';
      // même hauteur de capitales partout, sauf dans Height où la vraie taille est le sujet
      ligneBi(cv, q2, essaiPour(fam, q2, mot), 190, 16, 1, 0.15, F.cle === 'taille' ? 1 : 0);
    }).catch(() => cv.remove());
  });
}
function fermerPopBi() { $('biPop').hidden = true; document.querySelectorAll('.bi-filtre').forEach((x) => x.setAttribute('aria-expanded', 'false')); }
document.addEventListener('pointerdown', (e) => { if (!$('biPop').hidden && !e.target.closest('#biPop, .bi-filtre')) fermerPopBi(); });
// au défilement, le menu suit son bouton ; il se ferme seulement si le bouton quitte l'écran
addEventListener('scroll', () => {
  const pop = $('biPop'); if (pop.hidden) return;
  const r = $('biMenus').querySelector(`[data-f="${pop.dataset.f}"]`)?.getBoundingClientRect();
  if (!r || r.bottom < 52 || r.top > innerHeight) return fermerPopBi();
  pop.style.left = Math.max(8, Math.min(r.left, innerWidth - pop.offsetWidth - 8)) + 'px'; pop.style.top = r.bottom + 6 + 'px';
}, { passive: true });
$('biPop').addEventListener('keydown', (e) => {
  const L = [...$('biPop').querySelectorAll('button')], i = L.indexOf(document.activeElement);
  if (e.key === 'ArrowDown') { e.preventDefault(); L[(i + 1) % L.length].focus(); }
  if (e.key === 'ArrowUp') { e.preventDefault(); L[(i - 1 + L.length) % L.length].focus(); }
  if (e.key === 'Escape') { e.preventDefault(); const f = $('biPop').dataset.f; fermerPopBi(); $('biMenus').querySelector(`[data-f="${f}"]`)?.focus(); }
  e.stopPropagation();
});

/* ---------- Les cartes ---------- */
let vuBi = null;
const dessinsBi = new Set();   // les cartes en cours de dessin, que le rideau attend avant de se rouvrir
// le rideau attend que plus aucune carte ne soit en cours de dessin : les cartes arrivent par vagues (chaque dessin
// en fait entrer d'autres dans la marge), donc on revérifie deux images après chaque vague
const deuxImages = () => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)));
async function finDessinsBi() { for (let i = 0; i < 8; i++) { await deuxImages(); if (!dessinsBi.size) return; await Promise.all([...dessinsBi]); } }
const suivreBi = (p) => { if (p && p.finally) { dessinsBi.add(p); p.catch(() => {}).finally(() => dessinsBi.delete(p)); } };
function majContientBi() {
  const b = $('biContient'); b.hidden = !$('biTexte').value.trim() && !biFiltre.contient;
  b.setAttribute('aria-pressed', biFiltre.contient);
}
/* Les collections par usage, en une rangée qui défile au-dessus des filtres : chacune en pile de
 * cartes (plusieurs polices), son exemple dessiné dans sa police modèle ; un clic l'applique comme
 * filtre « Made for ». La pile retenue ; toutes les encres à la même hauteur, deux lignes au plus. */
// Toutes les collections à la même hauteur d'encre (la cible, en px) : on prend le pas de pixel le plus
// proche qui reste net. Un pixel de police vaut un nombre entier de pixels de l'écran, donc sur un écran
// retina (2x) on a aussi les demi-pas : Jersey 15, haute de 15, passe à 1,5 au lieu de rester à 1.
// Si le texte ne tient pas en deux lignes dans la carte, on descend d'un pas.
function ajusterBi(cv, q2, texte, largeur, hMax, cible = 22, maxLignes = 2) {
  const d = window.devicePixelRatio || 1, capP = capVisuelBi(q2);
  const H = Math.min(hauteur(q2), Math.ceil(capP * (/[gjpqy,;]/.test(texte) ? 1.6 : 1.5)));
  for (let pp = Math.max(1, Math.round((cible * d) / capP)); pp >= 1; pp--) {
    const t = pp / d, n = couper(q2, texte, Math.max(1, Math.floor((largeur * d) / pp))).length;
    if (n <= maxLignes && (n * H + (n - 1) * Math.round(H * 0.15)) * t <= hMax) return ligneBi(cv, q2, texte, largeur, 0, maxLignes, 0.15, t);
  }
  return ligneBi(cv, q2, texte, largeur, 0, maxLignes, 0.15, 1 / d);
}
function cartesPourBi() {
  const box = $('biPour'); if (!box || box.dataset.fait) return;
  box.dataset.fait = '1';
  const nb = (C) => familles.filter((fam) => fam.variantes.some((f) => dansBi(C.id, f))).length;
  // la variante A de la planche retour-33. Trois feuilles montent derrière la carte, chacune avec la
  // phrase écrite par une autre famille de la collection, plus petite et plus pâle ; sur la carte, centrés : la
  // phrase dans la police modèle sur une ligne, le nom de la collection en grand, sa règle sur deux lignes.
  const carte = (C) => `<button class="bi-pour-c" data-pour="${C.id}" aria-label="${ESC(C.titre)}, ${nb(C)} families">${[1, 2, 3].map((k) => `<span class="bi-pour-f" style="--k:${k}" aria-hidden="true"><canvas></canvas></span>`).join('')}<span class="bi-pour-fc"><span class="bi-pour-v"><canvas aria-hidden="true"></canvas></span><b class="bi-pour-ti">${ESC(C.titre)}</b><small class="bi-pour-r">${ESC(C.regle)}</small></span></button>`;
  box.innerHTML = `<div class="bi-pour-tete"><h3>Collections</h3><span>${COLLECTIONS.length}</span></div><div class="bi-pour-rang">${COLLECTIONS.map(carte).join('')}</div>`;
  box.querySelectorAll('[data-pour]').forEach((b) => {
    b.onclick = () => { biFiltre.pour = b.dataset.pour; rangsBiblio(); $('biMenus').scrollIntoView({ block: 'start', behavior: 'smooth' }); };
    const C = COLLECTIONS.find((x) => x.id === b.dataset.pour), f = biblio.fonts.find((x) => x.slug === C.modele);
    // les autres familles de la collection, une police chacune, pour les feuilles de derrière
    const autres = familles.filter((F) => F.variantes.some((g) => dansBi(C.id, g))).map((F) => F.variantes.find((g) => dansBi(C.id, g))).filter((g) => g && g.slug !== C.modele && (g.family || g.name) !== (f?.family || f?.name));
    // drawn once the card is on screen, at its real width (the library may still be hidden behind the editor)
    b._dessin = async () => {
      const v2 = b.querySelector('.bi-pour-v'); if (!f || v2.clientWidth < 40) return;
      // le nom de la collection reste sur une ligne : il ne rétrécit que s'il dépasse
      const ti = b.querySelector('.bi-pour-ti'); ti.style.fontSize = ''; for (let n = 32; ti.scrollWidth > ti.clientWidth && n > 18; n--) ti.style.fontSize = n + 'px';
      try {
        const q2 = await policeBi(f, true), cvs = [...b.querySelectorAll('.bi-pour-f canvas')];
        ajusterBi(v2.firstChild, q2, C.exemple, v2.clientWidth, v2.clientHeight, 20, 1);
        // chaque feuille vise sa taille (12, 10,5 puis 9 px à l'écran), avec une police d'un autre auteur et si
        // possible d'un autre style ; ordre mélangé de façon stable pour que chaque collection varie
        const d = window.devicePixelRatio || 1, cibles = [12, 10.5, 9], W = cvs[0].parentElement.clientWidth - 28;
        const melange = (x) => { let h = 7; for (const c of C.id + x) h = (Math.imul(h, 31) + c.charCodeAt(0)) | 0; return h; };
        const tri = autres.slice().sort((a2, b2) => melange(a2.slug) - melange(b2.slug));
        const lues = new Map(), pris = [], auteurs = new Set(), styles = new Set();
        const essayer = async (g, cible, min) => {
          let pp = Math.floor((cible * d) / (g.height || 99));
          if (pp < 1) return null;
          if (!lues.has(g.slug)) lues.set(g.slug, await policeBi(g, true).catch(() => null));
          const q = lues.get(g.slug); if (!q) return null;
          const lay = poser(q, C.exemple); if (lay.cases.some((c) => c.absent)) return null;
          pp = Math.floor((cible * d) / hauteur(q));
          while (pp > 1 && lay.largeur * pp / d > W) pp--;
          const h = hauteur(q) * pp / d;
          return pp >= 1 && h >= min && lay.largeur * pp / d <= W ? { q, t: pp / d, h } : null;
        };
        // dernier recours, le même auteur (Old PCs : presque toutes les polices viennent de VileR)
        // et, sur un écran ordinaire où un pixel ne se coupe pas en deux, jusqu'à 14 px : la hauteur visible d'une feuille
        for (const [min, varie, memeAuteur, haut] of [[cibles[0] - 2.5, true], [cibles[0] - 2.5, false], [7, false], [7, false, true], [7, false, true, 14]]) {
          for (const g of tri) {
            if (pris.length >= cvs.length) break;
            const style = (g['weight-class'] || '') + '/' + (g['width-class'] || '');
            if (pris.some((x) => x.g === g || (x.g.family || x.g.name) === (g.family || g.name)) || (!memeAuteur && auteurs.has(g.author)) || (varie && styles.has(style))) continue;
            const r = await essayer(g, haut || cibles[pris.length], Math.min(min, cibles[pris.length] - 2.5));
            if (r) { pris.push({ g, ...r }); auteurs.add(g.author); styles.add(style); }
          }
        }
        pris.sort((x, y) => y.h - x.h);
        pris.forEach((r, k) => ligneBi(cvs[k], r.q, C.exemple, W, 0, 1, 0.15, r.t));
        const i = pris.length;
        cvs.slice(i).forEach((cv) => { cv.style.display = 'none'; });
      } catch {}
    };
    vuPourBi.observe(b);
  });
}
const vuPourBi = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting && e.target.clientWidth > 40) { vuPourBi.unobserve(e.target); suivreBi(e.target._dessin()); } }));
function rangsBiblio() {
  if (biblio && signesBi() && !charsBiFini) chargerCharsBi();
  if (!biblio) return;
  cartesPourBi();
  if ($('biPour')) $('biPour').hidden = Object.values(biFiltre).some(Boolean) || !!$('biCherche').value.trim();
  if ($('biTous')) { $('biTous').hidden = $('biPour').hidden; $('biTous').lastChild.textContent = `${familles.reduce((s, F) => s + F.variantes.length, 0)} in ${familles.length} families`; }
  fermerPopBi();
  menusBi();
  document.querySelectorAll('[data-vue-bi]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.vueBi === biVue));
  const tri = $('biTri').value;
  const L = familles.filter((fam) => passeBi(fam));
  const rep = (fam) => fam.variantes[fam.choix];
  const proche = biFiltre.comme ? procheDe(biFiltre.comme) : null;
  if (proche) L.sort((a, b) => proche.get(a.nom) - proche.get(b.nom));
  else L.sort({ leger: (a, b) => rep(a).weight - rep(b).weight, gras: (a, b) => rep(b).weight - rep(a).weight, etroit: (a, b) => rep(a).width - rep(b).width, large: (a, b) => rep(b).width - rep(a).width,
    vedette: (a, b) => !!a.collection - !!b.collection || a.nom.localeCompare(b.nom), nom: (a, b) => a.nom.localeCompare(b.nom), recent: (a, b) => b.ajout.localeCompare(a.ajout) || a.nom.localeCompare(b.nom), glyphes: (a, b) => b.glyphes - a.glyphes, petit: (a, b) => a.hMin - b.hMin, grand: (a, b) => b.hMax - a.hMax }[tri]);
  const box = $('biListe');
  const avantBi = mesurerBi(box);
  box.className = 'bi-liste ' + biVue;
  if (vuBi) vuBi.disconnect();
  // drawn well before they reach the screen, so a fast scroll finds them ready
  vuBi = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { vuBi.unobserve(e.target); suivreBi(e.target._dessin()); } }), { rootMargin: '1600px 0px' });
  // the preview keeps the same height whatever the style picked: the card never jumps
  box.style.setProperty('--cap', ECHELLES_BI[echelleBi][1] + 'px'); box.style.setProperty('--lignes', echelleBi === 'l' || biVue === 'grille' ? 2 : 1);
  if (!L.length) {
    box.innerHTML = `<div class="bi-vide"><p>${(biFiltre.contient && caracteresBi().length) || signesBi() ? 'No font draws every character of your text with these filters. Remove a character or a filter.' : 'No font matches. Try another word or fewer filters.'}</p><button class="btn" id="biRaz">Clear all</button></div>`;
    $('biRaz').onclick = effacerBi;
    return;
  }
  // les cartes déjà construites sont gardées et seulement réordonnées : un filtre ne redessine rien
  ecrireEtatBi();
  const B = biFiltre, signes = charsBi ? signesBi() : '', proches = B.comme && [B.comme, ...(biblio.fonts.find((x) => x.slug === B.comme)?.similar || [])];
  const reglesBi = [B.taille && ((f) => seauBi(f.height) === B.taille), B.pour && ((f) => dansBi(B.pour, f)), B.graisse && ((f) => f['weight-class'] === B.graisse), B.largeur && ((f) => f['width-class'] === B.largeur),
    B.style === 'italic' && ((f) => f.italic), B.licence && ((f) => groupeLicBi(f.license) === B.licence), proches && ((f) => proches.includes(f.slug)), signes && ((f) => signesOkBi(f, signes))].filter(Boolean);
  const cleCarte = [biVue, echelleBi, B.taille, B.pour, B.graisse, B.largeur, B.style === 'italic', B.licence, B.comme, signes].join('|');
  const garder = [];
  for (const fam of L) {
    const deja = cartesBi.get(fam);
    if (deja && deja._cle === cleCarte) { garder.push(deja); if (!deja._fait) vuBi.observe(deja); continue; }
    // the card shows the style that answers the most filters: the bold one under Bold, Spleen 5x8 for small screens, Clean 6x10 next to Cozette
    const notes = fam.variantes.map((f) => reglesBi.filter((r) => r(f)).length), mieux = Math.max(...notes);
    if (notes[fam.choix] < mieux) fam.choix = notes.indexOf(mieux);
    const n = fam.variantes.length;
    const f0 = () => fam.variantes[fam.choix];
    const c = document.createElement('article');
    c._cle = cleCarte; cartesBi.set(fam, c);
    c.className = 'bi-carte'; c.setAttribute('role', 'listitem'); c.tabIndex = 0;
    c.setAttribute('aria-label', `${fam.nom}, by ${fam.auteur}`);
    const hauteurs = fam.hMin === fam.hMax ? `${fam.hMin} px` : `${fam.hMin} to ${fam.hMax} px`;
    const base = fam.variantes.find((f) => f.based_on)?.based_on;
    const voulu = fam.variantes.find((v2) => v2.sample)?.sample, ORDRE_I = ['Korean', 'Japanese kana', 'Chinese characters', 'Arabic', 'Hebrew', 'Thai', 'Devanagari', 'Cyrillic', 'Greek'];
    const insignes = [base && `Based on ${base.name.replace(/ Bold$/, '')}`, fam.mono && 'Monospace', ...[...fam.scripts].filter((s2) => s2 !== 'Latin' && s2 !== 'Latin Extended' && s2 !== 'Box drawing' && s2 !== 'Braille').sort((x, y) => (y === voulu) - (x === voulu) || ORDRE_I.indexOf(x) - ORDRE_I.indexOf(y))].filter(Boolean).slice(0, 4);
    c.innerHTML = `<div class="bi-tete-c"><a class="bi-nom" href="#font/${ESC(f0().slug)}" tabindex="-1"><canvas aria-hidden="true"></canvas><span class="bi-nom-t">${ESC(fam.nom)}</span></a>
        <p class="bi-meta"><span>${ESC(fam.auteur)}</span>${n > 1 ? `${n} styles, ` : ''}${hauteurs}<i></i>${nombreBi(fam.glyphes)} glyphs<i></i>${ESC(fam.licence)}</p></div>
      <div class="bi-voir"><canvas role="img" aria-label="${ESC(fam.nom)} preview"></canvas></div>
      ${n > 1 ? `<div class="chips bi-var" role="group" aria-label="${ESC(fam.nom)} styles">${fam.variantes.map((f, i) => [f, i]).filter(([, i]) => n <= 7 || i < 6 || i === fam.choix).map(([f, i]) => `<button data-v="${i}" aria-pressed="${i === fam.choix}"${!biFiltre.taille || seauBi(f.height) === biFiltre.taille ? '' : ' class="bi-hors"'}>${ESC(f.variant)}</button>`).join('')}${n > 7 ? `<a class="bi-plus-v" href="#font/${ESC(f0().slug)}" aria-label="All ${n} styles of ${ESC(fam.nom)}">+${n - (fam.choix >= 6 ? 7 : 6)}</a>` : ''}</div>` : '<div class="bi-var"></div>'}
      ${insignes.length ? `<p class="bi-insignes">${insignes.map((t) => `<span>${ESC(t)}</span>`).join('')}</p>` : '<p class="bi-insignes"></p>'}
      <div class="bi-act"><button class="ico bi-etoile" data-a="favori" aria-pressed="${favorisBi.has(fam.nom)}" aria-label="Star ${ESC(fam.nom)}" data-astuce="Star|Keep it in your favorites, in this browser.">${ICO_BI.etoile}</button><button class="ico" data-a="pareil" aria-label="Fonts that look like ${ESC(fam.nom)}" data-astuce="Look-alikes|Show the fonts that look the most like this one, measured on their pixels.">${ICO_BI.pareil}</button><button class="ico bi-comp" data-a="comparer" aria-pressed="${panierBi.includes(f0().slug)}" aria-label="Compare ${ESC(fam.nom)}" data-astuce="Compare|Add it to the comparison, up to four fonts side by side.">${ICO_BI.comparer}</button><button class="btn" data-a="ouvrir">Open in editor</button><button class="ico" data-a="ttf" aria-label="Download ${ESC(fam.nom)} as TTF" data-astuce="Download TTF|The style shown, as a font file to install or use on the web.">${ICO_BI.dl}</button></div>`;
    c._dessin = async () => {
      c._fait = true;
      let q2 = await policeBi(f0());
      // l'extrait d'une police n'a que les lettres courantes : pour montrer un € ou un →, on lit la police entière, ou son début si elle est très grande
      const tape = $('biTexte').value, voulus = tape || signesBi();
      if (absentsBi(q2, voulus)) q2 = (f0().glyphs <= 3000 ? await policeBi(f0(), true) : !tape && signesOkBi(f0(), voulus) && await policeAvecBi(f0(), voulus).catch(() => null)) || q2;
      const grille2 = biVue === 'grille', tel = innerWidth < 700;
      const [cNom, cEssai] = ECHELLES_BI[echelleBi];
      // le nom dans sa police s'il s'y écrit en entier ; sinon il reste en lettres de l'interface
      const nomPixel = absentsBi(q2, fam.nom) === 0;
      if (nomPixel) ligneBi(c.querySelector('.bi-nom canvas'), q2, fam.nom, c.querySelector('.bi-tete-c').clientWidth || 280, tel ? Math.min(18, cNom) : cNom);
      c.querySelector('.bi-nom').classList.toggle('pixel', nomPixel);
      ligneBi(c.querySelector('.bi-voir canvas'), q2, essaiBi(fam, q2), c.querySelector('.bi-voir').clientWidth, tel ? Math.min(13, cEssai) : grille2 ? Math.min(cEssai, 14) : cEssai, grille2 || echelleBi === 'l' ? 2 : 1);
    };
    c.querySelectorAll('.bi-var button').forEach((b) => b.onclick = (e) => { e.stopPropagation(); fam.choix = +b.dataset.v; presseBi(b.parentNode, b); c.querySelector('.bi-nom').href = '#font/' + f0().slug; c._dessin(); });
    c.querySelector('[data-a="ouvrir"]').onclick = (e) => { e.stopPropagation(); ouvrirDansEditeur(f0()); };
    c.querySelector('[data-a="favori"]').onclick = (e) => { e.stopPropagation(); basculerFavori(fam.nom); const on = favorisBi.has(fam.nom); e.currentTarget.setAttribute('aria-pressed', on); menusBi(); dire(on ? `${fam.nom} starred. ${favorisBi.size} in Favorites, kept in this browser.` : `${fam.nom} removed from Favorites.`); };
    c.querySelector('[data-a="comparer"]').onclick = (e) => { e.stopPropagation(); comparerBi(f0().slug); };
    c.querySelector('[data-a="pareil"]').onclick = (e) => { e.stopPropagation(); biFiltre.comme = f0().slug; $('biCherche').value = ''; rangsBiblio(); scrollTo({ top: 0, behavior: 'smooth' }); };
    // a big font takes a few seconds to arrive: the button says it is working
    c.querySelector('[data-a="ttf"]').onclick = async (e) => { e.stopPropagation(); const b = e.currentTarget; if (b.getAttribute('aria-busy') === 'true') return; b.setAttribute('aria-busy', 'true'); try { const pret = await fichierBi(f0(), 'ttf'); if (!pret) await patienceBi(f0()); telecharger(f0().slug + '.ttf', pret || (await exporter(await policeBi(f0(), true), brotliNav)).ttf, 'font/ttf'); } finally { b.removeAttribute('aria-busy'); } };
    c.onclick = (e) => { if (e.target.closest('a')) return; location.hash = '#font/' + f0().slug; };
    c.onkeydown = (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target === c) { e.preventDefault(); location.hash = '#font/' + f0().slug; } };
    garder.push(c);
    vuBi.observe(c);
  }
  glisserBi(box, garder, avantBi);
}
/* Quand un filtre change, les cartes visibles glissent vers leur nouvelle place et les
 * nouvelles montent en fondu, en décalé. Seules celles à l'écran bougent. */
function mesurerBi(box) {
  const avant = new Map();
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || !box.isConnected || !box.offsetParent) return null;
  for (const c of box.children) { const r = c.getBoundingClientRect(); if (r.bottom > 0 && r.top < innerHeight) avant.set(c, r); }
  return avant.size ? avant : null;
}
function glisserBi(box, garder, avant) {
  box.replaceChildren(...garder);
  if (!avant) return;
  let k = 0;
  for (const c of garder) {
    const r = c.getBoundingClientRect();
    if (r.top > innerHeight) break;
    if (r.bottom < 0) continue;
    c.getAnimations().forEach((a) => a.cancel());
    const a = avant.get(c);
    if (a) { const dx = a.left - r.left, dy = a.top - r.top; if (dx || dy) c.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.2, .8, .2, 1)' }); }
    else c.animate([{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }], { duration: 260, delay: Math.min(k++, 8) * 30, easing: 'cubic-bezier(.2, .8, .2, 1)', fill: 'backwards' });
  }
}
const cartesBi = new Map();
function redessinerBiblio() { for (const c of cartesBi.values()) { c._fait = false; if (c.isConnected && c.getBoundingClientRect().top < innerHeight + 800) suivreBi(c._dessin()); else if (c.isConnected && vuBi) vuBi.observe(c); } if (pageBi) suivreBi(pageBi.dessin()); }
async function ouvrirDansEditeur(f) {
  const charge = texteBi(f, true);
  // le rideau se ferme pendant le chargement et se rouvre sur l'éditeur
  fermerRideau(async () => {
    const t = await charge;
    history.pushState(null, '', location.pathname + location.search);
    fermerPageBi(); vueBiblio(false);
    scrollTo(0, 0);
    ouvrirTexte(t, f.slug + '.txt');
    dire(`${f.name} opened. Change it, then export your version. It stays under ${f.license}.`);
  }, { rouvrir: true });
}

/* ---------- Comparer : jusqu'à quatre polices côte à côte, #compare/<a>,<b>... ---------- */
const panierBi = [];
function comparerBi(slug) {
  const i = panierBi.indexOf(slug);
  if (i >= 0) panierBi.splice(i, 1); else { if (panierBi.length >= 4) panierBi.shift(); panierBi.push(slug); }
  majPanierBi();
}
function majPanierBi() {
  document.querySelectorAll('.bi-carte').forEach((c) => { const b = c.querySelector('[data-a="comparer"]'); const a = c.querySelector('.bi-nom'); if (b && a) b.setAttribute('aria-pressed', panierBi.includes(a.getAttribute('href').slice(6))); });
  let t = $('biPanier');
  if (!t) { t = document.createElement('div'); t.id = 'biPanier'; t.className = 'bi-panier'; document.body.append(t); }
  t.hidden = !panierBi.length || !document.body.classList.contains('vue-biblio') || location.hash.startsWith('#compare/');
  const noms = panierBi.map((s2) => { const f = biblio.fonts.find((x) => x.slug === s2); return f ? f.name : s2; });
  t.innerHTML = `<span>${panierBi.length === 1 ? `${ESC(noms[0])}: pick one more to compare` : `Compare ${noms.map(ESC).join(', ')}`}</span><button class="btn" data-a="vider">Clear</button><a class="btn plein" href="#compare/${panierBi.join(',')}"${panierBi.length < 2 ? ' aria-disabled="true" tabindex="-1"' : ''}>Compare ${panierBi.length}</a>`;
  t.querySelector('[data-a="vider"]').onclick = () => { panierBi.length = 0; majPanierBi(); };
}
async function pageComparer(slugs) {
  const fs = slugs.map((s2) => biblio.fonts.find((x) => x.slug === s2)).filter(Boolean);
  const P = $('biPage');
  if (P.hidden) titreAvant = document.title;
  P.hidden = false; document.documentElement.classList.add('fige'); document.title = 'Compare · hashfont library';
  const ps = await Promise.all(fs.map((f) => policeBi(f, true)));
  const lignes = [['Height', (f) => `${f.height} px`], ['Glyphs', (f) => nombreBi(f.glyphs)], ['Weight', (f) => `${f['weight-class']}, ${f.stroke} px stems`], ['Width', (f) => f['width-class']],
    ['Spacing', (f) => (f.monospace ? 'Monospace' : 'Proportional')], ['Writing', (f) => (f.scripts || []).filter((x) => x !== 'Latin').slice(0, 4).join(', ') || 'Latin'], ['License', (f) => f.license]];
  P.innerHTML = `${barrePageBi()}
    <header class="bp-tete"><h1 class="bc-titre">Compare</h1>
      <div class="bp-essai-barre"><label class="champ"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20l1.2-4.4L15.6 5.2a2.1 2.1 0 0 1 3 0l.2.2a2.1 2.1 0 0 1 0 3L8.4 18.8z"/></svg><input id="bcTexte" placeholder="Type to compare" autocomplete="off" spellcheck="false" value="${ESC($('biTexte').value)}"></label>
        <div class="chips" id="bcTaille">${['S', 'M', 'L'].map((t, i) => `<button data-i="${i}" aria-pressed="${i === 1}">${t}</button>`).join('')}</div></div></header>
    <div class="bc-liste">${fs.map((f, i) => `<section class="bc-ligne"><div class="bc-qui"><a href="#font/${ESC(f.slug)}"><b>${ESC(f.name)}</b></a><span>${ESC(f.author)} · ${f.height} px</span></div><div class="bc-voir"><canvas data-i="${i}"></canvas></div></section>`).join('')}</div>
    <h2 class="bc-h2">Up close</h2>
    <div class="bc-pres" style="--n:${fs.length}">${fs.map((f, i) => `<figure class="bc-col"><canvas data-p="${i}" aria-label="${ESC(f.name)} up close"></canvas><figcaption>${ESC(f.name)}</figcaption></figure>`).join('')}</div>
    <section class="su" id="suVue" hidden></section>
    <h2 class="bc-h2">Side by side</h2>
    <div class="bc-grille" style="--n:${fs.length}" role="table"><div class="bc-r bc-r-tete" role="row"><span role="columnheader"></span>${fs.map((f) => `<span role="columnheader"><a href="#font/${ESC(f.slug)}">${ESC(f.name)}</a></span>`).join('')}</div>
      ${lignes.map(([t, v]) => { const vals = fs.map((f) => v(f)); const meme = vals.every((x) => x === vals[0]); return `<div class="bc-r${meme ? ' bc-meme' : ''}" role="row"><span role="rowheader">${t}</span>${vals.map((x) => `<span role="cell">${ESC(x)}</span>`).join('')}</div>`; }).join('')}</div>`;
  let taille = 1;
  const dessin = () => { const texte = $('bcTexte').value || ESSAIS_BI[biEssai][1]; P.querySelectorAll('.bc-voir canvas').forEach((cv) => { const i = +cv.dataset.i; ligneBi(cv, ps[i], essaiPour(familles.find((x) => x.variantes.includes(fs[i])), ps[i], $('bcTexte').value), cv.parentNode.clientWidth, [16, 26, 40][taille], 2); }); };
  // de près : les mêmes caractères, à la même échelle de pixels pour toutes, pour voir la vraie taille et le dessin
  const pres = () => {
    const ch = [...($('bcTexte').value.replace(/\s+/g, '') || 'Rag0')].slice(0, 4).join('');
    const w = P.querySelector('.bc-col').clientWidth - 24;
    const larg = ps.map((q) => poser(q, ch).largeur), t = Math.max(1, Math.min(10, ...larg.map((l) => Math.floor(w / Math.max(1, l)))));
    P.querySelectorAll('.bc-pres canvas').forEach((cv) => { const q = ps[+cv.dataset.p]; dessinerLigne(cv, ch, t, v('--encre'), q); });
  };
  const superposer = superposerBi($('suVue'), fs, ps, () => $('bcTexte').value);
  const dessinTout = () => { dessin(); pres(); superposer(); };
  pageBi = { dessin: dessinTout }; dessinTout();
  $('bcTexte').oninput = dessinTout;
  $('bcTaille').querySelectorAll('button').forEach((b) => b.onclick = () => { taille = +b.dataset.i; presseBi($('bcTaille'), b); dessin(); });
  P.querySelectorAll('[data-a="retour"]').forEach((b) => b.onclick = (e) => { e.preventDefault(); retourBi(); }); brancherBarreBi(P);
  P.scrollTop = 0;
}

/* Superposer deux polices : ce qu'elles ont en commun reste à l'encre, le reste prend la couleur de sa
 * police. Les deux noms, écrits dans leur police et leur couleur, tiennent les bouts d'un curseur : il
 * va de l'une à l'autre, il n'y a donc pas de légende à lire. Chaque lettre est calée seule (même ligne
 * de base, le décalage de côté qui recouvre le plus), sinon deux chasses différentes brouillent tout. */
function superposerBi(boite, fs, ps, saisi) {
  const cap = (q) => q.meta['cap-height'] || Math.round(hauteur(q) * .65);
  const avec = fs.map((_, i) => i).filter((i) => i && Math.abs(cap(ps[i]) - cap(ps[0])) <= Math.max(2, cap(ps[0]) * .2));
  if (!avec.length) return () => {};
  let j = avec[0], ou = .5, seule = '';
  const SIGNES = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789&@#$%?!.,:;()[]{}+-*/=<>'];
  const encre = (q, n) => { if (!q.glyphes.has(n) && !q.composes.has(n)) return null; const A = q.meta.ascent ?? 9, L = []; grille(q, n).forEach((l, y) => [...l].forEach((c, x) => c === '#' && L.push([x, y - A]))); if (!L.length) return null; const m = Math.min(...L.map((c) => c[0])); return L.map(([x, y]) => [x - m, y]); };
  const poser2 = (n) => {
    const a = encre(ps[0], n), b0 = encre(ps[j], n); if (!a || !b0) return null;
    const sa = new Set(a.map(String)), commun = (d) => b0.reduce((t, [x, y]) => t + sa.has(`${x + d},${y}`), 0);
    const d = [0, 1, -1, 2, -2, 3, -3].reduce((m, x) => (commun(x) > commun(m) ? x : m), 0), b = b0.map(([x, y]) => [x + d, y]), sb = new Set(b.map(String));
    const tous = [...a, ...b], x0 = Math.min(...tous.map((c) => c[0]));
    const cale = (L) => L.map(([x, y]) => [x - x0, y]);
    const g = { n, communs: cale(a.filter((c) => sb.has(String(c)))), a: cale(a.filter((c) => !sb.has(String(c)))), b: cale(b.filter((c) => !sa.has(String(c)))) };
    g.l = Math.max(...tous.map((c) => c[0])) - x0 + 1; g.haut = Math.min(...tous.map((c) => c[1])); g.bas = Math.max(...tous.map((c) => c[1])) + 1; g.ecart = g.a.length + g.b.length;
    return g;
  };
  const rvb = (n) => { const m = v(n).replace('#', ''); return [0, 2, 4].map((i) => parseInt(m.slice(i, i + 2), 16)); };
  const mele = (a, b, t) => `rgb(${a.map((x, i) => Math.round(x + (b[i] - x) * t)).join(',')})`;
  // curseur au milieu : bleu et orange pleins ; vers un bout, une police passe à l'encre et l'autre s'efface
  const teintes = (o) => { const E = rvb('--encre'), F = rvb('--blanc'), t = Math.abs(o - .5) * 2, versB = o > .5; return { a: mele(rvb('--ajout'), versB ? F : E, t), b: mele(rvb('--retrait'), versB ? E : F, t), c: v('--encre') }; };
  const peindre = (cv, L, t, T, haut, bas, ecart = 0) => {
    const { k, pp } = toile(cv, L.reduce((s2, g) => s2 + g.l + ecart, -ecart), bas - haut, t); let x0 = 0;
    for (const g of L) { for (const [q, c] of [['a', T.a], ['b', T.b], ['communs', T.c]]) { k.fillStyle = c; for (const [x, y] of g[q]) k.fillRect((x0 + x) * pp, (y - haut) * pp, pp, pp); } x0 += g.l + ecart; }
  };
  boite.hidden = false;
  boite.innerHTML = `<div class="su-tete"><h2 class="bc-h2">Overlaid</h2>${avec.length > 1 ? `<div class="chips" role="group" aria-label="Overlay ${ESC(fs[0].name)} with">${avec.map((i) => `<button data-j="${i}" aria-pressed="${i === j}">${ESC(fs[i].name)}</button>`).join('')}</div>` : ''}</div>
    <div class="su-carte"><div class="su-bouts"><button class="su-a"><canvas></canvas></button><input type="range" min="0" max="100" value="50" aria-label="From one font to the other"><button class="su-b"><canvas></canvas></button></div>
      <div class="su-grand"><canvas></canvas></div></div>
    <p class="su-dit" aria-live="polite"></p><div class="su-lettres"></div><button class="btn su-plus" hidden></button>`;
  const curseur = boite.querySelector('input'), grand = boite.querySelector('.su-grand');
  let table = [], toutes = false;
  const vue = () => {
    const w = grand.clientWidth; if (!w) return;
    const chars = [...(seule || saisi().replace(/\s+/g, '') || 'Rag258&')].slice(0, 12), L = chars.map(poser2).filter(Boolean);
    grand.classList.toggle('su-rien', !L.length); if (!L.length) return;
    const haut = Math.min(...L.map((g) => g.haut)), bas = Math.max(...L.map((g) => g.bas)), cols = L.reduce((t, g) => t + g.l + 2, -2);
    peindre(grand.firstElementChild, L, Math.max(1, Math.min(22, Math.floor(w / cols), Math.floor(300 / (bas - haut)))), teintes(ou), haut, bas, 2);
  };
  const nomsBouts = () => [[0, '.su-a', '--ajout'], [j, '.su-b', '--retrait']].forEach(([i, sel, c]) => { const b = boite.querySelector(sel); b.setAttribute('aria-label', `Only ${fs[i].name}`); const q = ps[i], ok = [...fs[i].name].every((x) => x === ' ' || q.glyphes.has(x) || q.composes.has(x)), max = innerWidth < 700 ? (innerWidth - 90) / 2 : 230; const l = ok ? poser(q, fs[i].name).largeur : 1e9; b.classList.toggle('su-texte', l > max); if (l > max) b.dataset.nom = fs[i].name; else dessinerLigne(b.firstElementChild, fs[i].name, Math.max(1, Math.min(3, Math.floor(max / l), Math.round(30 / hauteur(q)))), v(c), q); });
  const alphabet = () => {
    table = SIGNES.map(poser2).filter(Boolean);
    const T = teintes(.5), diff = table.filter((g) => g.ecart).sort((a, b) => b.ecart - a.ecart), haut = Math.min(...table.map((g) => g.haut)), bas = Math.max(...table.map((g) => g.bas)), t = Math.max(1, Math.min(4, Math.floor(52 / (bas - haut))));
    const pareils = table.filter((g) => !g.ecart).map((g) => g.n);
    boite.querySelector('.su-dit').textContent = !diff.length ? `The ${table.length} characters compared are the same in both.` : pareils.length ? `${pareils.length} of ${table.length} characters are the same: ${pareils.join(' ')}` : `None of the ${table.length} characters compared is the same.`;
    boite.querySelector('.su-lettres').replaceChildren(...diff.map((g, i) => { const b = document.createElement('button'), cv = document.createElement('canvas'); peindre(cv, [g], t, T, haut, bas); b.append(cv); b.setAttribute('aria-label', `${g.n}, ${g.ecart} pixels differ`); b.dataset.astuce = `${g.n}|${g.ecart} pixel${g.ecart > 1 ? 's differ' : ' differs'}. Click to see it large.`; b.setAttribute('aria-pressed', seule === g.n); b.hidden = !toutes && innerWidth < 700 && i >= 20;
      b.onclick = () => { seule = seule === g.n ? '' : g.n; boite.querySelectorAll('.su-lettres button').forEach((x) => x.setAttribute('aria-pressed', x === b && !!seule)); vue(); grand.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); };
      return b; }));
    const plus = boite.querySelector('.su-plus'); plus.hidden = toutes || innerWidth >= 700 || diff.length <= 20; plus.textContent = `Show all ${diff.length}`; plus.onclick = () => { toutes = true; plus.hidden = true; boite.querySelectorAll('.su-lettres [hidden]').forEach((x) => { x.hidden = false; }); };
  };
  const aller = (o) => { ou = o; curseur.value = o * 100; vue(); };
  curseur.oninput = () => { ou = curseur.value / 100; if (Math.abs(ou - .5) < .03) ou = .5; vue(); };
  boite.querySelector('.su-a').onclick = () => aller(ou === 0 ? .5 : 0);
  boite.querySelector('.su-b').onclick = () => aller(ou === 1 ? .5 : 1);
  boite.querySelectorAll('[data-j]').forEach((b) => b.onclick = () => { j = +b.dataset.j; seule = ''; presseBi(b.parentNode, b); nomsBouts(); alphabet(); vue(); });
  let avantTexte = saisi();
  return () => { if (saisi() !== avantTexte) { avantTexte = saisi(); if (seule) { seule = ''; boite.querySelectorAll('.su-lettres [aria-pressed="true"]').forEach((b) => b.setAttribute('aria-pressed', 'false')); } vue(); return; } nomsBouts(); alphabet(); vue(); };
}

/* ---------- La page d'une police : #font/<slug> ---------- */
let pageBi = null, titreAvant = document.title, depuisListe = false;
addEventListener('hashchange', (e) => { depuisListe = !/#(font|compare)\//.test(e.oldURL); routeBi(); });
/* Deux vues : l'éditeur, et la bibliothèque (#library, et ses pages #font/...). Chacune tient
 * sa page ; la barre du haut ne montre que ce qui sert dans la vue ouverte. */
function vueBiblio(oui) {
  const avant = document.body.classList.contains('vue-biblio');
  document.body.classList.toggle('vue-biblio', oui);
  $('versEditeur').lastChild.textContent = FICHIER + '.txt';
  $('ongEditeur').toggleAttribute('aria-current', !oui); $('ongBiblio').toggleAttribute('aria-current', oui);
  if (!oui) $('ongEditeur').setAttribute('aria-current', 'page'); else $('ongBiblio').setAttribute('aria-current', 'page');
  if (oui && !avant) { scrollTo(0, 0); document.title = 'Library · hashfont'; if (biblio) redessinerBiblio(); }
  if (!oui && avant) { titreAvant = `${FICHIER}.txt · hashfont`; etat(); rendre('tout'); }
}
function versEditeur() { history.pushState(null, '', location.pathname + location.search); routeBi(); }
function routeBi() {
  const veut = /^#(library|font\/|compare\/)/.test(location.hash);
  const faire = () => {
    vueBiblio(veut);
    if (biblio) majPanierBi();
    const mc = location.hash.match(/^#compare\/([a-z0-9,-]+)$/);
    if (mc && biblio) return pageComparer(mc[1].split(',').slice(0, 4));
    const m = location.hash.match(/^#font\/([a-z0-9-]+)$/);
    if (m && biblio) { const f = biblio.fonts.find((x) => x.slug === m[1]); if (f) return pageBiblio(f); }
    fermerPageBi();
  };
  // passer de l'éditeur à la bibliothèque (même page) : un fondu court, la marque reste en place
  // le rideau de pixels se ferme et se rouvre sur place
  if (veut !== document.body.classList.contains('vue-biblio') && demarre && !routeBi.vt) { routeBi.vt = true; fermerRideau(() => { faire(); routeBi.vt = false; return finDessinsBi(); }, { rouvrir: true }); }
  else faire();
}
function fermerPageBi() {
  if ($('biPage').hidden) return;
  $('biPage').hidden = true; pageBi = null; document.title = titreAvant;
  document.documentElement.classList.remove('fige');
}
function retourBi() {
  if (depuisListe) history.back();
  else { location.hash = '#library'; }
}
/* ce que le site de la bibliothèque disait de chaque police vient ici. Une description
 * écrite à partir des mesures, les téléchargements expliqués, les styles, Use it in, les listes. */
const listeBi = (a) => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a.at(-1));
const slugFamBi = (n) => n.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const ZIP_BI = 'https://github.com/TristanUlrich/hashfont-library/releases/download/fonts/';
let taillesZipBi = null;
function presentationBi(fam, f) {
  const v = fam.variantes, n = v.length;
  const mono = v.every((x) => x.monospace) ? 'monospace' : v.every((x) => !x.monospace) ? 'proportional' : 'monospace and proportional';
  const non = [...fam.scripts].filter((s2) => !['Latin', 'Latin Extended', 'Box drawing', 'Braille'].includes(s2));
  const P = [`${fam.nom} is a free ${mono} pixel font by ${f.author}${n > 1 ? `, in ${n} styles` : ''}, ${fam.hMin !== fam.hMax ? `from ${fam.hMin} to ${fam.hMax} pixels tall` : `${fam.hMin} pixels tall`}${f.based_on ? `, based on ${f.based_on.name} by ${f.based_on.author}` : ''}.`];
  P.push(non.length ? `Besides Latin, it writes ${listeBi(non)}, with ${nombreBi(fam.glyphes)} glyphs in its largest style.` : `It draws ${nombreBi(fam.glyphes)} glyphs${((f.coverage || {}).French || 0) >= 95 ? ', enough for French, German, Spanish and Portuguese' : ''}.`);
  if (f.stroke) P.push(`Measured on its pixels, ${n > 1 ? `the ${f.variant} style has` : 'it has'} stems ${f.stroke} pixel${f.stroke > 1 ? 's' : ''} thick, a ${f['weight-class'] || 'regular'} weight and a ${f['width-class'] || 'normal'} width${f.italic ? ', and it leans like an italic' : ''}.`);
  if (f.collection) P.push(`It comes from ${f.collection}, by VileR, which recreates the text-mode fonts of old PCs from their ROMs.`);
  return P.join(' ');
}
// the lists of the library this family belongs to, each one a filter of the library
function listesBi(fam, f) {
  const L = [...fam.scripts].filter((s2) => !['Latin', 'Latin Extended', 'Box drawing', 'Braille'].includes(s2)).map((s2) => [`ecriture=${encodeURIComponent(s2)}`, `${s2} pixel fonts`]);
  const t = seauBi(f.height); L.push([`taille=${t}`, `Pixel fonts ${TAILLES_BI.find((x) => x[0] === t)[1].replace(/^Up/, 'up')} tall`]);
  L.push(fam.mono ? ['chasse=mono', 'Monospace fonts'] : ['chasse=prop', 'Proportional fonts']);
  for (const g of new Set(fam.variantes.map((x) => x['weight-class']).filter((g2) => g2 && g2 !== 'regular'))) L.push([`graisse=${g}`, `${g[0].toUpperCase() + g.slice(1)} fonts`]);
  for (const t2 of [...fam.tags].filter((t3) => STYLES_BI[t3] && t3 !== 'cjk').slice(0, 4)) L.push([`style=${t2}`, `${STYLES_BI[t2]} fonts`]);
  return [...COLLECTIONS.filter((C) => fam.variantes.some((x) => dansBi(C.id, x))).map((C) => [`pour=${C.id}`, `Made for ${C.pour}`]), ...L];
}
function allerListeBi(q) {
  for (const k of Object.keys(biFiltre)) biFiltre[k] = k === 'favoris' || k === 'contient' ? false : null;
  $('biCherche').value = '';
  history.pushState(null, '', location.pathname + location.search + '#library?' + q);
  lireEtatBi(); routeBi(); rangsBiblio(); scrollTo(0, 0);
}
/* la page d'une police couvre tout l'écran et porte sa propre barre (le logo, et le
 * choix Editor / Library dans le coin droit), qui part avec la page quand on descend. */
function barrePageBi() {
  const o = document.querySelector('.onglets-vue').cloneNode(true);
  o.querySelectorAll('[id]').forEach((x) => x.removeAttribute('id'));
  const [ed, li] = o.querySelectorAll('a'); ed.removeAttribute('aria-current'); li.setAttribute('aria-current', 'page');
  ed.dataset.a = 'editeur'; li.dataset.a = 'retour';
  return `<div class="bp-barre"><button class="marque" data-a="marque" aria-label="hashfont home page">${$('marque').innerHTML.replace(/ id="marqueMot"/, '')}</button><button class="btn bp-retour" data-a="retour">${ICO_BI.retour}All fonts</button><span class="bp-espace"></span>${o.outerHTML}</div>`;
}
function brancherBarreBi(P) {
  if (!P.querySelector('.bp-charge')) { const f = document.createElement('footer'); f.className = 'pied-hf'; P.append(f); poserPied(f); }
  P.querySelector('[data-a="marque"]').onclick = () => $('marque').click();
  { const cv = P.querySelector('.bp-barre canvas.mot'); if (cv) logoVivant(cv, { boite: () => [95, 17] }); }
  P.querySelectorAll('[data-a="editeur"]').forEach((a) => a.onclick = (e) => { e.preventDefault(); versEditeur(); });
  P.querySelectorAll('.bp-barre [data-a="retour"]').forEach((a) => a.onclick = (e) => { e.preventDefault(); retourBi(); });
}
async function pageBiblio(f) {
  const fam = familles.find((x) => x.variantes.includes(f));
  fam.choix = fam.variantes.indexOf(f);
  const P = $('biPage');
  if (P.hidden) titreAvant = document.title;
  P.hidden = false; document.documentElement.classList.add('fige');
  document.title = `${f.name} · hashfont library`;
  P.innerHTML = `${barrePageBi()}<div class="bp-charge">Loading ${ESC(f.name)}…</div>`;
  P.querySelectorAll('[data-a="retour"]').forEach((b) => b.onclick = (e) => { e.preventDefault(); retourBi(); }); brancherBarreBi(P);
  let q2;
  try { q2 = await policeBi(f, true); } catch { P.querySelector('.bp-charge').textContent = 'This font could not be loaded. Check your connection and try again.'; return; }
  if (location.hash !== '#font/' + f.slug) return;
  const memes = familles.filter((x) => x !== fam && x.auteur === fam.auteur);
  // the look-alikes measured on the pixels first (index.json "similar"), then families that share the same tags
  const parSlugBi = (sl) => familles.find((x) => x.variantes.some((v2) => v2.slug === sl));
  const mesurees = [...new Set((f.similar || []).map(parSlugBi))].filter((x) => x && x !== fam && !memes.includes(x));
  const parTags = familles.filter((x) => x !== fam && !memes.includes(x)).map((x) => [x, [...x.tags].filter((t) => fam.tags.has(t) && t !== 'bold').length + (x.mono === fam.mono ? .5 : 0)]).filter(([, s2]) => s2 >= 1).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([x]) => x);
  const proches = [...mesurees, ...parTags.filter((x) => !mesurees.includes(x))].slice(0, 6);
  const cv = Object.entries(f.coverage || {});
  const mesures = [
    ['Height', `${f.height} px: ${f.ascent} above the baseline, ${f.descent} below`],
    f['cap-height'] && ['Capitals', `${f['cap-height']} px`],
    f['x-height'] && ['Lowercase', `${f['x-height']} px`],
    ['Width', f.monospace ? 'Monospace, every letter and digit the same width' : 'Proportional'],
    ['Glyphs', nombreBi(f.glyphs)],
    ['Source', `${f.original_format === 'hashfont' ? 'Drawn in hashfont' : `Converted from ${f.original_format}`}${f.converted ? ` on ${f.converted}` : ''}`],
    ['Text file', ko(f.bytes)],
  ].filter(Boolean);
  const TAILLES_P = [['S', 16], ['M', 26], ['L', 40], ['XL', 64]];
  let taille = innerWidth < 700 ? 1 : 2;
  P.innerHTML = `${barrePageBi()}
    <header class="bp-tete"><div class="bp-tete-g">
      <h1 class="bp-titre"><canvas aria-hidden="true"></canvas><span class="bp-titre-t">${ESC(fam.nom)}</span></h1>
      <p class="bp-qui">by ${ESC(f.author)}<i></i>${ESC(f.license)}<i></i>${nombreBi(f.glyphs)} glyphs</p>
      ${fam.variantes.length > 1 ? `<div class="chips bp-var" role="group" aria-label="Styles">${fam.variantes.map((x) => `<button data-slug="${ESC(x.slug)}" aria-pressed="${x === f}">${ESC(x.variant)}</button>`).join('')}</div>` : ''}
      <p class="bp-desc">${ESC(presentationBi(fam, f))}</p>
      <div class="bp-actions"><button class="btn plein" data-a="ouvrir">Open in editor</button><a class="btn bp-ico" href="#bpDl" data-a="vers-dl">${ICO_BI.dl}<span>Download</span></a>${proches.length ? `<a class="btn bp-ico" href="#bpProches" data-a="vers-proches">${ICO_BI.pareil}<span>Look-alikes</span></a>` : ''}<span class="bp-sec"><button class="btn bp-ico bi-etoile" data-a="favori-p" aria-pressed="${favorisBi.has(fam.nom)}" aria-label="Star ${ESC(fam.nom)}">${ICO_BI.etoile}<span>Favorite</span></button><button class="btn bp-ico bi-comp" data-a="comparer-p" aria-pressed="${panierBi.includes(f.slug)}" aria-label="Compare ${ESC(fam.nom)}" data-astuce="Compare|Add it to the comparison, up to four fonts.">${ICO_BI.comparer}<span>Compare</span></button></span></div>
      </div>
      <section class="bp-apropos"><h2>About</h2><dl class="bp-mesures">${f.based_on ? `<dt>Based on</dt><dd><a href="${ESC(httpsBi(f.based_on.source) || '#')}" target="_blank" rel="noopener">${ESC(f.based_on.name)}</a> by ${ESC(f.based_on.author)}, renamed as its license asks</dd>` : ''}${mesures.map(([a, b]) => `<dt>${a}</dt><dd>${ESC(b)}</dd>`).join('')}</dl></section>
    </header>
    <section class="bp-essai" aria-label="Try it">
      <div class="bp-essai-barre"><label class="champ"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20l1.2-4.4L15.6 5.2a2.1 2.1 0 0 1 3 0l.2.2a2.1 2.1 0 0 1 0 3L8.4 18.8z"/></svg><input id="bpTexte" placeholder="Type to try ${ESC(f.name)}" autocomplete="off" spellcheck="false" aria-label="Sample text" value="${ESC($('biTexte').value)}"></label>
        <div class="chips" id="bpTaille" role="group" aria-label="Size">${TAILLES_P.map(([t], i) => `<button data-i="${i}" aria-pressed="${i === taille}">${t}</button>`).join('')}</div></div>
      <div class="bp-grand"><canvas role="img" aria-label="${ESC(f.name)} sample"></canvas></div>
      <div class="bp-cascade" id="bpCascade"></div>
    </section>
    ${fam.variantes.length > 1 ? `<section class="bp-styles" aria-label="Styles"><h2>Styles <span>${fam.variantes.length}</span></h2><div class="bp-tab"><table><thead><tr><th>Style</th><th>Height</th><th>Glyphs</th><th>Look</th></tr></thead><tbody>${fam.variantes.map((x) => `<tr${x === f ? ' aria-current="true"' : ''}><td><a href="#font/${ESC(x.slug)}" data-slug="${ESC(x.slug)}">${ESC(x.variant)}</a></td><td>${x.height} px</td><td>${nombreBi(x.glyphs)}</td><td>${ESC([x['weight-class'], x['width-class'], x.monospace ? 'monospace' : '', x.italic ? 'italic' : ''].filter(Boolean).join(', '))}</td></tr>`).join('')}</tbody></table></div></section>` : ''}
    <div class="bp-cols">
      <section class="bp-glyphes"><div class="bp-g-tete"><h2>Every glyph <span>${nombreBi(f.glyphs)}</span></h2>
        <label class="champ bp-g-cherche"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4 4"/></svg><input id="bpCherche" placeholder="Find a glyph: é, Ж, U+263A" autocomplete="off" spellcheck="false" aria-label="Find a glyph"></label></div>
        <div class="bp-carte"><canvas class="bp-carte-cv" aria-label="Every glyph of ${ESC(f.name)}. Choose one to see it as text."></canvas></div>
        ${f.glyphs > 800 ? `<button class="btn bp-tous" data-a="tous">Show ${f.glyphs > MAX_CARTE ? 'the first ' + nombreBi(MAX_CARTE) : 'all ' + nombreBi(f.glyphs)}</button>` : ''}
      </section>
      <aside class="bp-cote">
        <section class="bp-zoom" id="bpZoom" aria-live="polite"></section>
        <section class="bp-dls" id="bpDl"><h2>Download</h2>
          <div class="bp-fmts">${[['ttf', 'TrueType', 'Computers, apps, Unity, GameMaker'], ['woff2', 'WOFF2', 'Websites'], ['bdf', 'BDF', 'U8g2, ESPHome, terminals, X11'], ['txt', 'Text file', 'Every glyph in # and ., to change it']].map(([k2, t, q]) => `<div class="format"><div><b>${t}</b><small>${q}</small></div><button class="btn" data-dl="${k2}" aria-label="Download ${ESC(f.name)} as ${t}">${ICO_BI.dl}.${k2}</button></div>`).join('')}</div>
          <a class="btn bp-zip" href="${ZIP_BI}${slugFamBi(fam.nom)}.zip" download>${ICO_BI.dl}<span>${fam.variantes.length > 1 ? `All ${fam.variantes.length} styles, every format` : 'Every format'} <small id="bpZipT">.zip</small></span></a>
          <p class="bp-zip-q">TTF, WOFF2, BDF, BMFont for game engines and Arduino headers, with the sources and the license.</p>
        </section>
        <section><h2>Writing</h2><p class="bi-insignes">${[...(f.scripts || ['Latin'])].map((s2) => `<span>${ESC(s2)}</span>`).join('')}</p>
          ${cv.length ? `<div class="couv">${cv.map(([n, pc]) => `<div class="couv-l"><span>${ESC(n)}</span><span class="couv-j"><i style="width:${+pc || 0}%"></i></span><b>${+pc || 0}%</b></div>`).join('')}</div>` : ''}</section>
        <section><h2>License</h2>
          <p class="bp-lic">${ESC(f.license)}. ${f.commercial ? 'Free to use in anything, including products you sell.' : 'Check the license before any commercial use.'} Keep the author’s name and the license with the font${f.reserved_font_name ? ', and give your changed version a new name' : ''}.</p>
          <div class="bp-attrib"><code id="bpAttrib">${ESC(f.attribution || `${f.name} by ${f.author}, ${f.license}`)}</code><button class="btn" data-a="copier">Copy</button></div>
          <p class="bp-liens"><a href="${ESC(BIBLIO + f.license_file)}" target="_blank" rel="noopener">Read the license</a>${httpsBi(f.source) ? `<a href="${ESC(f.source)}" target="_blank" rel="noopener">Original release</a>` : ''}<a href="https://github.com/TristanUlrich/hashfont-library/tree/main/fonts/${ESC(f.slug)}" target="_blank" rel="noopener">Folder on GitHub</a><a href="https://tristanulrich.github.io/hashfont-library/f/${ESC(fam.nom.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''))}/" target="_blank" rel="noopener">Share this family</a><a href="https://github.com/TristanUlrich/hashfont-library/issues/new?title=${encodeURIComponent(f.name + ': ')}&amp;body=${encodeURIComponent(`Font: ${f.name} (${f.slug})\nCharacter:\nWhat is wrong:\n`)}" target="_blank" rel="noopener">Report a wrong glyph</a></p>
        </section>
      </aside>
    </div>
    <section class="bp-usage" aria-label="In your project"><h2>In your project</h2><p class="bp-pourquoi">The exact lines for your engine or board, with the file names of the .zip. Pixel fonts stay sharp at whole multiples of their height: ${f.height}, ${f.height * 2} or ${f.height * 3} px.</p>
      <div class="preset" id="bpCible" role="tablist" aria-label="Where to use the font"></div><div class="bp-code"><pre id="bpCode" tabindex="0"></pre><button class="btn" data-a="copier-code">Copy</button></div></section>
    ${(() => {
      // les collections où elle entre : la carte de la bibliothèque, mais l'exemple est écrit dans CETTE police
      const colls = COLLECTIONS.filter((C) => fam.variantes.some((x) => dansBi(C.id, x)));
      const autres = listesBi(fam, f).filter(([q]) => !q.startsWith('pour='));
      const lien = ([q, t]) => `<a href="#library?${ESC(q)}" data-liste="${ESC(q)}">${ESC(t.replace(/ fonts$/, '').replace(/^Pixel fonts /, ''))}</a>`;
      const phrase = autres.length ? `<p class="bp-aussi"><span>Also listed under</span>${autres.map(lien).join('')}</p>` : '';
      return colls.length || autres.length ? `<section class="bp-listes" aria-label="In these lists"><h2>In these lists</h2>${colls.length ? `<div class="bp-coll">${colls.map((C) => `<a class="bp-coll-c" href="#library?pour=${C.id}" data-liste="pour=${C.id}" data-pour="${C.id}"><span class="bp-coll-v"><canvas aria-hidden="true"></canvas></span><b>${ESC(C.titre)}<span>${familles.filter((F) => F.variantes.some((x) => dansBi(C.id, x))).length} families</span></b><p>${ESC(C.regle)}</p></a>`).join('')}</div>` : ''}${phrase}</section>` : '';
    })()}
    ${(() => {
      // une colonne de spécimens à la même échelle, la police de la page en tête : on compare en descendant
      const rang = (x, ici) => { const r2 = x.variantes[0]; const meta = `${ESC(x.auteur)}<i></i>${x.hMin === x.hMax ? x.hMin : x.hMin + '–' + x.hMax} px${r2['weight-class'] ? '<i></i>' + ESC(r2['weight-class']) : ''}`;
        return ici ? `<li class="bp-rang bp-rang-ici" data-fam="${ESC(x.nom)}"><div class="bp-rang-a"><span class="bp-rang-n"><b>${ESC(x.nom)}</b><span>This font</span></span><canvas role="img" aria-label="${ESC(x.nom)} sample"></canvas></div><span class="bp-rang-vide"></span></li>`
          : `<li class="bp-rang" data-fam="${ESC(x.nom)}"><a class="bp-rang-a" href="#font/${ESC(r2.slug)}"><span class="bp-rang-n"><b>${ESC(x.nom)}</b><span>${meta}</span></span><canvas role="img" aria-label="${ESC(x.nom)} sample"></canvas></a><a class="ico bp-rang-vs" href="#compare/${ESC(f.slug)},${ESC(r2.slug)}" aria-label="Compare ${ESC(x.nom)} with ${ESC(fam.nom)}" data-astuce="Compare|${ESC(x.nom)} and ${ESC(fam.nom)} side by side.">${ICO_BI.comparer}</a></li>`; };
      return `${proches.length ? `<section class="bp-autres" id="bpProches" aria-label="Close to ${ESC(fam.nom)}"><h2>Close to ${ESC(fam.nom)}</h2><ol class="bp-rangs">${rang(fam, true)}${proches.map((x) => rang(x)).join('')}</ol></section>` : ''}${memes.length ? `<section class="bp-autres" aria-label="Also by ${ESC(fam.auteur)}"><h2>Also by ${ESC(fam.auteur)}</h2><ol class="bp-rangs">${memes.map((x) => rang(x)).join('')}</ol></section>` : ''}`;
    })()}`;
  P.scrollTop = 0;
  let tous = false, choisi = null;
  const zoom = (n) => {
    choisi = n;
    const r = grille(q2, n), cp = [...n].length === 1 ? 'U+' + n.codePointAt(0).toString(16).toUpperCase().padStart(4, '0') : '';
    const Z = $('bpZoom');
    Z.innerHTML = `<h2>${n === 'space' ? 'Space' : ESC(n)} <span>${cp}</span></h2><div class="bp-z"><canvas></canvas><pre>${ESC(n)}:\n${r.map(ESC).join('\n')}</pre></div>`;
    // la lettre aussi grande que la carte le permet, chaque ligne du texte en face de sa rangée de pixels
    const preW = (r[0].length + 2) * 8 + 24;
    const t = Math.max(3, Math.min(18, Math.floor(260 / r.length), Math.floor((Z.clientWidth - 34 - preW) / r[0].length)));
    const pre = Z.querySelector('pre');
    if (t >= 9) { pre.style.lineHeight = t + 'px'; pre.style.fontSize = Math.min(13, Math.round(t * .78)) + 'px'; Z.querySelector('canvas').style.marginTop = t + 'px'; }
    const { k, pp } = toile(Z.querySelector('canvas'), r[0].length, r.length, t);
    k.fillStyle = v('--blanc'); k.fillRect(0, 0, r[0].length * pp, r.length * pp);
    k.fillStyle = v('--encre');
    r.forEach((row, y) => [...row].forEach((ch, x) => ch === '#' && k.fillRect(x * pp, y * pp, pp, pp)));
    if (zoom.vu && !matchMedia('(prefers-reduced-motion: reduce)').matches) Z.querySelector('canvas').animate([{ clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0 0)' }], { duration: Math.min(360, r.length * 22), easing: `steps(${r.length}, end)` });
    zoom.vu = true;
    k.fillStyle = v('--trait');
    if (pp >= 6) { for (let x = 1; x < r[0].length; x++) k.fillRect(x * pp, 0, 1, r.length * pp); for (let y = 1; y < r.length; y++) k.fillRect(0, y * pp, r[0].length * pp, 1); }
  };
  const dessin = () => {
    const texte = essaiPour(fam, q2, $('bpTexte').value);
    const nomPixel = absentsBi(q2, fam.nom) === 0;
    if (nomPixel) {
      // le nom entier, sur deux lignes au plus : on rapetisse tant qu'il ne tient pas (Pixel Operator Mono à 375 px)
      const lw = P.querySelector('.bp-tete-g').clientWidth, capP = capVisuelBi(q2);
      let cap = innerWidth < 700 ? 30 : 48;
      while (cap > capP && couper(q2, fam.nom, Math.max(1, colsPour(lw, Math.max(1, Math.round(cap / capP))))).length > 2) cap -= capP;
      ligneBi(P.querySelector('.bp-titre canvas'), q2, fam.nom, lw, cap, 2);
    }
    P.querySelector('.bp-titre').classList.toggle('pixel', nomPixel);
    ligneBi(P.querySelector('.bp-grand canvas'), q2, texte, P.querySelector('.bp-grand').clientWidth, TAILLES_P[taille][1], 4);
    // la cascade : la vraie taille, puis deux, trois et quatre fois
    const casc = $('bpCascade');
    casc.innerHTML = [1, 2, 3, 4].map((k) => `<div><span>${f.height * k} px</span><canvas></canvas></div>`).join('');
    const H = hauteur(q2), w = casc.clientWidth;
    casc.querySelectorAll('canvas').forEach((c2, i) => {
      const t = i + 1, cols = colsPour(w - 70, t), l = couper(q2, texte, cols)[0] || '';
      const { k, pp } = toile(c2, Math.max(1, Math.min(cols, poser(q2, l).largeur)), H, t);
      k.fillStyle = v('--encre'); ecrire(k, q2, l, 0, 0, pp, (cx, x, y, s2, abs) => { cx.globalAlpha = abs ? .22 : 1; cx.fillRect(x, y, s2, s2); });
    });
    // sur grand écran, tous les glyphes dans une boîte qui défile et finit au même niveau que la colonne de droite
    const large = innerWidth >= 1000, carte = P.querySelector('.bp-carte'), btnTous = P.querySelector('[data-a="tous"]');
    carteGlyphesBi(P.querySelector('.bp-carte-cv'), q2, carte.clientWidth - (large ? 12 : 0), tous || large, zoom, () => choisi);
    if (btnTous) btnTous.style.display = large ? 'none' : '';
    carte.style.height = ''; carte.style.overflowY = '';
    if (large) requestAnimationFrame(() => { const cote = P.querySelector('.bp-cote'); if (!cote) return; const h = cote.lastElementChild.getBoundingClientRect().bottom - carte.getBoundingClientRect().top; /* la colonne s'étire avec la grille : on mesure son dernier bloc */ const cv = carte.firstElementChild; if (h > 240) { carte.style.height = Math.min(h, cv.offsetHeight + 2) + 'px'; carte.style.overflowY = 'auto'; } });
    // each row writes the same sentence at the same pixel scale, this font first, so they compare going down
    P.querySelectorAll('.bp-rang').forEach(async (d) => {
      const x = familles.find((y) => y.nom === d.dataset.fam), q3 = d.classList.contains('bp-rang-ici') ? q2 : await policeBi(x.variantes[0]);
      const cv = d.querySelector('canvas'); ligneBi(cv, q3, essaiPour(x, q3, $('bpTexte').value), cv.parentElement.clientWidth - (innerWidth < 700 ? 24 : 300), 0, 1, 0.15, innerWidth < 700 ? 1.5 : 2);
    });
    // the collections it belongs to, each example written in this font
    P.querySelectorAll('.bp-coll-c').forEach((a) => {
      const C = COLLECTIONS.find((x) => x.id === a.dataset.pour), v2 = a.querySelector('.bp-coll-v');
      if (C && v2.clientWidth > 40) ajusterBi(v2.firstChild, q2, C.exemple, v2.clientWidth, 84, 20);
    });
  };
  pageBi = { dessin };
  dessin();
  // à l'ouverture, le nom et la phrase s'écrivent de gauche à droite, par paliers de pixels
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) P.querySelectorAll('.bp-titre.pixel canvas, .bp-grand canvas, #bpCascade canvas').forEach((c2, i) => c2.animate([{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0 0 0)' }], { duration: 340, delay: i * 40, easing: 'steps(14, end)', fill: 'backwards' }));
  zoom(q2.glyphes.has('a') ? 'a' : [...q2.glyphes.keys()].find((n) => n !== 'space'));
  $('bpTexte').oninput = () => { dessin(); };
  // trouver un glyphe : le caractère lui-même, son nom, ou son code U+XXXX
  $('bpCherche').oninput = () => {
    const q = $('bpCherche').value.trim(); if (!q) return;
    const m = q.match(/^(?:u\+|0x)?([0-9a-f]{4,6})$/i);
    const n = [q, m && String.fromCodePoint(parseInt(m[1], 16)), [...q][0]].find((x) => x && (q2.glyphes.has(x) || q2.composes.has(x)));
    if (n) { zoom(n); dessin(); $('bpZoom').scrollIntoView({ block: 'nearest' }); }
    else $('bpZoom').innerHTML = `<p class="bp-absent">${ESC(q)} is not in ${ESC(f.name)}.</p>`;
  };
  $('bpTaille').querySelectorAll('button').forEach((b) => b.onclick = () => { taille = +b.dataset.i; presseBi($('bpTaille'), b); dessin(); });
  P.querySelectorAll('[data-a="retour"]').forEach((b) => b.onclick = (e) => { e.preventDefault(); retourBi(); }); brancherBarreBi(P);
  P.querySelectorAll('.bp-var button').forEach((b) => b.onclick = () => history.replaceState(null, '', '#font/' + b.dataset.slug) || routeBi());
  P.querySelector('[data-a="ouvrir"]').onclick = () => ouvrirDansEditeur(f);
  P.querySelector('[data-a="favori-p"]').onclick = (e) => { basculerFavori(fam.nom); const on = favorisBi.has(fam.nom); e.currentTarget.setAttribute('aria-pressed', on); dire(on ? `${fam.nom} starred.` : `${fam.nom} removed from Favorites.`); };
  P.querySelector('[data-a="comparer-p"]').onclick = (e) => { comparerBi(f.slug); e.currentTarget.setAttribute('aria-pressed', panierBi.includes(f.slug)); };
  const bz = P.querySelector('[data-a="famille"]');
  if (bz) bz.onclick = async () => {
    bz.disabled = true; bz.textContent = 'Preparing…';
    const enc = new TextEncoder(), fichiersZ = [];
    for (const v2 of fam.variantes) { const pret = await fichierBi(v2, 'ttf'); fichiersZ.push([`${v2.slug}.ttf`, pret || (await exporter(await policeBi(v2, true), brotliNav)).ttf]); }
    try { fichiersZ.push(['LICENSE.txt', enc.encode(await (await fetch(BIBLIO + f.license_file)).text())]); } catch {}
    telecharger(`${fam.nom.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.zip`, zipper(fichiersZ), 'application/zip');
    bz.disabled = false; bz.textContent = 'Family .zip';
  };
  const tb = P.querySelector('[data-a="tous"]'); if (tb) tb.onclick = () => { tous = !tous; tb.textContent = tous ? 'Show fewer' : `Show ${f.glyphs > MAX_CARTE ? 'the first ' + nombreBi(MAX_CARTE) : 'all ' + nombreBi(f.glyphs)}`; dessin(); };
  P.querySelector('[data-a="copier"]').onclick = async (e) => { try { await navigator.clipboard.writeText($('bpAttrib').textContent); e.target.textContent = 'Copied'; setTimeout(() => { e.target.textContent = 'Copy'; }, 1400); } catch { getSelection().selectAllChildren($('bpAttrib')); } };
  P.querySelectorAll('[data-dl]').forEach((b) => b.onclick = async () => {
    const k2 = b.dataset.dl, lab = b.textContent;
    b.disabled = true; b.textContent = '…';
    try { await telechargerBi(k2); } finally { b.disabled = false; b.textContent = lab; }
  });
  const telechargerBi = async (k2) => {
    if (k2 === 'txt') return telecharger(f.slug + '.txt', await texteBi(f, true));
    const pret = await fichierBi(f, k2); if (pret) return telecharger(`${f.slug}.${k2}`, pret, k2 === 'bdf' ? 'application/x-font-bdf' : 'font/' + k2);
    if (k2 === 'bdf') return telecharger(f.slug + '.bdf', bdf(q2), 'application/x-font-bdf');
    await patienceBi(f); const r = await exporter(q2, brotliNav); telecharger(`${f.slug}.${k2}`, r[k2], 'font/' + k2);
  };;
  P.querySelector('[data-a="vers-dl"]').onclick = (e) => { e.preventDefault(); $('bpDl').scrollIntoView({ behavior: 'smooth', block: 'start' }); };
  P.querySelector('[data-a="vers-proches"]')?.addEventListener('click', (e) => { e.preventDefault(); $('bpProches').scrollIntoView({ behavior: 'smooth', block: 'start' }); });
  P.querySelectorAll('[data-liste]').forEach((a) => a.onclick = (e) => { e.preventDefault(); allerListeBi(a.dataset.liste); });
  P.querySelectorAll('.bp-styles a[data-slug]').forEach((a) => a.onclick = (e) => { e.preventDefault(); history.replaceState(null, '', '#font/' + a.dataset.slug); routeBi(); });
  let cibleP = cibleEx;
  const usageP = () => {
    const C = lignesUsage(f.height, f.ascent || f.height, f.slug, f.name, true);
    if (!C[cibleP]) cibleP = 'godot';
    $('bpCible').innerHTML = Object.entries(C).map(([k2, [t]]) => `<button role="tab" data-c="${k2}" aria-selected="${k2 === cibleP}" aria-pressed="${k2 === cibleP}">${t}</button>`).join('');
    $('bpCode').textContent = C[cibleP][1];
    $('bpCible').querySelectorAll('button').forEach((b) => b.onclick = () => { cibleP = b.dataset.c; usageP(); });
  };
  usageP();
  P.querySelector('[data-a="copier-code"]').onclick = async (e) => { try { await navigator.clipboard.writeText($('bpCode').textContent); e.target.textContent = 'Copied'; setTimeout(() => { e.target.textContent = 'Copy'; }, 1400); } catch { getSelection().selectAllChildren($('bpCode')); } };
  (taillesZipBi ||= fetch(BIBLIO + 'files/zips.json').then((r) => (r.ok ? r.json() : {})).catch(() => ({}))).then((T) => { const o = T[slugFamBi(fam.nom)]; if (o && $('bpZipT')) $('bpZipT').textContent = `.zip, ${o >= 1e6 ? (o / 1e6).toFixed(1) + ' MB' : Math.max(1, Math.round(o / 1e3)) + ' KB'}`; });
  const h1 = P.querySelector('.bp-titre'); h1.tabIndex = -1; h1.focus({ preventScroll: true });
}
// la page ouverte garde le clavier : Échap revient à la bibliothèque, les raccourcis de l'éditeur dorment
addEventListener('keydown', (e) => {
  if ($('biPage').hidden) return;
  const champ = e.target.closest && e.target.closest('input, textarea, select');
  if (e.key === 'Escape' && !champ) { e.preventDefault(); retourBi(); }
  e.stopImmediatePropagation();
}, true);

// au-delà, une toile dépasse ce que les navigateurs dessinent : la recherche de glyphe prend le relais
const MAX_CARTE = 6000;
/* La carte de tous les glyphes : une toile quadrillée comme la feuille, chaque glyphe centré
 * dans sa case. Un clic (ou les flèches) montre le glyphe en grand et tel qu'il est écrit. */
function carteGlyphesBi(cv, q2, largeur, tous, choisir, actuel) {
  const noms = [...q2.glyphes.keys(), ...q2.composes.keys()].filter((n) => n !== 'space' && grille(q2, n));
  const liste = noms.slice(0, tous ? MAX_CARTE : 800);
  const H = hauteur(q2), W = Math.max(...liste.slice(0, 400).map((n) => grille(q2, n)[0].length));
  const t = Math.max(1, Math.min(4, Math.round(28 / H)));
  const d = devicePixelRatio || 1, pp = Math.max(1, Math.round(t * d));
  const cols = Math.max(4, Math.floor(largeur / ((W + 6) * t))), cwr = Math.floor((largeur * d) / cols), chp = (H + 5) * pp;
  const rangs = Math.ceil(liste.length / cols);
  cv.width = cols * cwr; cv.height = rangs * chp + 1;
  cv.style.width = cv.width / d + 'px'; cv.style.height = cv.height / d + 'px';
  const peindre = () => {
    const k = cv.getContext('2d');
    k.fillStyle = v('--blanc'); k.fillRect(0, 0, cv.width, cv.height);
    const sel = liste.indexOf(actuel());
    if (sel >= 0) { k.fillStyle = v('--ajout-fond'); k.fillRect((sel % cols) * cwr, Math.floor(sel / cols) * chp, cwr, chp); }
    k.fillStyle = v('--trait');
    for (let x = 1; x < cols; x++) k.fillRect(x * cwr, 0, 1, cv.height);
    for (let y = 0; y <= rangs; y++) k.fillRect(0, y * chp, cv.width, 1);
    k.fillStyle = v('--encre');
    liste.forEach((n, i) => {
      const r = grille(q2, n), cx = (i % cols) * cwr + Math.floor((cwr - r[0].length * pp) / 2), cy = Math.floor(i / cols) * chp + Math.round(2.5 * pp);
      r.forEach((row, y) => { for (let x = 0; x < row.length; x++) if (row[x] === '#') k.fillRect(cx + x * pp, cy + y * pp, pp, pp); });
    });
  };
  peindre();
  const a = (e) => { const b = cv.getBoundingClientRect(); return liste[Math.floor(((e.clientY - b.top) * d) / chp) * cols + Math.floor(((e.clientX - b.left) * d) / cwr)]; };
  cv.onclick = (e) => { const n = a(e); if (n) { choisir(n); peindre(); } };
  cv.onpointermove = (e) => { cv.title = a(e) || ''; };
  cv.tabIndex = 0;
  cv.onkeydown = (e) => {
    const i = liste.indexOf(actuel()), pas = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: cols, ArrowUp: -cols }[e.key];
    if (pas === undefined) return;
    e.preventDefault(); const n = liste[Math.max(0, Math.min(liste.length - 1, (i < 0 ? 0 : i) + pas))]; choisir(n); peindre();
  };
}

/* ---------- Le thème : clair, sombre, ou comme le système ----------
 * Les couleurs vivent dans les variables CSS ; les toiles (feuille, vignettes, aperçus) les
 * relisent, donc changer de thème, c'est poser l'attribut puis tout redessiner. */
function appliquerTheme(t) {
  try { localStorage.setItem('hashfont.theme', t); } catch {}
  if (t === 'auto') delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = t;
  redessinerTheme();
  dire(t === 'auto' ? 'Theme follows the system.' : `${t === 'dark' ? 'Dark' : 'Light'} theme.`);
}
function redessinerTheme() {
  const sombre = getComputedStyle(document.documentElement).colorScheme === 'dark';
  document.querySelector('meta[name="theme-color"]').content = sombre ? '#121316' : '#fbfbf9';
  feuilleCv.C = null; feuilleCv.cle = null; cleColonne = ''; cleOnglets = ''; poCle = '';
  rendre('tout');
  if (typeof poDessiner === 'function') poDessiner();
  if (typeof redessinerBiblio === 'function') redessinerBiblio();
}
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { if (!document.documentElement.dataset.theme) redessinerTheme(); });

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
  ctx.fillStyle = v('--voile-case');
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
/** Un style calculé (gras, italique, contour, large) remplace la police ; annuler ramène le dessin. */
function styler(k) {
  const r = deriver(texte, k);
  if (r.erreur) return dire(r.erreur);
  changer(r.texte); dire(`${r.nom}. Export it as its own font, or undo to go back.`);
}
async function ouvrirTexte(t, nomF) {
  if (!direct) return poNouvel(t, nomF);
  // `hashfont edit` écrit dans un fichier du disque : on demande, et annuler ramène la police
  if (!(await demanderFermer(`Replace the font in ${FICHIER}.txt?`, 'Replace', 'Save a copy, then replace', `${FICHIER}-copy`, texte))) return;
  const q = lire(t); nom = q.glyphes.has('a') ? 'a' : [...q.glyphes.keys()][0]; feuilleCv.cle = null;
  changer(t);
}
function chargerTexte(t, nomF, tb = t) {
  const q = lire(t);
  base = tb; pb = tb === t ? q : lire(tb); hist = historique(t); garderTexte('base', tb);
  $('nomFichier').textContent = nomF;
  FICHIER = nomF.replace(/\.txt$/i, '').replace(/[^\w .()-]/g, '_').slice(0, 80) || 'font'; stock.ecrire('pp.fichier', FICHIER);
  nom = q.glyphes.has('a') ? 'a' : [...q.glyphes.keys()][0];
  feuilleCv.cle = null;
  changer(t, { garder: false });
}

/* ---------- Onglets : chaque police ouverte garde sa place ----------
 * Chaque police est écrite dans IndexedDB sous « onglet:<id> » ({ texte, base }), 400 ms après chaque
 * changement. pp.texte garde en plus, tout de suite, la dernière police touchée, et pp.texteDe dit de quel
 * onglet elle vient : deux fenêtres ouvertes ne peuvent plus écraser la police l'une de l'autre. La liste
 * est dans pp.onglets. En direct avec un fichier sur le disque : pas d'onglets. */
let poListe = [], poIci = null;
const poPolices = new Map(); // id -> police lue, pour dessiner les noms
const poHist = new Map(); // id -> son historique : annuler marche encore quand on revient sur l'onglet
const poGlyphes = new Map(); // id -> le glyphe qu'on y dessinait
const poFermes = new Set(); // fermés ici : l'autre fenêtre ne les fait pas revenir
const poIciO = () => poListe.find((o) => o.id === poIci);
const poNouvelId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
function poLue() { try { const o = JSON.parse(stock.lire('pp.onglets') || 'null'); return Array.isArray(o?.liste) ? o : null; } catch { return null; } }
function poGarder() {
  const o = poIciO(); if (o) o.fichier = FICHIER;
  // les onglets ouverts entre-temps dans une autre fenêtre restent dans la liste
  for (const x of poLue()?.liste || []) if (!poFermes.has(x.id) && !poListe.some((y) => y.id === x.id)) { poListe.push(x); poLire(x.id); }
  stock.ecrire('pp.onglets', JSON.stringify({ ici: poIci, liste: poListe }));
  try { sessionStorage.setItem('hashfont.ici', poIci); } catch {}
}
function poSuivre() {
  if (direct || !poIci) return;
  stock.ecrire('pp.texteDe', poIci); // avant pp.texte : l'autre fenêtre lit les deux
  plusTardIdb('onglet:' + poIci, { texte, base });
}
async function poLire(id) {
  const d = await IDB.lire('onglet:' + id), o = poListe.find((x) => x.id === id);
  if (!d || !o) return !!d;
  o.change = d.texte !== d.base; poPolices.set(id, lire(d.texte)); poCle = '';
  return true;
}
// la base du navigateur peut se bloquer : passé 4 s, on ouvre sans elle, avec la dernière police touchée
const LENT = {}, bref = (q) => Promise.race([q, new Promise((ok) => setTimeout(() => ok(LENT), 4000))]);
// force : la page impose sa police (?neuf, ?demo)
async function poDemarrer(force) {
  const lue = poLue(), de = stock.lire('pp.texteDe');
  let mien = null; try { mien = sessionStorage.getItem('hashfont.ici'); } catch {}
  const ids = (lue?.liste || []).map((x) => x.id);
  if (ids.length) {
    poListe = lue.liste;
    poIci = [mien, lue.ici, ids[0]].find((x) => ids.includes(x));
    if (!force) {
      let d = await bref(IDB.lire('onglet:' + poIci));
      if (d === LENT) { d = null; if (ids.includes(de)) poIci = de; else { poIci = poNouvelId(); poListe.push({ id: poIci }); } }
      else if (!d && ids.includes(de)) // jamais arrivé dans la base du navigateur : la dernière police touchée, elle, est là
        { poIci = de; d = await IDB.lire('onglet:' + de); }
      if (d) { base = d.base; if (de !== poIci) texte = d.texte; }
      FICHIER = poIciO().fichier || FICHIER;
      stock.ecrire('pp.fichier', FICHIER);
    }
  } else { poIci = poNouvelId(); poListe = [{ id: poIci }]; }
  if (force) {
    // une police d'avant les onglets n'est encore que dans le stockage : elle prend le premier
    const vieux = ids.length ? null : { texte: stock.lire('pp.texte') || await depuisIdb('texte'), base: stock.lire('pp.base') || await depuisIdb('base') || base };
    if (vieux?.texte && vieux.texte !== base) { poIciO().fichier = stock.lire('pp.fichier') || 'font'; await IDB.ecrire('onglet:' + poIci, vieux); }
    if (ids.length || (vieux?.texte && vieux.texte !== base)) { poIci = poNouvelId(); poListe.push({ id: poIci }); }
    FICHIER = 'carreau'; stock.ecrire('pp.fichier', FICHIER);
    const u = new URL(location.href); u.searchParams.delete('neuf'); u.searchParams.delete('demo'); history.replaceState(null, '', u); // recharger garde ce qu'on a dessiné
  }
  const la = await Promise.all(poListe.map((o) => o.id === poIci || bref(poLire(o.id))));
  poListe = poListe.filter((_, i) => la[i]);
  poGarder(); garderTexte('base', base); garderTexte('texte', texte);
}
/** Mettre de côté la police en cours. Faux si le navigateur refuse de la garder (stockage plein ou coupé). */
async function poRanger() {
  const o = poIciO(), cle = 'onglet:' + o.id;
  o.fichier = FICHIER; o.change = texte !== base;
  poPolices.set(o.id, p); poHist.set(o.id, hist); poGlyphes.set(o.id, nom);
  clearTimeout(enAttenteIdb[cle]?.t); delete enAttenteIdb[cle];
  return IDB.ecrire(cle, { texte, base });
}
async function poNouvel(t, nomF) {
  if (await poRanger()) {
    const i = poListe.findIndex((o) => o.id === poIci);
    poIci = poNouvelId();
    poListe.splice(i + 1, 0, { id: poIci }); // le nouvel onglet s'ouvre juste à droite de celui qu'on quitte
  } else if (!(await fermerOk(FICHIER, texte, base, changes().liste.length))) return; // pas de place pour deux : on demande avant de remplacer
  chargerTexte(t, nomF);
  poGarder(); poDessiner();
}
async function poAller(id, { ranger = true } = {}) {
  if (id === poIci) return;
  const d = await IDB.lire('onglet:' + id);
  if (!d) { poListe = poListe.filter((o) => o.id !== id); poFermes.add(id); poGarder(); poDessiner(); return; }
  if (ranger && !(await poRanger()) && !(await fermerOk(FICHIER, texte, base, changes().liste.length))) return;
  poIci = id;
  chargerTexte(d.texte, poIciO().fichier + '.txt', d.base);
  if (p.glyphes.has(poGlyphes.get(id))) choisir(poGlyphes.get(id));
  if (poHist.get(id)?.actuel === texte) { hist = poHist.get(id); etat(); }
  poGarder(); poDessiner();
  $('poIciEl')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}
// une autre fenêtre a changé la liste, ou la police qu'on a aussi sous les yeux
addEventListener('storage', (e) => {
  if (direct || !poIci) return;
  if (e.key === 'hashfont.onglets') {
    const l = poLue()?.liste; if (!l) return;
    const nouveaux = l.filter((x) => !poListe.some((y) => y.id === x.id));
    if (!l.some((x) => x.id === poIci)) l.push(poIciO()); // fermée là-bas, encore ouverte ici : elle reste
    poListe = l.map((x) => (x.id === poIci ? poIciO() : x)); poCle = ''; poDessiner();
    nouveaux.forEach((x) => setTimeout(async () => { if (await poLire(x.id)) poDessiner(); }, 600)); // le temps que sa police soit écrite
  }
  if (e.key === 'hashfont.texte' && e.newValue && stock.lire('pp.texteDe') === poIci && e.newValue !== texte && !geste) {
    texte = e.newValue; p = lire(texte); hist.pousser(texte); rendre('tout');
  }
});
if (canal) canal.onmessage = async ({ data }) => {
  if (direct || !poIci || data !== 'onglet:' + poIci || enAttenteIdb[data] || geste) return;
  const d = await IDB.lire(data);
  if (!d || data !== 'onglet:' + poIci || enAttenteIdb[data] || geste || d.texte === texte) return;
  texte = d.texte; p = lire(texte); hist.pousser(texte); rendre('tout');
};
async function poFermer(id) {
  if (poListe.length < 2) return;
  const i = poListe.findIndex((o) => o.id === id), o = poListe[i];
  if (id === poIci) {
    if (!(await fermerOk(FICHIER, texte, base, changes().liste.length))) return;
    await poAller((poListe[i + 1] || poListe[i - 1]).id, { ranger: false });
    if (poIci === id) return; // l'onglet voisin n'a pas pu s'ouvrir : on garde celui-ci
  } else {
    const d = await IDB.lire('onglet:' + id);
    if (d && !(await fermerOk(o.fichier, d.texte, d.base))) return;
  }
  poListe = poListe.filter((x) => x.id !== id);
  poPolices.delete(id); poHist.delete(id); poGlyphes.delete(id); poFermes.add(id);
  clearTimeout(enAttenteIdb['onglet:' + id]?.t); delete enAttenteIdb['onglet:' + id];
  IDB.ecrire('onglet:' + id, null);
  poGarder(); poDessiner();
}
// le nom de la police, dessiné dans la police elle-même (hauteur visée, largeur bornée)
function poNomDessine(q, vise, max) {
  const c = document.createElement('canvas');
  const mot = (q.meta.name || 'Untitled').slice(0, 40), h = hauteur(q);
  const { largeur } = poser(q, mot);
  const t = Math.max(1, Math.min(Math.round(vise / h), Math.floor(max / Math.max(1, largeur))));
  const ctx = net(c, Math.min(largeur * t, max), h * t);
  ctx.fillStyle = getComputedStyle(document.body).getPropertyValue('--encre') || '#17181c';
  ecrire(ctx, q, mot, 0, 0, t, (k, x, y, s_) => k.fillRect(x, y, s_, s_));
  c.setAttribute('aria-hidden', 'true');
  return c;
}
const PO_CROIX = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
let poCle = '';
function poDessiner() {
  const box = $('poOnglets');
  if (!box) return;
  box.hidden = direct;
  document.body.classList.toggle('avec-po', !direct);
  if (direct) return;
  const ici = poIciO(); if (ici) { ici.change = texte !== base; ici.fichier = FICHIER; }
  const tel = innerWidth < 760;
  const cle = JSON.stringify([poListe, poIci, p?.meta.name, tel]);
  if (cle === poCle) return;
  poCle = cle;
  box.replaceChildren();
  for (const o of poListe) {
    const q = o.id === poIci ? p : poPolices.get(o.id);
    const b = document.createElement('div');
    b.className = 'po-onglet' + (o.id === poIci ? ' ici' : '');
    if (o.id === poIci) b.id = 'poIciEl';
    b.innerHTML = `<button class="po-nom" title="${ESC(o.fichier)}.txt" aria-label="${ESC(o.fichier)}.txt${o.change ? ', changed' : ''}"${o.id === poIci ? ' aria-current="true"' : ''}></button>${o.change ? '<span class="po-pt" aria-hidden="true"></span>' : ''}${poListe.length > 1 ? `<button class="po-x" aria-label="Close ${ESC(o.fichier)}.txt">${PO_CROIX}</button>` : ''}`;
    const n = b.querySelector('.po-nom');
    if (q) n.append(poNomDessine(q, tel ? 18 : 13, 150)); else n.textContent = o.fichier;
    n.onclick = () => poAller(o.id);
    if (o.id === poIci) n.ondblclick = () => renommerFichier();
    const x = b.querySelector('.po-x'); if (x) x.onclick = () => poFermer(o.id);
    box.append(b);
  }
  const plus = document.createElement('button');
  plus.className = 'po-plus'; plus.setAttribute('aria-label', 'New font'); plus.dataset.astuce = 'New font|Opens in a new tab.';
  plus.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';
  plus.onclick = () => ouvrirNouveau();
  box.append(plus);
}
addEventListener('resize', () => { if (poCle && (innerWidth < 760) !== JSON.parse(poCle)[3]) poDessiner(); });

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
    try {
      const r = await fetch('/api/font', { method: 'PUT', body: texte, headers: { 'x-hashfont-token': jetonDirect, 'content-type': 'text/plain' } });
      if (r.ok) $('direct').textContent = 'Live';
      else { $('direct').textContent = 'Not saved'; dire(r.status === 413 ? 'This font is too large to save to the file. Export it from File instead.' : 'The file could not be saved. Is hashfont edit still running?'); }
    } catch { $('direct').textContent = 'Offline'; }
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
const initial = await (window.__depart?.police || fetch('../fonts/carreau.txt').then((r) => r.text()));
base = stock.lire('pp.base') || await depuisIdb('base') || initial;
texte = stock.lire('pp.texte') || await depuisIdb('texte') || base;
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
let recuLien = null;
if (location.hash.startsWith('#f=')) {
  try {
    const recu = await decompresser(deb64(location.hash.slice(3)));
    if (!lire(recu).glyphes.size) throw 0;
    recuLien = recu; // ouverte dans son onglet, une fois les autres retrouvés
  } catch { setTimeout(() => dire('This share link is damaged or too large. Nothing was opened.'), 600); }
}
else if (!params.has('demo')) await brancherDisque();
if (!direct && FICHIER === 'carreau' && stock.lire('pp.fichier')) FICHIER = stock.lire('pp.fichier');
$('nomFichier').textContent = FICHIER + '.txt';
pb = lire(base);
p = lire(texte);
hist = historique(texte);
if (!direct) { await poDemarrer(params.has('neuf') || params.has('demo')); $('nomFichier').textContent = FICHIER + '.txt'; pb = lire(base); p = lire(texte); hist = historique(texte); }
choisirOutil('crayon');
poserAstuces();
rendre('tout');
if (recuLien) {
  // sa propre place ; seule la police d'exemple, jamais touchée, est remplacée
  if (recuLien !== texte) { if (poListe.length === 1 && texte === initial) { chargerTexte(recuLien, 'shared.txt'); poGarder(); } else await poNouvel(recuLien, 'shared.txt'); }
  history.replaceState(null, '', location.pathname + location.search); // recharger garde les retouches
}
window.__texte = () => texte;
window.__fichiers = () => fichiers;
$('versEditeur').onclick = (e) => { e.preventDefault(); versEditeur(); };
$('ongEditeur').onclick = (e) => { e.preventDefault(); if (document.body.classList.contains('vue-biblio')) versEditeur(); };
{ const c = document.querySelector('.apercu .chips'); if (c) new ResizeObserver(() => c.classList.toggle('entier', c.scrollWidth <= c.clientWidth + 1)).observe(c); }
{ const o = document.querySelector('.outils'); const bords = () => { const d = o.scrollWidth > o.clientWidth + 1; o.classList.toggle('deborde', d && o.scrollLeft + o.clientWidth < o.scrollWidth - 2); o.classList.toggle('deborde-g', d && o.scrollLeft > 2); }; new ResizeObserver(bords).observe(o); o.addEventListener('scroll', bords, { passive: true }); }
addEventListener('popstate', () => routeBi());
vueBiblio(/^#(library|font\/|compare\/)/.test(location.hash));
(chargerBiblio.p ||= chargerBiblio());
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



/* Rails à choix : le fond blanc du choix glisse de l'ancienne option à la nouvelle,
 * au lieu de sauter. L'étoile d'un favori se pose avec un petit rebond. */
(() => {
  const RAILS = '.rail, .chips, .preset, .onglets-insp, .seg, .bi-vue';
  const PRIS = '[aria-pressed="true"], [aria-selected="true"]';
  let avant = null;
  const seul = (box) => { const l = [...box.children].filter((b) => b.matches(PRIS)); return l.length === 1 ? l[0] : null; };
  document.addEventListener('pointerdown', (e) => {
    avant = null;
    const box = e.target.closest?.(RAILS);
    if (!box || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const b = seul(box); if (b) avant = { box, b, r: b.getBoundingClientRect() };
  }, true);
  document.addEventListener('click', (e) => {
    const et = e.target.closest?.('.bi-etoile');
    const a = avant; avant = null;
    requestAnimationFrame(() => {
      if (et && et.isConnected && et.getAttribute('aria-pressed') === 'true' && !matchMedia('(prefers-reduced-motion: reduce)').matches) et.querySelector('svg')?.animate([{ scale: '.6' }, { scale: '1.25' }, { scale: '1' }], { duration: 320, easing: 'cubic-bezier(.2, .8, .2, 1)' });
      if (!a || !a.box.isConnected) return;
      const n = seul(a.box); if (!n || n === a.b) return;
      // le fond glissant est le ::before du rail : il survit quand le rail se redessine
      const r = n.getBoundingClientRect(), rb = a.box.getBoundingClientRect();
      const x = r.left - rb.left - a.box.clientLeft + a.box.scrollLeft, y = r.top - rb.top - a.box.clientTop + a.box.scrollTop;
      a.box.classList.add('hf-glisse');
      const an = a.box.animate([
        { left: x + a.r.left - r.left + 'px', top: y + a.r.top - r.top + 'px', width: a.r.width + 'px', height: a.r.height + 'px' },
        { left: x + 'px', top: y + 'px', width: r.width + 'px', height: r.height + 'px' },
      ], { duration: 240, easing: 'cubic-bezier(.3, .7, .2, 1)', pseudoElement: '::before' });
      a.box._glisse = an; an.onfinish = an.oncancel = () => { if (a.box._glisse === an) a.box.classList.remove('hf-glisse'); };
    });
  });
})();

// le rideau noir posé par le HTML s'ouvre quand l'outil est construit (une seconde au plus)
arriverRideau(document.fonts.ready.then(() => { demarre = true; }));
// les liens de l'éditeur vers l'accueil passent aussi par le rideau (le logo en haut à gauche)
brancherLiens();
