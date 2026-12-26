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

// Buffer baja la imagen o el video de esa dirección y se queda con su propia copia.
export async function subirMedio(key, org, url) {
  const video = /\.mp4$/.test(url), que = video ? 'el video' : 'la imagen';
  let j = await pedir(SUBIR, key, { url, metadata: { filename: video ? 'video.mp4' : 'publicacion.jpg', organizationId: org } }, { prefer: 'wait=20' });
  for (const s of video ? [4, 8] : []) {
    if (!j.id || j.status !== 'processing') break;
    await esperar(s * 1000);
    const d = await gql(key, `query { assets(input: { organizationId: ${JSON.stringify(org)}, ids: [${JSON.stringify(j.id)}] }) { edges { node { id status } } } }`);
    j = (d.assets.edges[0] && d.assets.edges[0].node) || j;
  }
  if (!j.id || j.status === 'processing') throw new Error(`Buffer tardó en recibir ${que}; probá de nuevo`);
  if (j.status && j.status !== 'ready') throw new Error(`Buffer no pudo leer ${que}`);
  return j.id;
}

// Crea la publicación para salir en el momento y devuelve su id de Buffer.
// tipo: 'post', 'reel' o 'historia'. Las historias van sin texto: Buffer no las publica solas si lo llevan.
export async function crear(key, canal, red, texto, medio, tipo = 'post', video = false) {
  const type = tipo === 'historia' ? 'story' : tipo;
  const metadata = red === 'instagram' ? { instagram: { type, shouldShareToFeed: tipo !== 'historia' } } : { facebook: { type } };
  const d = await gql(key, `mutation($i: CreatePostInput!) { createPost(input: $i) {
    ... on PostActionSuccess { post { id } } ... on MutationError { message } } }`,
  { i: { channelId: canal, text: tipo === 'historia' ? '' : texto, schedulingType: 'automatic', mode: 'shareNow', assets: [video ? { video: { id: medio } } : { image: { id: medio } }], metadata } });
  if (!d.createPost.post) throw new Error(d.createPost.message || 'Buffer rechazó la publicación');
  return d.createPost.post.id;
}

// Cómo va cada envío, en un solo pedido. 'sent' = salió; 'error' = no salió; 'pendiente' = todavía no se sabe.
export async function estados(key, ids) {
  const r = Object.fromEntries(ids.map((id) => [id, { estado: 'pendiente' }]));
  if (!ids.length) return r;
  try {
    const d = await gql(key, `query { ${ids.map((id, n) => `p${n}: post(input: { id: ${JSON.stringify(id)} }) { status error { message } }`).join(' ')} }`);
    ids.forEach((id, n) => {
      const p = d['p' + n];
      if (p && p.status === 'sent') r[id] = { estado: 'sent' };
      if (p && p.status === 'error') r[id] = { estado: 'error', detalle: (p.error && p.error.message) || 'la red la rechazó' };
    });
  } catch (_) { /* se vuelve a consultar */ }
  return r;
}
