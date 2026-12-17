/* Les pages simples du site (mentions légales, 404) : la barre qui prend son trait au défilement
 * et le bas de page commun, comme sur l'accueil. */
import { htmlPied, animerPied } from './pied.js';
import { logoVivant } from './logo-vivant.js';

const racine = document.body.dataset.racine || '';
const b = document.getElementById('barre');
const maj = () => b.classList.toggle('bas', scrollY > 8);
addEventListener('scroll', maj, { passive: true }); maj();
const f = document.getElementById('pied');
f.innerHTML = htmlPied(racine, f.dataset.version);
animerPied(f, { polices: fetch(racine + 'app/accueil-polices.json').then((r) => r.json()), lienPolice: (s) => racine + 'app/#font/' + s });

// le logo vivant de la barre, comme dans l'éditeur et la bibliothèque
const cv = document.getElementById('logoMot');
if (cv) logoVivant(cv, { boite: () => [innerWidth < 600 ? 95 : 120, innerWidth < 600 ? 17 : 21], base: racine + 'app/', actif: () => true });
