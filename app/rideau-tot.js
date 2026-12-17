// retour 39 : lu avant le premier affichage. Le noir du HTML porte déjà le logo entier, pour qu'il n'y ait jamais
// d'écran noir vide pendant que la page charge ses modules (à l'arrivée, au rechargement, venu d'une autre page).
document.documentElement.classList.add('hf-p');
