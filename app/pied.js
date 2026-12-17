// Le bas de page de hashfont, le même sur l'accueil, dans la bibliothèque et sur chaque page de police (retour 28, point 37) :
// « hashfont » écrit dans une police de la bibliothèque, qui change seul toutes les quelques secondes et au clic,
// puis les liens. racine : chemin vers la racine du site ('' sur l'accueil, '../' dans app/).
import { morphe } from './morphe.js';

const ESC = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const GH = 'https://github.com/TristanUlrich/hashfont';
const calme = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export function htmlPied(racine, version) {
  const app = racine + 'app/';
  return `<div class="dedans">
<div class="scene"><canvas class="pied-mot" role="img" aria-label="hashfont, written in a font of the library"></canvas><div class="fin-legende"></div></div>
<div class="colonnes">
<div><h4>hashfont</h4><p>Made by <a href="https://github.com/TristanUlrich">Tristan Ulrich</a>. Open source under the MIT license. Version ${ESC(version)}. No account, no cookie, no analytics.</p></div>
<div><h4>Use</h4><ul><li><a href="${app}">Editor</a></li><li><a href="${app}#library">Library</a></li><li><a href="${GH}/blob/main/docs/FORMAT.md">Format</a></li><li><a href="${GH}/blob/main/docs/ENGINES.md">Engines and boards</a></li><li><a href="${GH}/blob/main/skill/SKILL.md">Skill for agents</a></li></ul></div>
<div><h4>Fonts</h4><ul><li><a href="https://github.com/TristanUlrich/hashfont-library">hashfont-library</a></li><li><a href="https://github.com/TristanUlrich/hashfont-library#add-your-font">Add your font</a></li><li><a href="${racine}#library">Licenses</a></li></ul></div>
<div><h4>Code</h4><ul><li><a href="${GH}">GitHub</a></li><li><a href="https://www.npmjs.com/package/hashfont">npm</a></li><li><a href="${GH}/blob/main/CHANGELOG.md">Changelog</a></li><li><a href="${GH}/blob/main/CONTRIBUTING.md">Contribute</a></li></ul></div>
<div><h4>About</h4><ul><li><a href="${GH}/blob/main/SECURITY.md">Security</a></li><li><a href="${racine}legal.html">Legal notice and privacy</a></li><li><a href="${racine}llms.txt">llms.txt</a></li></ul></div>
</div></div>`;
}

// anime le mot d'un bas de page déjà posé ; polices : liste { s, n, a, h, m } (app/accueil-polices.json)
export function animerPied(pied, { polices, lienPolice = (s) => 'app/#font/' + s }) {
  const cv = pied.querySelector('.pied-mot'), leg = pied.querySelector('.fin-legende');
  let P = null, ordre = [], j = 0, dernier = Date.now(), vu = false;
  const m = morphe(cv, { boite: () => [Math.min(1100, innerWidth - 48), Math.round(Math.min(300, innerHeight * 0.4, (innerWidth - 48) * 0.3))], encre: '#f4f4f1', duree: 520, onde: 700 });
  function legende(p) {
    leg.innerHTML = `<span>Set in <b>${ESC(p.n)}</b> by ${ESC(p.a)}, ${p.h} px</span><a href="${lienPolice(p.s)}">Open it</a><button type="button">Another font</button><span>${j + 1} of ${P.length}</span>`;
    leg.querySelector('button').onclick = suivante;
  }
  function suivante() { dernier = Date.now() + 1300; j = (j + 1) % ordre.length; const p = P[ordre[j]]; m.poser(p.m.split('|')); legende(p); }
  cv.addEventListener('click', () => P && suivante());
  addEventListener('resize', () => m.redimensionner());
  new IntersectionObserver(async (es, ob) => {
    if (!es.some((e) => e.isIntersecting)) return; ob.disconnect();
    P = (await polices).filter((p) => p.m);
    ordre = P.map((_, k) => k).sort(() => Math.random() - 0.5);
    // le logo d'abord, Px437 Compaq Port3, puis les autres dans le désordre
    const logo = ordre.findIndex((k) => P[k].s === 'px437-compaq-port3');
    if (logo > 0) [ordre[0], ordre[logo]] = [ordre[logo], ordre[0]];
    const p = P[ordre[0]]; m.poser(p.m.split('|')); legende(p);
    new IntersectionObserver(([e]) => { vu = e.isIntersecting; }).observe(cv);
    if (!calme()) setInterval(() => { if (vu && !document.hidden && cv.offsetParent && Date.now() - dernier > 4800) suivante(); }, 500);
  }, { rootMargin: '0px 0px 240px 0px' }).observe(cv);
}
