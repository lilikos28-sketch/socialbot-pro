// Publica UNA pieza aprobada en la PÁGINA de Facebook y el Instagram de OfertasOnline.
// Nunca en grupos, nunca anuncios pagos. Solo la administradora.
// Variables en Vercel (Settings > Environment Variables). El token lo pega Lili:
//   OO_META_TOKEN      token del usuario del sistema de OfertasOnline
//   OO_FB_PAGE_ID      número de la página Ofertasonline.com
//   OO_PUBLICAR_REAL   poner "si" para publicar de verdad. Si falta, todo es PRUEBA.
const SUPABASE_URL = 'https://masizjjfngudxlpwyotj.supabase.co';
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im1hc2l6ampmbmd1ZHhscHd5b3RqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzc5NDgxNzQsImV4cCI6MjA5MzUyNDE3NH0._ZftZI5Or9_svrPfZ0mx5IoNzwoztIXcYOdkMmXaMAY'; // clave pública
const FOTOS = `${SUPABASE_URL}/storage/v1/object/public/redes-ofertasonline/`;
const GRAPH = 'https://graph.facebook.com/v26.0';
const IG_ESPERADO = 'ofertasonline.com.ar'; // freno: no publica en otra marca por error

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
  if (req.method !== 'POST') return salir(405, { error: 'Método no permitido' });
  const bearer = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (!bearer) return salir(401, { error: 'Iniciá sesión' });

  const sb = (path, init = {}) => fetch(`${SUPABASE_URL}/rest/v1/${path}`, { ...init, headers: { apikey: SUPABASE_KEY, authorization: `Bearer ${bearer}`, 'content-type': 'application/json', ...(init.headers || {}) } });
  const adm = await sb('rpc/es_admin_redes', { method: 'POST', body: '{}' });
  if (!adm.ok || (await adm.json().catch(() => false)) !== true) return salir(403, { error: 'Solo la administradora' });

  const token = process.env.OO_META_TOKEN, pageId = process.env.OO_FB_PAGE_ID;
  const real = process.env.OO_PUBLICAR_REAL === 'si';
  const b = req.body || {};

  if (b.accion === 'estado') {
    if (!token || !pageId) return salir(200, { ok: true, real: false, conectado: false, detalle: 'Faltan las claves de Meta en Vercel' });
    try { const c = await cuentas(token, pageId); return salir(200, { ok: true, real, conectado: true, pagina: c.pagina, instagram: c.igUser }); }
    catch (e) { return salir(200, { ok: true, real, conectado: false, detalle: e.message }); }
  }

  const id = String(b.id || '');
  if (!/^[0-9a-f-]{36}$/i.test(id)) return salir(400, { error: 'Id inválido' });

  const cambiar = async (filtro, cambios) => {
    const r = await sb(`cola_ofertasonline?id=eq.${id}${filtro}`, { method: 'PATCH', headers: { prefer: 'return=representation' }, body: JSON.stringify({ ...cambios, updated_at: new Date().toISOString() }) });
    if (!r.ok) throw new Error('No se pudo guardar en la cola');
    return r.json();
  };

  let fila;
  // Se reserva la fila en un solo paso: con doble toque, el segundo pedido no encuentra nada.
  try { [fila] = await cambiar('&estado=in.(pendiente,error)', { estado: 'publicando', detalle: null }); }
  catch (e) { return salir(502, { error: e.message }); }
  if (!fila) return salir(409, { error: 'Esta pieza no está esperando aprobación' });

  const devolver = async (s, estado, detalle) => { await cambiar('', { estado, detalle }).catch(() => {}); return salir(s, { error: detalle }); };
  if (!String(fila.imagen_url).startsWith(FOTOS)) return devolver(400, 'error', 'La imagen no es válida');

  if (!real) {
    let detalle = 'PRUEBA correcta: no se publicó nada. ';
    if (!token || !pageId) detalle += 'Todavía faltan las claves de Meta.';
    else try { const c = await cuentas(token, pageId); detalle += `Saldría en ${c.pagina} y @${c.igUser}.`; }
    catch (e) { return devolver(502, 'error', 'PRUEBA con problema: ' + e.message); }
    try { await cambiar('', { estado: 'pendiente', detalle }); } catch (e) { return salir(502, { error: e.message }); }
    return salir(200, { ok: true, prueba: true, detalle });
  }

  if (!token || !pageId) return devolver(503, 'error', 'Faltan las claves de Meta en Vercel');
  let c;
  try { c = await cuentas(token, pageId); } catch (e) { return devolver(502, 'error', e.message); }

  let fb = fila.fb_post_id, ig = fila.ig_media_id, dudoso = false;
  const errores = [];
  if (!fb) {
    try {
      const r = await graph('POST', `${pageId}/photos`, { url: fila.imagen_url, caption: fila.texto_fb, published: 'true' }, c.pageToken);
      fb = r.post_id || r.id;
      await cambiar('', { fb_post_id: fb }).catch(() => {}); // se anota enseguida para no repetirlo
    } catch (e) { errores.push('Facebook: ' + e.message); dudoso = dudoso || !!e.dudoso; }
  }
  if (!ig) {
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

  const ok = !!(fb && ig);
  const estado = ok ? 'publicada' : dudoso ? 'revisar' : 'error';
  let guardado = true;
  try { await cambiar('', { estado, fb_post_id: fb || null, ig_media_id: ig || null, detalle: errores.join(' | ') || null }); } catch (_) { guardado = false; }
  return salir(ok ? 200 : 502, { ok, estado, facebook: !!fb, instagram: !!ig, guardado, error: errores.join(' · ') || undefined });
}
