// Applique le thème clair/sombre avant l'affichage (évite un flash de couleur).
(function () {
  var t = 'auto';
  try { t = (JSON.parse(localStorage.getItem('todo.v1') || '{}').reglages || {}).theme || 'auto'; } catch (e) { /* rien */ }
  var sombre = t === 'sombre' || (t === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.mode = sombre ? 'sombre' : 'clair';
})();
