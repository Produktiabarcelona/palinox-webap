// Service worker: guarda la app para que abra rápido y funcione sin conexión
// (feria sin internet o con internet muy malo, tablet instalada como app).
//
// - La app (html, css, js, logo, fuente) se guarda al instalar. Al abrirla se
//   pide a la red la versión nueva, pero si la red no contesta en 3 segundos
//   se usa la copia guardada: así no se queda en blanco con internet lento.
// - Las fotos de las máquinas se guardan la primera vez que se ven, o todas a
//   la vez con el botón "Descargar para usar sin conexión". Llevan ?v=<versión>,
//   así que si se regeneran se descargan de nuevo.
//
// Cuando cambies archivos de la app (html, css, js), sube la versión en js/version.js.

importScripts("js/version.js");
const VERSION = self.VERSION_APP;
const CACHE_APP = `palinox-app-${VERSION}`;
const CACHE_FOTOS = "palinox-fotos";
const ESPERA_RED_MS = 3000;

const ARCHIVOS_APP = [
  "./",
  "index.html",
  "js/version.js",
  "css/estilos.css",
  "js/fotos-web.js",
  "js/maquinas.js",
  "js/info-maquinas.js",
  "js/visor360.js",
  "js/planta.js",
  "js/sin-conexion.js",
  "js/app.js",
  "assets/logo/logo-blanco.webp",
  "assets/fonts/Montserrat/Montserrat-VariableFont_wght.ttf",
  "icons/icono-180.png",
  "icons/icono-192.png",
  "icons/icono-512.png",
  "manifest.webmanifest"
];

self.addEventListener("install", (ev) => {
  ev.waitUntil(caches.open(CACHE_APP).then((c) => c.addAll(ARCHIVOS_APP)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (ev) => {
  ev.waitUntil(
    caches.keys()
      .then((claves) => Promise.all(
        claves.filter((k) => k.startsWith("palinox-app-") && k !== CACHE_APP).map((k) => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

// La red, pero sin esperar más de `ms`: si tarda, se rechaza y se usa la copia.
function redConLimite(peticion, ms) {
  return new Promise((resolver, rechazar) => {
    const temporizador = setTimeout(() => rechazar(new Error("red lenta")), ms);
    fetch(peticion, { cache: "no-cache" }).then(
      (r) => { clearTimeout(temporizador); resolver(r); },
      (e) => { clearTimeout(temporizador); rechazar(e); }
    );
  });
}

self.addEventListener("fetch", (ev) => {
  const url = new URL(ev.request.url);
  if (ev.request.method !== "GET" || url.origin !== location.origin) return;

  // Fotos de máquinas: primero la copia guardada (con ?v= nunca cambian).
  if (url.pathname.includes("/assets/maquinas/")) {
    ev.respondWith(
      caches.open(CACHE_FOTOS).then(async (cache) => {
        const guardada = await cache.match(ev.request);
        if (guardada) return guardada;
        const respuesta = await fetch(ev.request);
        if (respuesta.ok) cache.put(ev.request, respuesta.clone());
        return respuesta;
      })
    );
    return;
  }

  // Resto de la app: la red si contesta rápido (para ver cambios); si no, la copia.
  ev.respondWith((async () => {
    const cache = await caches.open(CACHE_APP);
    try {
      const respuesta = await redConLimite(ev.request, ESPERA_RED_MS);
      if (respuesta.ok) cache.put(ev.request, respuesta.clone());
      return respuesta;
    } catch (e) {
      const guardada = await cache.match(ev.request, { ignoreSearch: true })
        || (ev.request.mode === "navigate" && await cache.match("index.html"));
      if (guardada) return guardada;
      // Sin copia: se espera a la red lo que haga falta.
      return fetch(ev.request);
    }
  })());
});
