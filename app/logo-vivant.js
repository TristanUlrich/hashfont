// Le logo de hashfont, le même partout (accueil, éditeur, bibliothèque) : retour 28, points 26 à 28.
// Il s'écrit d'abord dans sa police d'origine (Px437 Compaq Port3), puis change seul de police, sans qu'on le touche,
// à un rythme irrégulier de quelques secondes, en revenant de temps en temps à l'original.
// Rien ne tourne quand il n'est pas à l'écran, quand l'onglet est caché ou si le système demande moins de mouvement.
import { MARQUE } from './marque-pixel.js';
import { morphe } from './morphe.js';

const calme = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
let RESERVE = null;
// les formes du mot dans tous les styles de la bibliothèque qui savent l'écrire (outils/logo-polices.mjs)
const charger = (base) => (RESERVE ||= fetch(base + 'logo-polices.json').then((r) => r.json()).then((T) => T.sort(() => Math.random() - 0.5)).catch(() => []));

// cv : la toile ; boite : () => [largeur, hauteur] ; base : chemin vers le dossier app/ ; actif : () => le logo doit-il vivre maintenant
export function logoVivant(cv, { boite, base = '', actif = () => true, encre = () => getComputedStyle(cv).color, duree = 420, onde = 420 } = {}) {
  const m = morphe(cv, { boite, entier: false, encre, duree, onde });
  let vu = true, j = 0, prochain = performance.now() + 7000 + Math.random() * 3000, montre = MARQUE;
  m.poser(MARQUE);
  const changer = async () => {
    const L = await charger(base); if (!L.length) return;
    j++;
    // une fois sur quatre, il revient à sa forme d'origine
    montre = j % 4 === 0 ? MARQUE : L[j % L.length].m.split('|');
    m.poser(montre);
  };
  new IntersectionObserver(([e]) => { vu = e.isIntersecting; }).observe(cv);
  addEventListener('resize', () => m.redimensionner());
  if (!calme()) setInterval(() => {
    const t = performance.now();
    if (t < prochain || !vu || document.hidden || !cv.offsetParent || !actif()) return;
    // un rythme qui respire : entre 5,5 et 9 secondes
    prochain = t + 5500 + Math.random() * 3500;
    changer();
  }, 500);
  return {
    // remet le mot d'origine, par exemple quand le logo réapparaît
    origine(instant = false) { montre = MARQUE; m.poser(MARQUE, { instant }); prochain = performance.now() + 6000 + Math.random() * 3000; },
    redimensionner: () => m.redimensionner(),
  };
}
