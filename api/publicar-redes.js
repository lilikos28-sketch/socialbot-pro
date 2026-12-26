// Publica UNA pieza aprobada en la PÁGINA de Facebook y el Instagram de OfertasOnline.
// Nunca en grupos, nunca anuncios pagos. Solo la administradora.
// Variables en Vercel (Settings > Environment Variables). El token lo pega Lili:
//   OO_META_TOKEN      token del usuario del sistema de OfertasOnline
//   OO_FB_PAGE_ID      número de la página Ofertasonline.com
//   OO_PUBLICAR_REAL   poner "si" para publicar de verdad. Si falta, todo es PRUEBA.
//   OO_BUFFER_KEY      clave de Buffer (creada el 23/12/2026, vence a lo sumo el 23/12/2027: renovarla antes).
//                      Si está, se publica por Buffer y no hacen falta las de Meta.
import { cuentasBuffer, subirMedio, crear, estados } from '../lib/buffer.js';
const SUPABASE_URL = 'https://masizjjfngudxlpwyotj.supabase.co';
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im1hc2l6ampmbmd1ZHhscHd5b3RqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzc5NDgxNzQsImV4cCI6MjA5MzUyNDE3NH0._ZftZI5Or9_svrPfZ0mx5IoNzwoztIXcYOdkMmXaMAY'; // clave pública
const FOTOS = `${SUPABASE_URL}/storage/v1/object/public/redes-ofertasonline/`;
const GRAPH = 'https://graph.facebook.com/v26.0';
const IG_ESPERADO = 'ofertasonline.com.ar'; // freno: no publica en otra marca por error

const ARMADOR = 'https://socialbot-imagenes.lili-kos28.workers.dev';
// Lo que viene del armador trae en la ruta el formato y las redes elegidas; lo del panel es una imagen, como publicación en las dos.
const RUTA = /^armador\/(post|historia|reel)-(fi|f|i)\/[0-9a-f-]+\.(jpg|mp4)$/;
const ESPERA = 'Esperando que la red confirme.', SIN_CONFIRMAR = 'Buffer la recibió, pero la red todavía no confirmó que salió.';
const REDES = { facebook: ['Facebook', 'fb_post_id'], instagram: ['Instagram', 'ig_media_id'] };
const ARMADOR_EN_PRUEBA = false; // poner true para que lo que llega desde el armador nunca se publique

export const config = { maxDuration: 60 };
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

// e.dudoso = true cuando no sabemos si Meta llegó a publicar (corte o error de servidor).
async function graph(metodo, path, params, token) {
  const q = new URLSearchParams(params);
  let r, j;
  try {
    r = await fetch(`${GRAPH}/${path}${metodo === 'GET' ? '?' + q : ''}`, {
      method: metodo, headers: { authorization: `Bearer ${token}` },
      body: metodo === 'POST' ? q : undefined, signal: AbortSignal.timeout(20000),
    });
    j = await r.json();
  } catch (_) { throw Object.assign(new Error('Meta no respondió'), { dudoso: true }); }
  if (!r.ok || j.error) throw Object.assign(new Error((j.error && j.error.message) || `Error ${r.status}`), { dudoso: r.status >= 500 });
  return j;
}

// Solo lectura: trae la página, su token y el Instagram vinculado, y confirma que sea OfertasOnline.
async function cuentas(token, pageId) {
  const p = await graph('GET', pageId, { fields: 'name,access_token,instagram_business_account{id,username}' }, token);
  const ig = p.instagram_business_account;
  if (!p.access_token) throw new Error('El token no tiene permiso para publicar en la página');
  if (!ig) throw new Error('La página no muestra un Instagram vinculado');
  if (ig.username !== IG_ESPERADO) throw new Error(`El Instagram vinculado es @${ig.username}, no @${IG_ESPERADO}`);
  return { pagina: p.name, pageToken: p.access_token, igId: ig.id, igUser: ig.username };
}

export default async function handler(req, res) {
  const salir = (s, o) => res.status(s).json(o);
  res.setHeader('Cache-Control', 'no-store');
  const desdeArmador = req.headers.origin === ARMADOR;
  if (desdeArmador) {
    res.setHeader('Access-Control-Allow-Origin', ARMADOR);
    res.setHeader('Access-Control-Allow-Headers', 'authorization, content-type');
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Vary', 'Origin');
    if (req.method === 'OPTIONS') return res.status(204).end();
  }
  if (req.method !== 'POST') return salir(405, { error: 'Método no permitido' });
  const b = req.body || {};
  // Dos formas de entrar: el panel, con la cuenta de la administradora; el armador, con un dispositivo que ya puso el código de 8 números.
  // El código, el bloqueo por intentos y la llave de cada dispositivo se verifican en la base (supabase/codigo_publicar.sql).
  const autoriza = String(req.headers.authorization || '');
  const llave = (/^Dispositivo ([0-9a-f]{64})$/.exec(autoriza) || [])[1];
  const bearer = llave || desdeArmador || b.accion === 'entrar' ? SUPABASE_KEY : autoriza.replace(/^Bearer\s+/i, '');
  if (!bearer) return salir(401, { error: 'Iniciá sesión' });

  const sb = (path, init = {}) => fetch(`${SUPABASE_URL}/rest/v1/${path}`, { ...init, headers: { apikey: SUPABASE_KEY, authorization: `Bearer ${bearer}`, 'content-type': 'application/json', ...(init.headers || {}) } });
  const rpc = async (nombre, datos = {}) => {
    const r = await sb(`rpc/${nombre}`, { method: 'POST', body: JSON.stringify(datos) });
    if (!r.ok) throw new Error('La base no respondió bien');
    return r.json();
  };
  try {
    if (b.accion === 'entrar') return salir(200, await rpc('codigo_entrar', { p_codigo: String(b.codigo || '') }));
    if (llave || desdeArmador) { if (!llave || (await rpc('dispositivo_valido', { p_llave: llave })) !== true) return salir(401, { error: 'Poné tu código', codigo: true }); }
    else if ((await rpc('es_admin_redes').catch(() => false)) !== true) return salir(403, { error: 'Solo la administradora' });
  } catch (_) { return salir(503, { error: 'No pude verificar el código. Probá de nuevo en un rato' }); }

  const token = process.env.OO_META_TOKEN, pageId = process.env.OO_FB_PAGE_ID;
  const real = process.env.OO_PUBLICAR_REAL === 'si' && !(desdeArmador && ARMADOR_EN_PRUEBA) && b.prueba !== true;
  const bufferKey = process.env.OO_BUFFER_KEY;
  const claves = !!bufferKey || !!(token && pageId);
  const revisar = async () => {
    if (!bufferKey) return cuentas(token, pageId);
    const c = await cuentasBuffer(bufferKey, IG_ESPERADO);
    return { ...c, pagina: c.fb.name, igUser: c.ig.name };
  };
  if (b.accion === 'estado') {
    if (!claves) return salir(200, { ok: true, real: false, conectado: false, detalle: 'Falta la clave de Buffer en Vercel' });
    try { const c = await revisar(); return salir(200, { ok: true, real, conectado: true, pagina: c.pagina, instagram: c.igUser }); }
    catch (e) { return salir(200, { ok: true, real, conectado: false, detalle: e.message }); }
  }

  if (llave && b.accion === 'anotar') {
    try { return salir(200, await rpc('dispositivo_anotar', { p_llave: llave, p_titulo: String(b.titulo || ''), p_imagen: FOTOS + String(b.ruta || ''), p_fb: String(b.texto_fb || ''), p_ig: String(b.texto_ig || '') })); }
    catch (e) { return salir(502, { error: e.message }); }
  }

  const id = String(b.id || '');
  if (!/^[0-9a-f-]{36}$/i.test(id)) return salir(400, { error: 'Id inválido' });

  // desde: estados en los que tiene que estar la pieza para poder cambiarla (null = cualquiera).
  const cambiar = async (desde, cambios) => {
    if (llave) return rpc('dispositivo_cambiar', { p_llave: llave, p_id: id, p_desde: desde, p_cambios: cambios });
    const filtro = desde ? `&estado=in.(${desde.join()})` : '';
    const r = await sb(`cola_ofertasonline?id=eq.${id}${filtro}`, { method: 'PATCH', headers: { prefer: 'return=representation' }, body: JSON.stringify({ ...cambios, updated_at: new Date().toISOString() }) });
    if (!r.ok) throw new Error('No se pudo guardar en la cola');
    return r.json();
  };

  const leer = async () => {
    if (llave) return (await cambiar(null, {}))[0];
    const r = await sb(`cola_ofertasonline?id=eq.${id}`);
    if (!r.ok) throw new Error('No se pudo leer la cola');
    return (await r.json())[0];
  };
  const formato = (f) => {
    const [, tipo = 'post', cuales = 'fi', ext = 'jpg'] = RUTA.exec(f.imagen_url.slice(FOTOS.length)) || [];
    return { tipo, video: ext === 'mp4', redes: Object.keys(REDES).filter((k) => cuales.includes(k[0])) };
  };
  // Buffer ya tiene su copia: el video se saca para no llenar el espacio gratis. Si no se puede, no pasa nada.
  const sacarVideo = async (f) => {
    if (!formato(f).video) return;
    await fetch(`${SUPABASE_URL}/storage/v1/object/redes-ofertasonline/${f.imagen_url.slice(FOTOS.length)}`, { method: 'DELETE', headers: { apikey: SUPABASE_KEY, authorization: `Bearer ${SUPABASE_KEY}` }, signal: AbortSignal.timeout(8000) }).catch(() => {});
  };
  // Pregunta una vez cómo van los envíos y anota el resultado. ultimo = ya se esperó bastante, no seguir en "publicando".
  const confirmar = async (f, ultimo) => {
    const { redes } = formato(f), errores = String(f.detalle || '').split(' | ').filter((x) => x && x !== ESPERA && x !== SIN_CONFIRMAR);
    const st = await estados(bufferKey, redes.map((k) => f[REDES[k][1]]).filter(Boolean)), ids = {};
    let espera = false;
    for (const k of redes) {
      const [nombre, campo] = REDES[k], e = f[campo] && st[f[campo]];
      ids[campo] = f[campo] || null;
      if (e && e.estado === 'error') { ids[campo] = null; errores.push(`${nombre}: ${e.detalle}`); }
      if (e && e.estado === 'pendiente') espera = true;
    }
    const falta = redes.some((k) => !ids[REDES[k][1]]);
    const estado = espera ? (ultimo ? 'revisar' : 'publicando') : falta ? 'error' : 'publicada';
    const detalle = [espera && (ultimo ? SIN_CONFIRMAR : ESPERA), ...errores].filter(Boolean).join(' | ') || null;
    let guardado = true;
    try { await cambiar(['publicando', 'revisar'], { ...ids, estado, detalle }); } catch (_) { guardado = false; }
    if (estado === 'publicada') await sacarVideo(f);
    return salir(200, { ok: estado === 'publicada', pendiente: estado === 'publicando', estado, facebook: !!ids.fb_post_id, instagram: !!ids.ig_media_id, guardado, error: estado === 'publicada' ? undefined : detalle });
  };

  if (b.accion === 'confirmar') {
    try {
      const f = await leer(), ultimo = b.ultimo === true, detalle = String((f && f.detalle) || '');
      if (!f) return salir(404, { error: 'No encontré la pieza' });
      if (bufferKey && f.estado === 'publicando' && detalle.startsWith(ESPERA)) return confirmar(f, ultimo);
      if (bufferKey && f.estado === 'revisar' && detalle.startsWith(SIN_CONFIRMAR)) return confirmar(f, true);
      // Todavía se está mandando a Buffer. Si no terminó en varios minutos, no se sabe qué llegó a salir.
      if (f.estado === 'publicando' && ultimo) await cambiar(['publicando'], { estado: 'revisar', detalle: 'Se cortó mientras se mandaba a Buffer.' });
      return salir(200, { ok: f.estado === 'publicada', pendiente: f.estado === 'publicando' && !ultimo, estado: f.estado === 'publicando' && ultimo ? 'revisar' : f.estado, facebook: !!f.fb_post_id, instagram: !!f.ig_media_id, error: detalle || undefined });
    } catch (e) { return salir(502, { error: e.message }); }
  }
  if (llave && b.accion === 'descartar') {
    try {
      const [f] = await cambiar(['pendiente', 'error'], { estado: 'descartada' });
      if (f) await sacarVideo(f);
      return salir(200, f ? { ok: true, estado: f.estado } : { error: 'No encontré la pieza' });
    } catch (e) { return salir(502, { error: e.message }); }
  }
  if (b.accion) return salir(400, { error: 'Pedido desconocido' });

  let fila;
  // Se reserva la fila en un solo paso: con doble toque, el segundo pedido no encuentra nada.
  try { [fila] = await cambiar(['pendiente', 'error'], { estado: 'publicando', detalle: null }); }
  catch (e) { return salir(502, { error: e.message }); }
  if (!fila) return salir(409, { error: 'Esta pieza no está esperando aprobación' });

  const devolver = async (s, estado, detalle) => { await cambiar(null, { estado, detalle }).catch(() => {}); return salir(s, { estado, error: detalle }); };
  if (!String(fila.imagen_url).startsWith(FOTOS)) return devolver(400, 'error', 'La imagen no es válida');
  const { tipo, video, redes } = formato(fila), vaFb = redes.includes('facebook'), vaIg = redes.includes('instagram');

  if (!real) {
    let detalle = 'PRUEBA correcta: no se publicó nada. ';
    if (!claves) detalle += 'Todavía falta la clave de Buffer.';
    else try { const c = await revisar(); if (bufferKey) { await subirMedio(bufferKey, c.org, fila.imagen_url); detalle += `Buffer recibió bien ${video ? 'el video' : 'la imagen'}. `; } detalle += `Saldría como ${{ post: 'publicación', reel: 'Reel', historia: video ? 'historia con video' : 'historia' }[tipo]} en ${[vaFb && c.pagina, vaIg && '@' + c.igUser].filter(Boolean).join(' y ')}.`; }
    catch (e) { return devolver(502, 'error', 'PRUEBA con problema: ' + e.message); }
    try { await cambiar(null, { estado: 'pendiente', detalle }); } catch (e) { return salir(502, { error: e.message }); }
    return salir(200, { ok: true, prueba: true, detalle });
  }

  if (!claves) return devolver(503, 'error', 'Falta la clave de Buffer en Vercel');
  let c;
  try { c = await revisar(); } catch (e) { return devolver(502, 'error', e.message); }

  if (tipo !== 'post' && !bufferKey) return devolver(503, 'error', 'Las historias y los Reels salen solo por Buffer');
  const errores = [];
  let dudoso = false;
  if (bufferKey) {
    let medio;
    try { medio = await subirMedio(bufferKey, c.org, fila.imagen_url); } catch (e) { return devolver(502, 'error', e.message); }
    // En un reintento, primero se pregunta qué pasó con el envío anterior; solo se repite si falló.
    const antes = await estados(bufferKey, redes.map((k) => fila[REDES[k][1]]).filter(Boolean));
    // En paralelo para no pasar el límite de tiempo. El id se anota apenas existe, así no se repite.
    await Promise.all(redes.map(async (k) => {
      const [nombre, campo] = REDES[k], previo = fila[campo];
      if (previo && antes[previo].estado !== 'error') return;
      fila[campo] = null;
      try {
        fila[campo] = await crear(bufferKey, c[k === 'facebook' ? 'fb' : 'ig'].id, k, k === 'facebook' ? fila.texto_fb : fila.texto_ig, medio, tipo, video);
        await cambiar(null, { [campo]: fila[campo] }).catch(() => {});
      } catch (e) { errores.push(`${nombre}: ${e.message}`); dudoso = dudoso || !!e.dudoso; }
    }));
    // Si no se sabe si un envío llegó a Buffer, no se puede confirmar solo: lo tiene que mirar ella.
    if (dudoso) return devolver(502, 'revisar', errores.join(' | '));
    fila.detalle = [ESPERA, ...errores].join(' | ');
    try { await cambiar(null, { estado: 'publicando', detalle: fila.detalle, fb_post_id: fila.fb_post_id, ig_media_id: fila.ig_media_id }); } catch (_) { /* se vuelve a anotar al confirmar */ }
    await esperar(4000);
    return confirmar(fila, false); // si la red todavía está procesando, el navegador sigue preguntando
  }

  // Desde acá, solo si algún día se vuelve a publicar directo por Meta (sin Buffer).
  let fb = fila.fb_post_id, ig = fila.ig_media_id;
  if (vaFb && !fb) {
    try {
      const r = await graph('POST', `${pageId}/photos`, { url: fila.imagen_url, caption: fila.texto_fb, published: 'true' }, c.pageToken);
      fb = r.post_id || r.id;
      await cambiar(null, { fb_post_id: fb }).catch(() => {}); // se anota enseguida para no repetirlo
    } catch (e) { errores.push('Facebook: ' + e.message); dudoso = dudoso || !!e.dudoso; }
  }
  if (vaIg && !ig) {
    let publicando = false;
    try {
      const m = await graph('POST', `${c.igId}/media`, { image_url: fila.imagen_url, caption: fila.texto_ig }, token);
      let st = '';
      for (let i = 0; i < 8 && st !== 'FINISHED'; i++) {
        if (i) await esperar(2000);
        st = (await graph('GET', m.id, { fields: 'status_code' }, token)).status_code;
        if (st === 'ERROR' || st === 'EXPIRED') throw new Error('Instagram rechazó la imagen');
      }
      if (st !== 'FINISHED') throw new Error('Instagram tardó en procesar la imagen; probá de nuevo');
      publicando = true;
      ig = (await graph('POST', `${c.igId}/media_publish`, { creation_id: m.id }, token)).id;
    } catch (e) { errores.push('Instagram: ' + e.message); dudoso = dudoso || (publicando && !!e.dudoso); }
  }

  const ok = (!vaFb || !!fb) && (!vaIg || !!ig) && !dudoso;
  const estado = ok ? 'publicada' : dudoso ? 'revisar' : 'error';
  let guardado = true;
  try { await cambiar(null, { estado, fb_post_id: fb || null, ig_media_id: ig || null, detalle: errores.join(' | ') || null }); } catch (_) { guardado = false; }
  return salir(ok ? 200 : 502, { ok, estado, facebook: !!fb, instagram: !!ig, guardado, error: errores.join(' · ') || undefined });
}
