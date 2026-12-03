// Las máquinas del showroom, en el orden en que salen en la lista.
//
// Para cada máquina:
//   nombre   → texto de la lista y de la cabecera
//   corto    → nombre corto (menú "Otras máquinas")
//   carpeta  → carpeta dentro de assets/maquinas/ con sus fotos
//   tunel    → (opcional) a qué túnel del menú de abajo pertenece (ver TUNELES);
//              en la lista sale bajo el título de su grupo
//   dibujo   → plano de la máquina en el menú de abajo (js/planta.js → DIBUJOS)
//   familia  → (opcional) qué modelos salen en el menú "Otras máquinas" (ver FAMILIAS)
//   capas    → (opcional) renders superpuestos con la misma cámara, cada uno en
//              una subcarpeta (assets/maquinas/<carpeta>/<capa>/). Se dibujan en
//              este orden, de abajo arriba:
//                carpeta    subcarpeta de la capa
//                nombre     texto de su botón en "Ver por dentro" (corto: caben en el móvil)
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
//
// Una máquina que aún no tiene sus fotos convertidas no sale en la web (ni en la
// lista ni en los menús): aparece sola en cuanto se ejecuta el paso 2.

// Menú de abajo (js/planta.js): una pestaña por túnel de congelación, que abre
// su "maquina"; debajo salen las máquinas del túnel que se ve. "linea": son las
// piezas de una misma línea (se dibujan encadenadas y numeradas). "grupo" es el
// título que lleva en la lista de máquinas.
window.TUNELES = [
  { id: 1, nombre: "Cyclone IQF", maquina: 3, grupo: "Línea Cyclone IQF", linea: true },
  { id: 2, nombre: "Spiroblow", maquina: 8, grupo: "Spiroblow" },
  { id: 3, nombre: "Snow Storm", maquina: 9, grupo: "Snow Storm" }
];

// La máquina que se ve al abrir la web (y al volver a la portada en el kiosco).
window.MAQUINA_INICIAL = 3;

window.MAQUINAS = [
  // Línea Cyclone IQF: cada pieza tiene su propio 360°, en el orden de la línea.
  { id: 1, nombre: "Tolva con elevador", corto: "Tolva", carpeta: "01_tolva", tunel: 1, dibujo: "tolva", familia: "cyclone" },
  { id: 2, nombre: "Cinta de entrada", corto: "Cinta de entrada", carpeta: "02_cinta_entrada", tunel: 1, dibujo: "cinta_entrada", familia: "cyclone" },
  {
    id: 3, nombre: "Túnel de congelación Cyclone IQF", corto: "Cyclone IQF", carpeta: "03_cyclone_iqf", tunel: 1, dibujo: "cyclone", familia: "congelacion",
    capas: [
      // "ventilacion" es el interior entero (cintas + ventiladores); "cintas", solo las cintas.
      { carpeta: "cintas", nombre: "Cintas", icono: "cinta" },
      { carpeta: "ventilacion", nombre: "Ventilación", icono: "aire" },
      { carpeta: "exterior", nombre: "Cerramiento", icono: "estructura", principal: true, envolvente: true }
    ]
  },
  { id: 4, nombre: "Cinta intermedia", corto: "Cinta intermedia", carpeta: "04_cinta_intermedia", tunel: 1, dibujo: "cinta_intermedia", familia: "cyclone" },
  {
    id: 5, nombre: "Túnel de secado", corto: "Secado", carpeta: "05_secado", tunel: 1, dibujo: "secado", familia: "cyclone",
    capas: [
      // Igual que el túnel Cyclone: "ventilacion" lleva también las cintas.
      { carpeta: "cintas", nombre: "Cintas", icono: "cinta" },
      { carpeta: "ventilacion", nombre: "Ventilación", icono: "aire" },
      { carpeta: "exterior", nombre: "Cerramiento", icono: "estructura", principal: true, envolvente: true }
    ]
  },
  { id: 6, nombre: "Cinta de salida", corto: "Cinta de salida", carpeta: "06_cinta_salida", tunel: 1, dibujo: "cinta_salida", familia: "cyclone" },
  { id: 7, nombre: "Cinta final", corto: "Cinta final", carpeta: "07_cinta_final", tunel: 1, dibujo: "cinta_final", familia: "cyclone" },
  {
    id: 8, nombre: "Túnel en espiral Spiroblow", corto: "Spiroblow", carpeta: "08_spiroblow", tunel: 2, dibujo: "spiroblow", familia: "congelacion",
    capas: [
      { carpeta: "interior", nombre: "Espiral y evaporadores", icono: "espiral" },
      { carpeta: "exterior", nombre: "Cerramiento", icono: "estructura", principal: true, envolvente: true }
    ]
  },
  {
    id: 9, nombre: "Túnel de congelación Snow Storm IQF", corto: "Snow Storm IQF", carpeta: "09_snowstorm_iqf", tunel: 3, dibujo: "snowstorm_iqf", familia: "congelacion",
    capas: [
      { carpeta: "evaporadores", nombre: "Evaporadores", icono: "evaporador" },
      { carpeta: "cinta", nombre: "Cinta", icono: "cinta" },
      { carpeta: "estructura", nombre: "Estructura", icono: "estructura" },
      { carpeta: "exterior", nombre: "Cerramiento", icono: "estructura", principal: true, envolvente: true }
    ]
  },
  {
    id: 10, nombre: "Túnel de congelación Snow Storm Bloque", corto: "Snow Storm Bloque", carpeta: "10_snowstorm_bloque", tunel: 3, dibujo: "snowstorm_bloque", familia: "congelacion",
    capas: [
      { carpeta: "evaporadores", nombre: "Evaporadores", icono: "evaporador" },
      { carpeta: "cinta", nombre: "Cinta", icono: "cinta" },
      { carpeta: "estructura", nombre: "Estructura", icono: "estructura" },
      { carpeta: "entrada_salida", nombre: "Entrada y salida", icono: "cinta" },
      { carpeta: "exterior", nombre: "Cerramiento", icono: "estructura", principal: true, envolvente: true }
    ]
  }
];

// Menú "Otras máquinas" de la cabecera: los modelos de la misma familia. Cada
// nombre abre la máquina de la lista con ese nombre corto; los que aún no
// tienen fotos no salen. Una máquina sin familia muestra todas.
window.FAMILIAS = {
  congelacion: ["Cyclone IQF", "Snow Storm IQF", "Snow Storm Bloque", "Spiroblow"],
  cyclone: ["Tolva", "Cinta de entrada", "Cyclone IQF", "Cinta intermedia", "Secado", "Cinta de salida", "Cinta final"]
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
