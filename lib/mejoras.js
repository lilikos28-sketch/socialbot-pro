// Mejoras del generador: el producto se recorta justo (no queda chico ni flotando)
// y el título siempre se lee, aunque el fondo sea claro.
(function () {
  if (window.__mejoras || typeof recortarFondo !== 'function' || typeof dibujar !== 'function') return; window.__mejoras = 1;
  var rec = window.__rec || recortarFondo, dib = dibujar;
  window.recortarFondo = function () {
    var c = rec.apply(this, arguments);
    try {
      var w = c.width, h = c.height, d = c.getContext('2d').getImageData(0, 0, w, h).data, fx = new Uint32Array(w), fy = new Uint32Array(h);
      for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 60) { fx[x]++; fy[y]++; }
      var lados = function (q) { var i = 0, j = q.length - 1; while (i < j && q[i] < 3) i++; while (j > i && q[j] < 3) j--; return [i, j]; };
      var a = lados(fx), b = lados(fy), W = a[1] - a[0] + 1, H = b[1] - b[0] + 1;
      if (W < 20 || H < 20 || (W > w * .97 && H > h * .97)) return c;
      var o = document.createElement('canvas'); o.width = W; o.height = H; o.getContext('2d').drawImage(c, -a[0], -b[0]); return o;
    } catch (_) { return c; }
  };
  window.dibujar = function () {
    var lz = document.getElementById('lienzo'), x = lz.getContext('2d'), propio = Object.prototype.hasOwnProperty.call(x, 'fillRect'), antes = x.fillRect;
    x.fillRect = function (a, b, w, h) {
      antes.call(x, a, b, w, h);
      if (a || b || w < lz.width || h < lz.height * .25 || h > lz.height * .6 || !(x.fillStyle instanceof CanvasGradient)) return;
      try {
        var y0 = Math.round(h * .42), al = Math.round(h * .45), d = CanvasRenderingContext2D.prototype.getImageData.call(x, 0, y0, lz.width, al).data, s = 0, n = 0;
        for (var i = 0; i < d.length; i += 404) { s += d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11; n++; }
        if (s / n < 95) return;
        var f = Math.min(.62, .25 + (s / n - 95) / 260), g = x.createLinearGradient(0, 0, 0, h * 1.12), v = x.fillStyle;
        g.addColorStop(0, 'rgba(20,8,8,' + f * .6 + ')'); g.addColorStop(.45, 'rgba(20,8,8,' + f + ')'); g.addColorStop(.78, 'rgba(20,8,8,' + f + ')'); g.addColorStop(1, 'rgba(20,8,8,0)');
        x.fillStyle = g; antes.call(x, 0, 0, w, h * 1.12); x.fillStyle = v;
      } catch (_) {}
    };
    try { return dib.apply(this, arguments); } finally { if (propio) x.fillRect = antes; else delete x.fillRect; }
  };
})();
