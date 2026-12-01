/* Le thème, posé avant l'affichage pour éviter un éclair clair : « auto » suit le système,
 * « light » et « dark » le forcent. Réglé dans View, Theme. */
(function () {
  let t = null;
  try { t = localStorage.getItem('hashfont.theme'); } catch (e) {}
  if (t === 'light' || t === 'dark') document.documentElement.dataset.theme = t;
  const sombre = t === 'dark' || (t !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches);
  const m = document.querySelector('meta[name="theme-color"]');
  if (m) m.content = sombre ? '#121316' : '#fbfbf9';
})();
