// "Distribución de planta": la línea de proceso dibujada como un plano, en
// tres etapas (js/maquinas.js → ETAPAS). La etapa de la máquina que se ve se
// ilumina; tocando una etapa se abre su primera máquina con fotos.
//
// Los dibujos son SVG de líneas (vista de alzado), para que se vean nítidos a
// cualquier tamaño y se puedan teñir con CSS. Cada etapa ocupa 400 × 140.

(function () {
  // Piezas reutilizables ------------------------------------------------------

  // Mesa / cinta transportadora: tablero, cinta con producto y patas en tijera.
  function cinta(x, y, largo, { producto = true, patas = true } = {}) {
    const suelo = 126;
    let s = `<rect x="${x}" y="${y}" width="${largo}" height="6" rx="1.5"/>` +
            `<line x1="${x + 3}" y1="${y + 3}" x2="${x + largo - 3}" y2="${y + 3}" class="fino"/>` +
            `<circle cx="${x + 3}" cy="${y + 3}" r="3"/><circle cx="${x + largo - 3}" cy="${y + 3}" r="3"/>`;
    if (producto) {
      for (let px = x + 10; px < x + largo - 8; px += 9) {
        s += `<circle cx="${px}" cy="${y - 2.2}" r="2" class="producto"/>`;
      }
    }
    if (patas) {
      const p1 = x + Math.min(14, largo * 0.15);
      const p2 = x + largo - Math.min(14, largo * 0.15);
      s += `<line x1="${p1}" y1="${y + 6}" x2="${p1}" y2="${suelo}"/>` +
           `<line x1="${p2}" y1="${y + 6}" x2="${p2}" y2="${suelo}"/>` +
           `<line x1="${p1}" y1="${y + 18}" x2="${p2}" y2="${y + 18}" class="fino"/>` +
           `<line x1="${p1}" y1="${y + 18}" x2="${(p1 + p2) / 2}" y2="${suelo - 8}" class="fino"/>` +
           `<line x1="${p2}" y1="${y + 18}" x2="${(p1 + p2) / 2}" y2="${suelo - 8}" class="fino"/>` +
           `<line x1="${p1 - 4}" y1="${suelo}" x2="${p1 + 4}" y2="${suelo}"/>` +
           `<line x1="${p2 - 4}" y1="${suelo}" x2="${p2 + 4}" y2="${suelo}"/>`;
    }
    return s;
  }

  // Etapa 1: cinta de entrada, cocedero con campana y chimenea, cinta de salida.
  function entrada() {
    let s = cinta(8, 62, 112);
    // Cocedero: cuba, campana con rejilla, chimenea y cuadro de mando.
    s += `<rect x="128" y="58" width="138" height="58" rx="3"/>` +
         `<line x1="128" y1="70" x2="266" y2="70" class="fino"/>` +
         `<rect x="150" y="80" width="64" height="26" rx="2" class="fino"/>`;
    for (let gx = 156; gx < 212; gx += 7) s += `<line x1="${gx}" y1="82" x2="${gx}" y2="104" class="fino"/>`;
    s += `<path d="M140 58 L150 30 H244 L254 58"/>` +
         `<rect x="160" y="36" width="74" height="16" rx="2" class="fino"/>`;
    for (let gx = 166; gx < 232; gx += 8) s += `<line x1="${gx}" y1="38" x2="${gx}" y2="50" class="fino"/>`;
    s += `<rect x="226" y="10" width="14" height="20" rx="1.5"/>` +
         `<rect x="228" y="80" width="28" height="22" rx="2"/>` +
         `<circle cx="236" cy="91" r="3" class="fino"/><circle cx="248" cy="91" r="3" class="fino"/>` +
         `<line x1="136" y1="116" x2="136" y2="126"/><line x1="258" y1="116" x2="258" y2="126"/>` +
         `<line x1="130" y1="126" x2="142" y2="126"/><line x1="252" y1="126" x2="264" y2="126"/>`;
    s += cinta(272, 62, 124);
    return s;
  }

  // Etapa 2: túnel de congelación aislado, con puerta, tambor en espiral y evaporadores.
  function tunel() {
    let s = cinta(0, 62, 40, { patas: false });
    s += `<rect x="40" y="18" width="320" height="104" rx="4"/>` +
         `<line x1="40" y1="28" x2="360" y2="28" class="fino"/>` +
         `<line x1="40" y1="112" x2="360" y2="112" class="fino"/>` +
         // Puerta
         `<rect x="54" y="42" width="26" height="68" rx="1.5"/>` +
         `<line x1="75" y1="72" x2="75" y2="80"/>` +
         // Tambor con la cinta en espiral
         `<rect x="98" y="36" width="168" height="72" rx="30" class="fino"/>`;
    for (let y = 44; y <= 100; y += 7) {
      s += `<path d="M118 ${y + 3} Q182 ${y - 3} 246 ${y + 3}" class="fino"/>`;
    }
    s += `<line x1="182" y1="36" x2="182" y2="108" class="fino"/>` +
         // Evaporadores con ventiladores
         `<rect x="278" y="36" width="70" height="72" rx="3"/>`;
    for (const [cx, cy] of [[296, 54], [330, 54], [296, 90], [330, 90]]) {
      s += `<circle cx="${cx}" cy="${cy}" r="12" class="fino"/><circle cx="${cx}" cy="${cy}" r="2.5"/>` +
           `<path d="M${cx} ${cy - 10} L${cx} ${cy + 10} M${cx - 10} ${cy} L${cx + 10} ${cy}" class="fino"/>`;
    }
    s += `<line x1="52" y1="122" x2="52" y2="126"/><line x1="348" y1="122" x2="348" y2="126"/>` +
         `<line x1="46" y1="126" x2="58" y2="126"/><line x1="342" y1="126" x2="354" y2="126"/>`;
    s += cinta(360, 62, 40, { patas: false, producto: false });
    // Cristales de hielo sobre el producto que sale.
    s += `<path d="M370 56 l4 -4 M374 56 l-4 -4 M384 56 l4 -4 M388 56 l-4 -4" class="fino producto"/>`;
    return s;
  }

  // Etapa 3: cinta, envasadora (tolva y pantalla) y mesa de cajas.
  function salida() {
    let s = cinta(6, 62, 120);
    s += `<rect x="134" y="44" width="92" height="66" rx="3"/>` +
         `<path d="M150 44 L158 20 H202 L210 44"/>` +
         `<rect x="146" y="56" width="30" height="20" rx="2" class="fino"/>` +
         `<line x1="190" y1="56" x2="214" y2="56" class="fino"/>` +
         `<line x1="190" y1="64" x2="214" y2="64" class="fino"/>` +
         `<rect x="146" y="84" width="68" height="18" rx="2" class="fino"/>` +
         `<line x1="142" y1="110" x2="142" y2="126"/><line x1="218" y1="110" x2="218" y2="126"/>` +
         `<line x1="136" y1="126" x2="148" y2="126"/><line x1="212" y1="126" x2="224" y2="126"/>`;
    s += cinta(234, 70, 160, { producto: false });
    // Cajas sobre la mesa.
    for (const x of [252, 290, 328]) {
      s += `<rect x="${x}" y="50" width="28" height="20" rx="1.5"/>` +
           `<line x1="${x}" y1="57" x2="${x + 28}" y2="57" class="fino"/>`;
    }
    return s;
  }

  const DIBUJOS = { 1: entrada, 2: tunel, 3: salida };

  class Planta {
    constructor({ contenedor, etapas, maquinas, onSeleccion }) {
      this.contenedor = contenedor;
      this.etapas = etapas;
      this.maquinas = maquinas;
      this.onSeleccion = onSeleccion || (() => {});
      this.botones = new Map();
      this.pintar();
    }

    pintar() {
      this.contenedor.replaceChildren();
      for (const etapa of this.etapas) {
        const maquinas = this.maquinas.filter((m) => m.etapa === etapa.id);
        const boton = document.createElement("button");
        boton.type = "button";
        boton.className = "etapa" + (maquinas.length ? "" : " etapa--vacia");
        boton.dataset.id = etapa.id;
        boton.title = maquinas.length ? maquinas.map((m) => m.nombre).join(" · ") : `${etapa.nombre} · Próximamente`;
        const dibujo = DIBUJOS[etapa.id] ? DIBUJOS[etapa.id]() : "";
        boton.innerHTML =
          `<svg class="etapa__dibujo" viewBox="0 0 400 140" preserveAspectRatio="xMidYMid meet" aria-hidden="true">` +
          `<g class="etapa__lineas">${dibujo}</g></svg>` +
          `<span class="etapa__pie"><span class="etapa__numero">${etapa.id}</span>` +
          `<span class="etapa__nombre"></span></span>`;
        boton.querySelector(".etapa__nombre").textContent = etapa.nombre;
        boton.addEventListener("click", () => {
          if (!maquinas.length) return;
          const elegida = maquinas.find((m) => m.fotos) || maquinas[0];
          this.onSeleccion(elegida.id, etapa.id);
        });
        this.botones.set(etapa.id, boton);
        this.contenedor.append(boton);
      }
    }

    setEtapa(id) {
      for (const [etapa, boton] of this.botones) {
        const activa = etapa === id;
        boton.classList.toggle("etapa--activa", activa);
        boton.setAttribute("aria-current", activa ? "true" : "false");
      }
    }

    // Posición horizontal (px dentro del contenedor) del centro de una etapa, para el móvil.
    centroDe(id) {
      const boton = this.botones.get(id);
      return boton ? boton.offsetLeft + boton.offsetWidth / 2 : null;
    }
  }

  window.Planta = Planta;
})();
