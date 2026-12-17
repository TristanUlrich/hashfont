// L'accueil de hashfont. Le grand mot qui passe de la source aux pixels, la démo à onglets,
// le mur des 230 familles (chaque nom dans sa police), le fichier commenté, les cibles d'export,
// et le mot de la fin qui change de police au clic.
// Rien ne bouge au repos : chaque animation s'arrête dès qu'elle a fini, les vidéos ne tournent qu'à l'écran.
import { lire, poser, hauteur } from '../core/format.js';
import { MARQUE } from './marque-pixel.js';
import { logoVivant } from './logo-vivant.js';
import { htmlPied, animerPied } from './pied.js';
import { morphe } from './morphe.js';
import { arriver, brancherLiens } from './rideau.js';
arriver(document.fonts.ready); brancherLiens();
// retour 39 : sur l'accueil, le logo remonte en haut de la page au lieu de la recharger (le rechargement montrait la page changer)
document.querySelector('a.moi')?.addEventListener('click', (e) => { if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; e.preventDefault(); scrollTo({ top: 0, behavior: calme ? 'auto' : 'smooth' }); });

const calme = matchMedia('(prefers-reduced-motion: reduce)').matches;
// retours 38 et 39 : tout ce qui suit le haut de page apparaît une fois, élément par élément, en entrant à l'écran.
// Les titres, les textes, chaque élément d'une carte, chaque ligne d'une liste et chaque question montent en fondu,
// l'un après l'autre de haut en bas ; les cartes elles-mêmes montent seulement (leur opacité appartient à la mise en avant).
// Une fois l'apparition finie, l'élément perd ses classes et retrouve ses styles : rien ne reste figé, rien ne bouge ensuite.
if (!calme && 'IntersectionObserver' in window) {
  const LISTES = 'ul, ol, dl, .lic2, .ecritures, .ex-t, .ex-c, .imp3-d, .col-q, .questions, .chiffres, .mur-pied, .filtres, .bloc-tete, .fv-cles';
  const textes = new Set(), cartes = [...document.querySelectorAll('.partie > .grille > *')];
  // un conteneur de liste est découpé en ses éléments (récursivement), le reste apparaît d'un bloc
  const decouper = (e) => { if (e.matches(LISTES) || getComputedStyle(e).display === 'contents') [...e.children].forEach(decouper); else textes.add(e); };
  document.querySelectorAll('.vitrine > *, .partie > .tete > *').forEach((e) => textes.add(e));
  document.querySelectorAll('.partie > :not(.grille):not(.tete)').forEach((e) => (e.matches('.bloc') ? [...e.children].forEach(decouper) : decouper(e)));
  cartes.forEach((c) => (c.matches('.bloc') ? [c] : [...c.querySelectorAll(':scope > .bloc')]).forEach((b) => [...b.children].forEach(decouper)));
  const finir = (e) => (ev) => { if (ev.target === e) e.classList.remove('apparait', 'monte', 'hf-vu'); };
  textes.forEach((e) => { e.classList.add('apparait'); e.addEventListener('animationend', finir(e), { once: false }); });
  cartes.forEach((e) => { e.classList.add('monte'); e.addEventListener('animationend', finir(e)); });
  const vu = new IntersectionObserver((es) => {
    const l = es.filter((e) => e.isIntersecting).map((e) => e.target);
    l.sort((a, b) => { const ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect(); return ra.top - rb.top || ra.left - rb.left; });
    l.forEach((e, i) => { vu.unobserve(e); e.style.setProperty('--d', Math.min(i, 14) * 55 + 'ms'); e.classList.add('hf-vu'); });
  }, { rootMargin: '0px 0px -6% 0px' });
  [...textes, ...cartes].forEach((e) => vu.observe(e));
}
const $ = (id) => document.getElementById(id);
const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const ENCRE = '#17181c', PALE = '#c3c4ca', AJOUT = '#1f5bff', RETRAIT = '#ff6a13';
function rangees(p, t) {
  const pos = poser(p, t), H = hauteur(p), W = Math.max(1, pos.largeur);
  const R = Array.from({ length: H }, () => Array(W).fill('.'));
  for (const c of pos.cases) c.rangs.forEach((r, y) => [...r].forEach((s, x) => { if (s === '#' && R[y] && c.x + x < W) R[y][c.x + x] = '#'; }));
  while (R.length && !R[0].includes('#')) R.shift();
  while (R.length && !R[R.length - 1].includes('#')) R.pop();
  return R;
}
const toile = (cv, w, h) => { const d = Math.ceil(devicePixelRatio || 1); cv.width = Math.round(w * d); cv.height = Math.round(h * d); cv.style.width = w + 'px'; cv.style.height = h + 'px'; const x = cv.getContext('2d'); x.setTransform(d, 0, 0, d, 0, 0); return x; };
const doux = (t) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);
const COPIE = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="5.5" y="5.5" width="8" height="8" rx="1.5"/><path d="M10.5 3.5v-.5a1 1 0 00-1-1h-6a1 1 0 00-1 1v6a1 1 0 001 1h.5"/></svg>';
const FAIT = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 8.5l3.2 3L13 4.5"/></svg>';

/* ---------- La barre prend un trait quand on descend ---------- */
{
  const b = $('barre'); let bas = false;
  const maj = () => { const v = scrollY > 8; if (v !== bas) { bas = v; b.classList.toggle('bas', v); } };
  addEventListener('scroll', maj, { passive: true }); maj();
}

/* ---------- Copier ---------- */
const copier = async (b, texte) => {
  try { await navigator.clipboard.writeText(texte); b.innerHTML = FAIT; b.classList.add('ok'); } catch { b.title = 'Select the text to copy it'; }
  setTimeout(() => { b.innerHTML = COPIE; b.classList.remove('ok'); }, 1500);
};
document.querySelectorAll('[data-copie]').forEach((b) => { b.innerHTML = COPIE; b.addEventListener('click', () => copier(b, b.dataset.copie)); });

await document.fonts.ready;
// les 230 familles (nom, auteur, « hashfont » dessiné) : chargées une fois pour le haut, le mur et la fin
let POLICES = null;
const chargerPolices = () => (POLICES ||= fetch('app/accueil-polices.json').then((r) => r.json()));
const carreau = lire(await (await fetch('fonts/carreau.txt')).text());

/* ---------- Le mot (retour 27) : le logo s'écrit en « # » puis se remplit, puis passe d'une police de la bibliothèque à l'autre ---------- */
{
  const cv = $('mot'), leg = $('motLegende');
  const boite = () => { const w = Math.min(1040, innerWidth - 40); return [w, Math.round(Math.min(176, w * 0.17))]; };
  const m = morphe(cv, { boite, pale: '#c9cac4', bas: (h) => h * 2.8 });
  const LOGO = { s: 'px437-compaq-port3', n: 'Px437 Compaq Port3', a: 'VileR', h: 16, m: MARQUE.join('|') };
  let P = [LOGO], j = 0, vu = true, prochain = 0;
  const dire = (p) => { leg.innerHTML = p === LOGO ? '&nbsp;' : `<a href="app/#font/${esc(p.s)}">${esc(p.n)}</a><span>${esc(p.a)}, ${p.h} px</span>`; };
  function suivante() {
    j++; const p = j % 5 === 0 ? LOGO : P[1 + ((j - 1 - Math.floor(j / 5)) % (P.length - 1))];
    m.poser(p.m.split('|')); dire(p); prochain = performance.now() + 3400;
  }
  m.poser(MARQUE, { src: true }); dire(LOGO); prochain = performance.now() + 3600;
  // la toile déborde sous le mot (les cases qui tombent) sans capter les clics : seul le mot lui-même répond
  cv.parentNode.addEventListener('click', (e) => { const r = cv.getBoundingClientRect(); if (e.target === cv.parentNode && e.clientY < r.top + boite()[1] && P.length > 1) suivante(); });
  addEventListener('resize', () => m.redimensionner());
  new IntersectionObserver(([e]) => { vu = e.isIntersecting; }).observe(cv);
  if (!calme) chargerPolices().then((T) => {
    // des polices latines qui se lisent en grand : de 7 à 24 pixels, pas plus de six fois plus larges que hautes
    const ok = T.filter((p) => p.m && p.s !== LOGO.s && p.h >= 7 && p.h <= 24).filter((p) => { const r = p.m.split('|'); return r[0].length / r.length < 6.5; });
    P = [LOGO, ...ok.sort(() => Math.random() - 0.5)];
    setInterval(() => { if (vu && !document.hidden && performance.now() > prochain) suivante(); }, 400);
  });
}

// vrai quand la mise en avant au défilement est active et que la carte de cet élément est en retrait
const eteint = (el) => document.documentElement.classList.contains('lumiere') && !!el.closest('.partie .bloc:not(.lu)');

/* ---------- Les vidéos : chargées près de l'écran, lues seulement à l'écran, avec une pause ---------- */
const PAUSE = '<svg viewBox="0 0 14 14" fill="currentColor"><rect x="2" y="1" width="3.5" height="12" rx="1"/><rect x="8.5" y="1" width="3.5" height="12" rx="1"/></svg>';
const LIRE = '<svg viewBox="0 0 14 14" fill="currentColor"><path d="M3 1.5v11l9.5-5.5z"/></svg>';
function boutonPause(v, parent) {
  const b = document.createElement('button'); b.className = 'pause'; b.type = 'button';
  const maj = () => { b.innerHTML = v.paused ? LIRE : PAUSE; b.setAttribute('aria-label', v.paused ? 'Play the demo' : 'Pause the demo'); };
  b.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); if (v.paused) { delete v.dataset.arret; v.play().catch(() => {}); } else { v.dataset.arret = '1'; v.pause(); } });
  v.addEventListener('play', maj); v.addEventListener('pause', maj); maj();
  parent.append(b);
}
{
  const pres = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting && e.target.dataset.src) {
    // plusieurs vidéos dans data-src (séparées par une espace) : elles s'enchaînent, la dernière revient à la première
    const v = e.target, l = v.dataset.src.split(/\s+/); delete v.dataset.src; pres.unobserve(v);
    v.src = l[0];
    if (l.length > 1) { let i = 0; v.loop = false; v.addEventListener('ended', () => { i = (i + 1) % l.length; v.src = l[i]; v.poster = l[i].replace(/\.mp4$/, '.jpg'); if (!v.dataset.arret) v.play().catch(() => {}); }); }
  } }), { rootMargin: '600px 0px' });
  // une vidéo ne joue que si elle est à l'écran et que sa carte est allumée (retour 32)
  const regler = (v) => { if (v.dataset.arret) return; if (v._vu && !eteint(v)) v.play().catch(() => {}); else v.pause(); };
  const vu = new IntersectionObserver((es) => es.forEach((e) => { e.target._vu = e.isIntersecting; regler(e.target); }), { threshold: 0.4 });
  document.addEventListener('lumiere', () => document.querySelectorAll('.bloc video').forEach(regler));
  document.querySelectorAll('.bloc video').forEach((v) => {
    boutonPause(v, v.closest('.media, .tel'));
    if (calme) v.dataset.arret = '1';
    pres.observe(v); vu.observe(v);
  });
}

/* ---------- La démo à onglets : quatre parties, trois clips chacune (retour 27, point 2) ; le suivant quand un clip finit ---------- */
{
  const F = [
    { nom: 'Editor', l: 'app/', o: 'Open the editor', c: [
      ['dessiner', 'Click a cell to fill it, drag to draw a line. The sample text and the source follow as you go, and each new pixel is outlined in blue.'],
      ['editeur-spleen', 'Type a row of # and . in the formula bar, the way you type a value in a spreadsheet: here four rows give the zero of Spleen a dot in its middle.'],
      ['changements', 'Every pixel you add or remove is marked on the sheet, and the Changes tab shows the rows exactly as git will record them.'] ] },
    { nom: 'Library', l: 'app/#library', o: 'Open the library', c: [
      ['bibliotheque', 'Type a line to see it in all 584 fonts, search one by name, and open it in the editor.'],
      ['trouver-filtres', 'Narrow the list by writing system, style, height or license, and the families that fit stay.'],
      ['police', 'Each font has its page: every size of the family, a box to try your text, the downloads and the license in plain words.'] ] },
    { nom: 'AI agents', l: '#agents', o: 'Work with an agent', c: [
      ['agent', 'hashfont edit opens the file in the browser. When an agent rewrites a row of the file, the sheet and the sample text redraw at once.'],
      ['agent2', 'The same with Cozette: crossed swords for a battle menu, drawn row by row, then checked.'],
      ['agent4', 'A font edited by hand stopped exporting. The agent reads the check, removes the stray pixel and runs it again.'] ] },
    { nom: 'Import and export', l: '#import', o: 'Import, check, export', c: [
      ['importer', 'Drop a BDF on the editor and it becomes a text file you can draw in: here Jacquard 12, all 329 glyphs, opened in one go.'],
      ['controle', 'Checks reads the whole font as you draw. A stray pixel under the T becomes a note at once; click it, remove the pixel, and the font is ready to export again.'],
      ['export-moteurs', 'Export for the engine you use: the lines for LÖVE or Phaser come with the font\'s own file names and sizes.'] ] },
  ];
  const ongl = $('ongl'), film = $('film'), ecran = $('ecran');
  let i = 0, j = 0, vu = false;
  F.forEach((f, k) => {
    const b = document.createElement('button'); b.type = 'button'; b.setAttribute('role', 'tab'); b.id = 'o-' + k;
    b.innerHTML = `${esc(f.nom)}<i></i>`; b.onclick = () => choisir(k, 0, true); ongl.append(b);
  });
  function choisir(k, c = 0, main) {
    i = k; j = c; const f = F[k], [v, t] = f.c[c];
    ongl.querySelectorAll('button').forEach((b, n) => { b.setAttribute('aria-selected', n === k); if (n !== k) b.style.setProperty('--p', 0); });
    film.src = `docs/public/demos/${v}.mp4`; film.poster = `docs/public/demos/${v}.jpg`;
    $('legende').textContent = t; ecran.href = f.l; $('lienFilm').href = f.l; $('lienFilm').textContent = f.o; $('ouvrir').textContent = f.o;
    if (main) delete film.dataset.arret;
    if (vu && !film.dataset.arret) film.play().catch(() => {});
  }
  // la barre de l'onglet avance sur ses trois clips
  film.addEventListener('timeupdate', () => { const b = ongl.children[i]; if (b && film.duration) b.style.setProperty('--p', (j + film.currentTime / film.duration) / F[i].c.length); });
  film.addEventListener('ended', () => (j + 1 < F[i].c.length ? choisir(i, j + 1) : choisir((i + 1) % F.length, 0)));
  boutonPause(film, ecran);
  if (calme) film.dataset.arret = '1';
  new IntersectionObserver((es) => es.forEach((e) => { vu = e.isIntersecting; if (film.dataset.arret) return; if (vu) film.play().catch(() => {}); else film.pause(); }), { threshold: 0.35 }).observe(film);
  choisir(0);
}

/* ---------- Le fichier, commenté ligne à ligne ---------- */
{
  const L = [
    ['c', '// Carreau, the demo font.', 'Comments start with //.'],
    ['m', 'name        Carreau', 'The header: name, author, license, sizes.'],
    ['m', 'author      Tristan Ulrich'],
    ['m', 'license     OFL-1.1'],
    ['m', 'ascent      11', 'Rows above the baseline.'],
    ['m', 'descent     2', 'Rows below it.'],
    ['m', 'x-height    6'],
    ['m', 'spacing     2', 'Empty columns between two letters.'],
    ['', ''],
  ];
  const g = carreau.glyphes.get('a'), rangs = g.rangs.map((r) => carreau.lignes[r].trim());
  L.push(['g', 'a:', 'A glyph: its character and a colon.']);
  rangs.forEach((r, k) => L.push(['r', r, k === 5 ? '# is a pixel, . is not. One row of text, one row of pixels.' : k === 10 ? 'The baseline is under row 11.' : '']));
  L.push(['', ''], ['x', 'é = e + acute', 'Accents are composed: the mark is drawn once.'], ['x', 'É = E + acute up 2', 'Raised two rows for capitals.'], ['', ''], ['x', 'kern T o -1', 'Kerning: o one pixel closer after T.']);
  if ($('code')) $('code').innerHTML = L.map(([t, v, n]) => {
    let h = esc(v);
    if (t === 'c') h = `<span class="c">${h}</span>`;
    else if (t === 'm') h = h.replace(/^(\S+)(\s+)(.*)$/, '<span class="k">$1</span>$2<span class="v">$3</span>');
    else if (t === 'g') h = `<span class="g">${h}</span>`;
    else if (t === 'x') h = `<span class="x">${h}</span>`;
    else if (t === 'r') h = [...v].map((c) => (c === '#' ? '<span class="h">#</span>' : '<span class="d">.</span>')).join('');
    return `<span><span>${h || ' '}</span><span class="n">${n ? esc(n) : ''}</span></span>`;
  }).join('');
}

/* ---------- Le b fautif de la carte des contrôles : une rangée trop courte ---------- */
{
  const b = ['......', '##....', '##....', '#####.', '##..##', '##..##', '##..#', '##..##', '#####.'];
  const m = $('miniB');
  if (m) { m.style.gridTemplateColumns = 'repeat(6, 20px)'; m.innerHTML = b.map((r, y) => [...r.padEnd(6, 'x')].map((c) => `<span class="${c === '#' ? 'p' : c === 'x' ? 'x' : y === 6 ? 'fx' : ''}"></span>`).join('')).join(''); }
  // retour 29 : les petites lettres de la carte Checks, dessinées depuis data-r (x = le pixel qui manque)
  document.querySelectorAll('.verif-l .mini[data-r]').forEach((d) => { const R = d.dataset.r.split('|'); d.style.gridTemplateColumns = `repeat(${R[0].length}, 7px)`; d.innerHTML = R.map((r) => [...r].map((c) => `<span class="${c === '#' ? 'p' : c === 'x' ? 'x' : ''}"></span>`).join('')).join(''); });
}

/* ---------- Écritures : un vrai mot par écriture, dessiné par trois polices de la bibliothèque tour à tour ---------- */
{
  const box = $('ecritures');
  new IntersectionObserver(async (es, ob) => {
    if (!es.some((e) => e.isIntersecting)) return; ob.disconnect();
    const E = (await fetch('app/accueil-ecritures.json').then((r) => r.json())).sort((a, b) => b.total - a.total);
    // retour 33 : l'idée 4 de la planche retour-32 ; le nom de l'écriture en grand devant, son mot dessiné en très
    // grand derrière, pâle, qui part du bord où l'écriture commence et sort de la carte
    const DROITE = ['Hebrew', 'Arabic'];
    const dessiner = (cv, rangs, haut, larg) => {
      // le mot tient presque dans la carte : il ne déborde que de quelques pixels
      const R = rangs.split('|'), H = R.length, W = R[0].length, k = Math.max(2, Math.min(Math.floor(haut / H), Math.floor(larg / W)));
      const x = toile(cv, W * k, H * k); x.fillStyle = ENCRE;
      R.forEach((r, y) => { for (let i = 0; i < W; i++) if (r[i] === '#') x.fillRect(i * k, y * k, k, k); });
    };
    box.innerHTML = E.map((e, n) => `<div class="ecr${DROITE.includes(e.nom) ? ' rtl' : ''}" data-n="${n}"><canvas aria-hidden="true"></canvas><b>${esc(e.nom)}</b><span>${e.total} fonts</span></div>`).join('');
    const tuiles = [...box.children], tour = E.map(() => 0);
    const poser1 = (n) => { const e = E[n], t = tuiles[n], f = e.ex[tour[n]]; dessiner(t.querySelector('canvas'), f.r, innerWidth < 700 ? 60 : 104, t.clientWidth * 1.08); t.title = `${e.mot === e.sens ? e.mot : e.mot + ', ' + e.sens}. Set in ${f.n}`; };
    E.forEach((_, n) => poser1(n));
    if (calme) return;
    let vu = false, n = 0;
    new IntersectionObserver(([e]) => { vu = e.isIntersecting; }).observe(box);
    // une tuile change de police toutes les 1,2 seconde, en balayant la grille
    setInterval(() => {
      if (!vu || document.hidden || eteint(box)) return;
      const k = n++ % E.length, e = E[k]; if (e.ex.length < 2) return;
      const cv = tuiles[k].querySelector('canvas'); cv.style.opacity = 0;
      setTimeout(() => { tour[k] = (tour[k] + 1) % e.ex.length; poser1(k); cv.style.opacity = ''; }, 250);
    }, 1200);
  }, { rootMargin: '400px 0px' }).observe(box);
}

/* ---------- Export (retour 34) : une phrase qui choisit la destination, ses vraies lignes à coller (relues dans
   l'éditeur par outils/accueil-export.cjs, sur la police d'exemple renommée myfont) et, en bleu, ce qui vient de la police ---------- */
{
  const DEST = [['a website', 'Web'], ['Godot'], ['Phaser'], ['LÖVE'], ['libGDX'], ['Minecraft'], ['Playdate'], ['Arduino'], ['U8g2'], ['ESPHome'], ['LVGL'], ['a TI-84', 'TI-84']];
  new IntersectionObserver(async (es, ob) => {
    if (!es.some((e) => e.isIntersecting)) return; ob.disconnect();
    const D = await fetch('app/accueil-export.json').then((r) => r.json());
    const code = (nom) => (D.usage.find((u) => u.nom === nom)?.code || '').replace(/carreau/gi, 'myfont');
    // le nom, les fichiers et la hauteur de la police : ce que l'export remplit pour toi
    const bleu = (t) => esc(t).replace(/\bmyfont[\w.\-]*|\b(?:13|26|39)\b/g, (m) => `<mark>${m}</mark>`);
    const q = $('exQ'), pre = $('exCode'), bt = $('exCopier');
    q.innerHTML = 'Use your font in ' + DEST.map(([t], k) => `<button type="button" role="tab" data-k="${k}">${esc(t)}</button>${k === DEST.length - 2 ? ' or ' : k < DEST.length - 1 ? ', ' : '.'}`).join('');
    const choisir = (k) => { q.querySelectorAll('button').forEach((b) => b.setAttribute('aria-selected', +b.dataset.k === k)); pre.innerHTML = bleu(code(DEST[k][1] || DEST[k][0])); };
    q.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) choisir(+b.dataset.k); });
    bt.onclick = async () => { try { await navigator.clipboard.writeText(pre.textContent); bt.querySelector('span').textContent = 'Copied'; setTimeout(() => { bt.querySelector('span').textContent = 'Copy'; }, 1400); } catch {} };
    choisir(1);
  }, { rootMargin: '600px 0px' }).observe($('export'));
}

/* ---------- Le banc d'essai : les lignes entrent l'une après l'autre quand il arrive à l'écran ---------- */
{
  const t = $('banc');
  if (t) new IntersectionObserver(([e], ob) => { if (e.isIntersecting) { t.classList.add('vu'); ob.disconnect(); } }, { threshold: 0.25 }).observe(t);
  if (t && calme) t.classList.add('vu');
}

/* ---------- Le mur : les 230 familles, chaque nom dans sa police, en lignes qui défilent lentement ---------- */
{
  const mur = $('mur');
  const FILTRES = [['all', 'All', () => true], ['small', 'Small screens'], ['code', 'Code and terminals'], ['retro', 'Old computers', (p) => p.t.includes('retro')],
    ['bold', 'Bold'], ['tiny', '8 px and under', (p) => p.hs[0] <= 8], ['grand', '16 px and up', (p) => p.hs[p.hs.length - 1] >= 16], ['styles', 'Several styles', (p) => p.v > 1],
    ['europe', 'Cyrillic and Greek'], ['ja', 'Japanese'], ['zh', 'Chinese'], ['ko', 'Korean'], ['libre', 'No credit needed']];
  const garde = (f) => f[2] || ((p) => p.t.includes(f[0]));
  const fiche = document.createElement('div'); fiche.className = 'fiche'; fiche.setAttribute('aria-hidden', 'true'); document.body.append(fiche);
  new IntersectionObserver(async (es, ob) => {
    if (!es.some((e) => e.isIntersecting)) return; ob.disconnect();
    const P = await chargerPolices();
    $('filtres').innerHTML = FILTRES.map((f) => `<button type="button" data-f="${f[0]}" aria-pressed="${f[0] === 'all'}">${f[1]}<span>${P.filter(garde(f)).length}</span></button>`).join('');
    // toutes les familles, mélangées, réparties sur les lignes ; chaque ligne est posée deux fois pour boucler sans couture
    const tel = innerWidth < 700, nLignes = tel ? 7 : 9, cible = tel ? 18 : 24;
    const melange = P.map((p) => [Math.random(), p]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
    const toile1 = (p) => {
      const R = p.r.split('|'), H = R.length, W = R[0].length, k = Math.max(1, Math.round(cible / H));
      const cv = document.createElement('canvas'), x = toile(cv, W * k, H * k); x.fillStyle = '#f1f1ec';
      R.forEach((r, y) => { for (let i = 0; i < W; i++) if (r[i] === '#') x.fillRect(i * k, y * k, k, k); });
      return cv;
    };
    for (let l = 0; l < nLignes; l++) {
      const liste = melange.filter((_, k) => k % nLignes === l), ligne = document.createElement('div');
      ligne.className = 'ligne-mur';
      // lent, et jamais deux lignes à la même vitesse : de 70 à 110 secondes pour une demi-ligne
      ligne.style.setProperty('--duree', (tel ? 55 : 80) + ((l * 37) % 41) + 's');
      ligne.style.setProperty('--sens', l % 2 ? 'reverse' : 'normal');
      for (const tour of [0, 1]) for (const p of liste) {
        const a = document.createElement('a'); a.href = 'app/#font/' + p.s; a.dataset.s = p.s;
        if (tour) { a.tabIndex = -1; a.setAttribute('aria-hidden', 'true'); } else a.setAttribute('aria-label', `${p.n}, by ${p.a}`);
        a.append(toile1(p)); ligne.append(a);
      }
      mur.append(ligne);
    }
    const parSlug = Object.fromEntries(P.map((p) => [p.s, p]));
    // retour 35 : sous la souris, les lignes ralentissent jusqu'à l'arrêt en 0,4 s au lieu de s'arrêter net, et repartent de même ;
    // le calcul ne tourne que pendant ce freinage
    let murV = 1, murC = 1, murF = 0;
    const murFreiner = (v) => {
      murC = v; if (murF) return;
      let t0 = performance.now(), v0 = murV;
      const pas = (t) => {
        const k = Math.min(1, (t - t0) / 400), e = k * (2 - k);
        murV = v0 + (murC - v0) * e;
        mur.querySelectorAll('.ligne-mur').forEach((l) => l.getAnimations().forEach((a) => { a.playbackRate = murV; }));
        if (k < 1 && murC === v) murF = requestAnimationFrame(pas);
        else { murF = 0; if (murC !== v) murFreiner(murC); }
      };
      murF = requestAnimationFrame(pas);
    };
    // sous la souris ou le doigt, tout s'arrête et la fiche de la police s'affiche
    mur.addEventListener('pointerover', (e) => {
      const a = e.target.closest('a'); if (!a) return; const p = parSlug[a.dataset.s];
      murFreiner(0);
      const tailles = p.hs.length > 1 ? `${p.hs[0]} to ${p.hs[p.hs.length - 1]} px, ${p.v} styles` : `${p.hs[0]} px`;
      fiche.innerHTML = `<b>${esc(p.n)}</b><span>by ${esc(p.a)}</span><span>${tailles} · ${p.g.toLocaleString('en')} glyphs · ${esc(p.l)}</span>`;
      fiche.style.opacity = 1;
    });
    mur.addEventListener('pointermove', (e) => { const w = fiche.offsetWidth; fiche.style.left = Math.min(innerWidth - w - 10, e.clientX + 14) + 'px'; fiche.style.top = (e.clientY + 18) + 'px'; });
    mur.addEventListener('pointerleave', () => { murFreiner(1); fiche.style.opacity = 0; });
    mur.addEventListener('pointerout', (e) => { if (!e.relatedTarget?.closest?.('#mur a')) fiche.style.opacity = 0; });
    // hors de l'écran, les lignes s'arrêtent aussi
    let murVu = false; const murRegler = () => mur.classList.toggle('hors', !murVu || eteint(mur));
    new IntersectionObserver(([e]) => { murVu = e.isIntersecting; murRegler(); }).observe(mur);
    document.addEventListener('lumiere', murRegler);
    $('filtres').addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return; const f = FILTRES.find((x) => x[0] === b.dataset.f), ok = garde(f);
      $('filtres').querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', x === b));
      mur.querySelectorAll('a').forEach((a) => a.classList.toggle('loin', !ok(parSlug[a.dataset.s])));
    });
    $('auHasard').addEventListener('click', (e) => { e.preventDefault(); location.href = 'app/#font/' + P[Math.floor(Math.random() * P.length)].s; });
  }, { rootMargin: '700px 0px' }).observe(mur);
}

/* ---------- La fin : le bas de page commun à tout hashfont (app/pied.js) ---------- */
{ const f = $('pied'); f.innerHTML = htmlPied('', f.dataset.version); animerPied(f, { polices: chargerPolices() }); }

/* ---------- Le tableau : « hashfont » en pixels, en bleu, en tête de sa colonne (retour 28, point 7) ---------- */
{
  const cv = $('bancLogo');
  if (cv) {
    const px = 2, d = Math.ceil(devicePixelRatio || 1), W = MARQUE[0].length, H = MARQUE.length;
    cv.width = W * px * d; cv.height = H * px * d; cv.style.width = W * px + 'px'; cv.style.height = H * px + 'px';
    const k = cv.getContext('2d'); k.scale(d, d); k.fillStyle = '#1f5bff';
    MARQUE.forEach((r, y) => [...r].forEach((c, x) => { if (c === '#') k.fillRect(x * px, y * px, px, px); }));
  }
}

/* ---------- Le tableau de comparaison : sur téléphone, chaque réponse porte le nom de l'outil ---------- */
{
  const t = document.querySelector('.tab table');
  if (t) { const noms = [...t.rows[0].cells].map((c) => c.textContent); [...t.rows].slice(1).forEach((r) => [...r.cells].forEach((c, k) => { if (k) c.dataset.l = noms[k]; })); }
}

/* ---------- Le logo de la barre : caché tant que le grand mot du haut se voit ; ensuite, le même logo vivant
   que dans l'éditeur et la bibliothèque, qui change seul de police (retour 28, point 26) ---------- */
{
  const cv = $('logoMot');
  if (cv) {
    let montre = false;
    const logo = logoVivant(cv, { boite: () => [innerWidth < 600 ? 95 : 120, innerWidth < 600 ? 17 : 21], base: 'app/', actif: () => montre });
    cv.classList.add('cache');
    new IntersectionObserver(([e]) => {
      const voir = !e.isIntersecting;
      if (voir === montre) return; montre = voir;
      cv.classList.toggle('cache', !voir); if (voir) logo.origine(true);
    }, { rootMargin: '-72px 0px 0px 0px' }).observe($('mot'));
  }
}


/* ---------- Liens de la barre vers une partie : la page grandit pendant le défilement (vidéos, listes chargées en route),
   donc on recale sur la partie tant qu'elle n'est pas en haut (retour 27, liens Command line et Questions) ---------- */
{
  const allerVers = (cible, essais = 4) => {
    const fin = () => {
      const d = cible.getBoundingClientRect().top;
      if (Math.abs(d) > 4 && essais-- > 0) { cible.scrollIntoView({ behavior: 'instant' }); setTimeout(fin, 350); }
    };
    if ('onscrollend' in window && !calme) { addEventListener('scrollend', () => setTimeout(fin, 120), { once: true }); cible.scrollIntoView({ behavior: 'smooth' }); }
    else { cible.scrollIntoView({ behavior: 'instant' }); setTimeout(fin, 350); }
  };
  document.querySelectorAll('.liens a[href^="#"]').forEach((a) => a.addEventListener('click', (e) => {
    const cible = document.querySelector(a.getAttribute('href')); if (!cible) return;
    e.preventDefault(); history.replaceState(null, '', a.hash); allerVers(cible);
  }));
}

/* ---------- Le skill : le bouton Copy copie le fichier entier, tel qu'il est dans la carte ---------- */
{
  const b = document.querySelector('.skill-copier'), pre = document.querySelector('.doc-defile');
  if (b && pre) b.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(pre.textContent + '\n'); b.textContent = 'Copied'; } catch { b.textContent = 'Select and copy'; }
    setTimeout(() => { b.textContent = 'Copy'; }, 1600);
  });
}

/* ---------- Mise en avant au défilement (retour 39) : une seule carte pleine à la fois, chacune a son moment.
   Une rangée de cartes côte à côte devient une scène : elle s'arrête à l'écran (position sticky, gérée par le
   navigateur, sans calcul pendant le défilement) le temps que chaque carte s'allume à son tour, puis repart.
   Une scène plus haute que l'écran (le téléphone à côté de Checks et des leçons) s'arrête deux fois : en haut, puis
   quand son bas est visible. Chaque carte reçoit une plage de défilement fixe, calculée à la mise en page : la
   carte allumée ne dépend que de la position, donc rien ne saute, et remonter refait le même chemin à l'envers.
   Rien ne tourne au repos. ?lumiere=non la coupe. ---------- */
{
  if (new URLSearchParams(location.search).get('lumiere') !== 'non' && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    document.documentElement.classList.add('lumiere');
    // les scènes : les enfants d'une grille posés sur la même ligne sont rangés dans piste > cadre > scène (sous-grilles)
    const scenes = [];
    document.querySelectorAll('.partie > .grille').forEach((g) => {
      const L = [...g.children].map((e) => [e, e.getBoundingClientRect()]).filter(([, r]) => r.height);
      for (let i = 0; i < L.length;) {
        let j = i + 1; while (j < L.length && Math.abs(L[j][1].top - L[i][1].top) < 8) j++;
        const ligne = L.slice(i, j).map(([e]) => e); i = j;
        if (ligne.length < 2) continue;
        const piste = document.createElement('div'), cadre = document.createElement('div'), scene = document.createElement('div');
        piste.className = 'piste'; cadre.className = 'piste-cadre'; scene.className = 'piste-scene';
        ligne[0].before(piste); piste.append(cadre); cadre.append(scene); scene.append(...ligne);
        scenes.push({ piste, cadre, scene });
      }
    });
    let plages = [], allumee = null, attente = 0;
    const allumer = (c) => { if (c !== allumee) { allumee?.classList.remove('lu'); c?.classList.add('lu'); allumee = c; document.dispatchEvent(new Event('lumiere')); } };
    const haut = (e) => e.getBoundingClientRect().top + scrollY;
    const lecture = (c) => [...c.querySelectorAll('.bloc')].length ? [...c.querySelectorAll('.bloc')] : [c];
    // la mise en page : hauteur des scènes, points d'arrêt, et la plage de chaque carte (position de défilement où elle s'allume)
    const regler = (s, a, b, c, d) => { const st = [s.scene.style, s.cadre.style, s.cadre.style, s.piste.style], k = ['top', 'top', 'height', 'height'];
      [a, b, c, d].forEach((v, i) => { if (st[i][k[i]] !== v) st[i][k[i]] = v; }); };
    const mesurer = () => {
      const h = innerHeight, barre = document.getElementById('barre')?.offsetHeight || 0, pas = Math.round(h * 0.4), lu = h * 0.5;
      const debuts = [];
      const dansScene = new Set();
      for (const s of scenes) {
        const enfants = [...s.scene.children], r = enfants.map((e) => e.getBoundingClientRect());
        // en colonne (téléphone, fenêtre étroite) : pas de scène, chaque carte suit la lecture
        // (on ne remet jamais les hauteurs à zéro pour mesurer : le navigateur recalerait la page ; la scène garde sa hauteur propre)
        if (!r.some((a, i) => r.some((b, k) => k !== i && a.left !== b.left && a.top < b.bottom && b.top < a.bottom))) { regler(s, '', '', '', ''); continue; }
        const cartes = enfants.flatMap(lecture).sort((a, b) => { const ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect(); return ra.top - rb.top || ra.left - rb.left; });
        cartes.forEach((c) => dansScene.add(c));
        const G = s.scene.offsetHeight, n = cartes.length, libre = h - barre;
        let haut0, E1, E2 = 0, R = 0;
        if (G <= libre - 48) { haut0 = barre + Math.round((libre - G) / 2); E1 = n * pas; }
        else {
          haut0 = barre + 16; R = Math.max(0, haut0 - (h - G - 24));
          E1 = E2 = Math.max(pas, Math.ceil((n * pas - R) / 2));
        }
        regler(s, haut0 + 'px', E2 ? (h - G - 24 - E1) + 'px' : '', (G + E1) + 'px', (G + E1 + E2) + 'px');
        const depart = haut(s.piste) - haut0, D = E1 + R + E2;
        cartes.forEach((c, i) => debuts.push([i ? depart + (i * D) / n : haut(s.piste) - lu, c, haut(s.piste) + i / 100]));
      }
      document.querySelectorAll('.partie .bloc').forEach((c) => { if (!dansScene.has(c) && c.getBoundingClientRect().height) debuts.push([haut(c) - lu, c, haut(c)]); });
      // dans l'ordre de la page, une carte ne s'allume jamais avant celle qui la précède (le bas d'une scène déborde sur la suite)
      debuts.sort((a, b) => a[2] - b[2]).forEach((d, i, L) => { if (i) d[0] = Math.max(d[0], L[i - 1][0] + 1); });
      plages = window.__plages = debuts;
      choisir();
    };
    const choisir = () => {
      attente = 0; if (!plages.length) return;
      const y = scrollY; let c = plages[0][1];
      for (const [d, k] of plages) { if (d <= y) c = k; else break; }
      allumer(c);
    };
    addEventListener('scroll', () => { attente ||= requestAnimationFrame(choisir); }, { passive: true });
    // la mise en page change (fenêtre, polices, images, vidéos) : on recalcule, une fois par image au plus
    let refaire = 0; const plus_tard = () => { cancelAnimationFrame(refaire); refaire = requestAnimationFrame(mesurer); };
    addEventListener('resize', plus_tard);
    new ResizeObserver(plus_tard).observe(document.querySelector('main'));
    mesurer();
  }
}
