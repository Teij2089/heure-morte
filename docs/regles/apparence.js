// Applique le thème avant l'affichage (évite un flash de couleur).
// Ne lit que l'apparence (thème, mode sombre, taille du texte) : aucune donnée de santé.
(function () {
  var look = {};
  try { look = JSON.parse(localStorage.getItem('regles.apparence')) || {}; } catch (e) { /* rien */ }
  var root = document.documentElement;
  root.dataset.theme = look.theme || 'poudre';
  var dark = look.dark || 'auto';
  if (dark === 'auto') dark = matchMedia('(prefers-color-scheme: dark)').matches ? 'sombre' : 'clair';
  root.dataset.mode = dark;
  root.dataset.text = look.textSize || 'normal';
})();
