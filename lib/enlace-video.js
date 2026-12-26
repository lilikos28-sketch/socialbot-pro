// SocialBot Pro: convierte la imagen del generador en un Reel animado (1080x1920, con música, sin voz).
// Graba cada paso con que dibujar() arma la imagen, separa las piezas y las vuelve a dibujar en movimiento.
// Sirve para cualquier estilo o fondo porque no depende de cómo está hecho cada uno.
(function () {
  'use strict';
  var BASE = 'https://socialbot-pro.vercel.app/lib/', FPS = 30, BAR = 12.5 / 6, DUR = BAR * 5;
  var $ = function (i) { return document.getElementById(i); }, lz = $('lienzo');
  if (!lz || typeof dibujar !== 'function') return;
  ['mejoras.js', 'textos.js', 'vieja.js'].forEach(function (n) { var mj = document.createElement('script'); mj.src = BASE + n; document.head.append(mj); });
  var ESTILO = ['fillStyle', 'strokeStyle', 'lineWidth', 'lineCap', 'lineJoin', 'miterLimit', 'globalAlpha', 'globalCompositeOperation', 'filter', 'font', 'textAlign', 'textBaseline', 'letterSpacing', 'shadowColor', 'shadowBlur', 'shadowOffsetX', 'shadowOffsetY', 'imageSmoothingEnabled', 'imageSmoothingQuality'];
  var CAMINO = /^(moveTo|lineTo|arc|arcTo|ellipse|rect|roundRect|bezierCurveTo|quadraticCurveTo|closePath)$/;
  var PINTA = /^(fill|stroke|fillRect|strokeRect|drawImage|fillText|strokeText)$/;
  var P = CanvasRenderingContext2D.prototype;
  var lim = function (v) { return Math.min(1, Math.max(0, v)); }, pr = function (t, a, d) { return lim((t - a) / d); };
  var sal = function (p) { return 1 - Math.pow(1 - p, 3); };
  var reb = function (p) { return p <= 0 ? 0 : p >= 1 ? 1 : 1 + 2.2 * Math.pow(p - 1, 3) + 1.2 * Math.pow(p - 1, 2); };

  function grabar() {
    var x = lz.getContext('2d'), ops = [], cam = [], nombres = Object.getOwnPropertyNames(P).filter(function (k) {
      var d = Object.getOwnPropertyDescriptor(P, k); return typeof d.value === 'function' && k !== 'constructor';
    });
    nombres.forEach(function (k) {
      x[k] = function () {
        var a = Array.prototype.slice.call(arguments);
        if (k === 'beginPath') cam = [];
        else if (CAMINO.test(k)) cam.push({ k: k, a: a, m: P.getTransform.call(x) });
        else if (k === 'save' || k === 'restore') ops.push({ k: k });
        else if (k === 'clip') ops.push({ k: k, a: a, m: P.getTransform.call(x), cam: a[0] instanceof Path2D ? null : cam.slice() });
        else if (PINTA.test(k)) {
          var e = {}; ESTILO.forEach(function (s) { if (s in x) e[s] = x[s]; });
          var o = { k: k, a: a, e: e, m: P.getTransform.call(x), dash: P.getLineDash.call(x) };
          if ((k === 'fill' || k === 'stroke') && !(a[0] instanceof Path2D)) o.cam = cam.slice();
          if (k === 'drawImage' && a[0] instanceof HTMLCanvasElement) { // pudo ser un lienzo que se reutiliza
            var c = document.createElement('canvas'); c.width = a[0].width; c.height = a[0].height; c.getContext('2d').drawImage(a[0], 0, 0); a[0] = c;
          }
          if (/Text$/.test(k)) o.t = P.measureText.call(x, a[0]);
          ops.push(o);
        }
        return P[k].apply(x, arguments);
      };
    });
    try { dibujar(); } finally { nombres.forEach(function (k) { delete x[k]; }); }
    return ops;
  }

  function medida(o) {
    var q = [], sumar = function (m, x, y) { q.push([m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f]); };
    var cuadro = function (m, x, y, w, h) { sumar(m, x, y); sumar(m, x + w, y); sumar(m, x, y + h); sumar(m, x + w, y + h); };
    var a = o.a;
    if (/Rect$/.test(o.k)) cuadro(o.m, a[0], a[1], a[2], a[3]);
    else if (o.k === 'drawImage') {
      if (a.length > 5) cuadro(o.m, a[5], a[6], a[7], a[8]); else cuadro(o.m, a[1], a[2], a.length > 3 ? a[3] : a[0].width, a.length > 3 ? a[4] : a[0].height);
    } else if (/Text$/.test(o.k)) {
      var t = o.t, w = a[3] ? Math.min(a[3], t.width) : t.width, al = o.e.textAlign, x = a[1] - (al === 'center' ? w / 2 : al === 'right' || al === 'end' ? w : 0);
      cuadro(o.m, x, a[2] - t.actualBoundingBoxAscent, w, t.actualBoundingBoxAscent + t.actualBoundingBoxDescent);
    } else if (o.cam) o.cam.forEach(function (c) {
      var b = c.a;
      if (c.k === 'arc') cuadro(c.m, b[0] - b[2], b[1] - b[2], b[2] * 2, b[2] * 2);
      else if (c.k === 'ellipse') cuadro(c.m, b[0] - b[2], b[1] - b[3], b[2] * 2, b[3] * 2);
      else if (/ect$/.test(c.k)) cuadro(c.m, b[0], b[1], b[2], b[3]);
      else for (var i = 0; i + 1 < b.length; i += 2) sumar(c.m, b[i], b[i + 1]);
    }); else cuadro(o.m, 0, 0, lz.width, lz.height);
    var X = q.map(function (p) { return p[0]; }), Y = q.map(function (p) { return p[1]; });
    if (!q.length) return { x0: 0, y0: 0, x1: 0, y1: 0 };
    return { x0: Math.min.apply(0, X), y0: Math.min.apply(0, Y), x1: Math.max.apply(0, X), y1: Math.max.apply(0, Y) };
  }

  // Decide qué es cada pieza: fondo, nieve, producto, apoyo, pie, o texto/etiqueta suelta.
  function separar(ops, W, H) {
    var dib = ops.filter(function (o) { return o.e; }), T = W * H, grupos = [];
    dib.forEach(function (o) {
      var b = o.b = medida(o), w = Math.min(W, b.x1) - Math.max(0, b.x0), h = Math.min(H, b.y1) - Math.max(0, b.y0);
      o.area = Math.max(0, w) * Math.max(0, h) / T; o.w = b.x1 - b.x0; o.h = b.y1 - b.y0;
      o.txt = /Text$/.test(o.k); o.ancho = w >= W * .95;
    });
    var puntos = dib.filter(function (o) { return o.cam && o.cam.length === 1 && /arc|ellipse/.test(o.cam[0].k) && o.w < 44 && o.h < 44; });
    if (puntos.length >= 10) puntos.forEach(function (o) { o.r = 'nieve'; });
    dib.forEach(function (o) { if (!o.r && o.cam && o.area > .3 && o.cam.filter(function (c) { return c.k === 'arc'; }).length >= 10) o.r = 'nieve'; });
    dib.forEach(function (o) {
      if (o.r || o.txt) return;
      if (o.area > .75) o.r = 'fondo';
      else if (o.ancho && o.b.y1 >= H - 4 && o.b.y0 > H * .6 && o.k !== 'drawImage' && typeof o.e.fillStyle === 'string') o.r = 'pie';
      else if (o.ancho && o.area > .1) o.r = 'fondo';
    });
    var fotos = dib.filter(function (o) { return !o.r && o.k === 'drawImage' && o.area > .06; }).sort(function (a, b) { return b.area - a.area; });
    var prod = fotos[0]; if (!prod) return null;
    fotos.forEach(function (o) { if (o.area > prod.area * .5) o.r = 'producto'; });
    var ip = dib.indexOf(prod), my = (prod.b.y0 + prod.b.y1) / 2, pie = null, cerca = null;
    dib.forEach(function (o, i) {
      if (!o.r && !o.txt && i < ip && (o.area > .2 || o.k === 'stroke')) o.r = 'fondo';
      if (!o.r && !o.txt && i < ip && (o.b.y0 + o.b.y1) / 2 > my) o.r = 'apoyo';
    });
    dib.forEach(function (o) {
      var cx = (o.b.x0 + o.b.x1) / 2, cy = (o.b.y0 + o.b.y1) / 2, dentro = function (b) { return cx >= b.x0 && cx <= b.x1 && cy >= b.y0 && cy <= b.y1; };
      if (o.r === 'pie') { if (!pie) { pie = { r: 'pie', b: o.b }; grupos.push(pie); } o.g = pie; return; }
      if (o.r) return;
      if (pie && dentro(pie.b)) { o.g = pie; return; }
      cerca = null; grupos.forEach(function (g) { if (g !== pie && g.forma && dentro(g.b)) cerca = g; });
      if (!cerca) { cerca = { r: 'pieza', b: { x0: o.b.x0, y0: o.b.y0, x1: o.b.x1, y1: o.b.y1 }, forma: !o.txt, txt: o.txt }; grupos.push(cerca); }
      else ['x0', 'y0'].forEach(function (k) { cerca.b[k] = Math.min(cerca.b[k], o.b[k]); }), ['x1', 'y1'].forEach(function (k) { cerca.b[k] = Math.max(cerca.b[k], o.b[k]); });
      o.g = cerca;
    });
    var arriba = 0, abajo = 0;
    grupos.forEach(function (g) {
      g.cx = (g.b.x0 + g.b.x1) / 2; g.cy = (g.b.y0 + g.b.y1) / 2;
      if (g.r === 'pie') { g.t0 = BAR * 1.35; return; }
      if (g.cy < my) { g.sup = true; g.t0 = g.txt ? (arriba++) * .38 - .35 : -1; }
      else { g.golpe = !g.txt && abajo === 0; g.t0 = BAR + (abajo++) * .4; }
    });
    var tp = arriba ? .7 : -.12, ade = arriba ? 0 : BAR / 2; // sin título arriba, el producto abre el video
    if (ade) grupos.forEach(function (g) { if (!g.sup) g.t0 -= ade; });
    return { ops: ops, prod: prod, W: W, H: H, tp: tp };
  }

  function mover(o, t, s) { // devuelve [matriz, opacidad]
    var W = s.W, H = s.H, M = new DOMMatrix(), al = 1, p, k;
    var escalar = function (cx, cy, e, g) { M.translateSelf(cx, cy); if (g) M.rotateSelf(g); M.scaleSelf(e, e); M.translateSelf(-cx, -cy); };
    if (o.r === 'fondo') { if (o.k === 'drawImage') escalar(W / 2, H * .55, 1.02 + .1 * t / DUR); }
    else if (o.r === 'producto') {
      var b = s.prod.b, cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2; p = pr(t, s.tp, .8); k = reb(p); al = lim(p * 4);
      M.translateSelf(0, (1 - k) * H * .3 + (1 + Math.sin(t * 2)) * 6 * sal(pr(t, 1.5, 1)));
      escalar(cx, cy, (.72 + .28 * k) * (1 - .05 * Math.pow(Math.sin(Math.PI * 2 * pr(t, 1.5, DUR - 1.5)), 2)), (1 - k) * -7 + Math.sin(t * 1.3) * .7 * sal(pr(t, 1.5, 1)));
    } else if (o.r === 'apoyo') al = sal(pr(t, s.tp + .2, .5));
    else if (o.g) {
      var g = o.g;
      if (g.r === 'pie') { k = sal(pr(t, g.t0, .45)); M.translateSelf(0, (1 - k) * (H - g.b.y0 + 20)); }
      else if (g.t0 >= 0 || g.txt) {
        p = pr(t, g.t0, g.golpe ? .28 : .4);
        if (g.golpe) { k = sal(p); al = lim(p * 3); var z = 1; [BAR * 2.5, BAR * 3.5].forEach(function (q) { z += .07 * Math.sin(Math.PI * pr(t, q, .4)); }); escalar(g.cx, g.cy, (1.9 - .9 * k) * z, (1 - k) * 8); }
        else { k = reb(p); al = lim(p * 3); M.translateSelf(0, (1 - k) * (g.sup ? -40 : 40)); escalar(g.cx, g.cy, .8 + .2 * k); }
      }
    }
    return [M, al];
  }

  function trazar(x, o, A) {
    P.beginPath.call(x);
    o.cam.forEach(function (c) { x.setTransform(A.multiply(c.m)); x[c.k].apply(x, c.a); });
  }
  function cuadro(x, s, t) {
    x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; x.filter = 'none'; x.shadowColor = 'transparent';
    x.fillStyle = '#fff'; x.fillRect(0, 0, s.W, s.H);
    var quieto = new DOMMatrix(), nivel = 0;
    s.ops.forEach(function (o, i) {
      if (o.k === 'save') { x.save(); nivel++; return; }
      if (o.k === 'restore') { if (nivel) { x.restore(); nivel--; } return; }
      if (o.k === 'clip') {
        var sig = null; for (var j = i + 1; j < s.ops.length && !sig; j++) if (s.ops[j].e) sig = s.ops[j];
        var C = sig ? mover(sig, t, s)[0] : quieto;
        if (o.cam) { trazar(x, o, C); x.setTransform(C.multiply(o.m)); x.clip.apply(x, o.a); } else { x.setTransform(C.multiply(o.m)); x.clip.apply(x, o.a); }
        return;
      }
      var r = mover(o, t, s), A = r[0]; if (r[1] <= 0) return;
      ESTILO.forEach(function (k) { if (k in o.e) x[k] = o.e[k]; }); x.setLineDash(o.dash); x.globalAlpha = o.e.globalAlpha * r[1];
      var pintar = function (B) { if (o.cam) trazar(x, o, B); x.setTransform(B.multiply(o.m)); x[o.k].apply(x, o.a); };
      if (o.r === 'nieve') { var v = 40 + (i % 5) * 14, d = (t * v) % s.H, l = Math.sin(t * .9 + i) * 10; pintar(new DOMMatrix([1, 0, 0, 1, l, d])); pintar(new DOMMatrix([1, 0, 0, 1, l, d - s.H])); }
      else pintar(A);
    });
    while (nivel--) x.restore();
  }

  // Música propia, sin derechos de terceros ni efectos de sonido.
  async function musica(cual, archivo) {
    var SR = 48000, o = new OfflineAudioContext(2, Math.ceil(DUR * SR), SR), out = o.createGain(); out.connect(o.destination);
    out.gain.setValueAtTime(.8, 0); out.gain.setValueAtTime(.8, DUR - 1.1); out.gain.linearRampToValueAtTime(0, DUR - .02);
    if (cual === 'propia') {
      if (!archivo) throw new Error('Elegí tu archivo de música.');
      var bu; try { bu = await o.decodeAudioData(await archivo.arrayBuffer()); } catch (_) { throw new Error('No pude leer esa música. Probá con un MP3.'); }
      var s0 = o.createBufferSource(); s0.buffer = bu; s0.loop = true; s0.connect(out); s0.start(0); return o.startRendering();
    }
    var al = cual === 'alegre', B = BAR / 4, com = o.createDynamicsCompressor(); com.threshold.value = -16; com.ratio.value = 3; com.connect(out);
    var hz = function (m) { return 440 * Math.pow(2, (m - 69) / 12); };
    var nota = function (m, t, d, v, tp, fc, pan) { var s = o.createOscillator(), g = o.createGain(), l = o.createBiquadFilter(), p = o.createStereoPanner(); s.type = tp; s.frequency.value = hz(m); l.type = 'lowpass'; l.frequency.setValueAtTime(fc, t); l.frequency.exponentialRampToValueAtTime(Math.max(200, fc * .3), t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .008); g.gain.exponentialRampToValueAtTime(.0008, t + d); p.pan.value = pan || 0; s.connect(l).connect(g).connect(p).connect(com); s.start(t); s.stop(t + d + .02); };
    var r = o.createBuffer(1, SR, SR), rd = r.getChannelData(0), sem = 7; for (var i = 0; i < SR; i++) { sem = (sem * 16807) % 2147483647; rd[i] = sem / 1073741823 - 1; }
    var ruido = function (t, d, v, f) { var s = o.createBufferSource(), g = o.createGain(), h = o.createBiquadFilter(); s.buffer = r; h.type = 'highpass'; h.frequency.value = f; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0005, t + d); s.connect(h).connect(g).connect(com); s.start(t, 0, d + .02); };
    var bombo = function (t) { var s = o.createOscillator(), g = o.createGain(); s.frequency.setValueAtTime(130, t); s.frequency.exponentialRampToValueAtTime(46, t + .11); g.gain.setValueAtTime(.75, t); g.gain.exponentialRampToValueAtTime(.001, t + .26); s.connect(g).connect(com); s.start(t); s.stop(t + .3); };
    var AC = [[57, 60, 64], [53, 57, 60], [60, 64, 67], [55, 59, 62], [60, 64, 67]], ME = [[76, 0, 72, 76, 0, 79, 76, 0], [77, 0, 72, 77, 0, 81, 77, 0], [79, 0, 76, 79, 0, 84, 79, 76], [74, 0, 79, 74, 0, 83, 79, 0], [84, 0, 79, 76, 0, 79, 84, 0]];
    AC.forEach(function (a, b) {
      var t0 = b * BAR; a.forEach(function (m, i) { nota(m, t0, BAR * 1.05, .07, 'sawtooth', 900, (i - 1) * .5); });
      for (var q = 0; q < 8; q++) {
        var t = t0 + q * B / 2;
        if (al && b > 0) { if (q % 2) a.forEach(function (m, i) { nota(m + 12, t, .2, .075, 'square', 2400, (i - 1) * .4); }); else bombo(t); ruido(t + (q % 2 ? 0 : B / 4), .045, .07, 8000); if (q === 2 || q === 6) ruido(t, .15, .2, 1600); }
        if (!al && b > 0) { if (q === 0 || q === 5) bombo(t); if (q === 4) ruido(t, .12, .09, 2200); }
        if (b > 0 && (al || q % 4 === 0)) nota(a[0] - 24, t, al ? .2 : .42, al && q % 2 ? .2 : .27, 'triangle', 900);
        var n = ME[b][q]; if (n && (al || q % 2 === 0)) nota(n, t, al ? .32 : .7, .13, 'triangle', 4200, q % 2 ? .25 : -.25);
      }
    });
    return o.startRendering();
  }

  function cargarMotor() {
    if (window.Mp4Muxer) return Promise.resolve();
    return new Promise(function (ok, no) { var s = document.createElement('script'); s.src = BASE + 'mp4-muxer.js'; s.onload = ok; s.onerror = function () { no(new Error('No se pudo cargar una parte. Revisá tu conexión.')); }; document.head.append(s); });
  }

  // Arma la versión 9:16 del mismo diseño y vuelve a dejar el formato que estaba elegido.
  function preparar() {
    var radios = [].slice.call(document.querySelectorAll('input[name=formato]')), antes = radios.find(function (r) { return r.checked; }), alto = radios.find(function (r) { return r.value === 'story'; });
    try { if (alto) alto.checked = true; var ops = grabar(); return separar(ops, lz.width, lz.height); }
    finally { if (antes) antes.checked = true; dibujar(); if (typeof dibujarGuias === 'function') dibujarGuias(); }
  }

  var caja = document.createElement('div'); caja.id = 'cajaVideo';
  caja.innerHTML = '<style>#cajaVideo{max-width:520px;margin:18px auto 0;text-align:left}#cajaVideo .dosb{display:grid;grid-template-columns:1fr 1fr;gap:10px}#cajaVideo button,#cajaVideo a.bj{display:block;width:100%;min-height:50px;padding:12px;border-radius:10px;border:0;background:#4f46e5;color:#fff;font:700 17px Barlow,sans-serif;cursor:pointer;text-align:center;text-decoration:none}#cajaVideo button:disabled{opacity:.55;cursor:default}#cajaVideo label{display:block;font-weight:600;margin:12px 0 5px}#cajaVideo select,#cajaVideo input{width:100%;padding:10px;border:1px solid #8f8da6;border-radius:8px;font:inherit;background:#fff;color:inherit}#cajaVideo video{display:block;width:100%;max-width:300px;aspect-ratio:9/16;margin:12px auto;border-radius:10px;background:#ddd}#cajaVideo progress{width:100%;margin-top:10px;accent-color:#4f46e5}#cajaVideo [hidden]{display:none!important}#cvMsg{margin-top:10px;font-weight:600}</style>' +
    '<div class="dosb"><button type="button" id="cvImg">Descargar imagen</button><button type="button" id="cvVid">Descargar video</button></div>' +
    '<label for="cvMus">Música del video</label><select id="cvMus"><option value="alegre">Alegre</option><option value="tranqui">Tranquila</option><option value="propia">Subir mi música</option></select>' +
    '<div id="cvProp" hidden><label for="cvArch">Archivo de música que tengas permiso para publicar</label><input id="cvArch" type="file" accept="audio/*"></div>' +
    '<progress id="cvProg" max="1" value="0" hidden></progress><p id="cvMsg" role="status"></p><video id="cvVer" controls playsinline hidden></video><a id="cvBajar" class="bj" hidden>Descargar de nuevo</a>';
  var lugar = lz.closest('section') || lz.parentElement.parentElement; lugar.append(caja);
  var decir = function (t) { $('cvMsg').textContent = t; }, ocupado = false, url = null;

  // avisar: lo usa el botón Publicar. Con él no se descarga: devuelve el video y va contando el avance.
  async function crear(avisar) {
    var sinVideo = 'Este navegador no puede crear videos. Abrilo en Chrome actualizado, en la computadora.';
    if (avisar && ocupado) throw new Error('ya se está creando un video. Esperá a que termine y probá de nuevo.');
    if (ocupado) return; if (!avisar) caja.scrollIntoView({ block: 'center', behavior: 'smooth' });
    if (!window.VideoEncoder || !window.AudioEncoder) { if (avisar) throw new Error(sinVideo); return decir(sinVideo); }
    ocupado = true; $('cvVid').disabled = true; $('cvVer').pause(); $('cvVer').hidden = $('cvBajar').hidden = true;
    var ve, ae;
    try {
      var s = preparar(); if (!s) throw new Error('primero traé un producto o subí su foto.');
      $('cvProg').hidden = false; $('cvProg').value = 0; decir('Preparando el video…');
      await cargarMotor(); var au = await musica($('cvMus').value, $('cvArch').files[0]);
      var vc = { codec: 'avc1.640028', width: s.W, height: s.H, bitrate: 8e6, framerate: FPS }, aac = { codec: 'mp4a.40.2', sampleRate: 48000, numberOfChannels: 2, bitrate: 160000 };
      if (!(await VideoEncoder.isConfigSupported(vc)).supported) throw new Error('este navegador no puede crear MP4. Probá en Chrome, en la computadora.');
      var esAac = (await AudioEncoder.isConfigSupported(aac)).supported, falla = null, ko = function (e) { falla = e; };
      var mx = new Mp4Muxer.Muxer({ target: new Mp4Muxer.ArrayBufferTarget(), video: { codec: 'avc', width: s.W, height: s.H, frameRate: FPS }, audio: { codec: esAac ? 'aac' : 'opus', sampleRate: 48000, numberOfChannels: 2 }, fastStart: 'in-memory', firstTimestampBehavior: 'offset' });
      ve = new VideoEncoder({ output: function (c, m) { mx.addVideoChunk(c, m); }, error: ko }); ve.configure(vc);
      ae = new AudioEncoder({ output: function (c, m) { mx.addAudioChunk(c, m); }, error: ko }); ae.configure(esAac ? aac : Object.assign({}, aac, { codec: 'opus' }));
      var L = au.getChannelData(0), R = au.getChannelData(au.numberOfChannels > 1 ? 1 : 0);
      for (var i = 0; i < L.length; i += 4800) { var n = Math.min(4800, L.length - i), b = new Float32Array(n * 2); b.set(L.subarray(i, i + n)); b.set(R.subarray(i, i + n), n); var ad = new AudioData({ format: 'f32-planar', sampleRate: 48000, numberOfFrames: n, numberOfChannels: 2, timestamp: i / 48000 * 1e6, data: b }); ae.encode(ad); ad.close(); }
      var c = document.createElement('canvas'); c.width = s.W; c.height = s.H; var x = c.getContext('2d'), N = Math.round(DUR * FPS);
      for (i = 0; i < N; i++) {
        if (falla) throw falla; cuadro(x, s, i / FPS);
        var f = new VideoFrame(c, { timestamp: i * 1e6 / FPS, duration: 1e6 / FPS }); ve.encode(f, { keyFrame: i % 60 === 0 }); f.close();
        while (ve.encodeQueueSize > 6 && !falla) await new Promise(function (r) { setTimeout(r, 4); });
        if (i % 8 === 0) { $('cvProg').value = i / N; decir('Creando el video… ' + Math.round(i / N * 100) + ' %'); if (avisar) avisar(i / N); await new Promise(function (r) { setTimeout(r, 0); }); }
      }
      await ve.flush(); await ae.flush(); if (falla) throw falla; mx.finalize();
      var archivo = new Blob([mx.target.buffer], { type: 'video/mp4' });
      if (url) URL.revokeObjectURL(url); url = URL.createObjectURL(archivo);
      var pn = $('prodNombre'), nom = (pn && pn.value || 'producto').toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'producto';
      $('cvVer').src = url; $('cvVer').hidden = false; $('cvBajar').href = url; $('cvBajar').download = 'reel-' + nom + '.mp4'; $('cvBajar').hidden = false;
      if (avisar) { decir('Listo, el video está en la ventana de Publicar.'); return { blob: archivo, aac: esAac }; }
      $('cvBajar').click();
      decir(esAac ? 'Listo, se descargó tu video de 1080 × 1920. Miralo antes de publicarlo.' : 'Listo, pero el audio de este navegador puede fallar en Instagram. Mejor crealo en Chrome, en la computadora.');
    } catch (e) { decir('No se pudo crear el video: ' + (e.message || e)); if (avisar) throw e; }
    finally { [ve, ae].forEach(function (e) { if (e && e.state !== 'closed') e.close(); }); $('cvProg').hidden = true; $('cvVid').disabled = false; ocupado = false; }
  }
  $('cvVid').onclick = function () { crear(); };
  $('cvImg').onclick = function () { $('btnDescargar').click(); };
  $('cvMus').onchange = function () { $('cvProp').hidden = $('cvMus').value !== 'propia'; };
  document.addEventListener('click', function (e) { // "Un video" hace el video de esta misma imagen
    if (!e.target.closest || !e.target.closest('#quiereVid')) return;
    e.preventDefault(); e.stopImmediatePropagation(); crear();
  }, true);
  var pb = document.createElement('script'); pb.src = BASE + 'publicar-armador.js'; document.head.append(pb); // botón Publicar
  window.SocialBotVideo = { preparar: preparar, cuadro: cuadro, DUR: DUR, crear: crear };
})();
