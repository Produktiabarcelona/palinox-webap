# Showroom de maquinaria · PALINOX

Web estática (HTML + CSS + JavaScript, sin dependencias ni compilación) para enseñar la maquinaria de PALINOX: un visor 360° de cada máquina con **capas** (cerramiento en rayos X sobre el interior), un **menú de vídeos** fijo con el proceso de esa máquina, menú de **otras máquinas** de la familia y, abajo, un menú dibujado que cambia según el túnel que se ve (Cyclone IQF, Spiroblow o Snow Storm). Funciona como PWA: se puede instalar en el móvil o la tablet y abre sin conexión. Tiene **modo kiosco** para pantallas táctiles de feria.

Es la misma base que el visor de PROMMEK, adaptada al diseño oscuro del mockup de Palinox.

Web publicada: https://produktiabarcelona.github.io/palinox-webap/
Modo kiosco: https://produktiabarcelona.github.io/palinox-webap/?kiosco

La web empieza en una pantalla de inicio ("Entrar al showroom"), salvo si la dirección ya lleva una máquina (`#maquina-3`, como al recargar o en un enlace a una máquina), que va directa a ella. En el modo kiosco empieza siempre ahí y vuelve a ella tras 90 s sin tocar la pantalla.

## Ver la web en local

Necesitas Python 3. Desde la carpeta del proyecto:

```bash
python herramientas/servidor.py          # http://localhost:8080
```

En Windows también sirve hacer doble clic en `iniciar.bat` (abre el navegador y muestra la IP para entrar desde el móvil en la misma wifi).

## Estructura

```
index.html              página única
css/estilos.css         estilos (tema oscuro, acento azul)
js/
  maquinas.js           máquinas, capas, túneles del menú de abajo y familias ("Otras máquinas")
  fotos-web.js          nº de fotos, versión y encuadre de cada máquina y capa (lo genera el script)
  info-maquinas.js      fichas de "Detalles de máquina"
  puntos.js             menú de vídeos: título, texto y vídeos de cada uno
  puntos-posiciones.js  (ya no lo usa la web) dónde estaba cada punto en cada foto, de cuando los vídeos eran botones sobre la máquina
  visor360.js           visor 360° con capas · planta.js (menú de túneles de abajo) · app.js
  precarga.js           baja en segundo plano las capas y máquinas que aún no se han visto (salen al momento al tocarlas)
  sin-conexion.js       botón "Descargar para usar sin conexión"
assets/
  maquinas/<máquina>/<capa>/web/   fotos optimizadas en WebP (grande/ y movil/)
  videos/               vídeos del menú (MP4 H.264, 720p)
  logo/ · fonts/        marca y tipografía
herramientas/
  servidor.py           servidor local
  optimizar_fotos.py    convierte los renders originales a WebP (por capas)
  crear_marca.py        genera el logo provisional y los iconos de la app
  textos_maquinas.py    convierte los Word de descripciones (carpeta textos/) en js/info-maquinas.js
  puntos/               (ya no lo usa la web) situaba los vídeos como botones sobre las 36 fotos (camara.py, puntos.py, rejilla.py)
sw.js · manifest.webmanifest · icons/   PWA
```

## Máquinas

La lista va agrupada por túnel (`TUNELES` en `js/maquinas.js`): la **línea Cyclone IQF** (tolva, cinta de entrada, túnel, cinta intermedia, secado, cinta de salida y cinta final, cada pieza con su propio 360°), el **Spiroblow** y las dos **Snow Storm** (IQF y Bloque). Abajo, el menú de túneles tiene una pestaña por túnel y, debajo, solo las máquinas del túnel que se ve: en el Cyclone, la línea completa con sus siete piezas encadenadas y numeradas (`linea: true`); en el Spiroblow, solo él; en Snow Storm, las dos (IQF y Bloque). El dibujo de cada máquina es su `dibujo` (`DIBUJOS` en `js/planta.js`). En el móvil la línea se desplaza de lado y se centra en la pieza que se ve. En el móvil (y la tablet en vertical) no sale la lista de máquinas de la izquierda, porque repetía este menú: se cambia de máquina con el menú de abajo o con el del título, y abajo de todo solo queda "Descargar para usar sin conexión" y la versión. Al abrir la web se ve el túnel Cyclone IQF (`MAQUINA_INICIAL`) o, mientras no tenga fotos, la primera de la lista.

Una máquina sin sus fotos convertidas **no sale** (ni en la lista ni en los menús): aparece sola en cuanto se convierten. Los números de la lista son la posición, sin huecos; el `id` de `js/maquinas.js` es el de la dirección (`#maquina-5`) y el de las fichas. Un enlace a una máquina que no sale abre la inicial.

## Capas

Una máquina puede tener varios renders 360° hechos **con la misma cámara y el mismo número de fotos** (p. ej. `exterior/` e `interior/`). La web los superpone:

- Debajo de la máquina hay una barra **"Ver por dentro"** con un botón por capa (en el móvil, arriba). Al abrir solo está encendida la capa `principal` (la máquina cerrada).
- Cada botón enciende o apaga su capa. Con el cerramiento y alguna capa de dentro encendidos, la capa `envolvente` (el cerramiento) se vuelve translúcida (rayos X); si se apagan todas, vuelve la `principal`. La tecla `C` alterna entre la máquina cerrada y la vista por dentro.
- Cada capa se carga la primera vez que se enciende. Mientras carga, se sigue viendo la vista de antes y su botón se va llenando (con el porcentaje); cuando tiene las 36 fotos, la vista nueva sale entera y a la vez (si se encienden varias, salen juntas). Así nunca se ve una capa a medias ni con fotos de otro ángulo.
- El nombre del botón es el `nombre` de la capa en `js/maquinas.js`: corto, para que quepan en el móvil.

Las capas se declaran en `js/maquinas.js` (nombre, icono, orden de abajo arriba). Para añadir otra pasada (cinta transportadora, flujo de aire…) basta con renderizarla con la misma cámara y fondo transparente, guardarla en `assets/maquinas/<máquina>/<capa>/` y declararla.

Las capas se dibujan siempre en el mismo orden. Si cada pasada se renderiza sola (sin *holdout*), una pieza que en unos ángulos está delante de otra y en otros detrás no puede quedar bien en toda la vuelta: por eso la capa `principal` debe ser la máquina exterior **completa** (con todo lo que se ve por fuera) y las demás, piezas de dentro del cerramiento. El orden de las Snow Storm (evaporadores, cinta, estructura, entrada/salida si la tiene y cerramiento arriba) es el que queda bien vistas de frente.

El túnel Cyclone IQF y el secado tienen tres pasadas: `exterior` (cerramiento), `ventilacion` (el interior entero: cintas y ventiladores) y `cintas` (solo las cintas, para ver dentro sin los ventiladores). La Snow Storm IQF no lleva la capa de mesas de entrada y salida (las mesas ya salen en el exterior); la Bloque sí.

## Vídeos de la máquina

Menú fijo **"Vídeos"** con una fila por vídeo (numerada). En pantalla ancha es una tarjeta arriba a la derecha del visor, siempre a la vista, y la máquina se encuadra a su izquierda; en pantallas estrechas (móvil, tablet, pantalla vertical de feria) el menú va debajo del visor. Al elegir una fila, el vídeo (que se repite sin sonido) se abre directamente en grande, en una ventana sobre todo, con su título y, debajo, su explicación (en el móvil en horizontal, al lado); se cierra con la X, tocando fuera o con Esc. Si hay vídeo de varios productos (marisco, frutas y verduras, carnes y pollo) se elige con los botones de debajo del vídeo, y el elegido se mantiene al pasar a otro vídeo. Las máquinas sin vídeos no llevan menú. El criterio de "pantalla ancha" (1240 px de ancho y 561 de alto) es el mismo en `css/estilos.css` y `MENU_LATERAL` de `js/app.js`.

Tienen vídeos las piezas de la **línea Cyclone IQF**, el **Spiroblow** y las dos **Snow Storm** (las dos con el mismo menú). Los textos salen de los rótulos de los vídeos. Los del Spiroblow y las Snow Storm son tramos de sus vídeos promocionales (`Imports/SPIROBLOW/video/` e `Imports/SNOWSTORM/`, cortados por los marcadores del Blender en `clips/`) y no son de un producto, así que no llevan los botones de producto. Dos tramos de las Snow Storm no tienen rótulo: se titulan con el letrero que se ve en la máquina ("Entrada producto", "Salida producto").

Los vídeos eran antes botones numerados sobre la máquina que seguían el giro del 360°, pero encajarlos bien en cada foto era difícil y se cambió por este menú. Los datos de posición y sus herramientas (`js/puntos-posiciones.js`, `herramientas/puntos/`) se han dejado por si hicieran falta, pero la web ya no los usa.

- **Contenido** (título, texto, vídeos y el trozo de cada vídeo que se repite): `js/puntos.js`. Cada entrada de una máquina es una fila del menú, por orden.
- **Vídeos**: en `assets/videos/`, en MP4 H.264 de 720p sin sonido y con un fotograma clave cada segundo (así salta rápido al trozo que toca):
  ```bash
  ffmpeg -nostdin -i original.mp4 -an -c:v libx264 -preset slow -crf 28 -vf scale=-2:720 -g 25 -pix_fmt yuv420p -movflags +faststart assets/videos/nombre.mp4
  ```
  Si cambias un vídeo, sube `VERSION_VIDEOS` en `js/puntos.js`. Los vídeos se guardan para usar sin conexión con el mismo botón que las fotos (unos 104 MB más).

## Fotos originales (no están en el repositorio)

Los renders originales (PNG) **no se suben a GitHub**: la web solo usa las copias WebP de `web/`, que sí están versionadas. Guarda los originales en otro sitio (disco, NAS, nube).

## Añadir o actualizar una máquina

1. Copia los renders (`.png` o `.jpg`, en orden de giro, con fondo transparente) en `assets/maquinas/<carpeta>/`, o en `assets/maquinas/<carpeta>/<capa>/` si tiene capas.
2. Convierte a WebP (necesita `python -m pip install pillow`):
   ```bash
   python herramientas/optimizar_fotos.py
   ```
   Solo reconvierte las máquinas cuyas fotos hayan cambiado y actualiza `js/fotos-web.js`. Todas las capas de una máquina usan el mismo recorte, así siguen encajando. Si a una serie le falta una foto (un render vacío o que no llegó), esa máquina no se convierte y avisa.
3. Si es una máquina nueva, añádela en `js/maquinas.js` (nombre, carpeta, su túnel si es de uno —así sale en su grupo de la lista y en el menú de abajo de ese túnel—, su `dibujo` y, si las tiene, capas).
4. Sube la versión en `js/version.js` si has cambiado html, css o js, para que los aparatos descarguen la versión nueva. La versión cargada se ve abajo en la lista de máquinas; si un aparato se queda con una vieja, ábrelo con `?reset` (p. ej. `…/?kiosco&reset`).

   Calidad de las fotos: por defecto, ligeras en móviles y Android y grandes en el resto. Se fuerza con `?alta` o `?baja` (p. ej. `…/?kiosco&alta`).

## Pendiente de Palinox

- **Logo oficial**: `assets/logo/logo-blanco.webp` es una reconstrucción provisional hecha a partir del mockup (`herramientas/crear_marca.py`). Sustitúyelo por el logo oficial en blanco con fondo transparente.
- **Textos de las fichas**: la ficha del Spiroblow (`js/info-maquinas.js`) es un texto provisional y el resto de máquinas no tiene. Poner los Word oficiales en `textos/` y ejecutar `python herramientas/textos_maquinas.py`.

## Publicar

Es un sitio estático publicado con **GitHub Pages** desde la rama `main` (carpeta raíz): cada `git push` a `main` actualiza la web en uno o dos minutos. Sirve igual cualquier otro hosting estático. El modo instalable/sin conexión (service worker) solo funciona bajo HTTPS o en `localhost`.
