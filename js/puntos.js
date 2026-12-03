// Puntos de interés: botones numerados sobre el 360° que abren un panel con un
// vídeo y una explicación de esa parte de la máquina (ver js/app.js).
//
// Clave: carpeta de la máquina (js/maquinas.js). Cada punto, en el orden de su número:
//   punto   → número del punto en herramientas/puntos/marcas.json, de donde sale
//             su posición en cada foto (js/puntos-posiciones.js)
//   titulo  → título del panel
//   texto   → (opcional) explicación
//   videos  → uno por producto, en assets/videos/: el panel deja elegir el
//             producto si hay más de uno. desde / hasta: el trozo del vídeo que
//             se repite, en segundos (sin "hasta": hasta el final).
//
// Para añadir un punto: márcalo en herramientas/puntos/marcas.json, ejecuta
// python herramientas/puntos/puntos.py y añádelo aquí. Los vídeos, en MP4 H.264
// de 720p (ver README.md). Si cambias un vídeo, sube VERSION_VIDEOS.

window.VERSION_VIDEOS = "1";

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
  ]
};

// Dirección de un vídeo (con la versión, para que se descargue de nuevo si cambia).
window.rutaVideo = function (video) {
  return `assets/videos/${encodeURIComponent(video.archivo)}?v=${window.VERSION_VIDEOS}`;
};
