// Le rideau (retours 27 et 28) : le même passage partout, en pixels.
// Au départ vers une autre page, une vague de cases noires couvre l'écran de haut en bas et le logo s'écrit au centre.
// La page suivante démarre sur ce même noir, logo compris, le temps de se construire (une seconde au plus),
// puis le noir repart en pixels. À la toute première visite, le logo s'écrit d'abord dans le noir : il y a donc
// une animation au début comme à la fin, jamais un écran noir vide.
// Entre l'éditeur et la bibliothèque (même page), il se ferme et se rouvre sur place.
// Rien ne tourne en dehors de ces moments ; si le système demande moins de mouvement, le noir disparaît d'un coup.
import { MARQUE } from './marque-pixel.js';
import { moteur } from './rideau-moteur.js';

// retour 38 : la vague est dessinée par un fil à part (rideau-travail.js) sur une toile qui lui appartient, pour qu'aucun
// calcul de la page (ouvrir une police, construire la bibliothèque) ne la fige ; sans ce fil, la page la dessine elle-même
const NUIT = '#121317', CLE = 'hf-passage';
const calme = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
let el = null, cv = null, fil = null, loc = null, n = 0, W = 0, H = 0, ouvert = false, pretLogo = 0, ferme = false;
const attentes = new Map();

function local() { cv?.remove(); cv = document.createElement('canvas'); cv.style.cssText = 'position:absolute;inset:0;width:100%;height:100%'; el.append(cv); loc = moteur(cv, MARQUE); loc.taille(W, H); }
function preparer() {
  if (el) { if (innerWidth !== W || innerHeight !== H) { W = innerWidth; H = innerHeight; fil ? fil.postMessage({ type: 'taille', W, H }) : loc.taille(W, H); } return; }
  el = document.getElementById('rideau');
  if (!el) { el = document.createElement('div'); el.id = 'rideau'; el.setAttribute('aria-hidden', 'true'); document.body.append(el); }
  el.style.animation = 'none';   // le filet de secours du HTML (noir retiré après 2,5 s si le script ne vient pas) ne sert plus
  W = innerWidth; H = innerHeight;
  try {
    cv = document.createElement('canvas'); cv.style.cssText = 'position:absolute;inset:0;width:100%;height:100%'; el.append(cv);
    if (!cv.transferControlToOffscreen || typeof Worker === 'undefined') throw 0;
    fil = new Worker(new URL('./rideau-travail.js', import.meta.url), { type: 'module' });
    const toile = cv.transferControlToOffscreen();
    fil.postMessage({ type: 'init', toile, marque: MARQUE, W, H }, [toile]);
    fil.onmessage = ({ data }) => { (window.__rideau ||= []).push(data); const f = attentes.get(data.n); attentes.delete(data.n); if (f) f(); };
    // le fil ne démarre pas (navigateur ancien, fichier ouvert hors serveur) : la page reprend le dessin, et rien n'attend pour rien
    fil.onerror = () => { fil.terminate(); fil = null; local(); const fs = [...attentes.values()]; attentes.clear(); fs.forEach((f) => f()); };
  } catch { fil = null; local(); }
}
function jouer(scene, o, fin = () => {}) {
  if (fil) { const k = ++n; attentes.set(k, fin); fil.postMessage({ type: 'jouer', scene, o, n: k }); } else loc.jouer(scene, o, fin);
}

// Ouvre : appelé quand la page est prête (ou au plus tard une seconde après l'arrivée)
export function ouvrir() {
  if (ouvert || ferme) return; ouvert = true;   // une fermeture en cours (un clic pendant l'arrivée) passe d'abord
  preparer();
  const finir = () => { if (!ouvert) return; el.style.display = 'none'; el.style.background = ''; el.style.pointerEvents = ''; delete el.dataset.etat; };
  if (calme() || document.hidden) { jouer('vide'); return finir(); }
  // la toile est déjà pleine (noir et logo) : le fond peut partir sans flash ; les clics passent dès que ça s'ouvre
  el.style.background = 'transparent'; el.style.pointerEvents = 'none'; el.dataset.etat = 'ouvre';
  jouer('ouvre', {}, finir);
}
// Ferme, puis fait() : vers une autre page (fait change d'adresse) ou sur place (fait change la vue, puis on rouvre).
// Si fait() rend une promesse, le rideau attend qu'elle se résolve (2,5 s au plus) avant de se rouvrir.
// La vague va jusqu'au bout, le logo s'écrit dans le noir, puis seulement le changement a lieu.
export function fermer(fait, { rouvrir = false } = {}) {
  if (calme()) { fait(); return; }
  preparer(); ouvert = false; ferme = true;
  el.style.display = 'block'; el.style.background = 'transparent'; el.style.pointerEvents = ''; el.dataset.etat = 'ferme';
  jouer('ferme', { rouvrir }, () => {
    el.style.background = NUIT; delete el.dataset.etat;
    if (!rouvrir) { try { sessionStorage.setItem(CLE, '1'); } catch {} ferme = false; fait(); return; }
    const r = fait();
    const rouvre = () => auCalme(() => { ferme = false; ouvrir(); }, performance.now() + 1000);
    if (r && r.then) Promise.race([r.catch(() => {}), new Promise((ok) => setTimeout(ok, 2500))]).then(rouvre); else rouvre();
  });
}
// À l'arrivée : ouvrir dès que prete se résout, jamais avant que le logo soit écrit, jamais après une seconde
// retour 35 : l'ouverture attend que la page ait fini de se construire (quinze images de suite à moins de 25 ms, un quart de seconde),
// sinon elle saccade pendant les gros calculs du départ ; jamais plus de 2,4 s après l'arrivée
function auCalme(fait, limite = 1200) {
  let n = 0, avant = 0;
  const pas = (t) => {
    n = avant && t - avant < 25 ? n + 1 : 0; avant = t;
    if (n >= (fil ? 4 : 15) || performance.now() > limite) fait(); else requestAnimationFrame(pas);
  };
  requestAnimationFrame(pas);
}
export function arriver(prete) {
  const go = () => { const reste = pretLogo - performance.now(); reste > 0 ? setTimeout(() => auCalme(ouvrir), reste) : auCalme(ouvrir); };
  Promise.race([Promise.resolve(prete).catch(() => {}), new Promise((r) => setTimeout(r, Math.max(0, 500 - performance.now())))]).then(() => requestAnimationFrame(go));
  // retour par le bouton Précédent : la page revient du cache avec le rideau fermé
  addEventListener('pageshow', (e) => { if (e.persisted) { ouvert = false; ferme = false; preparer(); jouer('plein'); ouvrir(); } });
}
// Les liens vers l'autre page du site passent par le rideau (pas les ancres de la même page, ni un nouvel onglet)
export function brancherLiens(racine = document) {
  racine.addEventListener('click', (e) => {
    const a = e.target.closest('a[href]');
    if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || a.target === '_blank' || a.hasAttribute('download')) return;
    const u = new URL(a.href, location.href);
    if (u.origin !== location.origin || (u.pathname === location.pathname && u.search === location.search)) return;
    e.preventDefault(); fermer(() => { location.href = u.href; });
  });
}

// Dès le chargement du module : la toile reprend le noir et le logo que le HTML montre déjà (rideau-tot.js),
// puis s'ouvre quand la page est prête.
{
  const r = document.getElementById('rideau');
  if (r && !calme() && getComputedStyle(r).display !== 'none') {
    let suite = false; try { suite = sessionStorage.getItem(CLE) === '1'; sessionStorage.removeItem(CLE); } catch {}
    preparer(); el.style.backgroundColor = NUIT;
    // retour 39 : le logo est déjà dans le noir dès la première image (rideau-tot.js) ; on ne le réécrit plus, le noir dure moins
    jouer('plein'); pretLogo = performance.now() + (suite ? 120 : 300);
  }
}
