// Applique le thème clair/sombre avant l'affichage (évite un flash de couleur).
(function () {
  var t = '0';
  try { t = localStorage.getItem('pleins.theme') || '0'; } catch (e) { /* rien */ }
  var sombre = t === '2' || (t === '0' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.mode = sombre ? 'sombre' : 'clair';
})();
