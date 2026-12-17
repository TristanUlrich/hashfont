// Le mot qui change de police (retour 27) : un seul moteur pour le haut de l'accueil, la fin de page et le logo de l'outil.
// D'une police à l'autre, chaque pixel qui a un voisin dans l'ancienne forme glisse et change de taille (encre),
// ceux qui n'existent plus tombent en orange, ceux qui naissent entrent en bleu avec un petit ressort.
// L'onde va de gauche à droite. Rien ne tourne entre deux changements.
const doux = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : 1 - Math.pow(1 - t, 3));
const ressort = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : 1 + 2.4 * Math.pow(t - 1, 3) + 1.4 * Math.pow(t - 1, 2));
// un ressort plus doux pour les cases qui glissent : elles dépassent à peine leur place puis s'y posent
const ressortDoux = (t) => 1 + 1.6 * Math.pow(t - 1, 3) + 0.6 * Math.pow(t - 1, 2);
const calme = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// cv : la toile ; encre : une couleur ou une fonction qui la donne (thème clair ou sombre) ; boite() : [largeur, hauteur] disponibles en pixels CSS ; R : rangées de « # » et « . »
// bas : place sous le mot (pixels CSS, la toile déborde vers le bas sans rien pousser) où les cases orange tombent jusqu'à s'éteindre
export function morphe(cv, { boite, encre = '#17181c', ajout = '#1f5bff', retrait = '#ff6a13', pale = '#c3c4ca', duree = 480, onde = 620, entier = true, bas = 0 } = {}) {
  let W = 0, H = 0, B = 0, k = null, cases = [], items = [], anim = 0, R = null, alaFin = null;
  function taille() {
    const [w, h] = boite(), d = Math.ceil(devicePixelRatio || 1);
    W = Math.round(w); H = Math.round(h); B = Math.round(typeof bas === 'function' ? bas(H) : bas);
    cv.width = W * d; cv.height = (H + B) * d; cv.style.width = W + 'px'; cv.style.height = H + B + 'px'; cv.style.marginBottom = B ? -B + 'px' : '';
    k = cv.getContext('2d'); k.setTransform(d, 0, 0, d, 0, 0); dpr = d;
  }
  // les cases d'une forme, posées au centre de la boîte, chacune à la plus grande taille qui tient
  function placer(R) {
    const h = R.length, w = R[0].length;
    let s = Math.min(W / w, H / h); if (entier && s >= 2) s = Math.floor(s);
    const ox = Math.round((W - w * s) / 2), oy = Math.round((H - h * s) / 2), out = [];
    R.forEach((r, y) => [...r].forEach((c, x) => { if (c === '#') out.push({ x: ox + x * s, y: oy + y * s, s }); }));
    return out;
  }
  const centre = (c) => [c.x + c.s / 2, c.y + c.s / 2];
  // un carré calé sur les pixels de l'écran : pas de fil clair entre deux cases voisines
  let dpr = 1;
  const carre = (x, y, s) => { const a = Math.round(x * dpr) / dpr, b = Math.round(y * dpr) / dpr; k.fillRect(a, b, Math.round((x + s) * dpr) / dpr - a, Math.round((y + s) * dpr) / dpr - b); };
  // les couleurs se mélangent (bleu qui devient encre) : on lit « #rrggbb » ou « rgb(r, g, b) »
  const rgb = (c) => { if (c[0] === '#') { const n = parseInt(c.length === 4 ? c.replace(/\w/g, (h) => h + h).slice(1) : c.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; } return (c.match(/\d+(\.\d+)?/g) || [0, 0, 0]).slice(0, 3).map(Number); };
  const melange = (a, b, u) => { const A = rgb(a), B = rgb(b); return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * u)).join(',')})`; };
  // durée de la chute, en multiples de duree : plus longue quand il y a de la place pour tomber
  const FIN = bas ? 2.6 : 1.6;
  function peindre(t) {
    k.clearRect(0, 0, W, H + B);
    const encreF = typeof encre === 'function' ? encre() : encre;
    let fini = true;
    // d'abord celles qui partent (sous les autres), puis celles qui glissent, puis celles qui naissent
    for (const passe of [0, 1, 2]) for (const it of items) {
      const { a, b } = it, genre = a && b ? 1 : a ? 0 : 2; if (genre !== passe) continue;
      const r = (t - it.d) / duree; if (r < (genre === 0 ? FIN : 1)) fini = false;
      if (genre === 1) {                  // elle glisse d'une place à l'autre, avec un petit ressort et un soulèvement à mi-course
        const u = r <= 0 ? 0 : r >= 1 ? 1 : ressortDoux(r), bouge = a.x !== b.x || a.y !== b.y || a.s !== b.s;
        const leve = bouge && r > 0 && r < 1 ? Math.sin(Math.PI * Math.min(1, r * 1.2)) * 0.18 : 0;
        const s = (a.s + (b.s - a.s) * u) * (1 + leve), x = a.x + (b.x - a.x) * u + (a.s + (b.s - a.s) * u - s) / 2, y = a.y + (b.y - a.y) * u + (a.s + (b.s - a.s) * u - s) / 2 - leve * b.s * 0.6;
        k.fillStyle = encreF; carre(x, y, s);
      } else if (genre === 0) {           // elle part : passe à l'orange, tombe avec la pesanteur en dérivant, et s'éteint
        if (r >= FIN) continue;
        // retour 39 : avec de la place dessous, elles tombent sur la page (pesanteur à l'échelle du mot, pas de la case) et s'éteignent doucement
        const v = Math.max(0, r), chute = B ? v * v * H * 0.4 : v * v * a.s * 5.5, s = a.s * (1 - 0.35 * Math.min(1, v));
        k.globalAlpha = v < 0.15 ? 1 : Math.max(0, 1 - (v - 0.15) / (FIN - 0.3));
        k.fillStyle = v <= 0 ? encreF : v < 0.12 ? melange(encreF, retrait, v / 0.12) : retrait;
        carre(a.x + (a.s - s) / 2 + it.dx * v * a.s, a.y + (a.s - s) / 2 + chute, s); k.globalAlpha = 1;
      } else {                            // elle naît : bleue, en ressort, puis se fond dans l'encre
        const [cx, cy] = centre(b);
        if (r <= 0) { if (it.src && b.s >= 7) { k.fillStyle = pale; k.font = `500 ${Math.round(b.s * 1.2)}px Ronzino, sans-serif`; k.textAlign = 'center'; k.textBaseline = 'middle'; k.fillText('#', cx, cy + b.s * 0.05); } continue; }
        const u = ressort(Math.min(1, r * 1.25)), s = b.s * Math.max(0, u);
        k.fillStyle = r < 0.55 ? ajout : melange(ajout, encreF, Math.min(1, (r - 0.55) / 0.45));
        carre(cx - s / 2, cy - s / 2, s);
      }
    }
    return fini;
  }
  function figer() { items = cases.map((b) => ({ a: b, b, d: -1e9 })); peindre(0); }
  // pose une nouvelle forme ; src : la première fois, les cases à venir s'écrivent en « # » pâles
  function poser(nR, { instant = false, src = false } = {}) {
    R = nR; if (!k) taille();
    const neuves = placer(R), anciennes = cases;
    cancelAnimationFrame(anim);
    if (instant || calme()) { cases = neuves; figer(); alaFin && alaFin(); return; }
    // association globale : toutes les paires proches (jusqu'à deux cases et demie), de la plus courte à la plus longue ;
    // ainsi le plus de cases possible glissent au lieu de partir en orange et de renaître en bleu
    const T = 24, seau = new Map(), cle = (x, y) => Math.floor(x / T) * 10007 + Math.floor(y / T);
    anciennes.forEach((c, i) => { const [x, y] = centre(c), q = cle(x, y); (seau.get(q) || seau.set(q, []).get(q)).push(i); });
    const paires = [];
    neuves.forEach((b, j) => {
      const [x, y] = centre(b), rayon = Math.ceil((2.5 * Math.max(b.s, anciennes[0]?.s || b.s)) / T);
      for (let dx = -rayon; dx <= rayon; dx++) for (let dy = -rayon; dy <= rayon; dy++) for (const i of seau.get(cle(x + dx * T, y + dy * T)) || []) {
        const [ax, ay] = centre(anciennes[i]), dd = Math.hypot(ax - x, ay - y) / Math.max(anciennes[i].s, b.s);
        if (dd <= 2.5) paires.push([dd, i, j]);
      }
    });
    paires.sort((p, q) => p[0] - q[0]);
    const prise = new Uint8Array(anciennes.length), lien = new Int32Array(neuves.length).fill(-1);
    for (const [, i, j] of paires) if (!prise[i] && lien[j] < 0) { prise[i] = 1; lien[j] = i; }
    // l'onde : de gauche à droite, un peu en diagonale, avec un léger désordre
    const quand = (x, y) => (x / W) * onde + (y / H) * onde * 0.18 + Math.random() * 110;
    items = neuves.map((b, j) => { const [x, y] = centre(b), d = quand(x, y); return lien[j] >= 0 ? { a: anciennes[lien[j]], b, d: d * 0.9 } : { a: null, b, d: d + 120, src }; });
    anciennes.forEach((a, i) => { if (!prise[i]) { const [x, y] = centre(a); items.push({ a, b: null, d: quand(x, y) * 0.75, dx: (Math.random() - 0.5) * 1.6 }); } });
    cases = neuves;
    let t0 = 0;
    const pas = (t) => { if (!t0) t0 = t; if (peindre(t - t0)) { figer(); alaFin && alaFin(); } else anim = requestAnimationFrame(pas); };
    anim = requestAnimationFrame(pas);
  }
  return {
    poser,
    redimensionner() { if (!R) return; taille(); cases = placer(R); figer(); },
    set fini(f) { alaFin = f; },
  };
}
