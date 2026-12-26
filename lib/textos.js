// Texto de cada publicación, siempre del producto que está en la imagen.
// Se arma con el nombre, el precio y las características cargadas y con frases ya revisadas: sin IA, para que no haya errores ni datos inventados.
(function () {
  'use strict';
  if (window.SocialBotTextos) return;
  var WEB = '🛒 Lo encontrás en ofertasonline.com.ar', WSP = '📲 WhatsApp: 3765 101958';
  var plano = function (s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); };
  var VACIAS = 'de del la las el los un una para por con sin y o en al color'.split(' ');
  var palabras = function (s) { return (plano(s).match(/[a-z0-9]+/g) || []).filter(function (p) { return (p.length > 2 || /\d/.test(p)) && VACIAS.indexOf(p) < 0; }); };

  // Tildes que suelen faltar en los nombres cargados.
  var TILDES = {}; 'eléctrico eléctrica eléctricos eléctricas inalámbrico inalámbrica inalámbricos inalámbricas batería baterías micrófono micrófonos cámara cámaras portátil portátiles automático automática cerámica térmico térmica plástico plástica metálico metálica sartén árabe cítricos máquina teléfono fotográfica acústico acústica óptico óptica ergonómico ergonómica práctico práctica jardín bebé niño niña niños niñas tamaño diseño baño'.split(' ').forEach(function (p) { TILDES[plano(p)] = p; });
  function prolijo(s) {
    s = String(s || '').replace(/\s+/g, ' ').trim();
    var gritado = s.length > 6 && s === s.toUpperCase() && /[A-Z]{5}/.test(s);
    return s.replace(/[A-Za-zÀ-ÿ0-9]+/g, function (p) {
      if (gritado && !/\d/.test(p) && p.length > 3) p = p.charAt(0) + p.slice(1).toLowerCase();
      var b = TILDES[p.toLowerCase()]; return b ? (p.charAt(0) === p.charAt(0).toUpperCase() ? b.charAt(0).toUpperCase() + b.slice(1) : b) : p;
    });
  }

  // Solo lo que dice la ficha. Si no agrega nada al nombre, o habla de cuotas o envíos, no va.
  function ficha(specs, nombre) {
    var s = prolijo(String(specs || '').split(/\.(?=\s|$)|[\n;]/)[0]).replace(/(\d)\.(\d{1,2})(?!\d)/g, '$1,$2'), m = s.match(/^(\d{1,2})\s*GB(?:\s*(?:de\s*)?RAM)?\s*[\/·+,-]\s*(\d{2,4})\s*GB$/i);
    if (m) return m[1] + ' GB de RAM y ' + m[2] + ' GB de almacenamiento.';
    if (s.length > 110) s = s.slice(0, 110).replace(/[\s,]+\S*$/, '');
    var ya = palabras(nombre);
    if (!s || /cuota|env[ií]o|gratis|entrega|https?:/i.test(s) || !palabras(s).some(function (p) { return ya.indexOf(p) < 0; })) return '';
    return s.charAt(0).toUpperCase() + s.slice(1).replace(/[\s,.:]+$/, '') + '.';
  }

  // Frases que valen para cualquier producto: no prometen plazos ni características.
  var OCASION = [
    [/fiestas|navidad|fin de a/, ['Una buena idea para regalar en estas fiestas.', 'Para vos o para regalar en estas fiestas.']],
    [/reyes/, ['Una buena idea para regalar en Reyes.', 'Los Reyes ya tienen una buena opción.']],
    [/regal/, ['Una buena idea para regalar.', 'Un regalo pensado para sorprender.']],
    [/oferta|promo/, ['Mirá el precio y hacé tu pedido.', 'Aprovechá este precio.']],
    [/premium|lujo/, ['Para darte un gusto o hacer un regalo especial.', 'Una elección con estilo.']],
    [/tecnolog/, ['Para renovar tu tecnología.', 'Dale un cambio a tu tecnología.']],
    [/verano|vacaciones/, ['Para disfrutar este verano.', 'Sumalo a tu verano.']],
    [/dia a dia|todos los dias/, ['Para tu día a día.', 'Un aliado para todos los días.']]
  ];
  var TONO = {
    vendedor: ['Escribinos y coordinamos tu compra.', '¿Te interesa? Escribinos por WhatsApp.', 'Hacé tu pedido por la web o por WhatsApp.', 'Consultanos y te asesoramos.'],
    cercano: ['Si estabas esperando una señal, es esta 😉', '¿Te tentaste? Escribinos 😄', 'Mirá lo que encontramos para vos 👀', 'Date el gusto, que te lo merecés 😊'],
    elegante: ['Consultanos y te asesoramos.', 'Estamos para ayudarte a elegir.', 'Escribinos y te acompañamos en tu compra.']
  };
  var MARCAS = 'Samsung Motorola Xiaomi Philips Liliana Atma BGH Philco Noblex LG Sony JBL Panacom Lattafa Xerjoff Armaf Tramontina Oster Peabody Gama Ultracomb Black+Decker Bosch Stanley Lenovo HP Epson Apple TCL Hisense Whirlpool Drean Electrolux Gadnic Noga'.split(' ');

  function etiquetas(nombre) {
    var n = palabras(nombre), r = [], cruda = (prolijo(nombre).match(/[A-Za-zÀ-ÿ]{3,}/) || [])[0];
    if (cruda) r.push(cruda.charAt(0).toUpperCase() + cruda.slice(1));
    MARCAS.forEach(function (m) { if (/^\w+$/.test(m) && n.indexOf(plano(m)) >= 0) r.push(m); });
    r.push('OfertasOnline', 'Posadas', 'Misiones');
    return r.filter(function (x, i) { return r.findIndex(function (z) { return plano(z) === plano(x); }) === i; }).slice(0, 5).map(function (x) { return '#' + x; }).join(' ');
  }

  // p: { nombre, precio, specs, ocasion, tono }. n: número de versión, para que cada pedido traiga otra frase.
  function armar(p, n) {
    var oc = plano(p.ocasion), dia = /^d[ií]a (del|de la|de las|de los|de) [a-zà-ÿ ]{3,30}$/i.exec(String(p.ocasion || '').trim()), lista = TONO[p.tono] || TONO.vendedor; n = n || 0;
    var ocas = OCASION.filter(function (o) { return o[0].test(oc); })[0];
    var frase = dia ? 'Una buena idea para el ' + prolijo(p.ocasion).replace(/^d[ií]a/i, 'Día') + '.' : ocas ? ocas[1][n % ocas[1].length] : lista[n % lista.length];
    return [[prolijo(p.nombre), String(p.precio || '').trim()].filter(Boolean).join(' · '), [ficha(p.specs, p.nombre), frase].filter(Boolean).join(' '), WEB + '\n' + WSP, etiquetas(p.nombre)].filter(Boolean).join('\n\n');
  }

  // Agrega líneas de contacto antes de los hashtags del final.
  function sumar(t, lineas) {
    var m = /\n*((?:#[^\s#]+\s*)+)$/.exec(t), cuerpo = m ? t.slice(0, m.index) : t.trimEnd();
    var pegado = /(ofertasonline\.com\.ar|3765[\s.-]*10[\s.-]*19[\s.-]*58)\S*$/i.test(cuerpo);
    return cuerpo + (pegado ? '\n' : '\n\n') + lineas.join('\n') + (m ? '\n\n' + m[1].trim() : '');
  }
  // Si a un texto editado le falta la web o el WhatsApp, se suman (la cuenta @ofertasonline.com.ar no es la web).
  function completar(t) {
    var falta = [!/(^|[^@\w])ofertasonline\.com\.ar/i.test(t) && WEB, !/3765[\s.-]*10[\s.-]*19[\s.-]*58/.test(t) && WSP].filter(Boolean);
    return falta.length ? sumar(t, falta) : t;
  }
  var conEnlace = function (t, l) { return !l || t.includes(l) ? t : sumar(t, ['🔗 ' + l]); };
  var sinEnlace = function (t, l) { return t.replace(/\n🔗 (\S+)/g, function (x, u) { return u === l ? '' : x; }); };

  // ¿El texto habla de este producto? Tiene que nombrar qué es (la primera palabra) y al menos la mitad del nombre.
  function corresponde(t, nombre) {
    var n = palabras(nombre), en = palabras(t), hay = n.filter(function (p) { return en.indexOf(p) >= 0; });
    return !n.length || (hay.indexOf(n[0]) >= 0 && hay.length * 2 >= n.length);
  }
  var parecido = function (a, b) { return corresponde(a, b) || corresponde(b, a); };
  window.SocialBotTextos = { armar: armar, completar: completar, conEnlace: conEnlace, sinEnlace: sinEnlace, corresponde: corresponde, parecido: parecido };

  // ---------- armador: el texto cambia junto con el producto ----------
  if (typeof traerProducto !== 'function' || typeof pedir !== 'function' || !document.getElementById('prodLink')) return;
  var $ = function (i) { return document.getElementById(i); }, val = function (i) { return $(i).value.trim(); };
  var traer0 = traerProducto, pedir0 = pedir, foto0 = $('fotoArchivo').onchange;
  var prod = null, llego = null, corre = false, otra = false, version = 0, auto = ''; // prod: de qué producto es la foto que se ve
  function escribir() {
    if (!val('prodNombre')) { $('txt').value = auto = ''; return; }
    var specs = val('prodSpecs'); if (prod && prod.ficha && prod.ficha.indexOf(specs) === 0) specs = prod.ficha; // la ficha completa, sin el recorte del formulario
    $('txt').value = auto = armar({ nombre: val('prodNombre'), precio: val('prodPrecio'), specs: specs, ocasion: val('txtOcasion'), tono: $('txtTono').value }, version);
  }
  var avisa = function (t, c) { avisar('estadoTxt', t, c); };
  window.pedir = async function (ruta) { var d = await pedir0.apply(this, arguments); if (/^\/producto-link/.test(ruta)) llego = d; return d; };
  window.traerProducto = async function () {
    if (corre) { otra = true; return; }
    if (!val('prodLink')) return traer0();
    corre = true;
    try {
      do {
        otra = false; llego = null; var l = val('prodLink');
        $('txt').value = auto = ''; prod = null; avisa('');
        await traer0();
        if (llego) { prod = { nombre: val('prodNombre'), link: l, ficha: String(llego.specs || llego.descripcion || '') }; version++; escribir(); }
        else { ['prodNombre', 'prodPrecio', 'prodSpecs'].forEach(function (i) { $(i).value = ''; }); foto = null; dibujar(); } // no se pudo traer: que no queden datos ni foto del anterior
      } while (otra && val('prodLink') !== l);
    } finally { corre = false; }
  };
  $('btnTraer').onclick = function () { window.traerProducto(); };
  // Foto propia: vale para el producto cargado.
  $('fotoArchivo').onchange = async function (e) {
    if (!e.target.files[0]) return;
    await foto0.call(this, e);
    prod = Object.assign({ link: val('prodLink') }, prod, { nombre: (prod && prod.nombre) || val('prodNombre') });
    version++; escribir();
  };
  ['prodNombre', 'prodPrecio', 'prodSpecs', 'txtOcasion', 'txtTono'].forEach(function (i) { $(i).addEventListener('input', function () { if (!corre && $('txt').value === auto) escribir(); }); });
  // La llama "Crear contenido ahora": renueva el texto, salvo que lo hayas editado a mano.
  window.escribirTexto = async function () { if (!val('prodNombre')) return avisa('Primero cargá el producto.', 'error'); if (!corre && $('txt').value === auto) { version++; escribir(); } };
  $('btnTexto').textContent = 'Escribir otro texto';
  $('btnTexto').onclick = function () { if (!val('prodNombre')) return avisa('Primero cargá el producto.', 'error'); if (corre) return; version++; escribir(); avisa('Listo. Podés editarlo antes de copiar.', 'ok'); };
  // Por qué no se puede publicar todavía ('' = está todo bien).
  window.SocialBotTextos.problema = function () {
    var n = val('prodNombre'), l = val('prodLink');
    if (corre) return 'Todavía se está trayendo el producto. Esperá un momento y probá de nuevo.';
    if (!n) return 'Primero traé un producto y creá la imagen.';
    if (!foto) return 'Falta la foto del producto. Traelo de nuevo o subí la foto.';
    if (l && (!prod || prod.link !== l)) return 'El link que pegaste no es el del producto de la imagen' + (prod && prod.nombre ? ' (' + prod.nombre + ')' : '') + '. Tocá “Traer datos” para cargarlo, o borrá el link.';
    if (prod && prod.nombre && !parecido(n, prod.nombre)) return 'La foto es de “' + prod.nombre + '” y el nombre dice “' + n + '”. Traé el producto correcto antes de publicar.';
    return '';
  };
})();
