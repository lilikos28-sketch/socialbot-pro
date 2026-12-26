// Publica UNA pieza aprobada en la PÁGINA de Facebook y el Instagram de OfertasOnline.
// Nunca en grupos, nunca anuncios pagos. Solo la administradora.
// Variables en Vercel (Settings > Environment Variables). El token lo pega Lili:
//   OO_META_TOKEN      token del usuario del sistema de OfertasOnline
//   OO_FB_PAGE_ID      número de la página Ofertasonline.com
//   OO_PUBLICAR_REAL   poner "si" para publicar de verdad. Si falta, todo es PRUEBA.
//   OO_BUFFER_KEY      clave de Buffer (creada el 23/12/2026, vence a lo sumo el 23/12/2027: renovarla antes).
//                      Si está, se publica por Buffer y no hacen falta las de Meta.
import { cuentasBuffer, subirImagen, crear, resultado } from '../lib/buffer.js';
const SUPABASE_URL = 'https://masizjjfngudxlpwyotj.supabase.co';
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im1hc2l6ampmbmd1ZHhscHd5b3RqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzc5NDgxNzQsImV4cCI6MjA5MzUyNDE3NH0._ZftZI5Or9_svrPfZ0mx5IoNzwoztIXcYOdkMmXaMAY'; // clave pública
const FOTOS = `${SUPABASE_URL}/storage/v1/object/public/redes-ofertasonline/`;
const GRAPH = 'https://graph.facebook.com/v26.0';
const IG_ESPERADO = 'ofertasonline.com.ar'; // freno: no publica en otra marca por error

const ARMADOR = 'https://socialbot-imagenes.lili-kos28.workers.dev';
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

  if (llave && (b.accion === 'consultar' || b.accion === 'descartar')) {
    try {
      const [f] = b.accion === 'consultar' ? await cambiar(null, {}) : await cambiar(['pendiente', 'error'], { estado: 'descartada' });
      return salir(200, f ? { ok: true, estado: f.estado, detalle: f.detalle } : { error: 'No encontré la pieza' });
    } catch (e) { return salir(502, { error: e.message }); }
  }
  if (b.accion) return salir(400, { error: 'Pedido desconocido' });

  let fila;
  // Se reserva la fila en un solo paso: con doble toque, el segundo pedido no encuentra nada.
  try { [fila] = await cambiar(['pendiente', 'error'], { estado: 'publicando', detalle: null }); }
  catch (e) { return salir(502, { error: e.message }); }
  if (!fila) return salir(409, { error: 'Esta pieza no está esperando aprobación' });

  const devolver = async (s, estado, detalle) => { await cambiar(null, { estado, detalle }).catch(() => {}); return salir(s, { error: detalle }); };
  if (!String(fila.imagen_url).startsWith(FOTOS)) return devolver(400, 'error', 'La imagen no es válida');
  // Lo que viene del armador trae en la ruta el formato y las redes elegidas; lo del panel es publicación en las dos.
  const [, tipo = 'post', cuales = 'fi'] = /^armador\/(post|historia)-(fi|f|i)\//.exec(fila.imagen_url.slice(FOTOS.length)) || [];
  const vaFb = cuales.includes('f'), vaIg = cuales.includes('i');

  if (!real) {
    let detalle = 'PRUEBA correcta: no se publicó nada. ';
    if (!claves) detalle += 'Todavía falta la clave de Buffer.';
    else try { const c = await revisar(); if (bufferKey) { await subirImagen(bufferKey, c.org, fila.imagen_url); detalle += 'Buffer recibió bien la imagen. '; } detalle += `Saldría como ${tipo === 'historia' ? 'historia' : 'publicación'} en ${[vaFb && c.pagina, vaIg && '@' + c.igUser].filter(Boolean).join(' y ')}.`; }
    catch (e) { return devolver(502, 'error', 'PRUEBA con problema: ' + e.message); }
    try { await cambiar(null, { estado: 'pendiente', detalle }); } catch (e) { return salir(502, { error: e.message }); }
    return salir(200, { ok: true, prueba: true, detalle });
  }

  if (!claves) return devolver(503, 'error', 'Falta la clave de Buffer en Vercel');
  let c;
  try { c = await revisar(); } catch (e) { return devolver(502, 'error', e.message); }

  if (tipo === 'historia' && !bufferKey) return devolver(503, 'error', 'Las historias salen solo por Buffer');
  let fb = fila.fb_post_id, ig = fila.ig_media_id, dudoso = false;
  const errores = [];
  if (bufferKey) {
    let imagen;
    try { imagen = await subirImagen(bufferKey, c.org, fila.imagen_url); } catch (e) { return devolver(502, 'error', e.message); }
    // En paralelo para no pasar el límite de tiempo. El id se anota apenas existe, así no se repite.
    const enviar = async (red, canal, texto, campo) => {
      const nombre = red === 'facebook' ? 'Facebook' : 'Instagram';
      try {
        const nuevo = await crear(bufferKey, canal.id, red, texto, imagen, tipo);
        await cambiar(null, { [campo]: nuevo }).catch(() => {});
        const r = await resultado(bufferKey, nuevo);
        if (r.estado === 'sent') return nuevo;
        if (r.estado === 'error') { errores.push(`${nombre}: ${r.detalle}`); return null; }
        errores.push(`${nombre}: Buffer la recibió pero todavía no confirmó que salió`); dudoso = true; return nuevo;
      } catch (e) { errores.push(`${nombre}: ${e.message}`); dudoso = dudoso || !!e.dudoso; return null; }
    };
    // En un reintento, primero se pregunta qué pasó con el envío anterior; solo se repite si falló.
    const retomar = async (previo, ...datos) => {
      if (!previo) return enviar(...datos);
      const r = await resultado(bufferKey, previo, 3);
      if (r.estado === 'sent') return previo;
      if (r.estado === 'error') return enviar(...datos);
      errores.push(`${datos[0] === 'facebook' ? 'Facebook' : 'Instagram'}: sigue sin confirmarse en Buffer`); dudoso = true; return previo;
    };
    [fb, ig] = await Promise.all([
      vaFb && retomar(fb, 'facebook', c.fb, fila.texto_fb, 'fb_post_id'),
      vaIg && retomar(ig, 'instagram', c.ig, fila.texto_ig, 'ig_media_id'),
    ]);
  }
  if (!bufferKey && vaFb && !fb) {
    try {
      const r = await graph('POST', `${pageId}/photos`, { url: fila.imagen_url, caption: fila.texto_fb, published: 'true' }, c.pageToken);
      fb = r.post_id || r.id;
      await cambiar(null, { fb_post_id: fb }).catch(() => {}); // se anota enseguida para no repetirlo
    } catch (e) { errores.push('Facebook: ' + e.message); dudoso = dudoso || !!e.dudoso; }
  }
  if (!bufferKey && vaIg && !ig) {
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
