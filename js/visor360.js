// Visor 360: muestra una secuencia de fotos que dan la vuelta a una máquina.
// Se gira arrastrando, con el deslizador, con los botones o con Auto-rotar.
//
// Capas: una máquina puede tener varias secuencias renderizadas con la misma
// cámara (p. ej. el cerramiento exterior y el interior). Se dibujan una sobre
// otra, cada una con su opacidad, y al encender o apagar una se funde. La capa
// "principal" se carga primero; el resto solo cuando se piden (ahorra memoria).
// Mientras una capa pedida carga, se sigue viendo la vista de antes: la nueva
// sale entera, con todas sus fotos (si no, se vería a trozos y desincronizada).
//
// El encuadre sale de la "caja" de la máquina que calcula optimizar_fotos.py
// (la unión de todas las fotos), así la máquina ocupa el escenario y no salta
// al girar. Si no hay caja, se mide la primera foto.

(function () {
  const UMBRAL_ALFA = 200;        // píxeles más opacos que esto cuentan como "máquina" (no sombra)
  const ANCHO_ANALISIS = 240;     // tamaño reducido para medir el encuadre rápido
  // Velocidad de Auto-rotar, por vuelta (9 s): una máquina con 72 fotos gira
  // igual de rápido que una de 36, solo que más suave. (6,5 s era demasiado
  // rápido; 13 s, demasiado lento.)
  const MS_POR_VUELTA_AUTO = 9000;
  // Los botones y las flechas del teclado giran 10° por toque (2 fotos si hay 72).
  const GRADOS_POR_TOQUE = 10;
  const MS_FUNDIDO_CAPA = 380;    // lo que tarda una capa en aparecer o desaparecer
  const CARGAS_SIMULTANEAS = 6;
  const CACHE_FOTOS = "palinox-fotos";   // el mismo nombre que en sw.js

  const ancho = (fuente) => fuente.naturalWidth || fuente.width;
  const alto = (fuente) => fuente.naturalHeight || fuente.height;
  const cerrar = (fuente) => { if (fuente && fuente.close) fuente.close(); };

  class Visor360 {
    constructor(lienzo, { onCambio, onProgreso, onProgresoCapa, onInteraccion, onDibujo } = {}) {
      this.lienzo = lienzo;
      this.ctx = lienzo.getContext("2d");
      this.onCambio = onCambio || (() => {});
      this.onProgreso = onProgreso || (() => {});
      this.onProgresoCapa = onProgresoCapa || (() => {});
      this.onInteraccion = onInteraccion || (() => {});
      this.onDibujo = onDibujo || (() => {});   // después de cada dibujo (p. ej. para mover los puntos de interés)

      this.maquina = null;
      this.capas = [];          // { def, fotos: [{ fuente, w, h } | null], total, cargadas, carga, alfa, objetivo, mostrado }
      this.principal = null;
      this.indice = 0;
      this.total = 0;
      this.encuadre = null;     // rectángulo de la máquina en píxeles de la foto
      this.carga = 0;           // identificador de la máquina en curso, para cancelar
      this.cargasEnCurso = 0;   // capas cargándose ahora mismo
      this.auto = false;
      this.msPorVuelta = MS_POR_VUELTA_AUTO;   // se cambia con setVelocidad (ajuste ?dev de js/app.js)
      this.ultimoAuto = 0;
      this.ultimoPaso = 0;
      this.pendiente = false;
      // px (CSS) que tapan los paneles a los lados (capas a la izquierda, punto de
      // interés a la derecha): la máquina se encuadra en el hueco que queda. Al
      // cambiar, se desliza hasta su sitio nuevo.
      this.inset = { izq: 0, der: 0 };
      this.insetVisto = { izq: 0, der: 0 };
      this.caja = null;         // dónde se ha dibujado la foto la última vez (px del lienzo)

      this.analisis = document.createElement("canvas");
      this.analisisCtx = this.analisis.getContext("2d", { willReadFrequently: true });

      new ResizeObserver(() => this.ajustarTamano()).observe(lienzo);
      this.ajustarTamano();
      this.escucharPunteros();
    }

    // ---------- carga ----------

    // Prepara la máquina y carga su capa principal. Devuelve una promesa que
    // dice si hay alguna foto que enseñar.
    cargar(maquina) {
      const carga = ++this.carga;
      this.liberar();
      this.maquina = maquina;
      this.capas = maquina.capas.filter((c) => c.fotos).map((def) => ({
        def,
        fotos: new Array(def.fotos).fill(null),
        total: def.fotos,
        cargadas: 0,
        carga: null,
        alfa: def === maquina.principal ? 1 : 0,
        objetivo: def === maquina.principal ? 1 : 0,   // lo pedido
        mostrado: def === maquina.principal ? 1 : 0    // hacia donde se funde (lo pedido, cuando ya ha cargado)
      }));
      this.principal = this.capas.find((c) => c.def === maquina.principal) || null;
      this.total = this.principal ? this.principal.total : 0;
      this.indice = 0;
      this.encuadre = null;
      this.limpiar();
      if (!this.principal) return Promise.resolve(false);
      return this.cargarCapa(this.principal, carga).then(() => carga === this.carga && this.principal.fotos.some(Boolean));
    }

    // Carga todas las fotos de una capa (una sola vez). Varias a la vez: cada
    // "trabajador" coge la siguiente que falte.
    cargarCapa(capa, carga = this.carga) {
      if (capa.carga) return capa.carga;
      const tamano = tamanoFotos();
      const maquina = this.maquina;
      const esPrincipal = capa === this.principal;
      let siguiente = 0;
      if (esPrincipal) this.onProgreso(0, capa.total);
      else this.onProgresoCapa(capa.def, 0, capa.total);

      const trabajador = async () => {
        while (siguiente < capa.total && carga === this.carga) {
          const i = siguiente++;
          const url = rutaFoto(maquina, capa.def, i + 1, tamano);
          let foto = null;
          try {
            const fuente = await this.abrirFoto(url);
            if (carga !== this.carga) return cerrar(fuente);
            if (!this.encuadre) this.medirEncuadre(fuente);
            foto = await this.reducir(fuente);
          } catch (e) {
            console.warn("No se pudo cargar", url);
          }
          if (carga !== this.carga) return foto && cerrar(foto.fuente);
          capa.fotos[i] = foto;
          capa.cargadas++;
          if (esPrincipal) this.onProgreso(capa.cargadas, capa.total);
          else this.onProgresoCapa(capa.def, capa.cargadas, capa.total);
          this.pedirDibujo();
        }
      };
      this.cargasEnCurso++;
      capa.carga = Promise.all(Array.from({ length: Math.min(CARGAS_SIMULTANEAS, capa.total) }, trabajador))
        .finally(() => { this.cargasEnCurso--; });
      return capa.carga;
    }

    // ¿Está cargando fotos que se han pedido? (la precarga, js/precarga.js, espera)
    ocupado() {
      return this.cargasEnCurso > 0;
    }

    // Abre una foto ya descomprimida. Si está guardada para usar sin conexión
    // se lee directamente del almacén del navegador y se descomprime en segundo
    // plano (en pantallas Android lentas, pasar por <img> y el service worker
    // hacía que cada máquina tardara varios segundos aunque ya estuviera).
    async abrirFoto(url) {
      if (window.createImageBitmap && window.caches) {
        try {
          const guardada = await caches.match(new URL(url, location.href).href, { cacheName: CACHE_FOTOS });
          if (guardada) return await createImageBitmap(await guardada.blob());
        } catch (e) { /* se intenta de la forma normal */ }
      }
      const img = new Image();
      img.decoding = "async";
      img.src = url;
      await img.decode();
      return img;
    }

    vaciar() {
      this.carga++;
      this.liberar();
      this.maquina = null;
      this.capas = [];
      this.principal = null;
      this.total = 0;
      this.encuadre = null;
      this.parar();
      this.limpiar();
    }

    // Copia de la foto al tamaño máximo que puede llegar a ocupar en esta
    // pantalla (ahorra memoria con varias capas y gira más fluido). Siempre se
    // pasa a ImageBitmap: se descomprime en segundo plano mientras carga, y no
    // al dibujarla, que en aparatos lentos daba tirones al girar.
    async reducir(fuente) {
      const foto = { fuente, w: ancho(fuente), h: alto(fuente) };
      if (!window.createImageBitmap) return foto;
      let opciones;
      if (this.encuadre) {
        const v = this.encuadreConMargen();
        const dpr = window.devicePixelRatio || 1;
        const maxW = Math.max(screen.width || 0, innerWidth) * dpr;
        const maxH = Math.max(screen.height || 0, innerHeight) * dpr;
        const escala = Math.min(maxW / v.w, maxH / v.h);
        if (escala < 0.9) {   // si casi no se gana nada, se deja a su tamaño
          opciones = {
            resizeWidth: Math.round(foto.w * escala),
            resizeHeight: Math.round(foto.h * escala),
            resizeQuality: "high"
          };
        }
      }
      if (!opciones && fuente.close) return foto;
      try {
        foto.fuente = await createImageBitmap(fuente, opciones);
        cerrar(fuente);
      } catch (e) { /* navegador sin esta opción: se usa la original */ }
      return foto;
    }

    // Suelta la memoria de las fotos de la máquina anterior al momento.
    liberar() {
      for (const capa of this.capas) for (const foto of capa.fotos) if (foto) cerrar(foto.fuente);
    }

    // Encuadre: la caja calculada por optimizar_fotos.py o, si no hay, la parte
    // opaca de la primera foto que llega. Después queda fijo.
    medirEncuadre(img) {
      const w0 = ancho(img);
      const h0 = alto(img);
      const caja = this.maquina && this.maquina.caja;
      if (caja && caja.length === 4) {
        this.encuadre = { x: caja[0] * w0, y: caja[1] * h0, w: (caja[2] - caja[0]) * w0, h: (caja[3] - caja[1]) * h0 };
        return;
      }
      try {
        const escala = ANCHO_ANALISIS / w0;
        const w = ANCHO_ANALISIS;
        const h = Math.max(1, Math.round(h0 * escala));
        this.analisis.width = w;
        this.analisis.height = h;
        this.analisisCtx.clearRect(0, 0, w, h);
        this.analisisCtx.drawImage(img, 0, 0, w, h);
        const datos = this.analisisCtx.getImageData(0, 0, w, h).data;
        let x0 = w, y0 = h, x1 = -1, y1 = -1;
        for (let y = 0; y < h; y++) {
          for (let x = 0; x < w; x++) {
            if (datos[(y * w + x) * 4 + 3] > UMBRAL_ALFA) {
              if (x < x0) x0 = x;
              if (x > x1) x1 = x;
              if (y < y0) y0 = y;
              if (y > y1) y1 = y;
            }
          }
        }
        if (x1 < 0) throw new Error("foto vacía");
        this.encuadre = { x: x0 / escala, y: y0 / escala, w: (x1 - x0 + 1) / escala, h: (y1 - y0 + 1) / escala };
      } catch (e) {
        // Si no se puede leer la imagen (p. ej. abierta como archivo local) se usa la foto entera.
        this.encuadre = { x: 0, y: 0, w: w0, h: h0 };
      }
    }

    encuadreConMargen() {
      const e = this.encuadre;
      // Margen alrededor de la máquina. Abajo hay más: ahí flota el control de giro.
      const mx = Math.max(e.w * 0.05, 20);
      const arriba = Math.max(e.h * 0.07, 20);
      const abajo = Math.max(e.h * 0.17, 20);
      return { x: e.x - mx, y: e.y - arriba, w: e.w + mx * 2, h: e.h + arriba + abajo };
    }

    // ---------- capas ----------

    // visibles: { carpeta: opacidad (0 a 1) }. Las que no salen se apagan.
    // Las capas que se encienden y no estaban cargadas se cargan ahora.
    setCapas(visibles) {
      for (const capa of this.capas) {
        const alfa = Math.max(0, Math.min(1, visibles[capa.def.carpeta] || 0));
        capa.objetivo = alfa;
        if (alfa > 0) this.cargarCapa(capa);
      }
      this.pedirDibujo();
    }

    capaLista(carpeta) {
      const capa = this.capas.find((c) => c.def.carpeta === carpeta);
      return !!capa && capa.cargadas >= capa.total;
    }

    // ¿Alguna capa pedida (aparte de la principal) aún no tiene todas sus fotos?
    hayPendientes() {
      return this.capas.some((c) => c !== this.principal && c.objetivo > 0 && c.cargadas < c.total);
    }

    // Opacidad a la que va cada capa con todo lo pedido ya cargado. Una capa
    // envolvente no se vuelve translúcida hasta que hay algo que ver debajo.
    objetivoReal(capa) {
      if (!capa.def.envolvente || capa.objetivo >= 1 || capa.objetivo <= 0) return capa.objetivo;
      const i = this.capas.indexOf(capa);
      const debajo = this.capas.slice(0, i).some((c) => c.objetivo > 0 && c.fotos.some(Boolean));
      return debajo ? capa.objetivo : 1;
    }

    // ---------- giro ----------

    ir(indice) {
      if (!this.total) return;
      const n = ((Math.round(indice) % this.total) + this.total) % this.total;
      if (n === this.indice) return;
      this.indice = n;
      this.onCambio(this.indice, this.total);
      this.pedirDibujo();
    }

    girar(pasos) {
      this.ir(this.indice + pasos);
    }

    // Un toque de los botones o las flechas: hacia la derecha (1) o la izquierda (-1).
    girarToque(sentido) {
      const fotos = Math.max(1, Math.round((this.total * GRADOS_POR_TOQUE) / 360));
      this.girar(sentido * fotos);
    }

    grados() {
      return this.total ? Math.round((this.indice * 360) / this.total) : 0;
    }

    // Segundos que tarda Auto-rotar en dar una vuelta entera.
    setVelocidad(segundosPorVuelta) {
      if (segundosPorVuelta > 0) this.msPorVuelta = segundosPorVuelta * 1000;
    }

    autorotar(activar) {
      this.auto = activar && this.total > 0;
      this.ultimoAuto = performance.now();
      this.pedirDibujo();
    }

    parar() {
      this.auto = false;
    }

    // ---------- ratón y dedos ----------

    posicion(ev) {
      const caja = this.lienzo.getBoundingClientRect();
      return { x: ev.clientX - caja.left, y: ev.clientY - caja.top };
    }

    // Girar arrastrando con un dedo o con el ratón. Con dos dedos no se gira,
    // para no molestar si alguien pellizca la página.
    escucharPunteros() {
      const activos = new Set();
      let gesto = null;

      this.lienzo.addEventListener("pointerdown", (ev) => {
        if (!this.total || (ev.pointerType === "mouse" && ev.button !== 0)) return;
        activos.add(ev.pointerId);
        try { this.lienzo.setPointerCapture(ev.pointerId); } catch (e) { /* puntero ya liberado */ }
        gesto = activos.size === 1 ? { xInicio: this.posicion(ev).x, indiceInicio: this.indice } : null;
        this.lienzo.classList.add("arrastrando");
        this.onInteraccion();
      });

      this.lienzo.addEventListener("pointermove", (ev) => {
        if (!gesto || !activos.has(ev.pointerId)) return;
        // Una vuelta completa ≈ arrastrar 1,2 veces el ancho del escenario.
        const pxPorFoto = (this.lienzo.clientWidth * 1.2) / this.total;
        this.ir(gesto.indiceInicio - (this.posicion(ev).x - gesto.xInicio) / pxPorFoto);
      });

      const soltar = (ev) => {
        if (!activos.delete(ev.pointerId)) return;
        gesto = null;
        if (!activos.size) this.lienzo.classList.remove("arrastrando");
      };
      this.lienzo.addEventListener("pointerup", soltar);
      this.lienzo.addEventListener("pointercancel", soltar);
    }

    // ---------- dibujo ----------

    ajustarTamano() {
      const dpr = window.devicePixelRatio || 1;
      const w = Math.max(1, Math.round(this.lienzo.clientWidth * dpr));
      const h = Math.max(1, Math.round(this.lienzo.clientHeight * dpr));
      if (this.lienzo.width !== w || this.lienzo.height !== h) {
        this.lienzo.width = w;
        this.lienzo.height = h;
        this.dibujar();
      }
    }

    setInsets(izq, der) {
      if (Math.abs(izq - this.inset.izq) < 1 && Math.abs(der - this.inset.der) < 1) return;
      this.inset = { izq, der };
      // Sin máquina a la vista no hay nada que deslizar: se pone directamente.
      if (!this.caja) this.insetVisto = { izq, der };
      this.pedirDibujo();
    }

    // Punto de la foto (de 0 a 1) → píxeles CSS sobre el lienzo, según el último dibujo.
    aPantalla(x, y) {
      if (!this.caja) return null;
      const dpr = window.devicePixelRatio || 1;
      return { x: (this.caja.x + x * this.caja.w) / dpr, y: (this.caja.y + y * this.caja.h) / dpr };
    }

    pedirDibujo() {
      if (this.pendiente) return;
      this.pendiente = true;
      requestAnimationFrame((t) => {
        this.pendiente = false;
        this.paso(t);
      });
    }

    paso(t) {
      let seguir = false;
      const dt = this.ultimoPaso ? Math.min(100, t - this.ultimoPaso) : 16;
      this.ultimoPaso = t;

      if (this.auto) {
        // Avanza de una en una: se ven TODAS las fotos. Si el navegador se ha
        // retrasado no se salta ninguna para recuperar el tiempo (con 72 fotos
        // daba saltos): esa vuelta simplemente tarda un poco más.
        const msPorFoto = this.msPorVuelta / this.total;
        if (t - this.ultimoAuto >= msPorFoto) {
          this.ultimoAuto = t - this.ultimoAuto < msPorFoto * 2 ? this.ultimoAuto + msPorFoto : t;
          this.indice = (this.indice + 1) % this.total;
          this.onCambio(this.indice, this.total);
        }
        seguir = true;
      }

      // Los paneles de los lados han cambiado: la máquina se desliza a su nuevo encuadre.
      for (const lado of ["izq", "der"]) {
        const falta = this.inset[lado] - this.insetVisto[lado];
        if (Math.abs(falta) < 0.5) this.insetVisto[lado] = this.inset[lado];
        else {
          this.insetVisto[lado] += falta * Math.min(1, dt / 90);
          seguir = true;
        }
      }

      // Fundido de las capas hacia su opacidad. Mientras carga alguna capa pedida
      // se queda la vista de antes; cuando ya están todas, cambia todo a la vez.
      const paso = dt / MS_FUNDIDO_CAPA;
      const pendientes = this.hayPendientes();
      for (const capa of this.capas) {
        if (!pendientes) capa.mostrado = this.objetivoReal(capa);
        const objetivo = capa.mostrado;
        if (capa.alfa !== objetivo) {
          capa.alfa = capa.alfa < objetivo ? Math.min(objetivo, capa.alfa + paso) : Math.max(objetivo, capa.alfa - paso);
          seguir = true;
        }
      }

      this.dibujar();
      if (seguir) this.pedirDibujo();
      else this.ultimoPaso = 0;
    }

    // Foto de una capa para el ángulo actual o, mientras carga, la más cercana.
    fotoVisible(capa) {
      if (!capa.total) return null;
      const i = Math.round((this.indice * capa.total) / this.total) % capa.total;
      if (capa.fotos[i]) return capa.fotos[i];
      for (let d = 1; d < capa.total; d++) {
        const a = capa.fotos[(i + d) % capa.total];
        if (a) return a;
        const b = capa.fotos[(i - d + capa.total) % capa.total];
        if (b) return b;
      }
      return null;
    }

    limpiar() {
      this.ctx.clearRect(0, 0, this.lienzo.width, this.lienzo.height);
    }

    // Dónde va la foto en el lienzo (para la capa que sea: todas miden lo mismo).
    colocacion(foto) {
      const dpr = window.devicePixelRatio || 1;
      const izq = Math.min(this.insetVisto.izq * dpr, this.lienzo.width * 0.24);
      const der = Math.min(this.insetVisto.der * dpr, this.lienzo.width * 0.4);
      const cw = this.lienzo.width - izq - der;
      const ch = this.lienzo.height;
      const v = this.encuadreConMargen();
      const escala = Math.min(cw / v.w, ch / v.h);
      const ox = izq + (cw - v.w * escala) / 2 - v.x * escala;
      const oy = (ch - v.h * escala) / 2 - v.y * escala;
      return { x: ox, y: oy, w: foto.w * escala, h: foto.h * escala };
    }

    dibujar() {
      this.limpiar();
      this.caja = null;
      if (!this.encuadre) return this.onDibujo();
      let caja = null;
      this.ctx.imageSmoothingEnabled = true;
      this.ctx.imageSmoothingQuality = "high";
      for (const capa of this.capas) {
        if (capa.alfa <= 0.002) continue;
        const foto = this.fotoVisible(capa);
        if (!foto) continue;
        caja = caja || this.colocacion(foto);
        this.ctx.globalAlpha = capa.alfa;
        this.ctx.drawImage(foto.fuente, caja.x, caja.y, caja.w, caja.h);
      }
      this.ctx.globalAlpha = 1;
      if (caja) this.difuminarBordes(caja.x, caja.y, caja.w, caja.h);
      this.caja = caja;
      this.onDibujo();
    }

    // La sombra del render llega al borde de la foto; si el escenario es más
    // alto o más ancho que la foto se vería un corte recto. Se funde a transparente.
    difuminarBordes(x, y, w, h) {
      const ctx = this.ctx;
      const banda = h * 0.08;
      ctx.save();
      ctx.globalCompositeOperation = "destination-out";
      const bordes = [
        [x, y, x, y + banda, x, y, w, banda],
        [x, y + h, x, y + h - banda, x, y + h - banda, w, banda],
        [x, y, x + banda, y, x, y, banda, h],
        [x + w, y, x + w - banda, y, x + w - banda, y, banda, h]
      ];
      for (const [x0, y0, x1, y1, rx, ry, rw, rh] of bordes) {
        const g = ctx.createLinearGradient(x0, y0, x1, y1);
        g.addColorStop(0, "rgba(0,0,0,1)");
        g.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = g;
        ctx.fillRect(rx, ry, rw, rh);
      }
      ctx.restore();
    }
  }

  window.Visor360 = Visor360;
})();
