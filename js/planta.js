// Menú de abajo. Arriba, una pestaña por túnel de congelación (js/maquinas.js →
// TUNELES); debajo, las máquinas del túnel que se está viendo, cada una con su
// plano:
//   - Cyclone IQF (linea: true): la línea completa, pieza a pieza y en orden,
//     encadenadas con flechas en el sentido del producto.
//   - Spiroblow: su único modelo.
//   - Snow Storm: sus dos modelos (IQF y Bloque).
// Se ilumina la máquina que se ve; tocando otra, se abre.
//
// Los planos son SVG de líneas (vista de alzado), para que se vean nítidos a
// cualquier tamaño y se puedan teñir con CSS. Todos miden 140 de alto con el
// suelo en y = 126; las piezas de la línea miden 200 de ancho y los túneles
// enteros, 400. Cada máquina dice el suyo en "dibujo" (js/maquinas.js).

(function () {
  const SUELO = 126;

  // Piezas reutilizables ------------------------------------------------------

  // Mesa / cinta transportadora: tablero, cinta con producto y patas.
  function cinta(x, y, largo, { producto = true, patas = true, bloques = false } = {}) {
    let s = `<rect x="${x}" y="${y}" width="${largo}" height="6" rx="1.5"/>` +
            `<line x1="${x + 3}" y1="${y + 3}" x2="${x + largo - 3}" y2="${y + 3}" class="fino"/>` +
            `<circle cx="${x + 3}" cy="${y + 3}" r="3"/><circle cx="${x + largo - 3}" cy="${y + 3}" r="3"/>`;
    if (producto) s += bloques ? filaBloques(x + 8, x + largo - 10, y) : fila(x + 10, x + largo - 8, y);
    if (patas) {
      const p1 = x + Math.min(14, largo * 0.15);
      const p2 = x + largo - Math.min(14, largo * 0.15);
      s += `<line x1="${p1}" y1="${y + 6}" x2="${p1}" y2="${SUELO}"/>` +
           `<line x1="${p2}" y1="${y + 6}" x2="${p2}" y2="${SUELO}"/>` + pie(p1) + pie(p2);
      if (SUELO - y > 60) {
        // Mesa alta: dos travesaños en vez de tijera.
        for (const ty of [y + 24, SUELO - 22]) s += `<line x1="${p1}" y1="${ty}" x2="${p2}" y2="${ty}" class="fino"/>`;
      } else {
        const tijera = y + 18;
        s += `<line x1="${p1}" y1="${tijera}" x2="${p2}" y2="${tijera}" class="fino"/>` +
             `<line x1="${p1}" y1="${tijera}" x2="${(p1 + p2) / 2}" y2="${SUELO - 6}" class="fino"/>` +
             `<line x1="${p2}" y1="${tijera}" x2="${(p1 + p2) / 2}" y2="${SUELO - 6}" class="fino"/>`;
      }
    }
    return s;
  }

  // Producto suelto (piezas redondas) sobre una cinta que está en y.
  function fila(desde, hasta, y, paso = 9) {
    let s = "";
    for (let px = desde; px < hasta; px += paso) s += `<circle cx="${px}" cy="${y - 2.2}" r="2" class="producto"/>`;
    return s;
  }

  // Producto en bloque (cajas o bandejas) sobre una cinta que está en y.
  function filaBloques(desde, hasta, y) {
    let s = "";
    for (let px = desde; px + 10 <= hasta; px += 16) s += `<rect x="${px}" y="${y - 7}" width="10" height="6.5" rx="1" class="producto"/>`;
    return s;
  }

  // Zapata de una pata en el suelo.
  function pie(x) {
    return `<line x1="${x - 5}" y1="${SUELO}" x2="${x + 5}" y2="${SUELO}"/>`;
  }

  // Patas cortas bajo algo que acaba en y.
  function patas(y, ...xs) {
    return xs.map((x) => `<line x1="${x}" y1="${y}" x2="${x}" y2="${SUELO}"/>` + pie(x)).join("");
  }

  // Cerramiento aislado: caja con remates arriba y abajo.
  function cerramiento(x, y, ancho, alto) {
    return `<rect x="${x}" y="${y}" width="${ancho}" height="${alto}" rx="4"/>` +
           `<line x1="${x}" y1="${y + 10}" x2="${x + ancho}" y2="${y + 10}" class="fino"/>` +
           `<line x1="${x}" y1="${y + alto - 10}" x2="${x + ancho}" y2="${y + alto - 10}" class="fino"/>`;
  }

  // Puerta de inspección con su tirador.
  function puerta(x, y, alto = 64) {
    return `<rect x="${x}" y="${y}" width="${Math.round(alto * 0.375)}" height="${alto}" rx="1.5"/>` +
           `<line x1="${x + alto * 0.3}" y1="${y + alto * 0.44}" x2="${x + alto * 0.3}" y2="${y + alto * 0.56}"/>`;
  }

  // Ventilador visto de frente.
  function ventilador(cx, cy, r) {
    return `<circle cx="${cx}" cy="${cy}" r="${r}" class="fino"/><circle cx="${cx}" cy="${cy}" r="2.5"/>` +
           `<path d="M${cx} ${cy - r + 2} L${cx} ${cy + r - 2} M${cx - r + 2} ${cy} L${cx + r - 2} ${cy}" class="fino"/>`;
  }

  // Remolino de aire con su flecha (centro cx, cy).
  function remolino(cx, cy, r) {
    return `<path d="M${cx + r} ${cy + r} A${r} ${r} 0 1 1 ${cx} ${cy - r}" class="fino"/>` +
           `<path d="M${cx} ${cy - r} l-5 -3.5 M${cx} ${cy - r} l-5 3.5" class="fino"/>` +
           `<path d="M${cx + r / 2} ${cy + r / 2} A${r / 2} ${r / 2} 0 1 1 ${cx} ${cy - r / 2}" class="fino"/>`;
  }

  // Cristales de hielo sobre el producto que sale congelado.
  function hielo(x, y, n = 3) {
    let s = "";
    for (let i = 0; i < n; i++) {
      const cx = x + i * 14;
      s += `<path d="M${cx - 3} ${y - 3} L${cx + 3} ${y + 3} M${cx + 3} ${y - 3} L${cx - 3} ${y + 3} M${cx} ${y - 4} L${cx} ${y + 4}" class="fino"/>`;
    }
    return s;
  }

  // Cinta inclinada de (x1, y1) a (x2, y2), con paletas y producto si se pide.
  function rampa(x1, y1, x2, y2, { paletas = 0, producto = true } = {}) {
    const dx = x2 - x1, dy = y2 - y1, largo = Math.hypot(dx, dy);
    const nx = (dy / largo) * 7, ny = (-dx / largo) * 7;   // grosor de la cinta, hacia abajo
    let s = `<path d="M${x1} ${y1} L${x2} ${y2} M${x1 - nx} ${y1 - ny} L${x2 - nx} ${y2 - ny}"/>` +
            `<line x1="${x1}" y1="${y1}" x2="${x1 - nx}" y2="${y1 - ny}"/><line x1="${x2}" y1="${y2}" x2="${x2 - nx}" y2="${y2 - ny}"/>`;
    for (let i = 1; i <= paletas; i++) {
      const t = i / (paletas + 1), px = x1 + dx * t, py = y1 + dy * t;
      s += `<line x1="${px}" y1="${py}" x2="${px + nx * 0.55}" y2="${py + ny * 0.55}" class="fino"/>`;
    }
    if (producto) {
      for (let t = 0.12; t < 0.9; t += 0.13) s += `<circle cx="${x1 + dx * t + nx * 0.35}" cy="${y1 + dy * t + ny * 0.35}" r="2" class="producto"/>`;
    }
    return s;
  }

  // Glaseadora: balsa con cinta que sale en rampa y pórtico de duchas (x..x+140).
  function glaseadora(x) {
    let s = `<rect x="${x + 14}" y="76" width="110" height="36" rx="2"/>`;
    for (const y of [84, 90, 96, 102]) s += `<line x1="${x + 20}" y1="${y}" x2="${x + 46}" y2="${y}" class="fino"/>`;
    s += patas(112, x + 22, x + 116) +
         `<path d="M${x} 70 L${x + 80} 70 L${x + 136} 48"/>` +
         `<path d="M${x} 76 L${x + 82} 76 L${x + 138} 54" class="fino"/>` +
         `<circle cx="${x + 3}" cy="73" r="3"/><circle cx="${x + 135}" cy="51" r="3"/>` +
         fila(x + 10, x + 78, 70) +
         `<path d="M${x + 50} 70 V22 H${x + 96} V70"/>` +
         `<rect x="${x + 102}" y="16" width="14" height="22" rx="1.5"/><line x1="${x + 96}" y1="26" x2="${x + 102}" y2="26" class="fino"/>`;
    for (const cx of [x + 60, x + 73, x + 86]) {
      s += `<path d="M${cx} 28 v5 M${cx} 39 v5 M${cx} 50 v5" class="fino"/>`;   // duchas de agua
    }
    return s;
  }

  // Piezas de la línea Cyclone IQF (200 × 140) -----------------------------------

  // Tolva: depósito de agua y elevador de paletas que sube el producto.
  function tolva() {
    return `<path d="M76 72 H194 L186 110 H84 Z"/><line x1="80" y1="82" x2="190" y2="82" class="fino"/>` +
           patas(110, 92, 178) +
           rampa(118, 96, 36, 22, { paletas: 7 }) +
           `<path d="M36 22 L22 28 V40"/><circle cx="44" cy="15" r="4.5"/>` +
           patas(42, 58);
  }

  // Cinta de entrada: mesa con cinta y motor en la punta.
  function cintaEntrada() {
    return cinta(14, 64, 172) + `<circle cx="182" cy="80" r="5"/><line x1="182" y1="70" x2="182" y2="75" class="fino"/>`;
  }

  // Túnel Cyclone IQF: el aire hace remolinos que congelan el producto suelto.
  function cycloneTunel() {
    let s = cerramiento(16, 24, 168, 94) + puerta(26, 40) + patas(118, 26, 174) +
            `<line x1="52" y1="98" x2="182" y2="98" class="fino"/>` + fila(58, 178, 98) +
            remolino(102, 62, 18) + remolino(150, 62, 18) +
            `<rect x="0" y="94" width="16" height="5" rx="1.5"/><rect x="184" y="94" width="16" height="5" rx="1.5"/>`;
    return s;
  }

  // Cinta intermedia: glaseadora entre el túnel y el secado.
  function cintaIntermedia() {
    return glaseadora(30);
  }

  // Túnel de secado: cinta bajo una fila de ventiladores.
  function secado() {
    let s = cerramiento(16, 34, 168, 84) + puerta(26, 46, 56) + patas(118, 26, 174) +
            `<line x1="54" y1="100" x2="182" y2="100" class="fino"/>` + fila(60, 178, 100);
    for (const cx of [72, 100, 128, 156]) s += ventilador(cx, 64, 10);
    s += `<rect x="0" y="96" width="16" height="5" rx="1.5"/><rect x="184" y="96" width="16" height="5" rx="1.5"/>`;
    return s;
  }

  // Cinta de salida: segunda glaseadora y cinta que saca el producto glaseado.
  function cintaSalida() {
    return glaseadora(0) + cinta(140, 84, 58, { producto: false }) + hielo(152, 76, 3);
  }

  // Cinta final: elevador hasta la plataforma de la pesadora, con su escalera.
  function cintaFinal() {
    let s = rampa(10, 108, 74, 32, { paletas: 5 }) + patas(88, 32) +
            `<rect x="74" y="54" width="78" height="4" rx="1"/><path d="M74 54 V40 H152 V54" class="fino"/>` +
            `<path d="M100 10 H124 L118 24 H106 Z"/><rect x="104" y="24" width="16" height="24" rx="2"/>` +
            `<line x1="112" y1="48" x2="112" y2="54" class="fino"/>` +
            patas(58, 80, 146) +
            `<path d="M152 58 L190 126"/>`;
    for (let i = 1; i < 7; i++) {
      const sx = 152 + (38 * i) / 7, sy = 58 + (68 * i) / 7;
      s += `<line x1="${sx}" y1="${sy}" x2="${sx + 9}" y2="${sy}" class="fino"/>`;
    }
    s += `<line x1="86" y1="104" x2="140" y2="104"/><line x1="86" y1="108" x2="140" y2="108" class="fino"/>`;
    for (const bx of [92, 106, 120]) s += `<rect x="${bx}" y="95" width="8" height="9" rx="1.5" class="producto"/>`;   // bolsas
    return s;
  }

  // Túneles enteros (400 × 140) ---------------------------------------------------

  // Spiroblow: entra abajo, sube en espiral por el tambor y sale arriba; al
  // lado, los evaporadores.
  function spiroblow() {
    let s = cinta(0, 100, 56) + cerramiento(56, 8, 270, 114) + puerta(68, 46) +
            `<rect x="108" y="24" width="134" height="86" rx="8" class="fino"/>`;
    for (let y = 30; y <= 102; y += 8) s += `<path d="M116 ${y + 4} Q175 ${y - 4} 234 ${y + 4}" class="fino"/>`;
    s += `<line x1="175" y1="24" x2="175" y2="110" class="fino"/>` +
         `<rect x="256" y="30" width="58" height="78" rx="3"/>` +
         ventilador(285, 50, 13) + ventilador(285, 88, 13) +
         patas(122, 70, 312) + cinta(326, 30, 70, { producto: false }) + hielo(338, 22);
    return s;
  }

  // Snow Storm: túnel largo y bajo, con la cinta que lo cruza y una fila de
  // ventiladores encima. La IQF congela producto suelto; la Bloque, en bloques.
  function snowstorm({ bloques = false } = {}) {
    let s = cinta(0, 86, 58, { bloques }) + cerramiento(58, 30, 284, 90);
    for (let i = 0; i < 7; i++) s += ventilador(90 + i * 36, 62, 12);
    s += `<line x1="58" y1="88" x2="342" y2="88" class="fino"/><line x1="58" y1="94" x2="342" y2="94" class="fino"/>` +
         (bloques ? filaBloques(66, 336, 88) : fila(66, 336, 88)) +
         patas(120, 72, 328) + cinta(342, 86, 56, { producto: false });
    s += bloques
      ? `<rect x="352" y="72" width="12" height="7" rx="1" class="producto"/><rect x="368" y="72" width="12" height="7" rx="1" class="producto"/>` +
        `<rect x="360" y="64" width="12" height="7" rx="1" class="producto"/>` + hielo(358, 56, 2)
      : hielo(354, 78);
    return s;
  }

  const DIBUJOS = {
    tolva: [200, tolva], cinta_entrada: [200, cintaEntrada], cyclone: [200, cycloneTunel],
    cinta_intermedia: [200, cintaIntermedia], secado: [200, secado], cinta_salida: [200, cintaSalida],
    cinta_final: [200, cintaFinal],
    spiroblow: [400, spiroblow], snowstorm_iqf: [400, () => snowstorm()], snowstorm_bloque: [400, () => snowstorm({ bloques: true })]
  };

  class Planta {
    constructor({ contenedor, pestanas, tuneles, maquinas, onSeleccion }) {
      this.contenedor = contenedor;
      this.pestanas = pestanas;
      this.maquinas = maquinas;
      // Solo los túneles que tienen alguna máquina con fotos.
      this.tuneles = (tuneles || []).filter((t) => maquinas.some((m) => m.tunel === t.id));
      this.onSeleccion = onSeleccion || (() => {});
      this.tunel = null;
      this.botones = new Map();
      this.pintarPestanas();
    }

    // Pestañas de arriba: una por túnel; abren su máquina principal.
    pintarPestanas() {
      this.pestanas.replaceChildren();
      for (const tunel of this.tuneles) {
        const boton = document.createElement("button");
        boton.type = "button";
        boton.className = "planta__pestana";
        boton.dataset.id = tunel.id;
        boton.textContent = tunel.nombre;
        boton.addEventListener("click", () => {
          if (this.tunel && this.tunel.id === tunel.id) return;
          const deTunel = this.maquinas.filter((m) => m.tunel === tunel.id);
          const elegida = deTunel.find((m) => m.id === tunel.maquina) || deTunel[0];
          this.onSeleccion(elegida.id);
        });
        this.pestanas.append(boton);
      }
    }

    // Las máquinas de un túnel, cada una con su plano.
    pintarMaquinas(tunel) {
      this.tunel = tunel;
      this.botones.clear();
      this.contenedor.replaceChildren();
      for (const p of this.pestanas.children) {
        const activa = tunel && Number(p.dataset.id) === tunel.id;
        p.classList.toggle("planta__pestana--activa", activa);
        p.setAttribute("aria-pressed", activa ? "true" : "false");
      }
      if (!tunel) return;
      const lista = this.maquinas.filter((m) => m.tunel === tunel.id);
      this.contenedor.classList.toggle("planta__etapas--linea", Boolean(tunel.linea));
      this.contenedor.classList.toggle("planta__etapas--una", lista.length === 1);
      this.contenedor.style.setProperty("--columnas", lista.length);
      lista.forEach((maquina, i) => {
        const [ancho, dibujar] = DIBUJOS[maquina.dibujo] || [200, () => ""];
        const boton = document.createElement("button");
        boton.type = "button";
        boton.className = "etapa";
        boton.dataset.id = maquina.id;
        boton.title = maquina.nombre;
        boton.innerHTML =
          `<svg class="etapa__dibujo" viewBox="0 0 ${ancho} 140" preserveAspectRatio="xMidYMid meet" aria-hidden="true">` +
          (tunel.linea ? `<line x1="0" y1="${SUELO}" x2="${ancho}" y2="${SUELO}" class="etapa__suelo"/>` : "") +
          `<g class="etapa__lineas">${dibujar()}</g></svg>` +
          `<span class="etapa__pie">` + (tunel.linea ? `<span class="etapa__numero">${i + 1}</span>` : "") +
          `<span class="etapa__nombre"></span></span>`;
        boton.querySelector(".etapa__nombre").textContent = maquina.corto || maquina.nombre;
        boton.addEventListener("click", () => this.onSeleccion(maquina.id));
        this.botones.set(maquina.id, boton);
        this.contenedor.append(boton);
      });
    }

    // Enseña el túnel de la máquina que se ve (si cambia) y la ilumina.
    mostrar(maquina) {
      const tunel = this.tuneles.find((t) => t.id === maquina.tunel) || null;
      if (tunel !== this.tunel) this.pintarMaquinas(tunel);
      for (const [id, boton] of this.botones) {
        const activa = id === maquina.id;
        boton.classList.toggle("etapa--activa", activa);
        boton.setAttribute("aria-current", activa ? "true" : "false");
      }
    }

    // Posición horizontal (px dentro del contenedor) del centro de una máquina, para el móvil.
    centroDe(id) {
      const boton = this.botones.get(id);
      return boton ? boton.offsetLeft + boton.offsetWidth / 2 : null;
    }
  }

  window.Planta = Planta;
})();
