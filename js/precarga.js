// Precarga: mientras se mira una máquina, se van bajando en segundo plano las
// fotos que aún no se han visto, para que al tocar una capa ("Ver por dentro")
// u otra máquina salga enseguida. El service worker (sw.js) guarda cada foto
// que pasa por él, así que basta con pedirlas: después el visor las lee del
// almacén del navegador y solo tiene que descomprimirlas.
//
// Orden: las otras capas de la máquina que se ve (y alguna foto suya que haya
// llegado antes que el service worker); después la capa principal de
// las demás máquinas (primero las de su mismo túnel); después, en pantallas
// grandes, el resto de capas (en teléfonos no, por no gastar tantos datos).
// Se para mientras el visor carga algo que ha pedido el visitante o un vídeo
// arranca. No se hace con "Ahorro de datos" del navegador, con conexión 2G ni en
// modo kiosco (ahí ya se descarga todo, js/sin-conexion.js), y espera mientras
// se descarga todo con el botón "Descargar para usar sin conexión".

(function () {
  const CACHE_FOTOS = "palinox-fotos";   // el mismo nombre que en sw.js
  const SIMULTANEAS = 2;                  // pocas: que no quite red a lo que pide el visitante
  const ESPERA_OCUPADO_MS = 400;

  const conexion = navigator.connection || {};
  const sinPrecarga = window.MODO_KIOSCO || conexion.saveData || /2g/.test(conexion.effectiveType || "");

  let cola = [];               // direcciones que faltan, en orden
  const hechas = new Set();    // ya pedidas o ya guardadas
  let guardadas = null;        // promesa: leer lo que ya hay en el almacén (una vez)
  let activos = 0;
  let ocupado = () => false;

  const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
  const descargandoTodo = () => {
    const caja = document.getElementById("sin-conexion");
    return !!caja && caja.dataset.estado === "descargando";
  };

  function urlsCapa(maquina, capa, tamano) {
    const urls = [];
    for (let n = 1; n <= capa.fotos; n++) urls.push(new URL(rutaFoto(maquina, capa, n, tamano), location.href).href);
    return urls;
  }

  function ordenar(actual, maquinas) {
    const tamano = tamanoFotos();
    const otras = maquinas.filter((m) => m !== actual && m.fotos);
    otras.sort((a, b) => (b.tunel === actual.tunel) - (a.tunel === actual.tunel));   // su túnel primero
    const secundarias = (m) => m.capas.filter((c) => c !== m.principal && c.fotos);
    // La principal de la que se ve ya está cargada, pero en la primera visita alguna
    // foto puede haber llegado antes que el service worker y no estar guardada.
    const urls = actual.principal ? urlsCapa(actual, actual.principal, tamano) : [];
    for (const capa of secundarias(actual)) urls.push(...urlsCapa(actual, capa, tamano));
    for (const m of otras) if (m.principal && m.principal.fotos) urls.push(...urlsCapa(m, m.principal, tamano));
    if (tamano === "grande") for (const m of otras) for (const capa of secundarias(m)) urls.push(...urlsCapa(m, capa, tamano));
    return urls;
  }

  async function leerGuardadas() {
    try {
      if (!window.caches || !window.isSecureContext) return;
      const cache = await caches.open(CACHE_FOTOS);
      for (const r of await cache.keys()) hechas.add(r.url);
    } catch (e) { /* sin almacén: se piden todas */ }
  }

  async function trabajador() {
    while (cola.length) {
      if (ocupado() || descargandoTodo() || document.hidden) { await esperar(ESPERA_OCUPADO_MS); continue; }
      const url = cola.shift();
      if (hechas.has(url)) continue;
      hechas.add(url);
      try {
        const respuesta = await fetch(url, { priority: "low" });
        if (!respuesta.ok) throw new Error(respuesta.status);
        // Con service worker, él la guarda al pasar (basta con leerla entera). En la
        // primera visita aún puede no estar al mando: entonces se guarda desde aquí.
        if (navigator.serviceWorker && navigator.serviceWorker.controller) await respuesta.arrayBuffer();
        else if (window.caches && window.isSecureContext) await (await caches.open(CACHE_FOTOS)).put(url, respuesta);
        else await respuesta.arrayBuffer();
      } catch (e) {
        hechas.delete(url);   // sin red o error: se vuelve a intentar al cambiar de máquina
      }
    }
  }

  function lanzar() {
    while (activos < SIMULTANEAS && cola.length) {
      activos++;
      trabajador().finally(() => { activos--; });
    }
  }

  window.Precarga = {
    // actual: la máquina que se ve; maquinas: todas las de la web; estaOcupado: () => bool.
    empezar(actual, maquinas, estaOcupado) {
      if (sinPrecarga || !actual) return;
      if (estaOcupado) ocupado = estaOcupado;
      if (!guardadas) guardadas = leerGuardadas();
      guardadas.then(() => {
        cola = ordenar(actual, maquinas).filter((u) => !hechas.has(u));
        lanzar();
      });
    },
    // Para comprobarlo desde la consola: cuántas faltan.
    pendientes: () => cola.length
  };
})();
