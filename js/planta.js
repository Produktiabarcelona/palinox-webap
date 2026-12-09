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
// cualquier tamaño y se puedan teñir con CSS. Están calcados de los renders de
// cada máquina (mismas proporciones y piezas), vistos desde el lado en que el
// producto va de izquierda a derecha; en las cámaras cerradas se ve el interior
// (cintas y ventiladores) a través del cerramiento. Todos miden 140 de alto con
// el suelo en y = 126; las piezas de la línea miden 200 de ancho y los túneles
// enteros, 400. Cada máquina dice el suyo en "dibujo" (js/maquinas.js).

(function () {
  const SUELO = 126;

  // Piezas reutilizables ------------------------------------------------------

  // Cinta recta o inclinada de (x1, y1) a (x2, y2): la banda, con un tambor en
  // cada punta, y el producto encima si se pide ("suelto" o "bloques"). Con
  // "tacos", los tacos de un elevador.
  function banda(x1, y1, x2, y2, { producto = null, grosor = 4, tacos = 0 } = {}) {
    const dx = x2 - x1, dy = y2 - y1, largo = Math.hypot(dx, dy);
    const nx = (-dy / largo) * grosor, ny = (dx / largo) * grosor;   // hacia abajo
    const ux = -nx / grosor, uy = -ny / grosor;                       // hacia arriba
    const r = grosor / 2;
    let s = `<path d="M${x1} ${y1} L${x2} ${y2} M${x1 + nx} ${y1 + ny} L${x2 + nx} ${y2 + ny}"/>` +
            `<circle cx="${x1 + nx / 2}" cy="${y1 + ny / 2}" r="${r}" class="fino"/>` +
            `<circle cx="${x2 + nx / 2}" cy="${y2 + ny / 2}" r="${r}" class="fino"/>`;
    for (let i = 1; i <= tacos; i++) {
      const t = i / (tacos + 1), px = x1 + dx * t, py = y1 + dy * t;
      s += `<line x1="${px}" y1="${py}" x2="${px + ux * 4}" y2="${py + uy * 4}" class="fino"/>`;
    }
    if (producto) {
      const angulo = (Math.atan2(dy, dx) * 180) / Math.PI;
      const paso = producto === "bloques" ? 15 : 9;
      for (let d = 7; d < largo - 5; d += paso) {
        const px = x1 + (dx * d) / largo, py = y1 + (dy * d) / largo;
        s += producto === "bloques"
          ? `<rect x="${px - 5}" y="${py - 6}" width="10" height="5.5" rx="1" class="producto" transform="rotate(${angulo} ${px} ${py})"/>`
          : `<circle cx="${px + ux * 2.4}" cy="${py + uy * 2.4}" r="2" class="producto"/>`;
      }
    }
    return s;
  }

  // Patas bajo una banda (la de arriba): una en cada x, con travesaño abajo y,
  // si se pide, cruces de San Andrés entre cada par.
  function patasBajo(x1, y1, x2, y2, xs, { cruz = false, grosor = 4, travesano = SUELO - 8 } = {}) {
    const alto = (x) => y1 + ((y2 - y1) * (x - x1)) / (x2 - x1) + grosor;
    let s = xs.map((x) => `<line x1="${x}" y1="${alto(x)}" x2="${x}" y2="${SUELO}"/>` + pie(x)).join("");
    if (xs.length > 1) {
      s += `<line x1="${xs[0]}" y1="${travesano}" x2="${xs[xs.length - 1]}" y2="${travesano}" class="fino"/>`;
      if (cruz) {
        for (let i = 0; i + 1 < xs.length; i++) {
          const a = xs[i], b = xs[i + 1], ya = alto(a) + 3, yb = alto(b) + 3;
          s += `<path d="M${a} ${ya} L${b} ${travesano} M${b} ${yb} L${a} ${travesano}" class="fino"/>`;
        }
      }
    }
    return s;
  }

  // Zapata de una pata en el suelo.
  function pie(x) {
    return `<line x1="${x - 4}" y1="${SUELO}" x2="${x + 4}" y2="${SUELO}"/>`;
  }

  // Patas rectas desde y hasta el suelo.
  function patas(y, ...xs) {
    return xs.map((x) => `<line x1="${x}" y1="${y}" x2="${x}" y2="${SUELO}"/>` + pie(x)).join("");
  }

  // Ventilador axial visto de frente: aro, cubo y seis palas.
  function helice(cx, cy, r) {
    let s = `<circle cx="${cx}" cy="${cy}" r="${r}"/><circle cx="${cx}" cy="${cy}" r="${r * 0.22}" class="fino"/>`;
    for (let k = 0; k < 6; k++) {
      const a = ((k * 60 + 15) * Math.PI) / 180, c = Math.cos(a), sn = Math.sin(a);
      s += `<line x1="${cx + c * r * 0.22}" y1="${cy + sn * r * 0.22}" x2="${cx + c * (r - 1.2)}" y2="${cy + sn * (r - 1.2)}" class="fino"/>`;
    }
    return s;
  }

  // Ventilador de techo visto de lado: virola sobre el plenum (en y) y su
  // rejilla en cono encima.
  function cono(cx, y, ancho) {
    const a = ancho / 2, alto = ancho * 0.7;
    return `<rect x="${cx - a}" y="${y - 4}" width="${ancho}" height="4" rx="0.8"/>` +
           `<path d="M${cx - a * 0.9} ${y - 4} L${cx - a * 0.55} ${y - 4 - alto} H${cx + a * 0.55} L${cx + a * 0.9} ${y - 4}" class="fino"/>`;
  }

  // Rejilla de lamas (el equipo de frío del armario de la glaseadora).
  function rejilla(x, y, ancho, alto) {
    let s = `<rect x="${x}" y="${y}" width="${ancho}" height="${alto}" rx="1" class="fino"/>`;
    for (let ly = y + 3; ly < y + alto - 1; ly += 3) s += `<line x1="${x + 2}" y1="${ly}" x2="${x + ancho - 2}" y2="${ly}" class="fino"/>`;
    return s;
  }

  // Bomba centrífuga vista de lado.
  function bomba(cx, cy, r) {
    return `<circle cx="${cx}" cy="${cy}" r="${r}"/><circle cx="${cx}" cy="${cy}" r="${r * 0.3}" class="fino"/>`;
  }

  // Ducha de agua: tubo atravesado sobre la cinta, con su soporte y el chorro.
  function ducha(x, y) {
    return `<circle cx="${x}" cy="${y}" r="2.2"/>` +
           `<path d="M${x - 3} ${y + 5} l-1.5 4 M${x} ${y + 5} v4 M${x + 3} ${y + 5} l1.5 4" class="fino"/>`;
  }

  // Motor eléctrico visto de lado (círculo con su eje).
  function motor(cx, cy, r = 4.5) {
    return `<circle cx="${cx}" cy="${cy}" r="${r}"/><circle cx="${cx}" cy="${cy}" r="1.2" class="fino"/>`;
  }

  // Piezas de la línea Cyclone IQF (200 × 140) -----------------------------------

  // Tolva: balsa de agua con el producto y elevador de tacos que lo sube y lo
  // suelta por la tolva de descarga de arriba a la derecha.
  function tolva() {
    let s = `<path d="M4 66 H136 V72 L128 93 H100 V116 H21 L6 72 Z"/>` +
            `<path d="M12 76 q4 -2.4 8 0 t8 0 t8 0 t8 0 t8 0 t8 0 t8 0 t8 0 t8 0 t8 0 t8 0" class="fino"/>` +
            `<line x1="21" y1="93" x2="100" y2="93" class="fino"/>`;
    for (const x of [30, 46, 62, 78, 94]) s += `<circle cx="${x}" cy="${82 + (x % 3)}" r="2" class="producto"/>`;
    s += patas(116, 24) +
         `<path d="M120 72 L146 ${SUELO}" />` + pie(146) +
         banda(104, 82, 142, 12, { grosor: 8, tacos: 6, producto: "suelto" }) +
         banda(142, 12, 174, 12, { grosor: 8 }) +
         motor(166, 27) +
         `<path d="M174 9 H184 L198 46 L190 48 L177 22" />`;
    return s;
  }

  // Cinta de entrada: mesa alta de una sola cinta, con el motorreductor colgado
  // en la punta de entrada.
  function cintaEntrada() {
    return banda(8, 32, 194, 32, { producto: "suelto", grosor: 7 }) +
           `<rect x="2" y="39" width="12" height="9" rx="1.5"/><rect x="4" y="48" width="8" height="20" rx="2"/>` +
           patasBajo(8, 32, 194, 32, [30, 163], { cruz: true, grosor: 7, travesano: 100 });
  }

  // Túnel Cyclone IQF: cámara larga y baja; dentro, el plenum con sus 8
  // ventiladores de techo y la cinta, que baja un escalón a media cámara.
  function cycloneTunel() {
    let s = `<rect x="12" y="66" width="178" height="56" rx="2.5"/>` +
            `<rect x="26" y="87" width="162" height="12" rx="1" class="fino"/>` +
            `<line x1="101" y1="87" x2="101" y2="99" class="fino"/>`;
    for (const cx of [36, 54, 72, 90, 112, 130, 148, 166]) s += cono(cx, 87, 12);
    for (const x of [40, 80, 122, 162]) s += `<line x1="${x}" y1="${x < 100 ? 106 : 111}" x2="${x}" y2="117" class="fino"/>`;
    s += `<line x1="14" y1="117" x2="188" y2="117" class="fino"/>` +
         banda(2, 102, 104, 102, { producto: "suelto", grosor: 3 }) +
         banda(98, 107, 198, 107, { producto: "suelto", grosor: 3 });
    return s;
  }

  // Cinta intermedia: glaseadora. Armario con el equipo de frío y la bomba;
  // encima, la cinta pasa bajo dos duchas, sube bajo el pórtico y descarga por
  // la derecha.
  function cintaIntermedia() {
    return `<rect x="15" y="72" width="129" height="44" rx="1.5"/>` + patas(116, 18, 141) +
           rejilla(20, 90, 68, 24) + `<line x1="92" y1="76" x2="92" y2="116" class="fino"/>` + bomba(103, 103, 5) +
           banda(18, 68, 100, 68, { producto: "suelto", grosor: 3 }) + ducha(42, 55) + ducha(70, 55) +
           banda(100, 68, 134, 48, { producto: "suelto", grosor: 3 }) + banda(134, 48, 170, 48, { producto: "suelto", grosor: 3 }) +
           `<path d="M117 72 V6 H135 V72" /><rect x="121" y="14" width="12" height="30" rx="1" class="fino"/>` +
           motor(164, 59) + `<path d="M170 46 H177 L185 73 L178 76 Z" />`;
  }

  // Túnel de secado: cámara más corta y alta; dentro, el plenum con 4
  // ventiladores de techo encima de la cinta.
  function secado() {
    let s = `<rect x="20" y="46" width="170" height="76" rx="2.5"/>` +
            `<rect x="50" y="68" width="110" height="22" rx="1" class="fino"/>`;
    for (const cx of [65, 91, 117, 143]) s += cono(cx, 68, 17);
    for (const x of [60, 84, 108, 132, 156]) s += `<line x1="${x}" y1="99" x2="${x}" y2="117" class="fino"/>`;
    s += `<line x1="22" y1="117" x2="188" y2="117" class="fino"/>` +
         banda(4, 96, 196, 96, { producto: "suelto", grosor: 3 });
    return s;
  }

  // Cinta de salida: segunda glaseadora, más corta; al final, la cinta baja y
  // llena la caja que espera en su mesa.
  function cintaSalida() {
    return `<rect x="12" y="75" width="98" height="43" rx="1.5"/>` + patas(118, 15, 107) +
           rejilla(17, 94, 47, 22) + `<line x1="69" y1="79" x2="69" y2="118" class="fino"/>` +
           bomba(78, 106, 4.5) + `<circle cx="99" cy="99" r="6.5" class="fino"/>` +
           banda(14, 71, 68, 71, { producto: "suelto", grosor: 3 }) + ducha(36, 58) + ducha(56, 58) +
           banda(68, 71, 100, 50, { producto: "suelto", grosor: 3 }) + banda(100, 50, 140, 46, { producto: "suelto", grosor: 3 }) +
           `<path d="M82 75 V8 H103 V75" /><rect x="85" y="15" width="13" height="31" rx="1" class="fino"/>` +
           banda(140, 46, 164, 70, { producto: "suelto", grosor: 3 }) + motor(150, 38) + patasBajo(140, 46, 164, 70, [156], { grosor: 3 }) +
           // la caja de cartón, con las solapas abiertas, sobre su mesa
           `<path d="M168 63 V80 H190 V63 M168 63 L162 57 M190 63 L196 57" />` +
           `<line x1="164" y1="80" x2="194" y2="80" />` + patas(80, 166, 192);
  }

  // Cinta final: elevador en Z que sube a la plataforma; arriba, la máquina con
  // su fila de cangilones y el visor, y la cinta de recogida que baja por la
  // derecha hasta la cinta de salida. Escalera de acceso a la izquierda.
  function cintaFinal() {
    let s = banda(3, 90, 20, 90, { producto: "suelto", grosor: 4 }) +
            banda(20, 90, 82, 38, { producto: "suelto", grosor: 4, tacos: 7 }) +
            banda(82, 38, 102, 38, { grosor: 4 }) +
            patas(94, 8) + patas(70, 46) +
            // plataforma con barandilla
            `<line x1="88" y1="70" x2="174" y2="70" /><line x1="88" y1="73" x2="174" y2="73" class="fino"/>` +
            `<path d="M90 70 V45 H174 V70 M131 45 V70" class="fino"/>` +
            patas(73, 104, 168) + `<line x1="104" y1="106" x2="168" y2="106" class="fino"/>` +
            `<path d="M104 78 L168 106 M168 78 L104 106" class="fino"/>` +
            // la máquina: cuerpo, cangilones y visor
            `<rect x="105" y="34" width="62" height="12" rx="1.5"/>` +
            `<path d="M135 34 V30" class="fino"/><rect x="129" y="23" width="12" height="7" rx="1"/>` +
            banda(100, 60, 178, 60, { grosor: 3 }) +
            `<path d="M178 58 H186 V84 H180" class="fino"/>`;
    for (let x = 108; x < 164; x += 8) s += `<path d="M${x} 46 L${x + 1} 54 H${x + 6} L${x + 7} 46" class="fino"/>`;
    // escalera hasta la plataforma
    s += `<line x1="46" y1="${SUELO}" x2="90" y2="72" />`;
    for (let i = 1; i < 7; i++) {
      const ex = 46 + (44 * i) / 7, ey = SUELO - (54 * i) / 7;
      s += `<line x1="${ex}" y1="${ey}" x2="${ex + 7}" y2="${ey}" class="fino"/>`;
    }
    // cinta de salida
    s += banda(174, 84, 198, 104, { producto: "suelto", grosor: 3 }) + patasBajo(174, 84, 198, 104, [180, 196], { grosor: 3 });
    return s;
  }

  // Túneles enteros (400 × 140) ---------------------------------------------------

  // Spiroblow: cámara alta; dentro, el tambor con la cinta en espiral (entra
  // abajo y sale arriba, las dos por la izquierda) y, a su derecha, el
  // evaporador: la batería de tubos y su columna de ventiladores.
  function spiroblow() {
    let s = `<rect x="96" y="22" width="208" height="100" rx="3"/>` +
            `<line x1="98" y1="112" x2="302" y2="112" class="fino"/>` +
            // tambor con la espiral
            `<path d="M142 30 V100 M222 30 V100" />` +
            `<ellipse cx="182" cy="30" rx="40" ry="4.5" />` +
            `<path d="M142 100 Q182 105 222 100" />`;
    for (let y = 36; y <= 95; y += 5) s += `<path d="M142 ${y} Q182 ${y + 4.5} 222 ${y}" class="fino"/>`;
    s += `<path d="M182 25.5 V18 M164 28 L182 18 L200 28" class="fino"/><path d="M148 102 V112 M216 102 V112" class="fino"/>` +
         // pórtico de entrada y salida, con la tolva de la salida
         `<path d="M120 112 V30 M134 112 V30" class="fino"/><path d="M118 34 H130 L124 54 Z" class="fino"/>` +
         banda(70, 28, 142, 28, { producto: "suelto", grosor: 3 }) +
         banda(70, 96, 142, 96, { producto: "suelto", grosor: 3 }) +
         // evaporador: batería de tubos y ventiladores
         `<rect x="236" y="30" width="58" height="80" rx="1.5"/>` +
         `<line x1="256" y1="30" x2="256" y2="110" class="fino"/>`;
    for (let y = 35; y < 108; y += 4) s += `<line x1="239" y1="${y}" x2="253" y2="${y}" class="fino"/>`;
    for (const cy of [44, 70, 96]) s += helice(275, cy, 10.5);
    return s;
  }

  // Snow Storm: cámara larga con los evaporadores arriba (dos grupos de 4
  // ventiladores) y dos pisos de cinta debajo; entra por una mesa alta a la
  // izquierda.
  //   - IQF: producto suelto; sale por la derecha, abajo, por una cinta que sube.
  //   - Bloque: producto en bloques; da la vuelta dentro (cabezal a la derecha),
  //     sale por la izquierda, abajo, y vuelve por delante por una línea de
  //     cintas con una máquina en medio.
  function camaraSnowStorm(tipo, { pilares = true } = {}) {
    let s = `<rect x="86" y="30" width="258" height="92" rx="3"/>` +
            `<path d="M110 64 V46 Q110 37 119 37 H322 V64 Z" class="fino"/>` +
            `<line x1="215" y1="37" x2="215" y2="64" class="fino"/>`;
    for (const cx of [128, 152, 176, 200, 230, 254, 278, 302]) s += helice(cx, 50.5, 10);
    if (pilares) {
      for (const x of [118, 166, 214, 262, 310]) s += `<line x1="${x}" y1="64" x2="${x}" y2="112" class="fino"/>`;
      s += `<line x1="90" y1="112" x2="340" y2="112" class="fino"/>`;
    }
    s += banda(92, 70, 334, 70, { producto: tipo }) + banda(98, 86, 340, 86, { producto: tipo });
    for (const x of [98, 215, 332]) s += `<line x1="${x}" y1="122" x2="${x}" y2="${SUELO}"/>` + pie(x);
    return s;
  }

  // Mesa alta de entrada (izquierda), con su cuadro de mando.
  function entradaSnowStorm(tipo) {
    return `<rect x="4" y="51" width="9" height="13" rx="1"/>` +
           banda(13, 59, 88, 64, { producto: tipo }) +
           patasBajo(13, 59, 88, 64, [22, 76], { cruz: true });
  }

  function snowstormIqf() {
    return entradaSnowStorm("suelto") + camaraSnowStorm("suelto") +
           `<rect x="344" y="82" width="12" height="16" rx="1.5"/><circle cx="350" cy="90" r="2.5" class="fino"/>` +
           banda(356, 94, 394, 86, { producto: "suelto" }) +
           patasBajo(356, 94, 394, 86, [364, 388], { cruz: true });
  }

  function snowstormBloque() {
    return entradaSnowStorm("bloques") + camaraSnowStorm("bloques", { pilares: false }) +
           // cabezal de la derecha: pasa los bloques del piso de arriba al de abajo
           `<rect x="344" y="66" width="12" height="26" rx="1.5"/><circle cx="350" cy="79" r="2.5" class="fino"/>` +
           // línea de delante: baja hasta la máquina, la cruza y sigue hasta el final
           banda(82, 97, 190, 104, { producto: "bloques" }) + patasBajo(82, 97, 190, 104, [92, 182]) +
           `<rect x="190" y="108" width="78" height="14" rx="1.5"/>` + banda(190, 104, 268, 104, { producto: "bloques" }) +
           `<path d="M222 104 V95 H230 V104 M240 104 V95 H248 V104" class="fino"/>` +
           `<line x1="196" y1="122" x2="196" y2="${SUELO}"/><line x1="262" y1="122" x2="262" y2="${SUELO}"/>` + pie(196) + pie(262) +
           banda(268, 104, 350, 113, { producto: "bloques" }) + patasBajo(268, 104, 350, 113, [278, 342]) +
           banda(350, 113, 370, 100) + patasBajo(350, 113, 370, 100, [366]) +
           `<rect x="376" y="96" width="8" height="12" rx="1"/>`;
  }

  const DIBUJOS = {
    tolva: [200, tolva], cinta_entrada: [200, cintaEntrada], cyclone: [200, cycloneTunel],
    cinta_intermedia: [200, cintaIntermedia], secado: [200, secado], cinta_salida: [200, cintaSalida],
    cinta_final: [200, cintaFinal],
    spiroblow: [400, spiroblow], snowstorm_iqf: [400, snowstormIqf], snowstorm_bloque: [400, snowstormBloque]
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
