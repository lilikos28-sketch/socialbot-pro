// Botón "Publicar" del armador: vista previa, elección de formato y redes, y OK antes de publicar la imagen.
// No dibuja nada propio: le pide al armador el mismo diseño en cada formato. Si algo falla, la pieza queda en publicar.html.
(function () {
  'use strict';
  var lz = document.getElementById('lienzo'), caja = document.getElementById('cajaVideo');
  if (!lz || !caja || typeof dibujar !== 'function' || window.__publicar) return; window.__publicar = 1;
  var SITIO = 'https://socialbot-pro.vercel.app', T = 'cola_ofertasonline', FOTOS = 'redes-ofertasonline';
  var URL_SB = 'https://masizjjfngudxlpwyotj.supabase.co', KEY_SB = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im1hc2l6ampmbmd1ZHhscHd5b3RqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzc5NDgxNzQsImV4cCI6MjA5MzUyNDE3NH0._ZftZI5Or9_svrPfZ0mx5IoNzwoztIXcYOdkMmXaMAY'; // clave pública
  var PROMESA = '🚀 Pedilo hoy y te llega hoy en Posadas';
  var ZONA = { arriba: 230, abajo: 300 }; // lo que tapa Instagram en una historia de 1080 × 1920 (igual que el armador)
  var NOMBRE = { post: 'Publicación', historia: 'Historia' };
  var sb = null, real = false, ocupado = false, vistas = {}, piezas = null;
  var valor = function (i) { var e = document.getElementById(i); return e ? e.value.trim() : ''; };
  var y = function (l) { return l.join(' e ').replace(' e Facebook', ' y Facebook'); };

  var btn = document.createElement('button');
  btn.type = 'button'; btn.id = 'pubAbrir'; btn.textContent = 'Publicar'; btn.style.marginTop = '10px';
  caja.querySelector('.dosb').after(btn);

  var d = document.createElement('dialog'); d.id = 'pub'; d.setAttribute('aria-labelledby', 'pubT');
  d.innerHTML = '<style>#pub{width:min(620px,calc(100vw - 24px));max-height:92vh;overflow:auto;margin:auto;padding:18px;border:0;border-radius:14px;background:#fff;color:#17162b;font:16px/1.45 Barlow,system-ui,sans-serif}#pub::backdrop{background:rgba(20,18,50,.6)}#pub h2{margin:0 0 8px;font-size:22px}#pub p{margin:8px 0}#pub [hidden]{display:none!important}#pub label{display:block;font-weight:600;margin:12px 0 5px}#pub input:not([type=checkbox]),#pub textarea{width:100%;box-sizing:border-box;padding:10px;border:1px solid #8f8da6;border-radius:8px;font:inherit;background:#fff;color:inherit}#pub fieldset{border:0;padding:0;margin:12px 0 0;min-width:0}#pub legend{font-weight:600;padding:0;margin-bottom:5px}#pub .pubO{display:grid;grid-template-columns:1fr 1fr;gap:10px}#pub .pubO label{display:flex;align-items:center;gap:8px;margin:0;padding:11px;border:1px solid #8f8da6;border-radius:8px;cursor:pointer}#pub .pubO input{width:20px;height:20px;margin:0;accent-color:#4f46e5}#pub .pubV{display:flex;gap:12px;justify-content:center;align-items:flex-start;margin-top:14px}#pub figure{margin:0;min-width:0;text-align:center}#pub figcaption{font-size:14px;font-weight:600;margin-bottom:4px}#pub img{display:block;max-width:100%;max-height:44vh;margin:auto;border:1px solid #dcdbe6;border-radius:8px}#pub .pubA{background:#ffe600;border-radius:8px;padding:10px}#pub .pubR{background:#fff;border:2px solid #c00;border-radius:8px;padding:10px}#pub .pubF{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:14px}#pub button{min-height:48px;padding:10px;border-radius:10px;border:1px solid #4f46e5;background:#fff;color:#3b33c4;font:700 16px Barlow,system-ui,sans-serif;cursor:pointer}#pub button.pubSi{background:#4f46e5;color:#fff}#pub button:disabled{opacity:.55;cursor:default}#pubMsg{font-weight:600;white-space:pre-line;overflow-wrap:anywhere}</style>' +
    '<h2 id="pubT">Así va a quedar</h2>' +
    '<form id="pubLogin" hidden><p>Entrá con el mismo mail y clave del panel. Es una sola vez.</p><label for="pubMail">Mail</label><input id="pubMail" type="email" autocomplete="username" required><label for="pubClave">Clave</label><input id="pubClave" type="password" autocomplete="current-password" required><div class="pubF"><button type="button" class="pubNo">Cancelar</button><button class="pubSi">Entrar</button></div></form>' +
    '<form id="pubForm" hidden><p id="pubModo"></p>' +
    '<fieldset><legend>¿Cómo sale?</legend><div class="pubO"><label><input type="checkbox" id="pubPost">Publicación</label><label><input type="checkbox" id="pubHist">Historia</label></div></fieldset>' +
    '<fieldset><legend>¿Dónde sale?</legend><div class="pubO"><label><input type="checkbox" id="pubF">Facebook</label><label><input type="checkbox" id="pubI">Instagram</label></div></fieldset>' +
    '<div class="pubV"><figure id="pubVpost"><figcaption>Publicación</figcaption><img alt="Así sale la publicación"></figure><figure id="pubVhistoria"><figcaption>Historia</figcaption><img alt="Así sale la historia"></figure></div>' +
    '<p id="pubNota"></p><div id="pubCfb"><label for="pubFb">Texto para Facebook</label><textarea id="pubFb" rows="7"></textarea></div><div id="pubCig"><label for="pubIg">Texto para Instagram</label><textarea id="pubIg" rows="7" maxlength="2200"></textarea></div>' +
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

  function cargarSesion() {
    if (sb) return Promise.resolve();
    return new Promise(function (ok, no) {
      var s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2';
      s.onload = function () { sb = window.supabase.createClient(URL_SB, KEY_SB); ok(); };
      s.onerror = function () { no(new Error('No se pudo cargar una parte. Revisá tu conexión.')); };
      document.head.append(s);
    });
  }
  async function api(cuerpo) {
    var s = (await sb.auth.getSession()).data.session;
    var r = await fetch(SITIO + '/api/publicar-redes', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + (s ? s.access_token : '') }, body: JSON.stringify(cuerpo) });
    return r.json();
  }
  function textoInicial() {
    var t = valor('txt');
    if (t) return /te llega hoy/i.test(t) ? t : PROMESA + '\n\n' + t;
    return [valor('prodNombre'), valor('prodPrecio')].filter(Boolean).join(' · ') + '\n\n' + PROMESA + '\n🛒 Lo encontrás en ofertasonline.com.ar\n📲 WhatsApp: 3765 101958\n💳 Efectivo o tarjeta en 1 pago';
  }

  var tipos = function () { return [$('pubPost').checked && 'post', $('pubHist').checked && 'historia'].filter(Boolean); };
  var redes = function () { return [$('pubF').checked && 'Facebook', $('pubI').checked && 'Instagram'].filter(Boolean); };
  function actualizar() {
    var t = tipos(), r = redes(), post = t.includes('post'), hist = t.includes('historia'), notas = [];
    $('pubVpost').hidden = !post; $('pubVhistoria').hidden = !hist;
    $('pubCfb').hidden = !post || !r.includes('Facebook'); $('pubCig').hidden = !post || !r.includes('Instagram');
    $('pubFb').required = !$('pubCfb').hidden; $('pubIg').required = !$('pubCig').hidden;
    if (hist) notas.push('La historia sale solo con la imagen, sin texto aparte.');
    if (hist && vistas.historia.tapado) notas.push('⚠️ En la historia hay un texto en la zona que tapa Instagram. Acortá los datos o cambiá el estilo antes de publicarla.');
    if ((post && vistas.post.cortado) || (hist && vistas.historia.cortado)) notas.push('⚠️ Hay un texto que se corta en los costados. Conviene acortar el nombre o las características.');
    $('pubNota').textContent = notas.join(' '); $('pubNota').hidden = !notas.length;
    var falta = !t.length || !r.length;
    $('pubRes').textContent = falta ? 'Elegí al menos una opción de cada grupo.' : 'Sale como ' + y(t.map(function (k) { return NOMBRE[k]; })) + ' en ' + y(r) + '.';
    if (!piezas) $('pubOk').textContent = real ? 'Aprobar y publicar' : 'Probar sin publicar';
    $('pubOk').disabled = falta || (hist && vistas.historia.tapado);
  }
  ['pubPost', 'pubHist', 'pubF', 'pubI'].forEach(function (i) { $(i).onchange = actualizar; });
  var trabar = function (si) { [].forEach.call(d.querySelectorAll('fieldset,textarea'), function (e) { e.disabled = si; }); };

  async function seguir() { // con la sesión lista: mira en qué modo está y muestra la vista previa
    decir('Revisando la conexión…');
    var e = await api({ accion: 'estado' });
    if (!e.ok) { await sb.auth.signOut(); mostrar('login'); return decir(e.error || 'No pude entrar'); }
    if (!e.conectado) { mostrar(''); return decir('Las redes no están conectadas: ' + (e.detalle || '')); }
    real = e.real === true;
    $('pubModo').className = real ? 'pubR' : 'pubA';
    $('pubModo').textContent = (real ? 'PUBLICACIÓN REAL: al tocar “Aprobar y publicar” sale en tus redes. ' : 'MODO PRUEBA: no se publica nada. ') + 'Cuentas: ' + e.pagina + ' (Facebook) y @' + e.instagram + ' (Instagram).';
    mostrar('form'); decir(''); actualizar();
  }
  async function abrir() {
    if (ocupado) return;
    decir(''); mostrar(''); $('pubPanel').hidden = true; if (!d.open) d.showModal();
    if (!valor('prodNombre')) return decir('Primero traé un producto y creá la imagen.');
    ocupado = true; piezas = null; trabar(false);
    try {
      var f = document.querySelector('input[name=formato]:checked').value;
      Object.keys(vistas).forEach(function (k) { URL.revokeObjectURL(vistas[k].url); });
      vistas = { post: await pintar(f === 'story' ? 'post' : f), historia: await pintar('story') };
      if (vistas.historia.w !== 1080 || vistas.historia.h !== 1920) throw new Error('la historia no quedó en 1080 × 1920');
      ['post', 'historia'].forEach(function (k) { $('pubV' + k).querySelector('img').src = vistas[k].url; });
      $('pubPost').checked = f !== 'story'; $('pubHist').checked = f === 'story'; $('pubF').checked = $('pubI').checked = true;
      $('pubFb').value = $('pubIg').value = textoInicial();
      await cargarSesion();
      if (!(await sb.auth.getSession()).data.session) { mostrar('login'); return; }
      await seguir();
    } catch (x) { mostrar(''); decir('No se pudo abrir la vista previa: ' + (x.message || x)); }
    finally { ocupado = false; }
  }

  // El formato y las redes van en la ruta de la imagen: así el servidor (y el panel, si hay que reintentar) respetan lo elegido.
  async function anotar(p) {
    var n = 'armador/' + p.tipo + '-' + (p.redes.includes('Facebook') ? 'f' : '') + (p.redes.includes('Instagram') ? 'i' : '') + '/' + crypto.randomUUID() + '.jpg';
    var s = sb.storage.from(FOTOS), u = await s.upload(n, vistas[p.tipo].blob, { contentType: 'image/jpeg' }); if (u.error) throw u.error;
    var r = await sb.from(T).insert({ titulo: ((real ? '' : 'PRUEBA · ') + NOMBRE[p.tipo] + ' · ' + p.redes.join(' + ') + ' · ' + valor('prodNombre')).slice(0, 80), imagen_url: s.getPublicUrl(n).data.publicUrl, texto_fb: $('pubFb').value, texto_ig: $('pubIg').value }).select('id').single();
    if (r.error) throw r.error; p.id = r.data.id;
  }
  async function mandar(p) { // deja en p.estado: publicada, prueba, error (se puede reintentar) o revisar (no se sabe si salió)
    var j = null;
    try { if (!p.id) await anotar(p); } catch (x) { p.estado = 'error'; p.detalle = x.message || String(x); return; }
    try { j = await api(real ? { id: p.id } : { id: p.id, prueba: true }); } catch (_) { /* se mira cómo quedó la pieza */ }
    if (j && j.prueba) { p.estado = 'prueba'; p.detalle = j.detalle; }
    else if (j && j.ok) { p.estado = 'publicada'; p.detalle = ''; }
    else {
      var q = await sb.from(T).select('estado,detalle').eq('id', p.id).single().then(function (r) { return r.data; }, function () { return null; });
      var e = q && q.estado;
      p.estado = e === 'publicada' ? e : e === 'error' || e === 'pendiente' ? 'error' : 'revisar';
      p.detalle = (j && j.error) || (q && q.detalle) || 'no hubo respuesta';
    }
    // Una prueba no queda esperando OK en el panel, así nadie la publica por error.
    if (!real) { var b = await sb.from(T).update({ estado: 'descartada', updated_at: new Date().toISOString() }).eq('id', p.id); if (!b.error) p.id = null; }
  }
  async function publicar() {
    ocupado = true; trabar(true); [].forEach.call(d.querySelectorAll('button'), function (b) { b.disabled = true; });
    $('pubPanel').hidden = true;
    if (!piezas) { var r = redes(); piezas = tipos().map(function (t) { return { tipo: t, redes: r, estado: '' }; }); }
    try {
      for (var i = 0; i < piezas.length; i++) {
        var p = piezas[i]; if (p.estado && p.estado !== 'error') continue;
        decir((real ? 'Publicando ' : 'Probando ') + NOMBRE[p.tipo].toLowerCase() + '… puede tardar hasta un minuto. No cierres esta página.');
        await mandar(p);
      }
    } catch (x) { if (p) { p.estado = 'revisar'; p.detalle = x.message || String(x); } }
    [].forEach.call(d.querySelectorAll('button'), function (b) { b.disabled = false; });
    var falla = piezas.some(function (q) { return q.estado === 'error'; }), duda = piezas.some(function (q) { return q.estado === 'revisar'; });
    decir(piezas.map(function (q) {
      var n = NOMBRE[q.tipo] + ' en ' + y(q.redes);
      return q.estado === 'publicada' ? '✓ ' + n + ': publicada.' : q.estado === 'prueba' ? '✓ ' + n + ': ' + q.detalle : q.estado === 'error' ? '✗ ' + n + ': no salió completa. ' + q.detalle : '⚠️ ' + n + ': no sé si llegó a salir. Miralo en tus redes y marcalo en el panel antes de volver a publicarla. ' + q.detalle;
    }).join('\n'));
    $('pubPanel').hidden = !(real && (falla || duda));
    mostrar(falla ? 'form' : ''); if (falla) $('pubOk').textContent = 'Reintentar lo que faltó';
    ocupado = false;
  }

  btn.onclick = abrir;
  [].forEach.call(d.querySelectorAll('.pubNo'), function (b) { b.onclick = function () { d.close(); }; });
  d.addEventListener('cancel', function (e) { if (ocupado) e.preventDefault(); });
  $('pubForm').onsubmit = function (e) { e.preventDefault(); if (!ocupado) publicar(); };
  $('pubLogin').onsubmit = async function (e) {
    e.preventDefault(); if (ocupado) return; ocupado = true; decir('Entrando…');
    try {
      var r = await sb.auth.signInWithPassword({ email: $('pubMail').value.trim(), password: $('pubClave').value }); $('pubClave').value = '';
      if (r.error) decir('No pude entrar: ' + r.error.message); else await seguir();
    } catch (x) { decir('No pude entrar: ' + (x.message || x)); }
    ocupado = false;
  };
})();
