// Las máquinas del showroom, en el orden en que salen en la lista.
//
// Para cada máquina:
//   nombre   → texto de la lista y de la cabecera
//   corto    → nombre corto (menú "Otras máquinas")
//   carpeta  → carpeta dentro de assets/maquinas/ con sus fotos
//   tunel    → (opcional) en qué túnel del menú de abajo sale (ver TUNELES)
//   familia  → (opcional) qué modelos salen en el menú "Otras máquinas" (ver FAMILIAS)
//   capas    → (opcional) renders superpuestos con la misma cámara, cada uno en
//              una subcarpeta (assets/maquinas/<carpeta>/<capa>/). Se dibujan en
//              este orden, de abajo arriba:
//                carpeta    subcarpeta de la capa
//                nombre     texto del panel "Capas"
//                icono      estructura | cinta | aire | evaporador | espiral
//                principal  la vista normal (con el panel de capas apagado)
//                envolvente se vuelve translúcida (rayos X) si se ve otra capa debajo
//
// Para añadir una máquina:
//   1. Copia sus fotos (png/jpg, en orden de giro) en assets/maquinas/<carpeta>/
//      (o, si tiene capas, en assets/maquinas/<carpeta>/<capa>/).
//   2. Ejecuta:  python herramientas/optimizar_fotos.py
//      (crea las versiones WebP para ordenador y móvil y actualiza js/fotos-web.js)
//   3. Pon aquí su nombre, su carpeta y, si es un túnel, su tunel.

// Menú de abajo: los tres túneles de congelación de Palinox, cada uno con su
// dibujo (js/planta.js). Al tocar uno se abre su primera máquina con fotos y se
// ilumina el de la máquina que se ve (las dos Snow Storm comparten el suyo).
window.TUNELES = [
  { id: 1, nombre: "Cyclone IQF", dibujo: "cyclone" },
  { id: 2, nombre: "Spiroblow", dibujo: "spiroblow" },
  { id: 3, nombre: "Snow Storm", dibujo: "snowstorm" }
];

window.MAQUINAS = [
  { id: 1, nombre: "Túnel de congelación Cyclone IQF", corto: "Cyclone IQF", carpeta: "01_cyclone_iqf", tunel: 1, familia: "congelacion" },
  {
    id: 2, nombre: "Túnel en espiral Spiroblow", corto: "Spiroblow", carpeta: "02_spiroblow", tunel: 2, familia: "congelacion",
    capas: [
      { carpeta: "interior", nombre: "Espiral y evaporadores", icono: "espiral" },
      { carpeta: "exterior", nombre: "Cerramiento", icono: "estructura", principal: true, envolvente: true }
    ]
  },
  {
    id: 3, nombre: "Túnel de congelación Snow Storm IQF", corto: "Snow Storm IQF", carpeta: "03_snowstorm_iqf", tunel: 3, familia: "congelacion",
    capas: [
      { carpeta: "evaporadores", nombre: "Evaporadores y ventiladores", icono: "evaporador" },
      { carpeta: "cinta", nombre: "Cinta transportadora", icono: "cinta" },
      { carpeta: "estructura", nombre: "Estructura", icono: "estructura" },
      { carpeta: "entrada_salida", nombre: "Mesas de entrada y salida", icono: "cinta" },
      { carpeta: "exterior", nombre: "Cerramiento", icono: "estructura", principal: true, envolvente: true }
    ]
  },
  {
    id: 4, nombre: "Túnel de congelación Snow Storm Bloque", corto: "Snow Storm Bloque", carpeta: "04_snowstorm_bloque", tunel: 3, familia: "congelacion",
    capas: [
      { carpeta: "evaporadores", nombre: "Evaporadores y ventiladores", icono: "evaporador" },
      { carpeta: "cinta", nombre: "Cinta transportadora", icono: "cinta" },
      { carpeta: "estructura", nombre: "Estructura", icono: "estructura" },
      { carpeta: "entrada_salida", nombre: "Entrada y salida de producto", icono: "cinta" },
      { carpeta: "exterior", nombre: "Cerramiento", icono: "estructura", principal: true, envolvente: true }
    ]
  },
  { id: 5, nombre: "Descongelador rápido", corto: "Descongelador", carpeta: "05_descongelador" },
  { id: 6, nombre: "Cocedero industrial", corto: "Cocedero", carpeta: "06_cocedero" },
  { id: 7, nombre: "Enfriador por ducha", corto: "Enfriador por ducha", carpeta: "07_enfriador_ducha" }
];

// Menú "Otras máquinas" de la cabecera: los modelos de la misma familia. Los
// que coinciden con el nombre corto de una máquina de la lista la abren; el
// resto sale como "Próximamente". Una máquina sin familia muestra todas.
window.FAMILIAS = {
  congelacion: ["Cyclone IQF", "Snow Storm IQF", "Snow Storm Bloque", "Spiroblow"]
};

// Pantalla de inicio del modo kiosco: ángulo (nº de foto) en el que se ve la
// máquina de la portada (la primera máquina con capas).
window.PORTADA_FOTO = 5;

// Fotos de cada máquina y capa: lo dice js/fotos-web.js (lo genera el script).
for (const maquina of window.MAQUINAS) {
  const web = (window.FOTOS_WEB || {})[maquina.carpeta];
  const fotos = (web && web.capas) || {};
  maquina.caja = web ? web.caja : null;
  // Sin capas declaradas: una sola vista (fotos sueltas en la carpeta o la primera capa que haya).
  if (!maquina.capas) {
    const unica = fotos.base ? "base" : Object.keys(fotos)[0] || "base";
    maquina.capas = [{ carpeta: unica, nombre: maquina.corto || maquina.nombre, principal: true }];
  }
  for (const capa of maquina.capas) {
    capa.fotos = fotos[capa.carpeta] ? fotos[capa.carpeta].fotos : 0;
    capa.version = fotos[capa.carpeta] ? fotos[capa.carpeta].v : "";
  }
  maquina.capas = maquina.capas.filter((c) => c.fotos || c.principal);
  maquina.principal = maquina.capas.find((c) => c.principal) || maquina.capas[0];
  maquina.fotos = maquina.principal ? maquina.principal.fotos : 0;
  maquina.conCapas = maquina.capas.filter((c) => c.fotos).length > 1;
}

// Modo kiosco: pantalla táctil de exposición encendida 24/7. Se activa abriendo
// la web con ?kiosco (p. ej. https://…/?kiosco). Ver js/app.js y js/sin-conexion.js.
window.MODO_KIOSCO = new URLSearchParams(location.search).has("kiosco");
if (window.MODO_KIOSCO) document.documentElement.classList.add("kiosco");

// Qué fotos usa este aparato: "movil" en teléfonos y en cualquier Android
// (pantallas de exposición incluidas), "grande" en el resto. Depende del
// aparato (no de la ventana), así no cambia al girar la tablet y la copia sin
// conexión siempre sirve. Se fuerza desde la dirección con ?alta o ?baja.
window.tamanoFotos = function () {
  const pedido = new URLSearchParams(location.search);
  if (pedido.has("alta")) return "grande";
  if (pedido.has("baja")) return "movil";
  if (/Android/i.test(navigator.userAgent)) return "movil";
  // Algunos navegadores empotrados dicen que la pantalla mide 0: entonces se usa la ventana.
  const lado = Math.min(screen.width, screen.height) || Math.min(innerWidth, innerHeight);
  return lado <= 600 ? "movil" : "grande";
};

// Ruta de la foto número n (empieza en 1) de una capa. tamano: "grande" o "movil".
// La versión en la dirección hace que, si se cambian las fotos, se descarguen las nuevas.
window.rutaFoto = function (maquina, capa, n, tamano) {
  const numero = String(n).padStart(4, "0");
  const sub = capa.carpeta === "base" ? "" : `${encodeURIComponent(capa.carpeta)}/`;
  return `assets/maquinas/${encodeURIComponent(maquina.carpeta)}/${sub}web/${tamano}/${numero}.webp?v=${capa.version}`;
};
