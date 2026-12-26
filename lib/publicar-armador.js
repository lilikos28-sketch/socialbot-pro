// Botón "Publicar" del armador: vista previa, textos editables y OK antes de mandar la imagen.
// Por ahora SOLO PRUEBA: el servidor nunca publica lo que llega desde el armador (ver api/publicar-redes.js).
(function () {
  'use strict';
  var lz = document.getElementById('lienzo'), caja = document.getElementById('cajaVideo');
  if (!lz || !caja || window.__publicar) return; window.__publicar = 1;
  var API = 'https://socialbot-pro.vercel.app/api/publicar-redes', T = 'cola_ofertasonline', FOTOS = 'redes-ofertasonline';
  var URL_SB = 'https://masizjjfngudxlpwyotj.supabase.co', KEY_SB = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im1hc2l6ampmbmd1ZHhscHd5b3RqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzc5NDgxNzQsImV4cCI6MjA5MzUyNDE3NH0._ZftZI5Or9_svrPfZ0mx5IoNzwoztIXcYOdkMmXaMAY'; // clave pública
  var PROMESA = '🚀 Pedilo hoy y te llega hoy en Posadas';
  var sb = null, imagen = null, vista = null, ocupado = false;
  var valor = function (i) { var e = document.getElementById(i); return e ? e.value.trim() : ''; };

  var btn = document.createElement('button');
  btn.type = 'button'; btn.id = 'pubAbrir'; btn.textContent = 'Publicar (modo prueba)'; btn.style.marginTop = '10px';
  caja.querySelector('.dosb').after(btn);

  var d = document.createElement('dialog'); d.id = 'pub'; d.setAttribute('aria-labelledby', 'pubT');
  d.innerHTML = '<style>#pub{width:min(560px,calc(100vw - 24px));max-height:92vh;overflow:auto;margin:auto;padding:18px;border:0;border-radius:14px;background:#fff;color:#17162b;font:16px/1.45 Barlow,system-ui,sans-serif}#pub::backdrop{background:rgba(20,18,50,.6)}#pub h2{margin:0 0 8px;font-size:22px}#pub [hidden]{display:none!important}#pub label{display:block;font-weight:600;margin:12px 0 5px}#pub input,#pub textarea{width:100%;box-sizing:border-box;padding:10px;border:1px solid #8f8da6;border-radius:8px;font:inherit;background:#fff;color:inherit}#pub img{display:block;max-width:100%;max-height:46vh;margin:10px auto;border:1px solid #dcdbe6;border-radius:8px}#pub .pubA{background:#ffe600;border-radius:8px;padding:10px;margin:0}#pub .pubF{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:14px}#pub button{min-height:48px;padding:10px;border-radius:10px;border:1px solid #4f46e5;background:#fff;color:#3b33c4;font:700 16px Barlow,system-ui,sans-serif;cursor:pointer}#pub button.pubSi{background:#4f46e5;color:#fff}#pub button:disabled{opacity:.55;cursor:default}#pubMsg{font-weight:600;margin:12px 0 0;overflow-wrap:anywhere}</style>' +
    '<h2 id="pubT">Así va a quedar</h2>' +
    '<form id="pubLogin" hidden><p>Entrá con el mismo mail y clave del panel. Es una sola vez.</p><label for="pubMail">Mail</label><input id="pubMail" type="email" autocomplete="username" required><label for="pubClave">Clave</label><input id="pubClave" type="password" autocomplete="current-password" required><div class="pubF"><button type="button" class="pubNo">Cancelar</button><button class="pubSi">Entrar</button></div></form>' +
    '<form id="pubForm" hidden><p class="pubA" id="pubModo"></p><img id="pubImg" alt="Imagen que se va a publicar"><label for="pubFb">Texto para Facebook</label><textarea id="pubFb" rows="7" required></textarea><label for="pubIg">Texto para Instagram</label><textarea id="pubIg" rows="7" maxlength="2200" required></textarea><div class="pubF"><button type="button" class="pubNo">Cancelar</button><button class="pubSi" id="pubOk">Probar sin publicar</button></div></form>' +
    '<p id="pubMsg" role="status"></p><button type="button" class="pubNo" id="pubCerrar" hidden>Cerrar</button>';
  document.body.append(d);
  var $ = function (i) { return d.querySelector('#' + i); };
  var decir = function (t) { $('pubMsg').textContent = t || ''; };
  var mostrar = function (cual) { $('pubLogin').hidden = cual !== 'login'; $('pubForm').hidden = cual !== 'form'; $('pubCerrar').hidden = !!cual; };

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
    var r = await fetch(API, { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + (s ? s.access_token : '') }, body: JSON.stringify(Object.assign({ prueba: true }, cuerpo)) });
    return r.json().catch(function () { return { error: 'El servidor no respondió bien' }; });
  }
  function textoInicial() {
    var t = valor('txt');
    if (t) return /te llega hoy/i.test(t) ? t : PROMESA + '\n\n' + t;
    return [valor('prodNombre'), valor('prodPrecio')].filter(Boolean).join(' · ') + '\n\n' + PROMESA + '\n🛒 Lo encontrás en ofertasonline.com.ar\n📲 WhatsApp: 3765 101958\n💳 Efectivo o tarjeta en 1 pago';
  }

  async function seguir() { // con la sesión lista: confirma que sea modo prueba y muestra la vista previa
    decir('Revisando la conexión…');
    var e = await api({ accion: 'estado' });
    if (!e.ok) { await sb.auth.signOut(); mostrar('login'); return decir(e.error || 'No pude entrar'); }
    if (e.real !== false) { mostrar(''); return decir('Freno de seguridad: la conexión no está en modo prueba, así que no mando nada.'); }
    if (!e.conectado) { mostrar(''); return decir('Las redes no están conectadas: ' + (e.detalle || '')); }
    $('pubModo').textContent = 'MODO PRUEBA: no se publica nada. Cuando esté activo, saldría en ' + e.pagina + ' (Facebook) y @' + e.instagram + ' (Instagram).';
    mostrar('form'); decir('');
  }
  async function abrir() {
    if (ocupado) return;
    var f = document.querySelector('input[name=formato]:checked');
    decir(''); mostrar(''); if (!d.open) d.showModal();
    if (!valor('prodNombre')) return decir('Primero traé un producto y creá la imagen.');
    if (f && f.value === 'story') return decir('Las historias se suman en el próximo paso. Por ahora elegí el formato Post 4:5 o Cuadrado 1:1.');
    ocupado = true;
    try {
      imagen = await new Promise(function (ok, no) { lz.toBlob(function (b) { if (b) ok(b); else no(new Error('no pude leer la imagen')); }, 'image/jpeg', .92); });
      if (vista) URL.revokeObjectURL(vista); vista = URL.createObjectURL(imagen); $('pubImg').src = vista;
      $('pubFb').value = $('pubIg').value = textoInicial();
      await cargarSesion();
      if (!(await sb.auth.getSession()).data.session) { mostrar('login'); return; }
      await seguir();
    } catch (x) { decir('No se pudo abrir la vista previa: ' + (x.message || x)); }
    finally { ocupado = false; }
  }
  async function probar() {
    ocupado = true; [].forEach.call(d.querySelectorAll('button,textarea'), function (b) { b.disabled = true; });
    var id = null, listo = '';
    try {
      decir('Probando, puede tardar unos segundos…');
      var n = crypto.randomUUID() + '.jpg', s = sb.storage.from(FOTOS), u = await s.upload(n, imagen, { contentType: 'image/jpeg' }); if (u.error) throw u.error;
      var r = await sb.from(T).insert({ titulo: ('PRUEBA · ' + valor('prodNombre')).slice(0, 80), imagen_url: s.getPublicUrl(n).data.publicUrl, texto_fb: $('pubFb').value, texto_ig: $('pubIg').value }).select('id').single(); if (r.error) throw r.error;
      id = r.data.id;
      var j = await api({ id: id });
      if (!j.prueba) throw new Error(j.error || 'la prueba no terminó bien');
      listo = j.detalle;
    } catch (x) { decir('La prueba falló y no se publicó nada: ' + (x.message || x)); }
    // La prueba no queda esperando OK en el panel, así nadie la publica por error.
    if (id) try { var q = await sb.from(T).update({ estado: 'descartada', updated_at: new Date().toISOString() }).eq('id', id); if (q.error) throw q.error; } catch (_) { listo = listo && listo + ' Quedó anotada en el panel como PRUEBA: descartala ahí.'; }
    [].forEach.call(d.querySelectorAll('button,textarea'), function (b) { b.disabled = false; });
    if (listo) { mostrar(''); decir('✓ ' + listo); }
    ocupado = false;
  }

  btn.onclick = abrir;
  [].forEach.call(d.querySelectorAll('.pubNo'), function (b) { b.onclick = function () { d.close(); }; });
  d.addEventListener('cancel', function (e) { if (ocupado) e.preventDefault(); });
  $('pubForm').onsubmit = function (e) { e.preventDefault(); if (!ocupado) probar(); };
  $('pubLogin').onsubmit = async function (e) {
    e.preventDefault(); if (ocupado) return; ocupado = true; decir('Entrando…');
    try {
      var r = await sb.auth.signInWithPassword({ email: $('pubMail').value.trim(), password: $('pubClave').value }); $('pubClave').value = '';
      if (r.error) decir('No pude entrar: ' + r.error.message); else await seguir();
    } catch (x) { decir('No pude entrar: ' + (x.message || x)); }
    ocupado = false;
  };
})();
