/* La feuille, dessinée sur un seul canvas.
 * Pourquoi un canvas : un tableau HTML d'une case par pixel devient lent dès que la
 * police grandit (64 rangées, c'est des milliers d'éléments à recalculer). Ici, on
 * dessine seulement quand quelque chose change, en une image, et le zoom comme le
 * déplacement ne coûtent presque rien, même sur un vieil ordinateur. Rien ne tourne
 * au repos : pas de boucle, un dessin par changement au plus.
 *
 * Gestes : Ctrl ou Cmd + molette (ou pincer sur le pavé tactile) zoome sous le
 * pointeur ; la molette seule déplace ; espace + glisser ou bouton du milieu déplace ;
 * au téléphone, deux doigts zooment et déplacent, un doigt dessine. */

const COULEURS = (el) => {
  const s = getComputedStyle(document.documentElement);
  const v = (n) => s.getPropertyValue(n).trim();
  return { blanc: v('--blanc'), tete: v('--tete'), trait: v('--trait'), traitFort: v('--trait-fort'), encre: v('--encre'), gris: v('--gris'), gris2: v('--gris-2'), ajout: v('--ajout'), retrait: v('--retrait'), curseur: v('--curseur'), hors: v('--hors-a'), actif: v('--actif'), voile: v('--voile-case') };
};
const COL = (k) => { let s = ''; k++; while (k) { s = String.fromCharCode(65 + ((k - 1) % 26)) + s; k = Math.floor((k - 1) / 26); } return s; };

export class Feuille {
  constructor(boite, rappels) {
    this.boite = boite;
    this.r = rappels; // { bas(x, y, e), deplace(x, y, e), haut(x, y, e), survol(x, y) }
    this.cv = document.createElement('canvas');
    this.cv.className = 'feuille-cv';
    this.cv.tabIndex = -1;
    boite.prepend(this.cv);
    this.ctx = this.cv.getContext('2d', { alpha: false });
    this.c = 32; this.ox = 0; this.oy = 0; // taille d'une case, décalage de la vue
    this.d = { rangs: ['.'], base: null, montrer: false, metrique: {}, ici: [0, 0], axe: null, trace: null, selection: null, flottant: null, fantome: null, image: null, lecture: false, extra: 3 };
    this.ajuste = true;
    this.attente = false;
    this.pointeurs = new Map();
    this.espace = false;
    this.ecouter();
    new ResizeObserver(() => this.taille()).observe(boite);
  }
  get G() { return 52; } // largeur de la colonne des numéros
  get T() { return 24; } // hauteur de la ligne des lettres de colonnes

  regler(d) {
    const avant = this.rangsAvant || this.d.rangs, nomAvant = this.d.nom; this.rangsAvant = null;
    Object.assign(this.d, d);
    if (d.rangs) {
      if (this.sansAnim || matchMedia('(prefers-reduced-motion: reduce)').matches) { this.sansAnim = false; this.anims = null; }
      else this.noter(avant, d.rangs, d.nom !== nomAvant);
    }
    this.demander();
  }
  /* Mouvement des pixels : une lettre qui arrive se pose rangée après rangée ; un pixel
   * allumé grandit depuis son centre, un pixel éteint rétrécit. Rien ne bouge au repos. */
  noter(a, b, nouvelle) {
    const t = performance.now(), m = this.anims || (this.anims = new Map());
    if (nouvelle) {
      m.clear();
      // vague courte (un quart de seconde en tout), et aucune si on enchaîne les lettres au clavier
      const vite = t - (this.derniereLettre || -1e9) < 400; this.derniereLettre = t;
      if (vite) return;
      const pas = Math.min(10, 120 / b.length);
      b.forEach((r, y) => { for (let x = 0; x < r.length; x++) if (r[x] === '#') m.set(x + ',' + y, { t: t + y * pas, d: 140, on: true }); });
      return;
    }
    // même hauteur : on compare case à case ; une lettre élargie à droite (un trait qui dépasse) compte ses nouvelles colonnes comme vides avant
    if (!a || a.length !== b.length) return;
    for (let y = 0; y < b.length; y++) for (let x = 0; x < b[y].length; x++) if ((a[y][x] || '.') !== b[y][x]) m.set(x + ',' + y, { t, d: b[y][x] === '#' ? 120 : 110, on: b[y][x] === '#' });
  }
  /* taille relative d'un pixel animé, ou null s'il est au repos */
  echelle(x, y, now) {
    const a = this.anims && this.anims.get(x + ',' + y);
    if (!a) return null;
    const p = (now - a.t) / a.d;
    if (p >= 1) { this.anims.delete(x + ',' + y); return null; }
    if (p <= 0) return a.on ? 0 : 1;
    if (a.on) { const q = 1 - p; return 1 - 0.6 * q * q * q; } // grandit depuis 40 % sans dépasser sa case
    return 1 - p * p; // s'éteint en accélérant
  }
  demander() { if (this.attente) return; this.attente = true; requestAnimationFrame(() => { this.attente = false; this.dessiner(); }); }

  taille() {
    const r = this.boite.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    this.dpr = dpr;
    this.w = Math.max(1, Math.floor(r.width)); this.h = Math.max(1, Math.floor(r.height));
    this.cv.width = this.w * dpr; this.cv.height = this.h * dpr;
    this.cv.style.width = this.w + 'px'; this.cv.style.height = this.h + 'px';
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (this.ajuste) this.ajuster(); else this.demander();
  }

  /** Faire tenir la lettre entière dans la vue, centrée. */
  ajuster() {
    const H = this.d.rangs.length, W = this.d.rangs[0].length;
    const zw = this.w - this.G - 16, zh = this.h - this.T - 16;
    if (!(zw > 0 && zh > 0)) return;
    this.c = Math.max(4, Math.min(64, Math.floor(Math.min(zw / (W + 3), zh / H))));
    this.cAjuste = this.c;
    // la lettre et ses trois colonnes de marge, centrées ensemble
    this.ox = this.c; // la colonne A tout près des numéros, une case de marge
    this.oy = Math.max(0, Math.floor((zh - H * this.c) / 2)) + 8;
    this.ajuste = true;
    this.demander();
    this.r.zoom && this.r.zoom(this.c);
  }
  zoomer(f, px = this.G + (this.w - this.G) / 2, py = this.T + (this.h - this.T) / 2) {
    const c2 = Math.max(3, Math.min(160, this.c * f));
    // garder le point sous le pointeur au même endroit
    const gx = (px - this.G - this.ox) / this.c, gy = (py - this.T - this.oy) / this.c;
    this.c = c2;
    this.ox = px - this.G - gx * c2; this.oy = py - this.T - gy * c2;
    this.ajuste = false;
    this.demander();
    this.r.zoom && this.r.zoom(this.c);
  }
  deplacer(dx, dy) { this.ox += dx; this.oy += dy; this.ajuste = false; this.demander(); }

  cellule(e) {
    // k : l'échelle d'affichage si la page est agrandie par une transformation CSS (1 en temps normal)
    const r = this.cv.getBoundingClientRect(), k = r.width / (this.cv.offsetWidth || r.width) || 1;
    const x = (e.clientX - r.left) / k - this.G - this.ox, y = (e.clientY - r.top) / k - this.T - this.oy;
    return [Math.floor(x / this.c), Math.floor(y / this.c)];
  }

  ecouter() {
    const cv = this.cv;
    cv.style.touchAction = 'none';
    cv.addEventListener('contextmenu', (e) => e.preventDefault());
    cv.addEventListener('wheel', (e) => {
      e.preventDefault();
      if (e.ctrlKey || e.metaKey) { const r = cv.getBoundingClientRect(); this.zoomer(Math.exp(-e.deltaY * (e.deltaMode ? 0.05 : 0.0025)), e.clientX - r.left, e.clientY - r.top); }
      else this.deplacer(-(e.shiftKey ? e.deltaY : e.deltaX), e.shiftKey ? 0 : -e.deltaY);
    }, { passive: false });
    addEventListener('keydown', (e) => { if (e.code === 'Space' && !e.target.closest('input, textarea, button')) { this.espace = true; cv.style.cursor = 'grab'; e.preventDefault(); } });
    addEventListener('keyup', (e) => { if (e.code === 'Space') { this.espace = false; cv.style.cursor = ''; } });
    let main = null, pince = null, dessin = false;
    cv.addEventListener('pointerdown', (e) => {
      cv.setPointerCapture(e.pointerId);
      this.pointeurs.set(e.pointerId, [e.clientX, e.clientY]);
      if (this.pointeurs.size === 2) {
        // deux doigts : on abandonne le trait commencé et on passe au zoom
        if (dessin) { this.r.annulerGeste && this.r.annulerGeste(); dessin = false; }
        const [a, b] = [...this.pointeurs.values()];
        pince = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), m: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] };
        return;
      }
      if (this.espace || e.button === 1) { main = [e.clientX, e.clientY]; cv.style.cursor = 'grabbing'; return; }
      const [x, y] = this.cellule(e);
      dessin = true;
      this.r.bas(x, y, e);
    });
    cv.addEventListener('pointermove', (e) => {
      if (this.pointeurs.has(e.pointerId)) this.pointeurs.set(e.pointerId, [e.clientX, e.clientY]);
      if (pince && this.pointeurs.size === 2) {
        const [a, b] = [...this.pointeurs.values()];
        const d = Math.hypot(a[0] - b[0], a[1] - b[1]), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
        const r = cv.getBoundingClientRect();
        this.deplacer(m[0] - pince.m[0], m[1] - pince.m[1]);
        this.zoomer(d / pince.d, m[0] - r.left, m[1] - r.top);
        pince = { d, m };
        return;
      }
      if (main) { this.deplacer(e.clientX - main[0], e.clientY - main[1]); main = [e.clientX, e.clientY]; return; }
      const [x, y] = this.cellule(e);
      if (dessin) this.r.deplace(x, y, e); else this.r.survol && this.r.survol(x, y);
    });
    const fin = (e) => {
      this.pointeurs.delete(e.pointerId);
      if (this.pointeurs.size < 2) pince = null;
      if (main) { main = null; cv.style.cursor = this.espace ? 'grab' : ''; return; }
      if (dessin && this.pointeurs.size === 0) { dessin = false; const [x, y] = this.cellule(e); this.r.haut(x, y, e); }
    };
    cv.addEventListener('pointerup', fin);
    cv.addEventListener('pointercancel', (e) => { this.pointeurs.delete(e.pointerId); pince = null; main = null; if (dessin) { dessin = false; this.r.annulerGeste && this.r.annulerGeste(); } });
    cv.addEventListener('pointerleave', () => this.r.survol && this.r.survol(null, null));
  }

  dessiner() {
    // les cases tombent sur des pixels réels entiers : pas de fines lignes entre deux cases pleines
    const dd = this.dpr || 1, sn = (v) => Math.round(v * dd) / dd;
    const plein = (x, y, w, h) => { const a = sn(x), b = sn(y); this.ctx.fillRect(a, b, sn(x + w) - a, sn(y + h) - b); };
    const k = this.ctx, C = this.C || (this.C = COULEURS()), d = this.d, c = this.c;
    const H = d.rangs.length, W = d.rangs[0].length;
    const G = this.G, T = this.T;
    k.fillStyle = C.blanc; k.fillRect(0, 0, this.w, this.h);
    // la zone visible, en cases
    const x0 = Math.max(0, Math.floor(-this.ox / c)), x1 = Math.ceil((this.w - G - this.ox) / c);
    const y0 = Math.max(0, Math.floor(-this.oy / c)), y1 = Math.min(H, Math.ceil((this.h - T - this.oy) / c));
    const X = (x) => G + this.ox + x * c, Y = (y) => T + this.oy + y * c;
    const cols = Math.max(W + d.extra, x1);
    // fond hors de la lettre
    k.fillStyle = C.hors;
    k.fillRect(G, T, this.w - G, this.h - T);
    k.fillStyle = C.blanc;
    k.fillRect(X(0), Y(0), W * c, H * c);
    // image de référence, sous les pixels
    if (d.image) { k.globalAlpha = .32; k.imageSmoothingEnabled = true; k.drawImage(d.image, X(0), Y(0), W * c, H * c); k.globalAlpha = 1; }
    // fantôme : une autre lettre ou la version enregistrée, en gris très clair
    if (d.fantome) {
      k.fillStyle = d.fantomeBleu ? C.ajout : C.voile; if (d.fantomeBleu) k.globalAlpha = .3;
      for (let y = y0; y < Math.min(y1, d.fantome.length); y++) for (let x = x0; x < Math.min(cols, d.fantome[y].length); x++) if (d.fantome[y][x] === '#') plein(X(x), Y(y), c, c);
      k.globalAlpha = 1;
    }
    // les pixels
    const flot = d.flottant, now = performance.now();
    const centre = (x, y, e) => { if (e <= 0) return; const s = c * Math.min(e, 1), o = (c - s) / 2; plein(X(x) + o, Y(y) + o, s, s); };
    for (let y = y0; y < y1; y++) {
      const row = d.rangs[y], b = d.montrer && d.base ? d.base[y] : null;
      for (let x = x0; x < Math.min(W, x1); x++) {
        let on = row[x] === '#';
        if (flot && flot.masque && x >= flot.x0 && x < flot.x0 + flot.w && y >= flot.y0 && y < flot.y0 + flot.h && flot.masque[y - flot.y0][x - flot.x0]) on = false;
        const avant = b && b[x] === '#';
        const e = this.anims && this.anims.size ? this.echelle(x, y, now) : null;
        if (e !== null) { k.fillStyle = C.encre; centre(x, y, on ? e : (this.anims.get(x + ',' + y)?.on === false ? e : 0)); continue; }
        if (on) { k.fillStyle = C.encre; plein(X(x), Y(y), c, c); if (d.montrer && b && !avant) { k.fillStyle = C.ajout; const l = Math.max(2, Math.round(c * .14)); plein(X(x), Y(y), c, l); plein(X(x), Y(y) + c - l, c, l); plein(X(x), Y(y), l, c); plein(X(x) + c - l, Y(y), l, c); } }
        else if (avant) { k.strokeStyle = C.retrait; const l = Math.max(1.5, c * .1); k.lineWidth = l; k.strokeRect(X(x) + l / 2 + .5, Y(y) + l / 2 + .5, c - l - 1, c - l - 1); }
      }
    }
    // pixels en cours de déplacement
    if (flot) {
      k.fillStyle = C.encre;
      flot.rangs.forEach((r, j) => [...r].forEach((q, i) => { if (q === '#') plein(X(flot.x + i), Y(flot.y + j), c, c); }));
    }
    // tracé en cours (ligne, cadre)
    if (d.trace) { k.fillStyle = 'rgba(31,91,255,.4)'; for (const [x, y] of d.trace) if (y >= 0 && y < H && x >= 0) plein(X(x), Y(y), c, c); }
    // le quadrillage, seulement s'il reste lisible
    if (c >= 6) {
      k.fillStyle = C.trait;
      for (let x = x0; x <= cols; x++) k.fillRect(sn(X(x)), Y(0), 1 / dd * Math.max(1, Math.round(dd)), H * c);
      for (let y = y0; y <= y1; y++) k.fillRect(X(x0), sn(Y(y)), (cols - x0) * c, 1 / dd * Math.max(1, Math.round(dd)));
    }
    // lignes de la police : capitales, hauteur d'x, ligne de base
    const m = d.metrique;
    const tirets = (y, coul) => { k.fillStyle = coul; for (let x = X(x0); x < X(cols); x += 6) k.fillRect(x, Math.round(Y(y)), 3, 1); };
    if (m.cap !== undefined) tirets(m.cap, C.traitFort);
    if (m.x !== undefined) tirets(m.x, C.ajout);
    if (m.base !== undefined) { k.fillStyle = C.encre; k.fillRect(X(x0), Math.round(Y(m.base)) - 1, (cols - x0) * c, 2); }
    // chasse fixe : la largeur que chaque glyphe doit avoir, en tirets bleus verticaux
    if (m.fixe) { k.fillStyle = C.ajout; for (let y = Y(0); y < Y(H); y += 6) k.fillRect(Math.round(X(m.fixe)) - 1, y, 2, 3); }
    // axe du dessin en miroir
    if (d.axe !== null) { k.fillStyle = 'rgba(31,91,255,.7)'; k.fillRect(Math.round(X(d.axe)) - 1, Y(0), 2, H * c); }
    // sélection
    if (d.selection) {
      const s = d.selection;
      k.save(); k.strokeStyle = C.ajout; k.lineWidth = 2; k.setLineDash([6, 4]);
      k.strokeRect(X(s.x) + 1, Y(s.y) + 1, s.w * c - 2, s.h * c - 2); k.restore();
    }
    // curseur clavier
    const [cx, cy] = d.ici;
    if (cy >= 0 && cy < H) { k.strokeStyle = d.rangs[cy] && d.rangs[cy][cx] === '#' ? C.curseur : C.encre; k.lineWidth = 2; k.strokeRect(X(cx) + 1, Y(cy) + 1, c - 2, c - 2); }
    // en-têtes, toujours visibles
    k.fillStyle = C.tete; k.fillRect(0, 0, this.w, T); k.fillRect(0, 0, G, this.h);
    k.fillStyle = C.trait; k.fillRect(0, T - 1, this.w, 1); k.fillRect(G - 1, 0, 1, this.h);
    k.font = '11px Ronzino, system-ui, sans-serif'; k.textBaseline = 'middle';
    const pas = c < 14 ? Math.ceil(14 / c) * (c < 7 ? 2 : 1) : 1;
    k.textAlign = 'center';
    for (let x = x0; x < cols; x++) {
      if ((x % pas) && x !== cx) continue;
      if (X(x) + c / 2 < G) continue;
      if (x === cx) { k.fillStyle = C.actif; k.fillRect(X(x), 0, c, T - 1); }
      k.fillStyle = x === cx ? C.encre : x >= W ? C.gris2 : C.gris; k.fillText(COL(x), X(x) + c / 2, T / 2);
    }
    k.textAlign = 'right';
    const noms = { [m.cap]: 'cap', [m.x]: 'x-height', [m.base - 1]: 'baseline' };
    for (let y = y0; y < y1; y++) {
      const yy = Y(y) + c / 2;
      if (yy < T) continue;
      if (y === cy) { k.fillStyle = C.actif; k.fillRect(0, Y(y), G - 1, c); }
      const nomL = noms[y];
      if (c >= 22 && nomL) {
        k.fillStyle = y === cy ? C.encre : C.gris; k.font = '11px Ronzino, system-ui, sans-serif'; k.fillText(String(y + 1), G - 8, yy - 6);
        k.fillStyle = C.ajout; k.font = '9px Ronzino, system-ui, sans-serif'; k.fillText(nomL, G - 8, yy + 6);
        k.font = '11px Ronzino, system-ui, sans-serif';
      } else if (c >= 10 || y % pas === 0) { k.fillStyle = y === cy ? C.encre : C.gris; k.fillText(String(y + 1), G - 8, yy); }
    }
    k.fillStyle = C.tete; k.fillRect(0, 0, G - 1, T - 1);
    // une animation finie s'efface même si son pixel n'a pas été peint (feuille cachée, hors de la vue)
    if (this.anims) { const t = performance.now(); for (const [cle, a] of this.anims) if (t - a.t >= a.d) this.anims.delete(cle); }
    if (this.anims && this.anims.size) this.demander();
    if (d.lecture) { k.fillStyle = 'rgba(251,251,249,.0)'; }
  }
}
