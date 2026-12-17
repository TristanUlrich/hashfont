// Le logo de hashfont : le mot « hashfont » dessiné en Px437 Compaq Port3 (bibliothèque, VileR, CC BY-SA 4.0),
// 63 pixels sur 11. Retour 26 de Tristan : c'est le logo final, partout, animé.
// Une seule toile par logo ; l'animation ne tourne que pendant un mouvement (entrée, survol, éclat de temps en temps),
// jamais quand l'onglet est caché, jamais si le système demande moins de mouvement.
export const MARQUE = [
  '###.....................###.......###......................#...',
  '.##......................##......##.##....................##...',
  '.##......................##......##..#....................##...',
  '.##......................##......##.......................##...',
  '.#####...####....#####...#####...##......#####..##.###..######.',
  '.##..##.....##..##...##..##..##.####....##...##..##..##...##...',
  '.##..##..#####..##.......##..##..##.....##...##..##..##...##...',
  '.##..##.##..##...#####...##..##..##.....##...##..##..##...##...',
  '.##..##.##..##.......##..##..##..##.....##...##..##..##...##...',
  '.##..##.##..##..##...##..##..##..##.....##...##..##..##...##.##',
  '###..##..###.##..#####..###..##.####.....#####...##..##....###.',
];
const W = MARQUE[0].length, H = MARQUE.length;
const calme = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const doux = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : 1 - Math.pow(1 - t, 3));
const ressort = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : 1 + 2.2 * Math.pow(t - 1, 3) + 1.2 * Math.pow(t - 1, 2));

// Pose un logo animable dans une toile. px : taille d'un pixel du logo en pixels CSS.
export function marque(cv, { px = 2, couleur = () => getComputedStyle(cv).color, accent = '#1f5bff', visible = true } = {}) {
  const r = devicePixelRatio || 1, cases = [];
  cv.width = Math.round(W * px * r); cv.height = Math.round(H * px * r);
  cv.style.width = W * px + 'px'; cv.style.height = H * px + 'px';
  const x = cv.getContext('2d'); x.setTransform(r, 0, 0, r, 0, 0);
  for (let y = 0; y < H; y++) for (let i = 0; i < W; i++) if (MARQUE[y][i] === '#') cases.push({ i, y, v: visible ? 1 : 0, b: 0, de: 0, a: visible ? 1 : 0, t0: 0, dur: 1 });
  let anim = 0, enCours = false;
  function peindre() {
    x.clearRect(0, 0, W * px, H * px);
    const c = couleur();
    for (const q of cases) {
      if (q.v <= 0.01) continue;
      const t = px * Math.min(1.12, q.v);
      x.fillStyle = q.b > 0.5 ? accent : c; x.globalAlpha = Math.min(1, q.v * 1.4);
      x.fillRect(q.i * px + (px - t) / 2, q.y * px + (px - t) / 2, t, t);
    }
    x.globalAlpha = 1;
  }
  function boucle(t) {
    let fini = true;
    for (const q of cases) {
      const u = (t - q.t0) / q.dur;
      if (u < 1) fini = false;
      q.v = q.de + (q.a - q.de) * (q.a > q.de ? ressort(u) : doux(u));
      if (q.eclat) { q.b = u > 0 && u < 1 ? 1 : 0; q.v = q.a; }
    }
    peindre();
    if (!fini) anim = requestAnimationFrame(boucle); else { enCours = false; cases.forEach((q) => { q.eclat = false; q.b = 0; q.v = q.a; }); peindre(); }
  }
  function lancer(regle) {
    if (calme() || document.hidden) { cases.forEach((q) => { regle(q, 0); q.v = q.a; q.b = 0; q.eclat = false; }); peindre(); return; }
    const t = performance.now();
    cases.forEach((q) => { q.de = q.v; regle(q, t); });
    if (!enCours) { enCours = true; anim = requestAnimationFrame(boucle); }
  }
  const api = {
    // les pixels arrivent en vague de gauche à droite, avec un léger désordre
    entrer() { lancer((q, t) => { q.a = 1; q.t0 = t + q.i * 9 + q.y * 6 + Math.random() * 90; q.dur = 420; }); },
    // ils repartent dans l'autre sens, plus vite
    sortir() { lancer((q, t) => { q.a = 0; q.t0 = t + (W - q.i) * 4 + Math.random() * 40; q.dur = 220; }); },
    // une onde qui traverse le mot : chaque colonne se creuse puis revient
    vague() { lancer((q, t) => { q.a = 1; q.de = 0.25; q.t0 = t + q.i * 11; q.dur = 360; }); },
    // un éclat bleu qui balaie le mot, sans changer sa forme
    eclat() { if (enCours) return; lancer((q, t) => { q.a = 1; q.eclat = true; q.t0 = t + q.i * 14 + q.y * 10; q.dur = 260; }); },
    peindre,
  };
  peindre();
  return api;
}

// De temps en temps, un éclat sur les logos visibles : une animation courte, rare, seulement onglet visible.
export function vivre(logos, toutesLes = 9000) {
  if (calme()) return;
  setInterval(() => { if (!document.hidden) logos.forEach((l) => l.visible?.() !== false && l.api.eclat()); }, toutesLes);
}
