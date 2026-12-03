// "Descargar para usar sin conexión": descarga de una vez todas las fotos de
// todas las máquinas y capas (en el tamaño que usa este aparato) y los vídeos
// de los puntos de interés al almacén del navegador. El service worker (sw.js)
// los sirve desde ahí cuando no hay red.
//
// Solo funciona donde hay service worker: https (web publicada) o localhost.

(function () {
  const $ = (id) => document.getElementById(id);
  const CACHE_FOTOS = "palinox-fotos";   // el mismo nombre que en sw.js
  const DESCARGAS_SIMULTANEAS = 6;
  const REINTENTO_KIOSCO_MS = 5 * 60 * 1000;   // modo kiosco: si fallan fotos, se reintenta solo

  const disponible = "caches" in window && "serviceWorker" in navigator && window.isSecureContext;
  if (!disponible) return;

  const caja = $("sin-conexion");
  const boton = $("btn-sin-conexion");
  const texto = $("texto-sin-conexion");
  const relleno = $("relleno-sin-conexion");
  let descargando = false;

  // Todas las fotos que necesita este aparato y los vídeos, con dirección completa (como los pide la web).
  function fotosNecesarias() {
    const tamano = tamanoFotos();
    const urls = [];
    for (const maquina of MAQUINAS) {
      for (const capa of maquina.capas) {
        for (let n = 1; n <= capa.fotos; n++) urls.push(new URL(rutaFoto(maquina, capa, n, tamano), location.href).href);
      }
    }
    for (const puntos of Object.values(window.PUNTOS || {})) {
      for (const punto of puntos) {
        for (const video of punto.videos || []) urls.push(new URL(rutaVideo(video), location.href).href);
      }
    }
    return [...new Set(urls)];
  }

  function pintar(estado, datos = {}) {
    caja.hidden = false;
    caja.dataset.estado = estado;
    boton.disabled = estado === "descargando" || estado === "completo";
    relleno.parentElement.hidden = estado !== "descargando";
    if (estado === "completo") texto.innerHTML = "Datos descargados <span class=\"sin-conexion__punto\">•</span> Conexión offline";
    else if (estado === "descargando") {
      texto.textContent = `Descargando… ${datos.hechas} de ${datos.total}`;
      relleno.style.width = `${(datos.hechas / datos.total) * 100}%`;
    } else if (estado === "error") texto.textContent = `${datos.faltan} archivos fallaron · toca para reintentar`;
    else texto.textContent = datos.faltan && datos.faltan < datos.total
      ? `Descargar para usar sin conexión (faltan ${datos.faltan})`
      : "Descargar para usar sin conexión";
  }

  async function comprobar() {
    const urls = fotosNecesarias();
    if (!urls.length) return;
    const cache = await caches.open(CACHE_FOTOS);
    const guardadas = new Set((await cache.keys()).map((r) => r.url));
    const faltan = urls.filter((u) => !guardadas.has(u)).length;
    pintar(faltan ? "pendiente" : "completo", { faltan, total: urls.length });
  }

  async function descargar() {
    if (descargando) return;
    descargando = true;
    // Pide al navegador que no borre esta copia si le falta espacio.
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});

    const urls = fotosNecesarias();
    const cache = await caches.open(CACHE_FOTOS);
    const guardadas = new Set((await cache.keys()).map((r) => r.url));

    // Fotos de versiones anteriores que ya no se usan: se borran para no ocupar espacio.
    const necesarias = new Set(urls);
    for (const url of guardadas) if (!necesarias.has(url)) await cache.delete(url);

    const pendientes = urls.filter((u) => !guardadas.has(u));
    let hechas = urls.length - pendientes.length;
    let fallos = 0;
    pintar("descargando", { hechas, total: urls.length });

    let siguiente = 0;
    async function trabajador() {
      while (siguiente < pendientes.length) {
        const url = pendientes[siguiente++];
        try {
          const respuesta = await fetch(url, { cache: "no-cache" });
          if (!respuesta.ok) throw new Error(respuesta.status);
          await cache.put(url, respuesta);
        } catch (e) {
          fallos++;
        }
        hechas++;
        pintar("descargando", { hechas, total: urls.length });
      }
    }
    await Promise.all(Array.from({ length: DESCARGAS_SIMULTANEAS }, trabajador));

    descargando = false;
    if (fallos) {
      pintar("error", { faltan: fallos, total: urls.length });
      if (window.MODO_KIOSCO) setTimeout(descargar, REINTENTO_KIOSCO_MS);
    } else pintar("completo");
  }

  boton.addEventListener("click", descargar);
  // En modo kiosco se descarga todo solo: la pantalla sigue funcionando si se cae la wifi.
  comprobar()
    .then(() => { if (window.MODO_KIOSCO && caja.dataset.estado === "pendiente") descargar(); })
    .catch(() => {});
})();
