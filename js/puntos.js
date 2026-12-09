// Puntos de interés: botones numerados sobre el 360° que abren un panel con un
// vídeo y una explicación de esa parte de la máquina (ver js/app.js).
//
// Clave: carpeta de la máquina (js/maquinas.js). Cada punto, en el orden de su número:
//   punto   → número del punto en herramientas/puntos/marcas.json, de donde sale
//             su posición en cada foto (js/puntos-posiciones.js)
//   titulo  → título del panel
//   texto   → (opcional) explicación; "\n" hace un salto de línea (listas)
//   videos  → uno por producto, en assets/videos/: el panel deja elegir el
//             producto si hay más de uno. desde / hasta: el trozo del vídeo que
//             se repite, en segundos (sin "hasta": hasta el final). Sin
//             "producto" (vídeos que no son de un producto) no salen los botones.
//
// Para añadir un punto: márcalo en herramientas/puntos/marcas.json, ejecuta
// python herramientas/puntos/puntos.py y añádelo aquí. Los vídeos, en MP4 H.264
// de 720p (ver README.md). Si cambias un vídeo, sube VERSION_VIDEOS.

window.VERSION_VIDEOS = "1";

// Snow Storm: tramos del vídeo promocional (Imports/SNOWSTORM/clips), con los
// textos de sus rótulos. Los dos sin rótulo llevan el letrero que se ve en la
// máquina. Es el mismo menú para la IQF y la Bloque (el vídeo habla de las dos).
const VIDEOS_SNOWSTORM = [
  {
    punto: "1",
    titulo: "Variedad de aplicaciones",
    texto: "Marisco / Ready to eat Meals\nFrutas y verduras / Carnes y aves",
    videos: [{ archivo: "snowstorm_04_variedad_aplicaciones.mp4", desde: 0 }]
  },
  {
    punto: "2",
    titulo: "Temperatura de congelación",
    texto: "Temperatura de congelación idónea en el corazón del producto para un glaseo óptimo.",
    videos: [{ archivo: "snowstorm_05_temperatura_corazon.mp4", desde: 0 }]
  },
  {
    punto: "3",
    titulo: "Modo Bloque / Modo IQF",
    videos: [{ archivo: "snowstorm_07_modo_bloque_iqf.mp4", desde: 0 }]
  },
  {
    punto: "4",
    titulo: "Entrada de producto",
    videos: [{ archivo: "snowstorm_12_retorno_entrada.mp4", desde: 0 }]
  },
  {
    punto: "5",
    titulo: "Salida de producto",
    videos: [{ archivo: "snowstorm_13_interior_salida.mp4", desde: 0 }]
  },
  {
    punto: "6",
    titulo: "Adaptable a otros formatos y accesorios",
    videos: [{ archivo: "snowstorm_14_adaptable_formatos.mp4", desde: 0 }]
  },
  {
    punto: "7",
    titulo: "Footprint mínimo",
    texto: "El túnel de congelación SNOW STORM se adapta a las necesidades del cliente: entrada y salida de accesos customizable, garantizando eficiencia y capacidad óptima en cualquier espacio.",
    videos: [{ archivo: "snowstorm_15_footprint_minimo.mp4", desde: 0 }]
  }
];

window.PUNTOS = {
  "01_tolva": [
    {
      punto: "1",
      titulo: "Tolva dosificadora",
      texto: "Tolva dosificadora y cinta de alimentación.",
      videos: [
        { producto: "Marisco", archivo: "marisco_alimentacion.mp4", desde: 0 },
        { producto: "Frutas y verduras", archivo: "frutas_alimentacion.mp4", desde: 0 }
      ]
    }
  ],
  "02_cinta_entrada": [
    {
      punto: "1",
      titulo: "Cinta de alimentación",
      texto: "Tolva dosificadora y cinta de alimentación.",
      videos: [
        { producto: "Marisco", archivo: "marisco_alimentacion.mp4", desde: 10 },
        { producto: "Frutas y verduras", archivo: "frutas_alimentacion.mp4", desde: 10 },
        { producto: "Carnes y pollo", archivo: "carnes_alimentacion.mp4", desde: 0 }
      ]
    }
  ],
  "03_cyclone_iqf": [
    {
      punto: "1",
      titulo: "Fase I · Flujo de aire",
      texto: "Túnel de congelación Cyclone, con doble cinta y doble canalización de aire. Flujo de aire por debajo de la cinta y por encima del producto: mayor eficiencia y rapidez de congelación.",
      videos: [
        { producto: "Marisco", archivo: "marisco_cyclone.mp4", desde: 0, hasta: 31 },
        { producto: "Frutas y verduras", archivo: "frutas_cyclone.mp4", desde: 0, hasta: 43 },
        { producto: "Carnes y pollo", archivo: "carnes_cyclone.mp4", desde: 0, hasta: 43 }
      ]
    },
    {
      punto: "2",
      titulo: "Fase II · Estabilización y control de temperatura",
      texto: "Temperatura de congelación idónea en el corazón del producto para un glaseo óptimo.",
      videos: [
        { producto: "Marisco", archivo: "marisco_cyclone.mp4", desde: 31 },
        { producto: "Frutas y verduras", archivo: "frutas_cyclone.mp4", desde: 43 },
        { producto: "Carnes y pollo", archivo: "carnes_cyclone.mp4", desde: 43 }
      ]
    }
  ],
  "04_cinta_intermedia": [
    {
      punto: "1",
      titulo: "Glaseadora Palinox GL-ECO",
      texto: "Sistema de glaseo para producto IQF manteniendo la temperatura del agua a 1 °C.",
      videos: [
        { producto: "Marisco", archivo: "marisco_glaseado_1.mp4", desde: 0, hasta: 21.5 },
        { producto: "Frutas y verduras", archivo: "frutas_glaseado_1.mp4", desde: 0, hasta: 7 }
      ]
    },
    {
      punto: "2",
      titulo: "Sistema de vibración",
      texto: "Sistema de vibración al final de la glaseadora.",
      videos: [
        { producto: "Marisco", archivo: "marisco_glaseado_1.mp4", desde: 21.5 },
        { producto: "Frutas y verduras", archivo: "frutas_glaseado_1.mp4", desde: 7 }
      ]
    }
  ],
  "05_secado": [
    {
      punto: "1",
      titulo: "Túnel de secado Palinox Breeze-C",
      texto: "Alcance de la temperatura final del producto.",
      videos: [
        { producto: "Marisco", archivo: "marisco_secado.mp4", desde: 0 }
      ]
    }
  ],
  "06_cinta_salida": [
    {
      punto: "1",
      titulo: "Sistema de glaseo opcional",
      videos: [
        { producto: "Marisco", archivo: "marisco_glaseado_2.mp4", desde: 0 }
      ]
    },
    {
      punto: "2",
      titulo: "Llenado a granel",
      videos: [
        { producto: "Marisco", archivo: "marisco_final.mp4", desde: 8.5 },
        { producto: "Frutas y verduras", archivo: "frutas_final.mp4", desde: 0 }
      ]
    }
  ],
  "07_cinta_final": [
    {
      punto: "1",
      titulo: "Sistema de pesado al final de línea",
      videos: [
        { producto: "Marisco", archivo: "marisco_final.mp4", desde: 0, hasta: 8.5 }
      ]
    },
    {
      punto: "2",
      titulo: "Cinta elevadora",
      videos: [
        { producto: "Carnes y pollo", archivo: "carnes_final.mp4", desde: 0 }
      ]
    }
  ],
  // Spiroblow: tramos del vídeo promocional (Imports/SPIROBLOW/video/clips), con
  // los textos de sus rótulos.
  "08_spiroblow": [
    {
      punto: "1",
      titulo: "Ancho de banda",
      texto: "Máxima eficiencia multiproducto. La velocidad regulable ofrece versatilidad y optimiza la inversión en planta.",
      videos: [{ archivo: "spiroblow_03_ancho_de_banda.mp4", desde: 0 }]
    },
    {
      punto: "2",
      titulo: "Eficiencia total para piezas grandes y bloques",
      texto: "Alta eficiencia para piezas grandes y bloques. Su amplia banda garantiza un tratamiento uniforme y eficaz.",
      videos: [{ archivo: "spiroblow_04_eficiencia_piezas_grandes.mp4", desde: 0 }]
    },
    {
      punto: "3",
      titulo: "Evaporadores y canalización de aire",
      texto: "Evaporadores de alta eficiencia energética, resistentes y compatibles con los principales refrigerantes. Con potencias personalizadas, aseguran rendimiento estable y ajuste preciso en cada proyecto.",
      videos: [{ archivo: "spiroblow_05_evaporadores.mp4", desde: 0 }]
    },
    {
      punto: "4",
      titulo: "Diseño compacto optimizado",
      texto: "Diseño compacto y autoportante, fácil de instalar sin obras. Su arquitectura robusta garantiza estabilidad y fiabilidad en entornos exigentes. Incluye el contenedor isotérmico PALIgloo®, con materiales de última generación que maximizan aislamiento, reducen pérdidas energéticas y aumentan la durabilidad. Esta integración asegura rendimiento constante, protege la estructura y garantiza operación eficiente a largo plazo.",
      videos: [{ archivo: "spiroblow_06_diseno_compacto.mp4", desde: 0 }]
    },
    {
      punto: "5",
      titulo: "Mantenimiento y limpieza",
      texto: "Incluye difusores CIP y opciones de higienización avanzadas. Su diseño permite un acceso seguro y práctico para mantenimiento incluso en producción intensiva.",
      videos: [{ archivo: "spiroblow_08_mantenimiento_cip.mp4", desde: 0 }]
    },
    {
      punto: "6",
      titulo: "Ventajas destacadas",
      texto: "Footprint mínimo\nAlta eficiencia multiproducto con piezas grandes y bloques\nEvaporadores y canalización del aire\nDiseño compacto optimizado\nMantenimiento y limpieza",
      videos: [{ archivo: "spiroblow_09_ventajas_destacadas.mp4", desde: 0 }]
    },
    {
      punto: "7",
      titulo: "Aplicaciones principales",
      texto: "Pescados y mariscos\nCarnes y aves\nFrutas y vegetales\nPanadería y otros\nReady-to-Eat-Meals",
      videos: [{ archivo: "spiroblow_10_aplicaciones_principales.mp4", desde: 0 }]
    },
    {
      punto: "8",
      titulo: "Integración y personalización",
      texto: "Cada túnel se adapta a las necesidades del cliente: entrada y salida de accesos customizable, espiral, ancho de banda, altura, boca y potencia son configurables, garantizando eficiencia y capacidad óptima en cualquier espacio. Se integra perfectamente con equipos Palinox, permitiendo líneas completas y modulables. Secadores, glaseadoras, cintas y otros módulos crean soluciones llave en mano que optimizan el flujo de producción.",
      videos: [{ archivo: "spiroblow_11_integracion_personalizacion.mp4", desde: 0 }]
    }
  ],
  "09_snowstorm_iqf": VIDEOS_SNOWSTORM,
  "10_snowstorm_bloque": VIDEOS_SNOWSTORM
};

// Dirección de un vídeo (con la versión, para que se descargue de nuevo si cambia).
window.rutaVideo = function (video) {
  return `assets/videos/${encodeURIComponent(video.archivo)}?v=${window.VERSION_VIDEOS}`;
};
