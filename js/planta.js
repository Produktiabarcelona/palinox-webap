// Menú de abajo: los tres túneles de congelación de Palinox (js/maquinas.js →
// TUNELES), cada uno dibujado como un plano. El de la máquina que se ve se
// ilumina; tocando uno se abre su máquina ("maquina" en TUNELES).
//
// Los dibujos son SVG de líneas (vista de alzado), para que se vean nítidos a
// cualquier tamaño y se puedan teñir con CSS. Cada dibujo ocupa 400 × 140 y el
// suelo está en y = 126.

(function () {
  const SUELO = 126;

  // Piezas reutilizables ------------------------------------------------------

  // Mesa / cinta transportadora: tablero, cinta con producto y patas en tijera.
  function cinta(x, y, largo, { producto = true, patas = true } = {}) {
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

  // Zapata de una pata en el suelo.
  function pie(x) {
    return `<line x1="${x - 5}" y1="${SUELO}" x2="${x + 5}" y2="${SUELO}"/>`;
  }

  // Patas cortas bajo un cerramiento que acaba en y.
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
  function puerta(x, y) {
    return `<rect x="${x}" y="${y}" width="24" height="64" rx="1.5"/>` +
           `<line x1="${x + 19}" y1="${y + 28}" x2="${x + 19}" y2="${y + 36}"/>`;
  }

  // Ventilador de evaporador visto de frente.
  function ventilador(cx, cy, r) {
    return `<circle cx="${cx}" cy="${cy}" r="${r}" class="fino"/><circle cx="${cx}" cy="${cy}" r="2.5"/>` +
           `<path d="M${cx} ${cy - r + 2} L${cx} ${cy + r - 2} M${cx - r + 2} ${cy} L${cx + r - 2} ${cy}" class="fino"/>`;
  }

  // Cristales de hielo sobre el producto que sale congelado.
  function hielo(x, y) {
    let s = "";
    for (const cx of [x, x + 14, x + 28]) {
      s += `<path d="M${cx - 3} ${y - 3} L${cx + 3} ${y + 3} M${cx + 3} ${y - 3} L${cx - 3} ${y + 3} M${cx} ${y - 4} L${cx} ${y + 4}" class="fino"/>`;
    }
    return s;
  }

  // Los túneles ----------------------------------------------------------------

  // Cyclone IQF: tolva con elevador a la entrada y túnel donde el aire hace
  // remolinos que congelan el producto suelto, pieza a pieza.
  function cyclone() {
    let s = `<path d="M4 80 H40 L34 110 H10 Z"/>` + patas(110, 12, 32) +
            `<path d="M24 84 L72 42"/><path d="M32 92 L78 50"/><line x1="72" y1="42" x2="78" y2="50"/>` +
            patas(60, 60);
    for (let i = 1; i < 6; i++) s += `<circle cx="${28 + 8 * i}" cy="${86 - 7 * i}" r="2" class="producto"/>`;
    s += cerramiento(84, 24, 244, 96) + puerta(96, 44) +
         `<line x1="132" y1="98" x2="318" y2="98" class="fino"/>`;
    for (let px = 140; px < 314; px += 9) s += `<circle cx="${px}" cy="95.5" r="2" class="producto"/>`;
    for (const cx of [182, 270]) {
      s += `<path d="M${cx + 24} 64 A24 24 0 1 1 ${cx} 40" class="fino"/>` +
           `<path d="M${cx} 40 l-6 -4 M${cx} 40 l-6 4" class="fino"/>` +
           `<path d="M${cx + 12} 64 A12 12 0 1 1 ${cx} 52" class="fino"/>`;
    }
    s += patas(120, 98, 314) + cinta(328, 92, 68, { producto: false }) + hielo(340, 84);
    return s;
  }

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
  // ventiladores encima.
  function snowstorm() {
    let s = cinta(0, 86, 58) + cerramiento(58, 30, 284, 90);
    for (let i = 0; i < 7; i++) s += ventilador(90 + i * 36, 62, 12);
    s += `<line x1="58" y1="88" x2="342" y2="88" class="fino"/><line x1="58" y1="94" x2="342" y2="94" class="fino"/>`;
    for (let px = 66; px < 336; px += 9) s += `<circle cx="${px}" cy="85.5" r="2" class="producto"/>`;
    s += patas(120, 72, 328) + cinta(342, 86, 56, { producto: false }) + hielo(354, 78);
    return s;
  }

  const DIBUJOS = { cyclone, spiroblow, snowstorm };

  class Planta {
    constructor({ contenedor, tuneles, maquinas, onSeleccion }) {
      this.contenedor = contenedor;
      this.tuneles = tuneles || [];
      this.maquinas = maquinas;
      this.onSeleccion = onSeleccion || (() => {});
      this.botones = new Map();
      this.pintar();
    }

    pintar() {
      this.contenedor.replaceChildren();
      for (const tunel of this.tuneles) {
        const maquinas = this.maquinas.filter((m) => m.tunel === tunel.id);
        const boton = document.createElement("button");
        boton.type = "button";
        boton.className = "etapa" + (maquinas.length ? "" : " etapa--vacia");
        boton.dataset.id = tunel.id;
        boton.title = maquinas.length ? maquinas.map((m) => m.nombre).join(" · ") : `${tunel.nombre} · Próximamente`;
        const dibujo = DIBUJOS[tunel.dibujo] ? DIBUJOS[tunel.dibujo]() : "";
        boton.innerHTML =
          `<svg class="etapa__dibujo" viewBox="0 0 400 140" preserveAspectRatio="xMidYMid meet" aria-hidden="true">` +
          `<g class="etapa__lineas">${dibujo}</g></svg>` +
          `<span class="etapa__pie"><span class="etapa__numero">${tunel.id}</span>` +
          `<span class="etapa__nombre"></span></span>`;
        boton.querySelector(".etapa__nombre").textContent = tunel.nombre;
        boton.addEventListener("click", () => {
          if (!maquinas.length) return;
          const elegida = maquinas.find((m) => m.id === tunel.maquina && m.fotos) || maquinas.find((m) => m.fotos) || maquinas[0];
          this.onSeleccion(elegida.id, tunel.id);
        });
        this.botones.set(tunel.id, boton);
        this.contenedor.append(boton);
      }
    }

    // Ilumina el túnel de la máquina que se ve (ninguno si no es un túnel).
    setActivo(id) {
      for (const [tunel, boton] of this.botones) {
        const activo = tunel === id;
        boton.classList.toggle("etapa--activa", activo);
        boton.setAttribute("aria-current", activo ? "true" : "false");
      }
    }

    // Posición horizontal (px dentro del contenedor) del centro de un túnel, para el móvil.
    centroDe(id) {
      const boton = this.botones.get(id);
      return boton ? boton.offsetLeft + boton.offsetWidth / 2 : null;
    }
  }

  window.Planta = Planta;
})();
