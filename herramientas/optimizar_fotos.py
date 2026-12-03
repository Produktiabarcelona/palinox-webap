"""
Convierte las fotos 360 de cada máquina a WebP para que la web cargue rápido,
sobre todo en el móvil. Los PNG originales no se tocan.

Los originales no se suben a GitHub (ver .gitignore): solo hacen falta en el
PC donde se convierten. Las máquinas que no tengan originales en esta copia
del proyecto se dejan como están.

Cada máquina es una carpeta de assets/maquinas/. Sus fotos pueden estar:
  - directamente en la carpeta (una sola vista), o
  - en subcarpetas, una por CAPA (p. ej. exterior/ e interior/). Las capas son
    renders con la misma cámara: la web las superpone (cerramiento en rayos X
    sobre el interior, etc.). Ver "capas" en js/maquinas.js.

Para cada capa con fotos (png/jpg) crea:
    web/grande/0001.webp ...   (hasta 2560 px de ancho, para ordenador)
    web/movil/0001.webp  ...   (1280 px de ancho, para móvil y Android)

Solo se recorta el vacío transparente alrededor de la máquina. El recorte es
el MISMO para todas las fotos y todas las capas de la máquina, así las capas
siguen encajando una sobre otra.

Escribe js/fotos-web.js con, por máquina:
    caja   → dónde está la máquina dentro de la foto recortada (fracciones
             x0, y0, x1, y1), uniendo todas las fotos: el visor encuadra con
             ella y la máquina no "salta" al girar.
    capas  → por capa, cuántas fotos tiene y una "versión" de sus fotos (si
             cambian, los aparatos descargan las nuevas).

Las fotos se ordenan por el número del final del nombre. Las que no acaban en
número (pruebas, portadas…) o son de otra serie se ignoran y se avisa.

Uso (desde la carpeta del proyecto):
    python herramientas/optimizar_fotos.py

Solo reconvierte las máquinas cuyas fotos hayan cambiado, así que se puede
lanzar cada vez que se añade o se actualiza una.
"""

import hashlib
import json
import re
import shutil
import sys
from collections import Counter
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

try:
    from PIL import Image
except ImportError:
    sys.exit("Falta Pillow. Instálalo con:  python -m pip install pillow")

# La consola de Windows no siempre usa UTF-8: así las tildes y flechas no rompen el script.
if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")

RAIZ = Path(__file__).resolve().parent.parent
MAQUINAS = RAIZ / "assets" / "maquinas"
SALIDA_JS = RAIZ / "js" / "fotos-web.js"

TAMANOS = {
    "grande": (2560, 90),  # ancho máximo, calidad WebP
    "movil": (1280, 84),
}
UMBRAL_MAQUINA = 200       # alfa a partir del cual un píxel es máquina (no sombra)
MARGEN_X, MARGEN_Y = 0.10, 0.30   # margen del recorte, en proporción al tamaño de la máquina
# Si cambian estos ajustes, cambia la versión y se reconvierten todas las máquinas.
AJUSTES = json.dumps([TAMANOS, UMBRAL_MAQUINA, MARGEN_X, MARGEN_Y, "capas-v1"])
EXTENSIONES = {".png", ".jpg", ".jpeg"}
BASE = "base"              # nombre de la "capa" cuando las fotos están sueltas en la carpeta


def caja_maquina(foto: Path):
    """Rectángulo (x0, y0, x1, y1) de la parte opaca de la foto (o None) y su tamaño."""
    with Image.open(foto) as img:
        alfa = img.convert("RGBA").getchannel("A")
        return alfa.point(lambda v: 255 if v > UMBRAL_MAQUINA else 0).getbbox(), img.size


def unir(cajas: list):
    cajas = [c for c in cajas if c]
    if not cajas:
        return None
    return (min(c[0] for c in cajas), min(c[1] for c in cajas),
            max(c[2] for c in cajas), max(c[3] for c in cajas))


def recorte_con_margen(caja, tamano):
    """La caja de la máquina con margen alrededor (para la sombra), sin salirse de la imagen."""
    x0, y0, x1, y1 = caja
    w, h = x1 - x0, y1 - y0
    mx = max(w * MARGEN_X, h * 0.2)
    my = h * MARGEN_Y
    return (max(0, round(x0 - mx)), max(0, round(y0 - my)),
            min(tamano[0], round(x1 + mx)), min(tamano[1], round(y1 + my)))


def convertir(origen: Path, destinos: list, recorte) -> None:
    """Convierte una foto a todos los tamaños. destinos: [(ruta, ancho_max, calidad)]"""
    with Image.open(origen) as original:
        original = original.convert("RGBA")
        if recorte:
            original = original.crop(recorte)
        for destino, ancho_max, calidad in destinos:
            img = original
            if img.width > ancho_max:
                alto = round(img.height * ancho_max / img.width)
                img = img.resize((ancho_max, alto), Image.LANCZOS)
            destino.parent.mkdir(parents=True, exist_ok=True)
            img.save(destino, "WEBP", quality=calidad, method=4)


def esta_vacia(foto: Path) -> bool:
    """True si la foto es totalmente transparente (render fallido o sin terminar)."""
    with Image.open(foto) as img:
        if img.mode not in ("RGBA", "LA", "PA") and "transparency" not in img.info:
            return False
        return img.convert("RGBA").getchannel("A").getextrema()[1] == 0


def numero(f: Path):
    m = re.search(r"(\d+)$", f.stem)
    return int(m.group(1)) if m else None


def serie_principal(carpeta: Path):
    """Fotos de la serie con más imágenes (mismo nombre delante del número), en orden."""
    # Los archivos vacíos (0 bytes: un render que falló) no cuentan; dejan un hueco en la serie.
    todas = [f for f in carpeta.iterdir() if f.is_file() and f.suffix.lower() in EXTENSIONES and f.stat().st_size > 0]
    if not todas:
        return [], []
    sin_numero = [f for f in todas if numero(f) is None]
    con_numero = [f for f in todas if numero(f) is not None]
    if not con_numero:
        return [], sorted(f.name for f in todas)
    prefijo = lambda f: re.sub(r"\d+$", "", f.stem)
    principal, _ = Counter(prefijo(f) for f in con_numero).most_common(1)[0]
    fotos = sorted((f for f in con_numero if prefijo(f) == principal), key=numero)
    ignoradas = sorted(f.name for f in todas if f in sin_numero or prefijo(f) != principal)
    return fotos, ignoradas


def capas_de(maquina: Path) -> dict:
    """{capa: carpeta} con las carpetas de la máquina que tienen fotos (o tenían, ya convertidas)."""
    capas = {}
    if any(f.suffix.lower() in EXTENSIONES for f in maquina.iterdir() if f.is_file()) or (maquina / "web").is_dir():
        capas[BASE] = maquina
    for sub in sorted(p for p in maquina.iterdir() if p.is_dir() and p.name != "web"):
        tiene = any(f.suffix.lower() in EXTENSIONES for f in sub.iterdir() if f.is_file())
        if tiene or (sub / "web").is_dir():
            capas[sub.name] = sub
    return capas


def firma(fotos: list, recorte) -> str:
    """Identifica el conjunto de fotos: si cambia algún archivo o el recorte, cambia la firma."""
    h = hashlib.sha1(AJUSTES.encode())
    h.update(repr(recorte).encode())
    for f in fotos:
        st = f.stat()
        h.update(f"{f.name}|{st.st_size}|{int(st.st_mtime)}\n".encode())
    return h.hexdigest()[:10]


def leer_previo() -> dict:
    """Lo que ya dice js/fotos-web.js (vacío si no existe o no se puede leer)."""
    try:
        texto = SALIDA_JS.read_text(encoding="utf-8")
        return json.loads(re.search(r"window\.FOTOS_WEB\s*=\s*(\{.*\})\s*;", texto, re.S).group(1))
    except (OSError, AttributeError, ValueError):
        return {}


def main() -> None:
    resumen = {}
    previo = leer_previo()
    MAQUINAS.mkdir(parents=True, exist_ok=True)

    with ProcessPoolExecutor() as pool:
        for maquina in sorted(p for p in MAQUINAS.iterdir() if p.is_dir()):
            capas = capas_de(maquina)
            series = {}
            for capa, carpeta in capas.items():
                fotos, ignoradas = serie_principal(carpeta)
                if ignoradas:
                    print(f"{maquina.name}/{capa}: AVISO — se ignoran: {', '.join(ignoradas)}")
                if fotos and all(esta_vacia(f) for f in fotos):
                    print(f"{maquina.name}/{capa}: AVISO — las {len(fotos)} fotos están vacías (transparentes).")
                    continue
                if fotos:
                    series[capa] = fotos

            # Si a una serie le falta algún número (un render que salió vacío o no
            # llegó), no se convierte: las fotos quedarían desplazadas y las capas
            # no encajarían. Se deja lo que hubiera y se avisa.
            huecos = {}
            for capa, fotos in series.items():
                nums = [numero(f) for f in fotos]
                faltan_n = sorted(set(range(nums[0], nums[-1] + 1)) - set(nums))
                if faltan_n:
                    huecos[capa] = faltan_n
            if huecos:
                detalle = "; ".join(f"{c}: falta la foto {', '.join(map(str, n))}" for c, n in huecos.items())
                print(f"{maquina.name}: AVISO — no se convierte ({detalle}).")
                if maquina.name in previo:
                    resumen[maquina.name] = previo[maquina.name]
                continue
            if len({len(f) for f in series.values()}) > 1:
                print(f"{maquina.name}: AVISO — las capas no tienen el mismo número de fotos; no encajarán al girar.")

            if not series:
                # Sin originales (el repo no los incluye) pero con WebP ya hechos: se conserva.
                if maquina.name in previo:
                    resumen[maquina.name] = previo[maquina.name]
                continue
            faltan = [c for c in capas if c not in series and maquina.name in previo
                      and c in previo[maquina.name].get("capas", {})]
            if faltan:
                print(f"{maquina.name}: AVISO — sin originales para {', '.join(faltan)}: "
                      "se reconvierten solo las capas que sí los tienen (el recorte puede variar).")

            # Recorte común a todas las fotos de todas las capas.
            todas = [f for fotos in series.values() for f in fotos]
            medidas = list(pool.map(caja_maquina, todas, chunksize=4))
            tamano = medidas[0][1]
            if any(m[1] != tamano for m in medidas):
                print(f"{maquina.name}: AVISO — no todas las fotos miden lo mismo; las capas pueden no encajar.")
            caja = unir([c for c, _ in medidas])
            if not caja:
                continue
            recorte = recorte_con_margen(caja, tamano)
            rw, rh = recorte[2] - recorte[0], recorte[3] - recorte[1]
            caja_rel = [round((caja[0] - recorte[0]) / rw, 4), round((caja[1] - recorte[1]) / rh, 4),
                        round((caja[2] - recorte[0]) / rw, 4), round((caja[3] - recorte[1]) / rh, 4)]
            print(f"{maquina.name}: {tamano[0]}×{tamano[1]} → recorte {rw}×{rh}")

            datos = {"caja": caja_rel, "capas": {}}
            futuros = []
            for capa, fotos in series.items():
                version = firma(fotos, recorte)
                carpeta = capas[capa]
                marca = carpeta / "web" / "version.txt"
                datos["capas"][capa] = {"fotos": len(fotos), "v": version}
                if marca.exists() and marca.read_text().strip() == version:
                    continue
                print(f"  {capa}: convirtiendo {len(fotos)} fotos…")
                shutil.rmtree(carpeta / "web", ignore_errors=True)
                for n, foto in enumerate(fotos, start=1):
                    destinos = [(carpeta / "web" / t / f"{n:04d}.webp", a, c) for t, (a, c) in TAMANOS.items()]
                    futuros.append((carpeta, version, pool.submit(convertir, foto, destinos, recorte)))
            for carpeta, version, fut in futuros:
                fut.result()
            for carpeta, version in {(c, v) for c, v, _ in futuros}:
                (carpeta / "web" / "version.txt").write_text(version)
            # Capas sin originales en esta copia: se conserva lo que ya había.
            for capa in faltan:
                datos["capas"][capa] = previo[maquina.name]["capas"][capa]
            resumen[maquina.name] = datos

    print()
    for nombre, datos in resumen.items():
        for capa, info in datos["capas"].items():
            carpeta = MAQUINAS / nombre / ("" if capa == BASE else capa) / "web"
            peso = lambda t: sum(f.stat().st_size for f in (carpeta / t).glob("*.webp")) / 1024 / 1024
            print(f"{nombre}/{capa}: {info['fotos']} fotos, ordenador {peso('grande'):.1f} MB, móvil {peso('movil'):.1f} MB")

    SALIDA_JS.write_text(
        "// Generado por herramientas/optimizar_fotos.py — no editar a mano.\n"
        "// Por máquina (carpeta de assets/maquinas/): dónde está la máquina en la foto\n"
        "// (caja) y, por capa, cuántas fotos tiene y su versión.\n\n"
        f"window.FOTOS_WEB = {json.dumps(resumen, indent=2, ensure_ascii=False)};\n",
        encoding="utf-8",
    )
    print(f"\nEscrito {SALIDA_JS.relative_to(RAIZ)}")


if __name__ == "__main__":
    main()
