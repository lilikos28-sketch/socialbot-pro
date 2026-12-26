// Botón "Publicar" del armador y de video.html: vista previa, elección de imagen o video, formato y redes, y OK antes de publicar.
// También el botón "Compartir en WhatsApp": le pasa el archivo y el texto al menú de compartir del celular, sin conectar ninguna cuenta.
// No dibuja nada propio: le pide al armador el mismo diseño en cada formato. Si algo falla, la pieza queda en publicar.html.
(function () {
  'use strict';
  var lz = document.getElementById('lienzo'), caja = document.getElementById('cajaVideo'), F = window.SocialBotFuente; // F: la da video.html, que solo hace videos
  if ((!F && (!lz || !caja || typeof dibujar !== 'function')) || window.__publicar) return; window.__publicar = 1;
  var SITIO = 'https://socialbot-pro.vercel.app', SUBIR = 'https://masizjjfngudxlpwyotj.supabase.co/storage/v1/object/redes-ofertasonline/', LLAVE = 'oo_dispositivo';
  var KEY_SB = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im1hc2l6ampmbmd1ZHhscHd5b3RqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzc5NDgxNzQsImV4cCI6MjA5MzUyNDE3NH0._ZftZI5Or9_svrPfZ0mx5IoNzwoztIXcYOdkMmXaMAY'; // clave pública
  var ZONA = { arriba: 230, abajo: 300 }; // lo que tapa Instagram en una historia de 1080 × 1920 (igual que el armador)
  var NOMBRE = { post: 'Publicación', reel: 'Reel', historia: 'Historia' }, ESPERAS = [10, 15, 20, 30, 30, 45, 45, 60, 60]; // segundos entre consultas: unos 5 minutos
  var ESTADO = { publicada: 'publicada', error: 'error', pendiente: 'error' };
  var real = false, ocupado = false, vistas = {}, piezas = null, clip = null, creando = false, falloVideo = '', vuelta = 0, wsp = false; // wsp: la ventana está abierta para compartir en WhatsApp
  var valor = function (i) { var e = document.getElementById(i); return e ? e.value.trim() : ''; };
  var y = function (l) { return l.join(' e ').replace(' e Facebook', ' y Facebook'); };

  if (!F) F = {
    despues: caja.querySelector('.dosb'), clase: '', imagen: true,
    nombre: function () { return valor('prodNombre'); }, precio: function () { return valor('prodPrecio'); }, texto: function () { return valor('txt'); }, enlace: function () { return valor('prodLink'); }, specs: function () { return valor('prodSpecs'); },
    problema: function () { return window.SocialBotTextos.problema(); },
    musica: function () { return document.getElementById('cvMus').selectedOptions[0].textContent; },
    video: function (avisar) { return window.SocialBotVideo.crear(avisar); }
  };

  var btn = document.createElement('button');
  btn.type = 'button'; btn.id = 'pubAbrir'; btn.textContent = 'Publicar'; btn.style.marginTop = '10px';
  btn.className = F.clase; F.despues.after(btn);
  var btnW = document.createElement('button');
  btnW.type = 'button'; btnW.id = 'pubWsp'; btnW.textContent = 'Compartir en WhatsApp'; btnW.style.marginTop = '10px'; btn.after(btnW);

  var d = document.createElement('dialog'); d.id = 'pub'; d.setAttribute('aria-labelledby', 'pubT');
  d.innerHTML = '<style>#pub{width:min(620px,calc(100vw - 24px));max-height:92vh;overflow:auto;margin:auto;padding:18px;border:0;border-radius:14px;background:#fff;color:#17162b;font:16px/1.45 Barlow,system-ui,sans-serif}#pub::backdrop{background:rgba(20,18,50,.6)}#pub h2{margin:0 0 8px;font-size:22px}#pub p{margin:8px 0}#pub [hidden]{display:none!important}#pub label{display:block;font-weight:600;margin:12px 0 5px}#pub input:not([type=checkbox]):not([type=radio]),#pub textarea{width:100%;box-sizing:border-box;padding:10px;border:1px solid #8f8da6;border-radius:8px;font:inherit;background:#fff;color:inherit}#pub fieldset{border:0;padding:0;margin:12px 0 0;min-width:0}#pub legend{font-weight:600;padding:0;margin-bottom:5px}#pub .pubO{display:grid;grid-template-columns:1fr 1fr;gap:10px}#pub .pubO label{display:flex;align-items:center;gap:8px;margin:0;padding:11px;border:1px solid #8f8da6;border-radius:8px;cursor:pointer}#pub .pubL{display:flex;align-items:center;gap:8px;margin:0 0 8px;font-weight:500}#pub .pubO input,#pub .pubL input{width:20px;height:20px;margin:0;accent-color:#4f46e5}#pub .pubV{display:flex;gap:12px;justify-content:center;align-items:flex-start;margin-top:14px}#pub figure{margin:0;min-width:0;text-align:center}#pub figcaption{font-size:14px;font-weight:600;margin-bottom:4px}#pub progress{width:100%;accent-color:#4f46e5}#pub img,#pub video{display:block;max-width:100%;max-height:44vh;margin:auto;border:1px solid #dcdbe6;border-radius:8px}#pub .pubA{background:#ffe600;border-radius:8px;padding:10px}#pub .pubR{background:#fff;border:2px solid #c00;border-radius:8px;padding:10px}#pub .pubF{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:14px}#pub button{min-height:48px;padding:10px;border-radius:10px;border:1px solid #4f46e5;background:#fff;color:#3b33c4;font:700 16px Barlow,system-ui,sans-serif;cursor:pointer}#pub button.pubSi{background:#4f46e5;color:#fff}#pub button:disabled{opacity:.55;cursor:default}#pubMsg{font-weight:600;white-space:pre-line;overflow-wrap:anywhere}</style>' +
    '<h2 id="pubT">Así va a quedar</h2>' +
    '<form id="pubLogin" hidden><label for="pubClave">Tu código de 8 números</label><input id="pubClave" type="password" inputmode="numeric" pattern="[0-9]{8}" maxlength="8" title="8 números" autocomplete="off" required><p>Este dispositivo queda recordado. El código se pone y se cambia en <a href="' + SITIO + '/publicar.html#codigo" target="_blank" rel="noopener">el panel</a>.</p><div class="pubF"><button type="button" class="pubNo">Cancelar</button><button class="pubSi">Entrar</button></div></form>' +
    '<form id="pubForm" hidden><p id="pubModo"></p>' +
    '<fieldset id="pubMedio"><legend>¿Qué publicás?</legend><div class="pubO"><label><input type="radio" name="pubQue" id="pubImg">Imagen</label><label><input type="radio" name="pubQue" id="pubVid">Video</label></div></fieldset>' +
    '<fieldset id="pubComo"><legend>¿Cómo sale?</legend><div class="pubO"><label><input type="checkbox" id="pubPost"><span id="pubPostN"></span></label><label><input type="checkbox" id="pubHist">Historia</label></div></fieldset>' +
    '<fieldset id="pubDonde"><legend>¿Dónde sale?</legend><div class="pubO"><label><input type="checkbox" id="pubF">Facebook</label><label><input type="checkbox" id="pubI">Instagram</label></div></fieldset>' +
    '<div class="pubV"><figure id="pubVpost"><figcaption>Publicación</figcaption><img alt="Así sale la publicación"></figure><figure id="pubVhistoria"><figcaption>Historia</figcaption><img alt="Así sale la historia"></figure><figure id="pubVvideo"><figcaption>Este es el video que sale</figcaption><video controls muted playsinline preload="auto"></video></figure></div>' +
    '<div id="pubCrea"><p id="pubCreaT"></p><progress max="1" value="0"></progress><button type="button" id="pubOtra">Crear el video de nuevo</button></div>' +
    '<p id="pubNota"></p><div id="pubCfb"><label for="pubFb">Texto para Facebook</label><label class="pubL"><input type="checkbox" id="pubLink"><span>Agregar enlace del producto</span></label><textarea id="pubFb" rows="7"></textarea></div><div id="pubCig"><label for="pubIg">Texto para Instagram</label><textarea id="pubIg" rows="7" maxlength="2200"></textarea></div><div id="pubCwsp"><label for="pubTw">Texto para WhatsApp</label><textarea id="pubTw" rows="7"></textarea></div>' +
    '<p id="pubRes"></p><div class="pubF"><button type="button" class="pubNo">Cancelar</button><button class="pubSi" id="pubOk"></button></div></form>' +
    '<p id="pubMsg" role="status"></p><a id="pubPanel" href="' + SITIO + '/publicar.html" target="_blank" rel="noopener" hidden>Abrir el panel</a><p><button type="button" class="pubNo" id="pubCerrar" hidden>Cerrar</button></p>';
  document.body.append(d);
  var $ = function (i) { return d.querySelector('#' + i); };
  var decir = function (t) { $('pubMsg').textContent = t || ''; if (t) $('pubMsg').scrollIntoView({ block: 'nearest' }); };
  var mostrar = function (cual) { $('pubLogin').hidden = cual !== 'login'; $('pubForm').hidden = cual !== 'form'; $('pubCerrar').hidden = !!cual; };

  // Pide al armador el diseño en un formato, lo copia y deja todo como estaba. De paso mira dónde cayó cada texto.
  function pintar(formato) {
    var radios = [].slice.call(document.querySelectorAll('input[name=formato]')), antes = radios.find(function (r) { return r.checked; });
    var x = lz.getContext('2d'), P = CanvasRenderingContext2D.prototype, c = document.createElement('canvas'), tapado = false, cortado = false;
    try {
      radios.forEach(function (r) { r.checked = r.value === formato; });
      x.fillText = function (s, a, b, max) {
        var m = P.measureText.call(x, s), M = P.getTransform.call(x), an = max ? Math.min(max, m.width) : m.width, al = x.textAlign;
        var x0 = a - (al === 'center' ? an / 2 : al === 'right' || al === 'end' ? an : 0), h = lz.height;
        if (String(s).trim()) {
          if (M.e + M.a * x0 < 0 || M.e + M.a * (x0 + an) > lz.width) cortado = true;
          if (formato === 'story' && (M.f + M.d * (b - m.actualBoundingBoxAscent) < ZONA.arriba || M.f + M.d * (b + m.actualBoundingBoxDescent) > h - ZONA.abajo)) tapado = true;
        }
        return P.fillText.apply(x, arguments);
      };
      dibujar();
      c.width = lz.width; c.height = lz.height; var k = c.getContext('2d'); k.fillStyle = '#fff'; k.fillRect(0, 0, c.width, c.height); k.drawImage(lz, 0, 0);
    } finally { delete x.fillText; radios.forEach(function (r) { r.checked = r === antes; }); dibujar(); }
    return new Promise(function (ok, no) { c.toBlob(function (b) { if (b) ok({ blob: b, url: URL.createObjectURL(b), w: c.width, h: c.height, tapado: tapado, cortado: cortado }); else no(new Error('no pude leer la imagen')); }, 'image/jpeg', .92); });
  }

  // Al poner bien el código, el servidor le da a este dispositivo una llave propia. El código no se guarda acá.
  var memoria = '';
  var llave = function () { try { return localStorage.getItem(LLAVE) || memoria; } catch (_) { return memoria; } };
  var recordar = function (v) { memoria = v; try { if (v) localStorage.setItem(LLAVE, v); else localStorage.removeItem(LLAVE); } catch (_) { /* sin memoria: lo pide de nuevo la próxima vez */ } };
  async function api(cuerpo) {
    var h = { 'content-type': 'application/json' }; if (cuerpo.accion !== 'entrar') h.authorization = 'Dispositivo ' + llave();
    var r = await fetch(SITIO + '/api/publicar-redes', { method: 'POST', headers: h, body: JSON.stringify(cuerpo) });
    return r.json();
  }
  // El texto que está en la página o, si no hay, uno nuevo del producto que se ve.
  function textoInicial() {
    var T = window.SocialBotTextos, t = F.texto();
    return t ? T.completar(t) : T.armar({ nombre: F.nombre(), precio: F.precio(), specs: F.specs() }, vuelta);
  }

  var esVideo = function () { return $('pubVid').checked; };
  // El link que se pegó para traer el producto.
  var enlace = function () { var l = F.enlace(); return !l || /^https?:\/\//i.test(l) ? l : 'https://' + l; };
  var conEnlace = function (t) { return window.SocialBotTextos.conEnlace(t, enlace()); };
  $('pubLink').onchange = function () { var e = $('pubFb'); e.value = this.checked ? conEnlace(e.value) : window.SocialBotTextos.sinEnlace(e.value, enlace()); actualizar(); };
  var compartible = function () { try { return navigator.canShare({ files: [new File(['x'], 'x.jpg', { type: 'image/jpeg' })] }); } catch (_) { return false; } };
  async function compartir() { // sin esperas antes de share(): el celular solo lo permite justo después del toque
    var video = esVideo(), f = new File([video ? clip.blob : vistas.historia.blob], video ? 'ofertasonline.mp4' : 'ofertasonline.jpg', { type: video ? 'video/mp4' : 'image/jpeg' });
    var texto = $('pubTw').value, copiado = navigator.clipboard ? navigator.clipboard.writeText(texto).then(function () { return true; }, function () { return false; }) : false;
    $('pubVvideo').querySelector('video').pause(); ocupado = true;
    try {
      await navigator.share({ files: [f], text: texto });
      decir('Listo.' + (await copiado ? ' Si WhatsApp no cargó el texto, pegalo: ya quedó copiado.' : ''));
    } catch (x) { decir(x.name === 'AbortError' ? 'No se compartió.' : 'No se pudo abrir el menú de compartir: ' + (x.message || x)); }
    ocupado = false;
  }
  var tipos = function () { return [$('pubPost').checked && (esVideo() ? 'reel' : 'post'), $('pubHist').checked && 'historia'].filter(Boolean); };
  var redes = function () { return [$('pubF').checked && 'Facebook', $('pubI').checked && 'Instagram'].filter(Boolean); };
  function actualizar() {
    var t = tipos(), r = redes(), video = esVideo(), hist = t.includes('historia'), texto = t.length > (hist ? 1 : 0), notas = [];
    var tapado = !!vistas.historia && vistas.historia.tapado, cortado = !!vistas.post && ((t.includes('post') && vistas.post.cortado) || ((hist || video) && vistas.historia.cortado));
    $('pubT').textContent = wsp ? 'Compartir en WhatsApp' : 'Así va a quedar';
    $('pubMedio').querySelector('legend').textContent = wsp ? '¿Qué compartís?' : '¿Qué publicás?';
    $('pubVhistoria').querySelector('figcaption').textContent = wsp ? 'Así se comparte' : 'Historia';
    ['pubModo', 'pubComo', 'pubDonde'].forEach(function (i) { $(i).hidden = wsp; }); $('pubCwsp').hidden = !wsp;
    if (wsp) { t = ['historia']; r = []; hist = true; texto = false; }
    $('pubPostN').textContent = NOMBRE[video ? 'reel' : 'post'];
    $('pubVpost').hidden = video || !texto; $('pubVhistoria').hidden = video || !hist; $('pubVvideo').hidden = !video || !clip;
    $('pubCrea').hidden = !video || !!clip; $('pubCrea').querySelector('progress').hidden = !creando; $('pubOtra').hidden = creando;
    $('pubCreaT').textContent = creando ? 'Creando el video, puede tardar un minuto. Dejá esta página a la vista.' : falloVideo;
    $('pubCfb').hidden = !texto || !r.includes('Facebook'); $('pubCig').hidden = !texto || !r.includes('Instagram');
    $('pubFb').required = !$('pubCfb').hidden; $('pubIg').required = !$('pubCig').hidden;
    if (video && clip) notas.push('Dura ' + clip.dura + ' segundos. Arranca sin sonido: tocá el parlante para escuchar la música (' + F.musica() + '). ' + (wsp ? 'Se comparte' : 'En tus redes sale') + ' con música.');
    if (hist && !wsp) notas.push('La historia sale solo con ' + (video ? 'el video' : 'la imagen') + ', sin texto aparte.');
    if ((hist || video) && tapado && !wsp) notas.push('⚠️ Hay un texto en la zona que tapa Instagram. Acortá los datos o cambiá el estilo antes de publicar.');
    if (cortado) notas.push('⚠️ Hay un texto que se corta en los costados. Conviene acortar el nombre o las características.');
    // Freno: un texto de otro producto no sale.
    var ajeno = ['pubFb', 'pubIg', 'pubTw'].some(function (i) { return !$(i).parentNode.hidden && !window.SocialBotTextos.corresponde($(i).value, F.nombre()); });
    if (ajeno) notas.push('⛔ El texto no corresponde al producto de la imagen (' + F.nombre() + '). Corregilo para poder seguir.');
    $('pubNota').textContent = notas.join(' '); $('pubNota').hidden = !notas.length;
    if (wsp) {
      var puede = compartible();
      if (!enlace()) notas.push('No pegaste el link del producto, así que el texto va sin enlace.');
      $('pubNota').textContent = notas.join(' '); $('pubNota').hidden = !notas.length;
      $('pubRes').textContent = puede ? 'Se abre el menú de compartir: elegí WhatsApp y después Mi estado.' : 'Desde acá no se le puede pasar el archivo a WhatsApp. Abrí el SocialBot en el celular, con Chrome (o Safari en iPhone).';
      $('pubOk').textContent = 'Compartir ' + (video ? 'video' : 'imagen'); $('pubOk').disabled = !puede || ajeno || (video && !clip);
      return;
    }
    var falta = !t.length || !r.length;
    $('pubRes').textContent = falta ? 'Elegí al menos una opción de cada grupo.' : 'Va a salir ' + (video ? 'UN VIDEO' : 'UNA IMAGEN') + ' como ' + y(t.map(function (k) { return NOMBRE[k]; })) + ' en ' + y(r) + '.';
    if (!piezas) $('pubOk').textContent = real ? 'Aprobar y publicar ' + (video ? 'video' : 'imagen') : 'Probar sin publicar';
    $('pubOk').disabled = falta || ajeno || (video && !clip) || ((hist || video) && tapado);
  }
  // Pide el mismo video que se descarga y lo muestra acá, quieto y sin sonido.
  async function hacerVideo() {
    if (clip || creando) return;
    var esta = vuelta, ver = $('pubVvideo').querySelector('video'), url; creando = true; falloVideo = ''; $('pubCrea').querySelector('progress').value = 0; actualizar();
    try {
      var v = await F.video(function (n) { $('pubCrea').querySelector('progress').value = n; });
      if (!v.aac) throw new Error(wsp ? 'este navegador no puede ponerle la música. Actualizá Chrome o compartí la imagen.' : 'el audio de este navegador puede fallar en Instagram. Abrilo en Chrome, en la computadora.');
      if (v.blob.size > 48e6) throw new Error('el video quedó muy pesado.');
      url = URL.createObjectURL(v.blob);
      await new Promise(function (ok, no) { ver.onloadedmetadata = ok; ver.onerror = function () { no(new Error('no pude abrir el video creado.')); }; ver.src = url; });
      if (ver.videoWidth !== 1080 || ver.videoHeight !== 1920) throw new Error('el video no quedó en 1080 × 1920.');
      if (esta === vuelta) { ver.muted = true; clip = { blob: v.blob, url: url, dura: Math.round(ver.duration) }; url = null; }
    } catch (x) { if (esta === vuelta) falloVideo = 'No se pudo crear el video: ' + (x.message || x); }
    if (url) URL.revokeObjectURL(url);
    creando = false; if (d.open && esta === vuelta) actualizar(); else if (d.open && esVideo()) hacerVideo();
  }
  $('pubImg').onchange = $('pubVid').onchange = function () { actualizar(); if (esVideo()) hacerVideo(); else $('pubVvideo').querySelector('video').pause(); };
  $('pubOtra').onclick = hacerVideo;
  ['pubPost', 'pubHist', 'pubF', 'pubI'].forEach(function (i) { $(i).onchange = actualizar; });
  ['pubFb', 'pubIg', 'pubTw'].forEach(function (i) { $(i).oninput = actualizar; });
  var trabar = function (si) { [].forEach.call(d.querySelectorAll('fieldset,textarea,#pubLink'), function (e) { e.disabled = si; }); };

  async function seguir() { // con la sesión lista: mira en qué modo está y muestra la vista previa
    decir('Revisando la conexión…');
    var e = await api({ accion: 'estado' });
    if (e.codigo) { recordar(''); mostrar('login'); $('pubClave').focus(); return decir(''); }
    if (!e.ok) { mostrar(''); return decir(e.error || 'No pude entrar'); }
    if (!e.conectado) { mostrar(''); return decir('Las redes no están conectadas: ' + (e.detalle || '')); }
    real = e.real === true;
    $('pubModo').className = real ? 'pubR' : 'pubA';
    $('pubModo').textContent = (real ? 'PUBLICACIÓN REAL: al tocar “Aprobar y publicar” sale en tus redes. ' : 'MODO PRUEBA: no se publica nada. ') + 'Cuentas: ' + e.pagina + ' (Facebook) y @' + e.instagram + ' (Instagram).';
    mostrar('form'); decir(''); actualizar(); if (esVideo()) hacerVideo();
  }
  async function abrir(paraWsp) {
    if (ocupado) return;
    wsp = paraWsp === true;
    decir(''); mostrar(''); $('pubPanel').hidden = true; if (!d.open) d.showModal();
    if (!window.SocialBotTextos || !window.SocialBotVieja) return decir('No se cargó una parte de la página. Actualizala y probá de nuevo.');
    ocupado = true; decir('Revisando…'); var vieja = await window.SocialBotVieja.revisar(); ocupado = false;
    if (vieja) return decir('Esta página quedó vieja. Actualizala antes de seguir: tocá Cerrar y después “Actualizar ahora”, arriba de todo.');
    var pero = F.problema(); if (pero) return decir(pero);
    decir(''); ocupado = true; piezas = null; trabar(false); vuelta++; falloVideo = '';
    if (clip) { $('pubVvideo').querySelector('video').removeAttribute('src'); URL.revokeObjectURL(clip.url); clip = null; }
    try {
      Object.keys(vistas).forEach(function (k) { URL.revokeObjectURL(vistas[k].url); }); vistas = {};
      var f = 'post';
      if (F.imagen) {
        f = document.querySelector('input[name=formato]:checked').value;
        vistas = { post: await pintar(f === 'story' ? 'post' : f), historia: await pintar('story') };
        if (vistas.historia.w !== 1080 || vistas.historia.h !== 1920) throw new Error('la historia no quedó en 1080 × 1920');
        ['post', 'historia'].forEach(function (k) { $('pubV' + k).querySelector('img').src = vistas[k].url; });
      }
      $('pubMedio').hidden = !F.imagen; $(F.imagen ? 'pubImg' : 'pubVid').checked = true;
      $('pubPost').checked = f !== 'story'; $('pubHist').checked = f === 'story'; $('pubF').checked = $('pubI').checked = true;
      $('pubFb').value = $('pubIg').value = textoInicial();
      $('pubLink').checked = false; $('pubLink').disabled = !enlace();
      $('pubLink').nextElementSibling.textContent = 'Agregar enlace del producto' + (enlace() ? '' : ' (primero pegá el link del producto)');
      $('pubTw').value = conEnlace(textoInicial());
      if (wsp) { $('pubFb').required = $('pubIg').required = false; mostrar('form'); actualizar(); if (esVideo()) hacerVideo(); return; }
      if (!llave()) { mostrar('login'); $('pubClave').focus(); return; }
      await seguir();
    } catch (x) { mostrar(''); decir('No se pudo abrir la vista previa: ' + (x.message || x)); }
    finally { ocupado = false; }
  }

  var nombrar = function (p) { return p.video ? (p.tipo === 'reel' ? 'Reel (video)' : 'Historia con video') : NOMBRE[p.tipo]; };
  // El formato y las redes van en la ruta del archivo: así el servidor (y el panel, si hay que reintentar) respetan lo elegido.
  async function anotar(p) {
    var n = 'armador/' + p.tipo + '-' + (p.redes.includes('Facebook') ? 'f' : '') + (p.redes.includes('Instagram') ? 'i' : '') + '/' + crypto.randomUUID() + (p.video ? '.mp4' : '.jpg');
    var r = await api({ accion: 'anotar', ruta: n, titulo: ((real ? '' : 'PRUEBA · ') + nombrar(p) + ' · ' + p.redes.join(' + ') + ' · ' + F.nombre()).slice(0, 80), texto_fb: $('pubFb').value, texto_ig: $('pubIg').value });
    if (!r.ok) throw new Error(r.error || 'no se pudo guardar');
    try {
      var u = await fetch(SUBIR + n, { method: 'POST', headers: { apikey: KEY_SB, authorization: 'Bearer ' + KEY_SB, 'content-type': p.video ? 'video/mp4' : 'image/jpeg' }, body: p.video ? clip.blob : vistas[p.tipo].blob });
      if (!u.ok) throw new Error('no se pudo subir ' + (p.video ? 'el video' : 'la imagen'));
    } catch (x) { await api({ accion: 'descartar', id: r.id }).catch(function () {}); throw x; }
    p.id = r.id;
  }
  // Deja en p.estado: publicada, prueba, error (se puede reintentar), esperando (la red todavía no confirmó) o revisar (no se sabe si salió)
  async function mandar(p) {
    var j = null;
    try { if (!p.id) await anotar(p); } catch (x) { p.estado = 'error'; p.detalle = x.message || String(x); return; }
    try { j = await api(real ? { id: p.id } : { id: p.id, prueba: true }); } catch (_) { /* se mira cómo quedó la pieza */ }
    if (j && j.prueba) { p.estado = 'prueba'; p.detalle = j.detalle; }
    else if (j && j.estado && !j.pendiente) { p.estado = ESTADO[j.estado] || 'revisar'; p.detalle = j.error || ''; }
    else { p.estado = 'esperando'; p.detalle = (j && j.error) || ''; }
    // Una prueba no queda esperando OK en el panel, así nadie la publica por error.
    if (!real) { var b = await api({ accion: 'descartar', id: p.id }).catch(function () { return {}; }); if (b.ok) p.id = null; }
  }
  // Instagram puede tardar unos minutos: se pregunta varias veces, cada vez más espaciado, antes de decir que no se sabe.
  async function confirmar() {
    var faltan = function () { return piezas.filter(function (p) { return p.estado === 'esperando'; }); };
    for (var n = 0; n < ESPERAS.length && faltan().length; n++) {
      decir('Ya se mandó. Esperando que la red confirme: ' + faltan().map(nombrar).join(' y ') + '. Puede tardar hasta 5 minutos, no cierres esta página.');
      await new Promise(function (ok) { setTimeout(ok, ESPERAS[n] * 1000); });
      var lista = faltan();
      for (var i = 0; i < lista.length; i++) {
        var j = await api({ accion: 'confirmar', id: lista[i].id, ultimo: n === ESPERAS.length - 1 }).catch(function () { return null; });
        if (j && j.error) lista[i].detalle = j.error;
        if (j && j.estado && !j.pendiente) { lista[i].estado = ESTADO[j.estado] || 'revisar'; if (j.ok) lista[i].detalle = ''; }
      }
    }
    faltan().forEach(function (p) { p.estado = 'revisar'; p.detalle = p.detalle || 'no hubo respuesta'; });
  }
  async function publicar() {
    ocupado = true; trabar(true); [].forEach.call(d.querySelectorAll('button'), function (b) { b.disabled = true; });
    $('pubPanel').hidden = true; $('pubVvideo').querySelector('video').pause();
    if (!piezas) { var r = redes(), v = esVideo(); piezas = tipos().map(function (t) { return { tipo: t, video: v, redes: r, estado: '' }; }); }
    try {
      for (var i = 0; i < piezas.length; i++) {
        var p = piezas[i]; if (p.estado && p.estado !== 'error') continue;
        decir((real ? 'Publicando ' : 'Probando ') + nombrar(p) + '… puede tardar hasta un minuto. No cierres esta página.');
        await mandar(p);
      }
      await confirmar();
    } catch (x) { if (p) { p.estado = 'revisar'; p.detalle = x.message || String(x); } }
    [].forEach.call(d.querySelectorAll('button'), function (b) { b.disabled = false; });
    var falla = piezas.some(function (q) { return q.estado === 'error'; }), duda = piezas.some(function (q) { return q.estado === 'revisar'; });
    decir(piezas.map(function (q) {
      var n = nombrar(q) + ' en ' + y(q.redes);
      return q.estado === 'publicada' ? '✓ ' + n + ': publicada.' : q.estado === 'prueba' ? '✓ ' + n + ': ' + q.detalle : q.estado === 'error' ? '✗ ' + n + ': no salió completa. ' + q.detalle : '⚠️ ' + n + ': no sé si llegó a salir. Miralo en tus redes y marcalo en el panel antes de volver a publicarla. ' + q.detalle;
    }).join('\n'));
    $('pubPanel').hidden = !(real && (falla || duda));
    mostrar(falla ? 'form' : ''); if (falla) $('pubOk').textContent = 'Reintentar lo que faltó';
    ocupado = false;
  }

  btn.onclick = function () { abrir(); }; btnW.onclick = function () { abrir(true); };
  [].forEach.call(d.querySelectorAll('.pubNo'), function (b) { b.onclick = function () { $('pubVvideo').querySelector('video').pause(); d.close(); }; });
  d.addEventListener('cancel', function (e) { if (ocupado) e.preventDefault(); });
  $('pubForm').onsubmit = function (e) { e.preventDefault(); if (!ocupado) { if (wsp) compartir(); else publicar(); } };
  $('pubLogin').onsubmit = async function (e) {
    e.preventDefault(); if (ocupado) return; ocupado = true; decir('Revisando el código…');
    try {
      var c = $('pubClave').value; $('pubClave').value = '';
      var r = await api({ accion: 'entrar', codigo: c });
      if (r.ok && r.llave) { recordar(r.llave); await seguir(); } else decir(r.error || 'No pude revisar el código.');
    } catch (x) { decir('No pude entrar: ' + (x.message || x)); }
    ocupado = false;
  };
})();
