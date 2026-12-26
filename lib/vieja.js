// Avisa cuando la página abierta quedó vieja: salió una versión nueva del SocialBot o lleva más de 12 horas abierta (los precios pueden haber cambiado).
(function () {
  'use strict';
  if (window.SocialBotVieja) return;
  var BASE = 'https://socialbot-pro.vercel.app/', abierta = Date.now(), vieja = false, ultima = 0;
  var cosas = ['lib/enlace-video.js', 'lib/mejoras.js', 'lib/textos.js', 'lib/publicar-armador.js', 'lib/vieja.js', 'video.html'];
  var leer = function () { return Promise.all(cosas.map(function (c) { return fetch(BASE + c, { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.text(); }); })).then(function (t) { return t.join('\n'); }); };
  var inicial = leer().catch(function () { return null; });
  function avisar() {
    if (document.getElementById('sbVieja')) return;
    var b = document.createElement('div'); b.id = 'sbVieja'; b.setAttribute('role', 'alert');
    b.style.cssText = 'position:sticky;top:0;z-index:50;display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:center;padding:10px 14px;background:#ffe600;color:#17162b;font:600 16px/1.35 Barlow,system-ui,sans-serif';
    var t = document.createElement('span'); t.textContent = 'Esta página quedó vieja. Actualizala antes de seguir.';
    var a = document.createElement('button'); a.type = 'button'; a.textContent = 'Actualizar ahora'; a.style.cssText = 'width:auto;min-height:44px;padding:8px 16px;border:0;border-radius:8px;background:#17162b;color:#fff;font:700 16px Barlow,system-ui,sans-serif;cursor:pointer';
    a.onclick = function () { location.reload(); };
    b.append(t, a); document.body.prepend(b);
  }
  // Devuelve true si hay que actualizar. Sin internet no molesta: queda como estaba.
  async function revisar() {
    if (!vieja && Date.now() - abierta > 12 * 36e5) vieja = true;
    if (!vieja) try { var antes = await inicial, hoy = await leer(); ultima = Date.now(); if (antes === null) inicial = Promise.resolve(hoy); else vieja = hoy !== antes; } catch (_) { /* se mira la próxima */ }
    if (vieja) avisar();
    return vieja;
  }
  document.addEventListener('visibilitychange', function () { if (!document.hidden && Date.now() - ultima > 60000) revisar(); });
  setInterval(function () { if (!document.hidden) revisar(); }, 15 * 60000);
  window.SocialBotVieja = { revisar: revisar };
})();
