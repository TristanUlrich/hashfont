// Le dessin du rideau (retour 38), le même pour le fil à part (rideau-travail.js) et pour la page quand ce fil n'existe pas.
// Il ne connaît que sa toile : des cases noires de 24 px qui se ferment ou s'ouvrent en vague, et le logo au centre.
// Une « scène » dit quoi dessiner ; une fois finie, fin() est appelée et la dernière image reste à l'écran.
const NUIT = '#121317', C = 24, LP = 3;
const doux = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : 1 - Math.pow(1 - t, 3));
export const RET_MAX = 260 + 60 + 110;

export function moteur(cv, marque, image = (f) => requestAnimationFrame(f), annuler = (id) => cancelAnimationFrame(id)) {
  const LW = marque[0].length, LH = marque.length;
  // mesure : images dessinées et plus grand écart entre deux images (ms) de la dernière scène, pour les tests
  const mesure = { images: 0, pire: 0 };
  let k = cv.getContext('2d'), W = 0, H = 0, cols = 0, rows = 0, ret = null, anim = 0;
  function taille(w, h) {
    W = w; H = h; cols = Math.ceil(W / C); rows = Math.ceil(H / C); cv.width = W; cv.height = H; k = cv.getContext('2d');
    // chaque case part avec un retard : la ligne d'abord, un léger biais vers la droite, un peu de désordre
    ret = new Float32Array(cols * rows);
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) ret[y * cols + x] = (y / rows) * 260 + (x / cols) * 60 + Math.random() * 110;
  }
  // v(x, y) : de 0 (case vide) à 1 (case noire pleine) ; logo(x, y) : de 0 à 1 pour un pixel du logo
  function peindre(v, logo) {
    k.clearRect(0, 0, W, H); k.fillStyle = NUIT;
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      const q = v(x, y); if (q <= 0) continue;
      if (q >= 1) { k.fillRect(x * C, y * C, C, C); continue; }
      const s = C * q; k.fillRect(x * C + (C - s) / 2, y * C + (C - s) / 2, s, s);
    }
    if (!logo) return;
    const ox = Math.round((W - LW * LP) / 2), oy = Math.round((H - LH * LP) / 2);
    k.fillStyle = '#f4f4f1';
    for (let y = 0; y < LH; y++) for (let x = 0; x < LW; x++) {
      if (marque[y][x] !== '#') continue;
      const q = logo(x, y); if (q <= 0) continue;
      const s = LP * Math.min(1, q); k.fillRect(ox + x * LP + (LP - s) / 2, oy + y * LP + (LP - s) / 2, s, s);
    }
  }
  // le logo s'écrit de gauche à droite en un peu moins d'une demi-seconde ; il s'efface en pixels, dans le sens de la vague
  const ecrire = (e, x) => doux((e - x * 4) / 110);
  const effacer = (e, x, y) => 1 - doux((e - x * 2 - y * 4) / 130);
  const SCENES = {
    vide: () => [0, () => 0, null],
    plein: () => [0, () => 1, () => 1],
    // première visite : le noir est là, le logo s'y écrit
    ecrire: () => [400, () => 1, (e, x) => ecrire(e, x)],
    // vers une autre page ou sur place : la vague couvre l'écran, puis le logo s'écrit dans le noir
    ferme: (o) => {
      const f = o.rouvrir ? 0.6 : 1, span = o.rouvrir ? 180 : 230, dur = RET_MAX * f + span;
      return [dur + 150, (e, x, y) => doux((e - ret[y * cols + x] * f) / span), (e, x) => ecrire(e - dur + 230, x)];
    },
    ouvre: () => [RET_MAX + 380, (e, x, y) => 1 - doux((e - 90 - ret[y * cols + x]) / 260), effacer],
  };
  function jouer(nom, o = {}, fin = () => {}) {
    annuler(anim);
    const [dur, v, logo] = SCENES[nom](o);
    if (!dur) { peindre(v, logo); fin(); return; }
    let t0 = 0, avant = 0; mesure.images = 0; mesure.pire = 0;
    const pas = (t) => {
      if (!t0) t0 = t;
      if (avant) mesure.pire = Math.max(mesure.pire, Math.round(t - avant)); avant = t; mesure.images++;
      const e = Math.min(dur, t - t0);
      peindre((x, y) => v(e, x, y), logo && ((x, y) => logo(e, x, y)));
      if (e < dur) anim = image(pas); else { if (nom === 'ouvre') peindre(() => 0, null); fin(); }
    };
    anim = image(pas);
  }
  return { taille, jouer, mesure };
}
