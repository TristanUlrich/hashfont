// Le fil à part du rideau (retour 38) : il dessine la vague sur sa propre toile, sans attendre la page.
// Même quand la page calcule (ouvrir une police, construire la bibliothèque), le rideau reste à 60 images par seconde.
import { moteur } from './rideau-moteur.js';

const image = self.requestAnimationFrame ? (f) => self.requestAnimationFrame(f) : (f) => setTimeout(() => f(performance.now()), 16);
const annuler = self.cancelAnimationFrame ? (id) => self.cancelAnimationFrame(id) : (id) => clearTimeout(id);
let m = null;
self.onmessage = ({ data: d }) => {
  if (d.type === 'init') { m = moteur(d.toile, d.marque, image, annuler); m.taille(d.W, d.H); return; }
  if (!m) return;
  if (d.type === 'taille') m.taille(d.W, d.H);
  if (d.type === 'jouer') m.jouer(d.scene, d.o, () => self.postMessage({ type: 'fin', n: d.n, scene: d.scene, ...m.mesure }));
};
