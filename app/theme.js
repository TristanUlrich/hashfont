/* Le thème, posé avant l'affichage pour éviter un éclair clair : clair par défaut ; « auto » suit le système,
 * « dark » force le sombre. Réglé dans View, Theme. */
(function () {
  let t = null;
  try { t = localStorage.getItem('hashfont.theme'); } catch (e) {}
  // retour 35 : le thème de base est clair, toujours ; « auto » (suivre le système) et « dark » sont des choix explicites
  if (t !== 'auto' && t !== 'dark') t = 'light';
  if (t !== 'auto') document.documentElement.dataset.theme = t;
  const sombre = t === 'dark' || (t === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  const m = document.querySelector('meta[name="theme-color"]');
  if (m) m.content = sombre ? '#121316' : '#fbfbf9';
  // ce que la page découvrirait tard est demandé dès maintenant, en parallèle des modules
  window.__depart = {
    police: fetch('../fonts/carreau.txt').then(function (r) { return r.text(); }),
    biblio: fetch('/hashfont-library/index.json', { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }),
  };
})();
