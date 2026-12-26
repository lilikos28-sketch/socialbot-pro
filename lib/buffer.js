// Publica en Facebook e Instagram a través de Buffer (plan gratis). Documentación: developers.buffer.com
const API = 'https://api.buffer.com';
const SUBIR = 'https://uploads.buffer.com/uploads/url';
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
const normal = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');

// dudoso = true cuando el pedido pudo haber llegado aunque no tengamos respuesta.
async function pedir(url, key, cuerpo, headers = {}) {
  const clave = String(key).trim();
  if (!/^[\x21-\x7e]+$/.test(clave)) throw new Error('La clave de Buffer quedó mal pegada en Vercel (tiene espacios o caracteres raros)');
  let r, texto, j;
  try {
    r = await fetch(url, { method: 'POST', headers: { authorization: `Bearer ${clave}`, 'content-type': 'application/json', ...headers }, body: JSON.stringify(cuerpo), signal: AbortSignal.timeout(25000) });
    texto = await r.text();
  } catch (e) { throw Object.assign(new Error(`Buffer no respondió (${(e.cause && e.cause.code) || e.name})`), { dudoso: true }); }
  if (r.status === 401) throw new Error('La clave de Buffer no es válida');
  try { j = JSON.parse(texto); } catch (_) { throw Object.assign(new Error(`Buffer devolvió una respuesta inesperada (${r.status})`), { dudoso: r.ok || r.status >= 500 }); }
  const msg = j.errors && j.errors[0] && j.errors[0].message;
  if (!r.ok || msg) throw Object.assign(new Error(msg || `Buffer devolvió error ${r.status}`), { dudoso: r.status >= 500 });
  return j;
}
const gql = async (key, query, variables) => (await pedir(API, key, { query, variables })).data;

// Solo lectura. Frena si las cuentas conectadas no son las de OfertasOnline.
export async function cuentasBuffer(key, igEsperado) {
  const org = (await gql(key, 'query { account { organizations { id } } }')).account.organizations[0];
  if (!org) throw new Error('La cuenta de Buffer no tiene organización');
  const { channels } = await gql(key, 'query($o: OrganizationId!) { channels(input: { organizationId: $o }) { id name service isDisconnected } }', { o: org.id });
  const fb = channels.find((c) => c.service === 'facebook' && normal(c.name).includes('ofertasonline'));
  const ig = channels.find((c) => c.service === 'instagram' && normal(c.name) === normal(igEsperado));
  if (!fb) throw new Error('En Buffer falta conectar la página de Facebook de OfertasOnline');
  if (!ig) throw new Error(`En Buffer falta conectar el Instagram @${igEsperado}`);
  for (const c of [fb, ig]) if (c.isDisconnected) throw new Error(`Hay que reconectar ${c.name} en Buffer`);
  return { org: org.id, fb, ig };
}

export async function subirImagen(key, org, url) {
  const j = await pedir(SUBIR, key, { url, metadata: { filename: 'publicacion.jpg', organizationId: org } }, { prefer: 'wait=20' });
  if (!j.id || j.status === 'processing') throw new Error('Buffer tardó en recibir la imagen; probá de nuevo');
  return j.id;
}

// Crea la publicación para salir en el momento y devuelve su id de Buffer.
// tipo: 'post' o 'historia'. Las historias van sin texto: Buffer no las publica solas si lo llevan.
export async function crear(key, canal, red, texto, imagen, tipo = 'post') {
  const historia = tipo === 'historia', type = historia ? 'story' : 'post';
  const metadata = red === 'instagram' ? { instagram: { type, shouldShareToFeed: !historia } } : { facebook: { type } };
  const d = await gql(key, `mutation($i: CreatePostInput!) { createPost(input: $i) {
    ... on PostActionSuccess { post { id } } ... on MutationError { message } } }`,
  { i: { channelId: canal, text: historia ? '' : texto, schedulingType: 'automatic', mode: 'shareNow', assets: [{ image: { id: imagen } }], metadata } });
  if (!d.createPost.post) throw new Error(d.createPost.message || 'Buffer rechazó la publicación');
  return d.createPost.post.id;
}

// 'sent' = salió; 'error' = no salió; cualquier otra cosa = todavía no se sabe.
export async function resultado(key, id, intentos = 8) {
  for (let n = 0; n < intentos; n++) {
    await esperar(3000);
    try {
      const { post } = await gql(key, 'query($id: PostId!) { post(input: { id: $id }) { status error { message } } }', { id });
      if (post.status === 'sent') return { estado: 'sent' };
      if (post.status === 'error') return { estado: 'error', detalle: (post.error && post.error.message) || 'la red la rechazó' };
    } catch (_) { /* se vuelve a consultar */ }
  }
  return { estado: 'pendiente' };
}
