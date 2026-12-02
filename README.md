# Showroom de maquinaria · PALINOX

Web estática (HTML + CSS + JavaScript, sin dependencias ni compilación) para enseñar la maquinaria de PALINOX: un visor 360° de cada máquina con **capas** (cerramiento en rayos X sobre el interior), menú de **otras máquinas** de la familia y, abajo, los **tres túneles de congelación** (Cyclone IQF, Spiroblow y Snow Storm) con su dibujo. Funciona como PWA: se puede instalar en el móvil o la tablet y abre sin conexión. Tiene **modo kiosco** para pantallas táctiles de feria.

Es la misma base que el visor de PROMMEK, adaptada al diseño oscuro del mockup de Palinox.

Web publicada: https://produktiabarcelona.github.io/palinox-webap/
Modo kiosco: https://produktiabarcelona.github.io/palinox-webap/?kiosco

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
  visor360.js           visor 360° con capas · planta.js (menú de túneles de abajo) · app.js
  sin-conexion.js       botón "Descargar para usar sin conexión"
assets/
  maquinas/<máquina>/<capa>/web/   fotos optimizadas en WebP (grande/ y movil/)
  logo/ · fonts/        marca y tipografía
herramientas/
  servidor.py           servidor local
  optimizar_fotos.py    convierte los renders originales a WebP (por capas)
  crear_marca.py        genera el logo provisional y los iconos de la app
  textos_maquinas.py    convierte los Word de descripciones (carpeta textos/) en js/info-maquinas.js
sw.js · manifest.webmanifest · icons/   PWA
```

## Capas

Una máquina puede tener varios renders 360° hechos **con la misma cámara y el mismo número de fotos** (p. ej. `exterior/` e `interior/`). La web los superpone:

- Con "Activar capas" apagado se ve la capa `principal` (la máquina cerrada).
- Al activarlo, cada capa se enciende o apaga con su casilla. La capa `envolvente` (el cerramiento) se vuelve translúcida para ver lo de dentro.

Las capas se declaran en `js/maquinas.js` (nombre, icono, orden de abajo arriba). Para añadir otra pasada (cinta transportadora, flujo de aire…) basta con renderizarla con la misma cámara y fondo transparente, guardarla en `assets/maquinas/<máquina>/<capa>/` y declararla.

Las capas se dibujan siempre en el mismo orden. Si cada pasada se renderiza sola (sin *holdout*), una pieza que en unos ángulos está delante de otra y en otros detrás no puede quedar bien en toda la vuelta: por eso la capa `principal` debe ser la máquina exterior **completa** (con todo lo que se ve por fuera) y las demás, piezas de dentro del cerramiento. El orden de las Snow Storm (evaporadores, cinta, estructura, entrada/salida y cerramiento arriba) es el que queda bien vistas de frente.

## Fotos originales (no están en el repositorio)

Los renders originales (PNG) **no se suben a GitHub**: la web solo usa las copias WebP de `web/`, que sí están versionadas. Guarda los originales en otro sitio (disco, NAS, nube).

## Añadir o actualizar una máquina

1. Copia los renders (`.png` o `.jpg`, en orden de giro, con fondo transparente) en `assets/maquinas/<carpeta>/`, o en `assets/maquinas/<carpeta>/<capa>/` si tiene capas.
2. Convierte a WebP (necesita `python -m pip install pillow`):
   ```bash
   python herramientas/optimizar_fotos.py
   ```
   Solo reconvierte las máquinas cuyas fotos hayan cambiado y actualiza `js/fotos-web.js`. Todas las capas de una máquina usan el mismo recorte, así siguen encajando.
3. Si es una máquina nueva, añádela en `js/maquinas.js` (nombre, carpeta, su túnel del menú de abajo si es uno y, si las tiene, capas).
4. Sube la versión en `js/version.js` si has cambiado html, css o js, para que los aparatos descarguen la versión nueva. La versión cargada se ve abajo en la lista de máquinas; si un aparato se queda con una vieja, ábrelo con `?reset` (p. ej. `…/?kiosco&reset`).

   Calidad de las fotos: por defecto, ligeras en móviles y Android y grandes en el resto. Se fuerza con `?alta` o `?baja` (p. ej. `…/?kiosco&alta`).

## Pendiente de Palinox

- **Logo oficial**: `assets/logo/logo-blanco.webp` es una reconstrucción provisional hecha a partir del mockup (`herramientas/crear_marca.py`). Sustitúyelo por el logo oficial en blanco con fondo transparente.
- **Textos de las fichas**: la ficha del Spiroblow (`js/info-maquinas.js`) es un texto provisional. Poner los Word oficiales en `textos/` y ejecutar `python herramientas/textos_maquinas.py`.
- **Cyclone IQF**: los renders (`Imports/CYCLONE/`, 2-12-2026) aún no están completos: a `03_Cyclon_EXT` le falta la foto 7 (archivo vacío) y `04_Cinta_intermedia` y `05_Secado_INT` van por la 17 de 36. Además `03_Cyclon_EXT` es solo el túnel: para la vista normal hace falta una pasada exterior con todo junto (túnel, tolva y cintas), como la `EXT` de las Snow Storm.
- **Renders del descongelador, el cocedero y el enfriador por ducha**: ahora salen como "Visor 360° en preparación".

## Publicar

Es un sitio estático publicado con **GitHub Pages** desde la rama `main` (carpeta raíz): cada `git push` a `main` actualiza la web en uno o dos minutos. Sirve igual cualquier otro hosting estático. El modo instalable/sin conexión (service worker) solo funciona bajo HTTPS o en `localhost`.
