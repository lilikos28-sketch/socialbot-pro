// En el generador de imágenes, "Un video" abre el creador de videos con el producto ya cargado.
document.addEventListener('click', function (e) {
  var b = e.target.closest && e.target.closest('#quiereVid');
  if (!b) return;
  e.preventDefault(); e.stopImmediatePropagation();
  var c = document.getElementById('prodLink'), l = c ? c.value.trim() : '';
  var u = 'https://socialbot-pro.vercel.app/video.html' + (l ? '?producto=' + encodeURIComponent(l) : '');
  if (!window.open(u, '_blank')) location.href = u;
}, true);
