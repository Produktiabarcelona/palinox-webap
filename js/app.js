// Une la lista de máquinas, el menú "Otras máquinas", el panel de capas, el
// menú de túneles de abajo, los puntos de interés y el visor 360.

(function () {
  const $ = (id) => document.getElementById(id);
  // Solo las máquinas que ya tienen su 360°: las demás no salen en ningún sitio.
  const conFotos = window.MAQUINAS.filter((m) => m.fotos);
  const maquinas = conFotos.length ? conFotos : window.MAQUINAS;

  let maquinaActual = null;
  let tocado = false; // el visitante ya ha movido algo en esta máquina: no girar solo
  let esperaCarga = 0;

  // Vídeos de cada máquina (js/puntos.js): el menú fijo "Vídeos". Solo los que tienen vídeo.
  for (const maquina of maquinas) {
    maquina.puntos = ((window.PUNTOS || {})[maquina.carpeta] || []).filter((p) => p.videos && p.videos.length);
  }
  let puntoAbierto = -1;        // número (desde 0) del vídeo abierto en el menú
  // Pantalla ancha: el menú de vídeos va fijo a la derecha del visor y la máquina se encuadra en el
  // hueco que queda. Si no, va debajo del visor y el vídeo sube desde abajo (mismo criterio en estilos.css).
  const MENU_LATERAL = window.matchMedia("(min-width: 1240px) and (min-height: 561px)");

  // ---------- transición entre máquinas ----------
  // La máquina anterior se encoge y se desvanece, una onda azul se abre desde
  // el centro y la nueva crece hasta su sitio en cuanto está su primera foto.
  // La barra de carga solo sale si tras ESPERA_BARRA_MS no hay nada que enseñar.
  const ESPERA_BARRA_MS = 1000;
  const ENTRADA_TRAS_MS = 340;
  let inicioTransicion = 0;

  // Reinicia una animación CSS aunque la anterior no haya terminado.
  function animar(elemento, clase) {
    elemento.classList.remove(clase);
    void elemento.offsetWidth;
    elemento.classList.add(clase);
  }

  function transicion() {
    const lienzo = $("lienzo");
    const salida = $("lienzo-salida");
    salida.width = lienzo.width;
    salida.height = lienzo.height;
    const ctx = salida.getContext("2d");
    ctx.clearRect(0, 0, salida.width, salida.height);
    ctx.drawImage(lienzo, 0, 0);
    lienzo.classList.remove("entrando");
    inicioTransicion = performance.now();
    animar(salida, "saliendo");
    animar($("ola"), "abriendo");
  }

  // ---------- visor ----------

  const visor = new Visor360($("lienzo"), {
    onCambio: pintarAngulo,
    onProgreso(cargadas, total) {
      $("barra-carga").style.width = `${(cargadas / total) * 100}%`;
      $("texto-carga").textContent = `Cargando imágenes ${cargadas} de ${total}`;
      if (cargadas > 0) {
        $("estado-vacio").hidden = true;
        $("estado-carga").hidden = true;
        clearTimeout(esperaCarga);
      }
      if (cargadas === 1) {
        const espera = ENTRADA_TRAS_MS - (performance.now() - inicioTransicion);
        $("lienzo").style.animationDelay = `${Math.max(0, Math.round(espera))}ms`;
        animar($("lienzo"), "entrando");
      }
    },
    onProgresoCapa: pintarCargaCapa,
    onInteraccion: pararGiro
  });

  // En pantalla táctil, mantener pulsado no abre el menú del navegador.
  if (window.MODO_KIOSCO || window.matchMedia("(any-pointer: coarse)").matches) {
    document.addEventListener("contextmenu", (ev) => ev.preventDefault());
  }

  function pintarAngulo(indice, total) {
    $("deslizador").value = indice;
    $("grados").textContent = `${total ? Math.round((indice * 360) / total) : 0}°`;
    const porcentaje = total > 1 ? (indice / (total - 1)) * 100 : 0;
    $("deslizador").style.setProperty("--progreso", `${porcentaje}%`);
  }

  function setAutorotar(activo) {
    visor.autorotar(activo);
    $("btn-autorotar").setAttribute("aria-pressed", String(visor.auto));
  }

  // El visitante toca algo: se para el giro automático y ya no arranca solo.
  function pararGiro() {
    tocado = true;
    setAutorotar(false);
  }

  function alternarGiro() {
    tocado = true;
    setAutorotar(!visor.auto);
  }

  function setControles(activos) {
    for (const id of ["btn-anterior", "btn-siguiente", "deslizador", "btn-autorotar"]) {
      $(id).disabled = !activos;
    }
  }

  // ---------- capas ("Ver por dentro") ----------
  // Cada capa es un botón que se enciende o se apaga de un toque. Al empezar
  // solo se ve la capa principal (la máquina cerrada). En cuanto se ve una capa
  // de dentro, el cerramiento (envolvente) se vuelve translúcido, como en rayos X.
  // capasActivas = false quiere decir "solo la principal"; si no, se ve capasVisibles.

  const ALFA_RAYOS_X = 0.26;
  const ICONOS_CAPA = {
    estructura: '<path d="M12 3l8 4.5-8 4.5-8-4.5z"/><path d="M4 12l8 4.5 8-4.5"/><path d="M4 16.5L12 21l8-4.5"/>',
    cinta: '<rect x="3" y="9" width="18" height="6" rx="3"/><circle cx="6" cy="12" r="1"/><circle cx="18" cy="12" r="1"/>',
    aire: '<path d="M3 8h11a3 3 0 1 0-3-3"/><path d="M3 12h15a3 3 0 1 1-3 3"/><path d="M3 16h7"/>',
    evaporador: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="12" cy="12" r="4.5"/><path d="M12 7.5v9M7.5 12h9"/>',
    espiral: '<ellipse cx="12" cy="5.5" rx="7" ry="2.5"/><path d="M5 5.5v13c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5v-13"/><path d="M5 10c3 1.8 11 1.8 14 0M5 14.5c3 1.8 11 1.8 14 0"/>'
  };
  let capasActivas = false;
  let capasVisibles = new Set();

  function pintarPanelCapas() {
    const maquina = maquinaActual;
    const panel = $("panel-capas");
    panel.hidden = !(maquina && maquina.conCapas);
    if (panel.hidden) return ajustarInset();
    $("activar-capas").checked = capasActivas;
    panel.classList.toggle("capas--activas", capasActivas);
    const lista = $("lista-capas");
    lista.replaceChildren();
    // En el panel, la capa de arriba (la que se ve primero) va la primera.
    for (const capa of [...maquina.capas].reverse()) {
      if (!capa.fotos) continue;
      const li = document.createElement("li");
      li.dataset.capa = capa.carpeta;
      li.innerHTML =
        `<label class="capa">` +
        `<svg class="capa__icono" viewBox="0 0 24 24" aria-hidden="true">${ICONOS_CAPA[capa.icono] || ICONOS_CAPA.estructura}</svg>` +
        `<span class="capa__nombre"></span>` +
        `<span class="capa__carga" hidden></span>` +
        `<input class="casilla" type="checkbox">` +
        `</label>`;
      li.querySelector(".capa__nombre").textContent = capa.nombre;
      const casilla = li.querySelector("input");
      casilla.addEventListener("change", () => alternarCapa(capa.carpeta, casilla.checked));
      lista.append(li);
    }
    pintarBotonesCapas();
    marcarDesborde();
    ajustarInset();
  }

  // Si los botones no caben en una fila (máquinas con muchas capas y el menú de vídeos al lado):
  // en el ordenador, la barra pasa a dos pisos ("Ver por dentro" arriba y los botones debajo, en
  // las filas que hagan falta); en el móvil se desplazan de lado y una sombra a la derecha avisa
  // de que hay más.
  const CAPAS_MOVIL = matchMedia("(max-width: 860px), (max-height: 520px)");
  function marcarDesborde() {
    const panel = $("panel-capas");
    if (panel.hidden) return;
    const cuerpo = $("capas-cuerpo");
    panel.classList.remove("capas--filas");
    const noCabe = cuerpo.scrollWidth > cuerpo.clientWidth + 2;
    panel.classList.toggle("capas--filas", noCabe && !CAPAS_MOVIL.matches);
    marcarSombra();
  }
  function marcarSombra() {
    const cuerpo = $("capas-cuerpo");
    cuerpo.classList.toggle("capas__cuerpo--mas", cuerpo.scrollLeft + cuerpo.clientWidth < cuerpo.scrollWidth - 2);
  }
  $("capas-cuerpo").addEventListener("scroll", marcarSombra, { passive: true });
  // Al cambiar el sitio (ventana, menú de vídeos) o los botones (el % de carga): en el
  // siguiente fotograma, para no cambiar el tamaño de lo que se está observando.
  let medirCapas = 0;
  const observarCapas = new ResizeObserver(() => {
    cancelAnimationFrame(medirCapas);
    medirCapas = requestAnimationFrame(marcarDesborde);
  });
  observarCapas.observe($("capas-cuerpo"));
  observarCapas.observe($("lista-capas"));

  // Las capas que se ven ahora.
  function capasEnVista() {
    const maquina = maquinaActual;
    if (!maquina || !maquina.principal) return new Set();
    return capasActivas ? capasVisibles : new Set([maquina.principal.carpeta]);
  }

  function pintarBotonesCapas() {
    const vista = capasEnVista();
    for (const li of $("lista-capas").children) {
      const encendida = vista.has(li.dataset.capa);
      li.querySelector("input").checked = encendida;
      li.querySelector(".capa").classList.toggle("capa--on", encendida);
    }
  }

  // Un toque en una capa: se enciende o se apaga. Si no queda ninguna, vuelve la principal.
  function alternarCapa(carpeta, ver) {
    const maquina = maquinaActual;
    if (!maquina || !maquina.principal) return;
    tocado = true;
    const vista = new Set(capasEnVista());
    if (ver) vista.add(carpeta);
    else vista.delete(carpeta);
    if (!vista.size) vista.add(maquina.principal.carpeta);
    capasVisibles = vista;
    capasActivas = !(vista.size === 1 && vista.has(maquina.principal.carpeta));
    $("activar-capas").checked = capasActivas;
    $("panel-capas").classList.toggle("capas--activas", capasActivas);
    pintarBotonesCapas();
    aplicarCapas();
  }

  function aplicarCapas() {
    const maquina = maquinaActual;
    if (!maquina || !maquina.principal) return;
    const visibles = {};
    if (!capasActivas || !maquina.conCapas) {
      visibles[maquina.principal.carpeta] = 1;
    } else {
      for (const capa of maquina.capas) {
        if (!capasVisibles.has(capa.carpeta)) continue;
        visibles[capa.carpeta] = capa.envolvente ? ALFA_RAYOS_X : 1;
      }
    }
    visor.setCapas(visibles);
  }

  function pintarCargaCapa(capa, cargadas, total) {
    const li = document.querySelector(`#lista-capas li[data-capa="${CSS.escape(capa.carpeta)}"]`);
    if (!li) return;
    const texto = li.querySelector(".capa__carga");
    const porcentaje = Math.round((cargadas / total) * 100);
    texto.hidden = cargadas >= total;
    texto.textContent = `${porcentaje}%`;
    // Mientras carga, el botón se va llenando (la capa sale cuando está entera).
    const boton = li.querySelector(".capa");
    boton.classList.toggle("capa--cargando", cargadas < total);
    boton.style.setProperty("--carga", `${porcentaje}%`);
  }

  // Todas las capas a la vez o solo la principal (tecla C).
  function setCapasActivas(activas) {
    const maquina = maquinaActual;
    if (activas && maquina && capasVisibles.size <= 1) capasVisibles = new Set(maquina.capas.filter((c) => c.fotos).map((c) => c.carpeta));
    capasActivas = activas;
    pintarPanelCapas();
    aplicarCapas();
    // Mientras carga, las capas que ya están listas no enseñan porcentaje.
    if (maquinaActual) for (const capa of maquinaActual.capas) if (visor.capaLista(capa.carpeta)) pintarCargaCapa(capa, 1, 1);
  }

  $("activar-capas").addEventListener("change", (ev) => {
    tocado = true;
    setCapasActivas(ev.target.checked);
  });

  // Pantalla ancha: la máquina se encuadra a la izquierda del menú de vídeos (si la máquina tiene).
  // ("Ver por dentro" y el control de giro, también.)
  function ajustarInset() {
    const escenario = $("escenario");
    const menu = $("videos");
    let der = 0;
    let reservado = 0;   // el hueco del menú: "Ver por dentro" y el control de giro se centran en el resto
    if (MENU_LATERAL.matches && !menu.hidden) {
      der = Math.max(0, escenario.getBoundingClientRect().right - menu.getBoundingClientRect().left) + 6;
      reservado = Math.round(der);
    }
    escenario.parentElement.style.setProperty("--reservado", `${reservado}px`);
    visor.setInsets(0, der);
  }
  new ResizeObserver(ajustarInset).observe($("escenario"));
  MENU_LATERAL.addEventListener("change", ajustarInset);

  // ---------- selección de máquina ----------

  function seleccionar(id, { actualizarUrl = true } = {}) {
    const maquina = maquinas.find((m) => m.id === id);
    if (!maquina || maquina === maquinaActual) return;
    cerrarPunto();
    maquinaActual = maquina;
    cerrarMenu();
    montarVideos();

    $("titulo-maquina").textContent = maquina.nombre;
    $("btn-info").hidden = !infoDe(maquina);

    for (const li of $("lista-maquinas").children) {
      if (!li.dataset.id) continue;   // título de grupo
      const activa = Number(li.dataset.id) === id;
      li.querySelector("button").classList.toggle("maquina--activa", activa);
      li.querySelector("button").setAttribute("aria-current", activa ? "true" : "false");
    }
    planta.mostrar(maquina);
    centrarEnPlanta(maquina.id);

    setAutorotar(false);
    tocado = false;
    $("deslizador").max = Math.max(0, maquina.fotos - 1);
    pintarAngulo(0, maquina.fotos);

    // Cada máquina empieza con las capas apagadas y todas marcadas.
    capasActivas = false;
    capasVisibles = new Set(maquina.capas.map((c) => c.carpeta));
    pintarPanelCapas();

    if (actualizarUrl) history.replaceState(null, "", `${location.search}#maquina-${id}`);

    if (!maquina.fotos) {
      visor.vaciar();
      setControles(false);
      $("estado-carga").hidden = true;
      $("estado-vacio").hidden = false;
      $("estado-vacio").innerHTML =
        `<span class="escenario__vacio-icono" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M20 12a8 8 0 1 1-2.34-5.66"/><path d="M20 4v4.5h-4.5"/></svg></span>` +
        `<p class="escenario__vacio-titulo">Visor 360° en preparación</p>` +
        `<p>Muy pronto podrás ver esta máquina en 360°.</p>`;
      return;
    }

    setControles(true);
    $("estado-vacio").hidden = true;
    $("estado-carga").hidden = true;
    transicion();
    clearTimeout(esperaCarga);
    esperaCarga = setTimeout(() => {
      if (maquinaActual === maquina && $("estado-vacio").hidden) $("estado-carga").hidden = false;
    }, ESPERA_BARRA_MS);
    visor.cargar(maquina).then((ok) => {
      if (maquinaActual !== maquina) return;
      // Con esta máquina ya a la vista, se bajan en segundo plano sus otras capas y las
      // demás máquinas (js/precarga.js), parando mientras se carga algo pedido o un vídeo.
      if (ok && window.Precarga) {
        Precarga.empezar(maquina, maquinas, () => visor.ocupado() || (puntoAbierto >= 0 && video.readyState < 3));
      }
      // Al cambiar de máquina empieza girando sola, cuando ya están todas las fotos.
      if (ok && !tocado && !enInicio()) setAutorotar(true);
      if (!ok) {
        setControles(false);
        $("estado-vacio").hidden = false;
        $("estado-vacio").innerHTML =
          `<p class="escenario__vacio-titulo">No se han podido cargar las imágenes</p>` +
          `<p>Comprueba la conexión o vuelve a ejecutar <code>python herramientas/optimizar_fotos.py</code>.</p>`;
      }
    });
  }

  // Máquina anterior / siguiente (con el teclado: flechas arriba y abajo).
  function irMaquina(paso) {
    if (!maquinaActual) return;
    const i = maquinas.indexOf(maquinaActual) + paso;
    if (i >= 0 && i < maquinas.length) seleccionar(maquinas[i].id);
  }

  // ---------- lista ----------

  // La de window.MAQUINA_INICIAL si tiene fotos; si no, la primera con fotos.
  function maquinaInicial() {
    return maquinas.find((m) => m.id === window.MAQUINA_INICIAL && m.fotos) || maquinas.find((m) => m.fotos) || maquinas[0];
  }

  // Las máquinas van agrupadas por túnel (ver TUNELES en js/maquinas.js): cada
  // grupo lleva su título; las que no son de ningún túnel, "Otras máquinas".
  const tuneles = window.TUNELES || [];
  let grupoAnterior;
  for (const [i, maquina] of maquinas.entries()) {
    const tunel = tuneles.find((t) => t.id === maquina.tunel);
    const grupo = tunel ? tunel.grupo || tunel.nombre : tuneles.length ? "Otras máquinas" : null;
    if (grupo && grupo !== grupoAnterior) {
      const titulo = document.createElement("li");
      titulo.className = "lista-maquinas__grupo";
      titulo.textContent = grupo;
      $("lista-maquinas").append(titulo);
    }
    grupoAnterior = grupo;
    const li = document.createElement("li");
    li.dataset.id = maquina.id;
    const boton = document.createElement("button");
    boton.type = "button";
    boton.className = "maquina" + (maquina.fotos ? "" : " maquina--sin-fotos");
    boton.innerHTML =
      `<span class="maquina__numero">${i + 1}</span>` +   // posición en la lista (sin huecos)
      `<span class="maquina__nombre"></span>` +
      `<svg class="maquina__flecha" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>`;
    boton.querySelector(".maquina__nombre").textContent = maquina.nombre;
    boton.title = maquina.fotos ? maquina.nombre : `${maquina.nombre} (visor 360° en preparación)`;
    boton.addEventListener("click", () => seleccionar(maquina.id));
    li.append(boton);
    $("lista-maquinas").append(li);
  }

  // ---------- menú "Otras máquinas" ----------

  function modelosDe(maquina) {
    const familia = maquina.familia && (window.FAMILIAS || {})[maquina.familia];
    if (!familia) return maquinas.map((m) => ({ nombre: m.corto || m.nombre, maquina: m }));
    return familia
      .map((nombre) => ({ nombre, maquina: maquinas.find((m) => m.corto === nombre) || null }))
      .filter((modelo) => modelo.maquina);
  }

  function pintarMenu() {
    const lista = $("lista-modelos");
    lista.replaceChildren();
    for (const modelo of modelosDe(maquinaActual)) {
      const li = document.createElement("li");
      const boton = document.createElement("button");
      boton.type = "button";
      boton.className = "modelo";
      const actual = modelo.maquina === maquinaActual;
      if (actual) boton.classList.add("modelo--actual");
      boton.setAttribute("aria-current", actual ? "true" : "false");
      boton.innerHTML =
        `<span class="modelo__nombre"></span>` +
        (actual ? `<svg class="modelo__ok" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>` : "") +
        (modelo.maquina ? "" : `<span class="modelo__pronto">Próximamente</span>`);
      boton.querySelector(".modelo__nombre").textContent = modelo.nombre;
      if (!modelo.maquina) boton.disabled = true;
      else boton.addEventListener("click", () => { cerrarMenu(); seleccionar(modelo.maquina.id); });
      li.append(boton);
      lista.append(li);
    }
  }

  function abrirMenu() {
    if (!maquinaActual) return;
    pintarMenu();
    $("menu-maquinas").hidden = false;
    animar($("menu-maquinas"), "selector__menu--abriendo");
    $("btn-selector").setAttribute("aria-expanded", "true");
    const actual = $("lista-modelos").querySelector(".modelo--actual") || $("lista-modelos").querySelector("button:not(:disabled)");
    if (actual) actual.focus({ preventScroll: true });
  }

  function cerrarMenu() {
    if ($("menu-maquinas").hidden) return;
    $("menu-maquinas").hidden = true;
    $("btn-selector").setAttribute("aria-expanded", "false");
  }

  const menuAbierto = () => !$("menu-maquinas").hidden;
  $("btn-selector").addEventListener("click", (ev) => {
    ev.stopPropagation();
    if (menuAbierto()) cerrarMenu();
    else abrirMenu();
  });
  document.addEventListener("pointerdown", (ev) => {
    if (menuAbierto() && !ev.target.closest("#selector")) cerrarMenu();
  });

  // ---------- túneles (menú de abajo) ----------

  // Pestañas de los túneles y, debajo, las máquinas del túnel que se ve.
  const planta = new Planta({
    contenedor: $("planta-etapas"),
    pestanas: $("planta-tuneles"),
    tuneles: window.TUNELES,
    maquinas,
    onSeleccion: (id) => seleccionar(id)
  });

  // Si las máquinas no caben (móvil, línea Cyclone), el menú se desplaza de lado: se centra en la que se ve.
  function centrarEnPlanta(id) {
    const contenedor = $("planta-etapas");
    if (contenedor.scrollWidth <= contenedor.clientWidth) return;
    const x = planta.centroDe(id);
    if (x === null) return;
    contenedor.scrollTo({ left: x - contenedor.clientWidth / 2, behavior: "smooth" });
  }

  // ---------- controles ----------

  $("btn-anterior").addEventListener("click", () => { pararGiro(); visor.girarToque(-1); });
  $("btn-siguiente").addEventListener("click", () => { pararGiro(); visor.girarToque(1); });
  $("deslizador").addEventListener("input", (ev) => { pararGiro(); visor.ir(Number(ev.target.value)); });
  $("btn-autorotar").addEventListener("click", alternarGiro);

  // ---------- pantalla completa ----------
  // Android (Chrome) y Windows (Chrome/Edge) lo permiten; en iPhone no existe
  // y el botón no se muestra. Se sale con el mismo botón o con Esc.
  const raiz = document.documentElement;
  const pedirPantalla = raiz.requestFullscreen || raiz.webkitRequestFullscreen;
  const salirPantalla = document.exitFullscreen || document.webkitExitFullscreen;
  const enPantallaCompleta = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
  if (pedirPantalla && (document.fullscreenEnabled || document.webkitFullscreenEnabled)) {
    const botonesPantalla = [$("btn-pantalla"), $("btn-pantalla-inicio")];
    for (const boton of botonesPantalla) {
      boton.hidden = false;
      boton.addEventListener("click", (ev) => {
        ev.stopPropagation();
        const r = enPantallaCompleta() ? salirPantalla.call(document) : pedirPantalla.call(raiz, { navigationUI: "hide" });
        if (r && r.catch) r.catch(() => {});
      });
    }
    const pintarPantalla = () => {
      const activa = enPantallaCompleta();
      document.body.classList.toggle("pantalla-completa", activa);
      for (const boton of botonesPantalla) {
        boton.setAttribute("aria-label", activa ? "Salir de pantalla completa" : "Pantalla completa");
        boton.title = boton.getAttribute("aria-label");
      }
    };
    document.addEventListener("fullscreenchange", pintarPantalla);
    document.addEventListener("webkitfullscreenchange", pintarPantalla);
  }

  document.addEventListener("keydown", (ev) => {
    // Con un vídeo abierto, Esc solo cierra esa ventana (lo hace el navegador).
    if ($("video-grande").open) return;
    // Con la ficha abierta, las teclas no mueven nada de debajo; Esc la cierra.
    if (fichaAbierta()) {
      if (ev.key === "Escape") cerrarFicha();
      return;
    }
    if (menuAbierto()) {
      if (ev.key === "Escape") { cerrarMenu(); $("btn-selector").focus({ preventScroll: true }); }
      else if (ev.key === "ArrowDown" || ev.key === "ArrowUp") {
        ev.preventDefault();
        const botones = [...$("lista-modelos").querySelectorAll("button:not(:disabled)")];
        const i = botones.indexOf(document.activeElement);
        const siguiente = botones[(i + (ev.key === "ArrowDown" ? 1 : -1) + botones.length) % botones.length];
        if (siguiente) siguiente.focus();
      }
      return;
    }
    // Los botones de "Ver por dentro" son casillas: con el foco en una, las teclas siguen girando la máquina.
    if (ev.target.closest("textarea, input:not([type=checkbox])")) return;
    if (ev.key === "ArrowLeft") { pararGiro(); visor.girarToque(-1); }
    else if (ev.key === "ArrowRight") { pararGiro(); visor.girarToque(1); }
    else if (ev.key === "ArrowUp" || ev.key === "PageUp") { ev.preventDefault(); irMaquina(-1); }
    else if (ev.key === "ArrowDown" || ev.key === "PageDown") { ev.preventDefault(); irMaquina(1); }
    else if (ev.key === " " && maquinaActual && maquinaActual.fotos && !ev.target.closest("button, input")) { ev.preventDefault(); alternarGiro(); }
    else if ((ev.key === "c" || ev.key === "C") && maquinaActual && maquinaActual.conCapas) setCapasActivas(!capasActivas);
  });

  // ---------- vídeos ----------
  // Menú fijo "Vídeos" de la máquina (js/puntos.js): una fila por vídeo. Al elegir una, el
  // vídeo (un trozo que se repite) se abre directamente en grande, en una ventana sobre todo,
  // con su título y su explicación. Si hay vídeos de varios productos, se elige con los
  // botones de debajo. Pantalla ancha: el menú está a la derecha del visor; si no, debajo.

  const video = $("punto-video");
  const ventanaVideo = $("video-grande");
  let tramo = null;              // trozo de vídeo que se repite: { archivo, desde, hasta }
  let productoElegido = null;    // el producto elegido se mantiene al pasar a otro vídeo

  // Una fila por vídeo de la máquina que se ve; sin vídeos, el menú no sale.
  function montarVideos() {
    const lista = $("videos-lista");
    lista.replaceChildren();
    for (const [i, punto] of maquinaActual.puntos.entries()) {
      const li = document.createElement("li");
      li.innerHTML =
        `<button class="videos__fila" type="button" aria-haspopup="dialog" aria-controls="video-grande">` +
        `<span class="videos__numero" aria-hidden="true"></span>` +
        `<span class="videos__nombre"></span>` +
        `<svg class="videos__play" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M10 8.5l5.5 3.5-5.5 3.5z"/></svg>` +
        `</button>`;
      li.querySelector(".videos__numero").textContent = i + 1;
      li.querySelector(".videos__nombre").textContent = punto.titulo;
      li.querySelector("button").addEventListener("click", () => abrirPunto(i));
      lista.append(li);
    }
    $("videos").hidden = !maquinaActual.puntos.length;
    ajustarInset();
  }

  // La fila del vídeo abierto, en azul (se ve detrás de la ventana).
  function marcarPuntoActivo() {
    for (const [i, li] of [...$("videos-lista").children].entries()) {
      li.firstElementChild.classList.toggle("videos__fila--activa", i === puntoAbierto);
    }
  }

  function abrirPunto(i) {
    const punto = maquinaActual && maquinaActual.puntos[i];
    if (!punto) return;
    puntoAbierto = i;
    pararGiro();
    $("punto-numero").textContent = i + 1;
    $("punto-titulo").textContent = punto.titulo;
    $("punto-texto").textContent = punto.texto || "";
    $("punto-texto").hidden = !punto.texto;

    // Productos: el que se eligió la última vez, si este vídeo lo tiene.
    const elegido = punto.videos.find((v) => v.producto === productoElegido) || punto.videos[0];
    const productos = $("punto-productos");
    productos.replaceChildren();
    for (const v of punto.videos) {
      const boton = document.createElement("button");
      boton.type = "button";
      boton.className = "producto";
      boton.textContent = v.producto;
      boton.setAttribute("aria-pressed", String(v === elegido));
      if (punto.videos.length === 1) boton.disabled = true;   // solo hay vídeo de este producto
      boton.addEventListener("click", () => {
        productoElegido = v.producto;
        for (const otro of productos.children) otro.setAttribute("aria-pressed", String(otro === boton));
        ponerVideo(v);
      });
      productos.append(boton);
    }
    productos.hidden = !punto.videos.some((v) => v.producto);   // vídeos sin producto (Spiroblow, Snow Storm): sin botones
    $("punto-pie").hidden = productos.hidden && !punto.texto;
    ponerVideo(elegido);

    marcarPuntoActivo();
    if (!ventanaVideo.open) ventanaVideo.showModal();
    $("punto-pie").scrollTop = 0;
  }

  // Se cierra con la X, tocando fuera de la ventana o con Esc (eso lo hace el navegador).
  function cerrarPunto() {
    if (ventanaVideo.open) ventanaVideo.close();
    soltarVideo();
  }

  // Para el vídeo y lo suelta (memoria y descarga).
  function soltarVideo() {
    if (puntoAbierto < 0) return;
    puntoAbierto = -1;
    tramo = null;
    video.pause();
    video.removeAttribute("src");
    video.load();
    marcarPuntoActivo();
  }

  ventanaVideo.addEventListener("close", () => { if (!ventanaVideo.open) soltarVideo(); });
  ventanaVideo.addEventListener("click", (ev) => {
    if (ev.target !== ventanaVideo) return;
    const r = ventanaVideo.getBoundingClientRect();
    if (ev.clientX < r.left || ev.clientX > r.right || ev.clientY < r.top || ev.clientY > r.bottom) cerrarPunto();
  });
  $("video-grande-cerrar").addEventListener("click", () => cerrarPunto());

  // ----- vídeo: repite el trozo [desde, hasta] -----
  let cuadro = 0;
  const conCuadros = "requestVideoFrameCallback" in HTMLVideoElement.prototype;

  function ponerVideo(v) {
    tramo = v;
    const src = new URL(rutaVideo(v), location.href).href;
    $("punto-video-caja").classList.add("video-grande__caja--cargando");
    if (video.src !== src) video.src = src;
    try { video.currentTime = v.desde || 0; } catch (e) { /* aún sin datos: se pone en loadedmetadata */ }
    const r = video.play();
    if (r && r.catch) r.catch(() => {});
    // Comprobar en cada fotograma (más exacto que timeupdate, que va a saltos de ~250 ms).
    if (conCuadros) {
      video.cancelVideoFrameCallback(cuadro);
      const cadaCuadro = () => { vigilarTramo(); cuadro = video.requestVideoFrameCallback(cadaCuadro); };
      cuadro = video.requestVideoFrameCallback(cadaCuadro);
    }
  }

  function volverAlPrincipio() {
    video.currentTime = tramo.desde || 0;
    const r = video.play();
    if (r && r.catch) r.catch(() => {});
  }

  function vigilarTramo() {
    if (!tramo || video.seeking) return;
    const fin = tramo.hasta || video.duration;
    if (fin && video.currentTime >= fin - 0.05) volverAlPrincipio();
  }

  video.addEventListener("timeupdate", vigilarTramo);
  video.addEventListener("ended", () => { if (tramo) volverAlPrincipio(); });
  video.addEventListener("loadedmetadata", () => {
    if (!tramo) return;
    const desde = tramo.desde || 0;
    if (video.currentTime < desde - 0.3 || (tramo.hasta && video.currentTime > tramo.hasta)) video.currentTime = desde;
  });
  video.addEventListener("playing", () => $("punto-video-caja").classList.remove("video-grande__caja--cargando"));
  video.addEventListener("waiting", () => $("punto-video-caja").classList.add("video-grande__caja--cargando"));


  // ---------- ficha de la máquina ----------
  // "Detalles de máquina": ventana con la descripción (js/info-maquinas.js) y
  // la máquina tal como se está viendo (con sus capas).

  const CIERRE_FICHA_MS = 200;   // lo que dura la animación de cierre (estilos.css)
  let girabaAntesDeFicha = false;
  let cierreFicha = 0;

  function infoDe(maquina) {
    return maquina && (window.INFO_MAQUINAS || {})[maquina.id];
  }

  function fichaAbierta() {
    return !$("ficha").hidden && !$("ficha").classList.contains("ficha--cerrando");
  }

  function abrirFicha() {
    const info = infoDe(maquinaActual);
    if (!info) return;
    clearTimeout(cierreFicha);
    $("ficha-titulo").textContent = info.titulo;
    $("ficha-contenido").innerHTML = info.html;   // HTML de js/info-maquinas.js, no lo escribe el visitante
    $("ficha-texto").scrollTop = 0;
    girabaAntesDeFicha = visor.auto;
    setAutorotar(false);
    const ficha = $("ficha");
    ficha.classList.remove("ficha--cerrando");
    ficha.hidden = false;
    animar(ficha, "ficha--abriendo");
    $("ficha-cerrar").focus({ preventScroll: true });
    pintarFotoFicha();
  }

  // La máquina tal como se está viendo: copia del visor, recortada a la máquina.
  function pintarFotoFicha() {
    const foto = $("ficha-foto");
    const lienzo = $("lienzo");
    let caja = null;
    try {
      caja = cajaMaquina(lienzo);
    } catch (e) {
      // Abierta como archivo (file://): el navegador no deja leer el visor.
    }
    if (caja) {
      foto.width = caja.w;
      foto.height = caja.h;
      foto.getContext("2d").drawImage(lienzo, caja.x, caja.y, caja.w, caja.h, 0, 0, caja.w, caja.h);
      difuminarBordes(foto, caja.margen, caja.margen);
      return;
    }
    foto.width = foto.height = 1;
    if (!maquinaActual.fotos) return;
    const maquina = maquinaActual;
    const img = new Image();
    img.onload = () => {
      if (maquina !== maquinaActual) return;
      foto.width = img.naturalWidth;
      foto.height = img.naturalHeight;
      foto.getContext("2d").drawImage(img, 0, 0);
      difuminarBordes(foto, foto.width * 0.08, foto.height * 0.14);
    };
    img.src = rutaFoto(maquina, maquina.principal, visor.indice + 1, tamanoFotos());
  }

  // Rectángulo que ocupa la máquina en el visor (sin el aire de alrededor), con margen.
  function cajaMaquina(lienzo) {
    const escala = 320 / lienzo.width;
    const w = 320;
    const h = Math.max(1, Math.round(lienzo.height * escala));
    const copia = document.createElement("canvas");
    copia.width = w;
    copia.height = h;
    const ctx = copia.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(lienzo, 0, 0, w, h);
    const datos = ctx.getImageData(0, 0, w, h).data;
    let x0 = w, y0 = h, x1 = -1, y1 = -1;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (datos[(y * w + x) * 4 + 3] > 60) {
          if (x < x0) x0 = x;
          if (x > x1) x1 = x;
          if (y < y0) y0 = y;
          if (y > y1) y1 = y;
        }
      }
    }
    if (x1 < 0) return null;
    const margen = 0.1 * Math.max(x1 - x0, y1 - y0);
    const izq = Math.max(0, (x0 - margen) / escala);
    const arriba = Math.max(0, (y0 - margen) / escala);
    const der = Math.min(lienzo.width, (x1 + 1 + margen) / escala);
    const abajo = Math.min(lienzo.height, (y1 + 1 + margen) / escala);
    return {
      x: Math.round(izq), y: Math.round(arriba), w: Math.round(der - izq), h: Math.round(abajo - arriba),
      margen: Math.round(margen / escala)
    };
  }

  // Funde los cuatro bordes de la imagen a transparente.
  function difuminarBordes(lienzo, bx, by) {
    const ctx = lienzo.getContext("2d");
    const w = lienzo.width;
    const h = lienzo.height;
    const franja = (x0, y0, x1, y1, rx, ry, rw, rh) => {
      const g = ctx.createLinearGradient(x0, y0, x1, y1);
      g.addColorStop(0, "rgba(0,0,0,1)");
      g.addColorStop(0.45, "rgba(0,0,0,0.35)");
      g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = g;
      ctx.fillRect(rx, ry, rw, rh);
    };
    ctx.save();
    ctx.globalCompositeOperation = "destination-out";
    franja(0, 0, bx, 0, 0, 0, bx, h);
    franja(w, 0, w - bx, 0, w - bx, 0, bx, h);
    franja(0, 0, 0, by, 0, 0, w, by);
    franja(0, h, 0, h - by, 0, h - by, w, by);
    ctx.restore();
  }

  function cerrarFicha({ animada = true } = {}) {
    const ficha = $("ficha");
    if (ficha.hidden) return;
    const terminar = () => {
      ficha.hidden = true;
      ficha.classList.remove("ficha--abriendo", "ficha--cerrando");
    };
    if (girabaAntesDeFicha && !enInicio()) setAutorotar(true);
    girabaAntesDeFicha = false;
    if (!animada) return terminar();
    ficha.classList.add("ficha--cerrando");
    cierreFicha = setTimeout(terminar, CIERRE_FICHA_MS);
    $("btn-info").focus({ preventScroll: true });
  }

  $("btn-info").addEventListener("click", abrirFicha);
  $("ficha-cerrar").addEventListener("click", () => cerrarFicha());
  $("ficha-fondo").addEventListener("click", () => cerrarFicha());

  // ---------- pantalla de inicio y modo kiosco ----------
  // La web empieza en la pantalla de inicio (si la dirección no lleva ya una
  // máquina, ver index.html); tocándola se entra al showroom. En el modo kiosco
  // (pantalla táctil de exposición, web abierta con ?kiosco) empieza siempre ahí
  // y, si nadie toca la pantalla en ESPERA_INICIO_MS, vuelve a ella. Un círculo
  // en la cabecera va vaciándose con el tiempo que queda.

  const ESPERA_INICIO_MS = 90 * 1000;
  const RECARGA_MS = 12 * 60 * 60 * 1000;   // encendida 24/7: al volver al inicio, si lleva 12 h, se recarga para soltar memoria
  let esperaInicio = 0;

  // Transición de "Entrar al showroom" (duraciones en ms, iguales que en estilos.css).
  const CORTINA_CUBRE_MS = 500;
  const CORTINA_LOGO_MS = 380;
  const CORTINA_ABRE_MS = 650;
  const sinAnimaciones = window.matchMedia("(prefers-reduced-motion: reduce)");

  let finEspera = 0;
  let relojCuenta = 0;

  function enInicio() {
    return document.documentElement.classList.contains("en-inicio");
  }

  // La máquina de la portada: la inicial si tiene capas (si no, la primera con
  // capas o con fotos), en el ángulo de window.PORTADA_FOTO. Las capas se
  // apilan y el cerramiento se funde.
  function montarPortada() {
    const inicial = maquinaInicial();
    const maquina = (inicial.conCapas && inicial) || maquinas.find((m) => m.conCapas) || maquinas.find((m) => m.fotos);
    if (!maquina) return;
    const n = Math.min(window.PORTADA_FOTO || 1, maquina.fotos);
    const contenedor = $("inicio-maquina");
    for (const capa of maquina.capas) {
      if (!capa.fotos) continue;
      const img = new Image();
      img.alt = "";
      img.draggable = false;
      img.decoding = "async";
      img.className = "inicio__capa" + (capa.envolvente ? " inicio__capa--envolvente" : "");
      img.src = rutaFoto(maquina, capa, Math.min(n, capa.fotos), tamanoFotos());
      contenedor.append(img);
    }
    // Las fotos llevan sombras suaves (negro semitransparente) hasta el borde: sobre el fondo de
    // la portada se vería el rectángulo de la foto. Los bordes se desvanecen hasta donde empieza
    // la máquina (lo opaco de alguna capa), así la sombra se funde con el fondo (estilos.css).
    const capas = [...contenedor.children];
    Promise.all(capas.map((img) => img.decode().catch(() => {}))).then(() => {
      const caja = cajaOpaca(capas);
      if (!caja) return;
      const pc = (v) => `${(v * 100).toFixed(1)}%`;
      const [x0, y0, x1, y1] = caja;
      contenedor.style.setProperty("--borde-x0", pc(Math.max(0.02, x0 - 0.01)));
      contenedor.style.setProperty("--borde-x1", pc(Math.min(0.98, x1 + 0.01)));
      contenedor.style.setProperty("--borde-y0", pc(Math.max(0.02, y0 - 0.01)));
      contenedor.style.setProperty("--borde-y1", pc(Math.min(0.98, y1 + 0.01)));
    });
  }

  // Rectángulo (en fracciones de la foto) de lo opaco de las capas, medido en pequeño.
  function cajaOpaca(imagenes) {
    const ancho = 320;
    let x0 = 1, y0 = 1, x1 = 0, y1 = 0;
    try {
      for (const img of imagenes) {
        if (!img.naturalWidth) continue;
        const alto = Math.round((ancho * img.naturalHeight) / img.naturalWidth);
        const lienzo = document.createElement("canvas");
        lienzo.width = ancho;
        lienzo.height = alto;
        const ctx = lienzo.getContext("2d", { willReadFrequently: true });
        ctx.drawImage(img, 0, 0, ancho, alto);
        const datos = ctx.getImageData(0, 0, ancho, alto).data;
        for (let y = 0; y < alto; y++) {
          for (let x = 0; x < ancho; x++) {
            if (datos[(y * ancho + x) * 4 + 3] <= 128) continue;
            x0 = Math.min(x0, x / ancho);
            x1 = Math.max(x1, (x + 1) / ancho);
            y0 = Math.min(y0, y / alto);
            y1 = Math.max(y1, (y + 1) / alto);
          }
        }
      }
    } catch (e) {
      return null;   // sin poder leer la foto: se quedan los bordes por defecto
    }
    return x1 > x0 ? [x0, y0, x1, y1] : null;
  }

  function mostrarInicio({ volviendo = true } = {}) {
    if (performance.now() > RECARGA_MS) return location.reload();
    clearTimeout(esperaInicio);
    clearInterval(relojCuenta);
    cerrarFicha({ animada: false });
    cerrarPunto();
    cerrarMenu();
    setAutorotar(false);
    const inicio = $("inicio");
    inicio.classList.remove("inicio--saliendo");
    if (volviendo) animar(inicio, "inicio--volviendo");
    document.documentElement.classList.add("en-inicio");
    $("cuenta-atras").hidden = true;
    // El siguiente visitante empieza por la máquina inicial.
    const primera = maquinaInicial();
    if (maquinaActual === primera) setCapasActivas(false);
    seleccionar(primera.id);
  }

  function entrarShowroom(ev) {
    const inicio = $("inicio");
    if (!enInicio() || inicio.classList.contains("inicio--saliendo")) return;
    inicio.classList.remove("inicio--volviendo");
    tocado = false;
    if (maquinaActual && maquinaActual.fotos && visor.total) setAutorotar(true);

    const mostrarMaquina = () => {
      animar($("ola"), "abriendo");
      $("lienzo").style.animationDelay = "0ms";
      animar($("lienzo"), "entrando");
    };

    if (sinAnimaciones.matches) {
      document.documentElement.classList.remove("en-inicio");
      mostrarMaquina();
      return reiniciarEspera();
    }

    // 1. Onda azul desde donde se ha tocado (o desde el centro si no hay punto).
    const tocadoAqui = ev && ev.detail > 0;
    const x = tocadoAqui ? ev.clientX : innerWidth / 2;
    const y = tocadoAqui ? ev.clientY : innerHeight / 2;
    const radio = Math.ceil(Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)));
    Object.assign($("cortina-circulo").style, {
      width: `${radio * 2}px`, height: `${radio * 2}px`, left: `${x - radio}px`, top: `${y - radio}px`
    });
    const cortina = $("cortina");
    cortina.className = "cortina";
    void cortina.offsetWidth;
    cortina.classList.add("cortina--activa");
    inicio.classList.add("inicio--saliendo");
    reiniciarEspera();

    // 2. Pantalla azul entera: se quita la portada por detrás y sale el logo.
    setTimeout(() => {
      document.documentElement.classList.remove("en-inicio");
      inicio.classList.remove("inicio--saliendo");
      cortina.classList.add("cortina--puertas");
    }, CORTINA_CUBRE_MS);

    // 3. El azul se abre como dos puertas y aparece la máquina.
    setTimeout(() => {
      cortina.classList.add("cortina--abrir");
      mostrarMaquina();
    }, CORTINA_CUBRE_MS + CORTINA_LOGO_MS);

    setTimeout(() => { cortina.className = "cortina"; }, CORTINA_CUBRE_MS + CORTINA_LOGO_MS + CORTINA_ABRE_MS);
  }

  function pintarCuenta() {
    const quedan = Math.max(0, Math.ceil((finEspera - performance.now()) / 1000));
    $("cuenta-segundos").textContent = quedan;
    $("cuenta-atras").classList.toggle("cuenta-atras--ultimos", quedan <= 15);
  }

  // Cualquier uso de la pantalla vuelve a poner la cuenta atrás al principio (solo en el kiosco).
  function reiniciarEspera() {
    if (!window.MODO_KIOSCO) return;
    if (enInicio() && !$("inicio").classList.contains("inicio--saliendo")) return;
    clearTimeout(esperaInicio);
    esperaInicio = setTimeout(mostrarInicio, ESPERA_INICIO_MS);
    finEspera = performance.now() + ESPERA_INICIO_MS;
    const circulo = $("cuenta-atras");
    circulo.hidden = false;
    circulo.style.setProperty("--espera", `${ESPERA_INICIO_MS}ms`);
    animar(circulo, "cuenta-atras--corriendo");
    pintarCuenta();
    clearInterval(relojCuenta);
    relojCuenta = setInterval(pintarCuenta, 250);
  }

  // Tocar, hacer clic y teclear cuentan siempre. Mover el ratón y desplazar
  // también, pero como mucho una vez por segundo.
  let ultimoMovimiento = 0;
  function actividad(ev) {
    if (ev.type === "pointermove" || ev.type === "scroll") {
      const ahora = performance.now();
      if (ahora - ultimoMovimiento < 1000) return;
      ultimoMovimiento = ahora;
    }
    reiniciarEspera();
  }

  if (window.MODO_KIOSCO) {
    // Que no se pueda ampliar la página con dos dedos y quedarse "atascada".
    document.querySelector('meta[name="viewport"]').content += ", maximum-scale=1, user-scalable=no";
    for (const tipo of ["pointerdown", "pointermove", "keydown", "wheel", "scroll"]) {
      document.addEventListener(tipo, actividad, { capture: true, passive: true });
    }
  }
  const conPortada = enInicio();   // index.html ya ha decidido si se empieza en la pantalla de inicio
  if (conPortada) {
    montarPortada();
    $("inicio").addEventListener("click", entrarShowroom);
  }

  // ---------- ajuste de velocidad de Auto-rotar (solo desarrollo) ----------
  // Con ?dev en la dirección (p. ej. http://localhost:8097/?dev#maquina-9) sale abajo
  // a la izquierda un deslizador con los segundos por vuelta. Se recuerda en este
  // navegador. Sin ?dev la web usa siempre la velocidad de js/visor360.js.
  if (new URLSearchParams(location.search).has("dev")) {
    const CLAVE = "palinox-dev-segundos-vuelta";
    const caja = document.createElement("div");
    caja.style.cssText = "position:fixed;left:8px;bottom:8px;z-index:9999;background:#000d;color:#fff;" +
      "font:13px monospace;padding:8px 10px;border-radius:6px;display:flex;gap:8px;align-items:center";
    caja.innerHTML = 'Auto-rotar <input type="range" min="2" max="30" step="0.5" style="width:180px">' +
      '<input type="number" min="1" max="60" step="0.5" style="width:56px"> s/vuelta <span></span>';
    const [rango, numero] = caja.querySelectorAll("input");
    const info = caja.querySelector("span");
    const aplicar = (segundos, arrancar) => {
      if (!(segundos > 0)) return;
      visor.setVelocidad(segundos);
      rango.value = numero.value = segundos;
      info.textContent = `· ${Math.round((segundos * 1000) / 36)} ms/foto con 36, ${Math.round((segundos * 1000) / 72)} con 72`;
      localStorage.setItem(CLAVE, segundos);
      if (arrancar && maquinaActual && maquinaActual.fotos) setAutorotar(true);
    };
    rango.addEventListener("input", () => aplicar(Number(rango.value), true));
    numero.addEventListener("change", () => aplicar(Number(numero.value), true));
    document.body.appendChild(caja);
    aplicar(Number(localStorage.getItem(CLAVE)) || visor.msPorVuelta / 1000, false);
  }

  // Se abre la máquina de la dirección (#maquina-2) o, si no hay, la inicial.
  // Si la dirección pide una que no sale (p. ej. un enlace viejo), se corrige.
  const inicial = /^#maquina-(\d+)$/.exec(location.hash);
  const porDefecto = maquinaInicial().id;
  const valida = inicial && maquinas.some((m) => m.id === Number(inicial[1]));
  const idInicial = valida ? Number(inicial[1]) : porDefecto;
  seleccionar(idInicial, { actualizarUrl: Boolean(inicial) && !valida });
  if (conPortada) mostrarInicio({ volviendo: false });
})();
