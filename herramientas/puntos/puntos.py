"""
Posición de cada punto de interés en las 36 fotos de su máquina, a partir de la
cámara (camara.py) y de una marca hecha en UNA sola foto (marcas.json).

Uso (desde la carpeta del proyecto):
    python herramientas/puntos/puntos.py

Sale js/puntos-posiciones.js (lo usa la web) y, para comprobarlo a ojo,
herramientas/puntos/comprobacion/<carpeta>.jpg: 12 fotos de la vuelta con los
puntos (azul = se ve el botón; rojo = tapado, el botón no sale en esa foto).

Para añadir o mover un punto:
  1. Busca su sitio en una foto con la rejilla:
       python herramientas/puntos/rejilla.py 04_cinta_intermedia - 4
     (sale herramientas/puntos/comprobacion/rejilla_….jpg con coordenadas de 0 a 1)
  2. Añade o cambia la marca en marcas.json:
       maquina  carpeta de la máquina (assets/maquinas/)
       punto    número del punto (el mismo que en js/puntos.js)
       foto     foto donde se ha marcado (1 a 36) y x, y en esa foto (0 a 1)
       capa     (opcional) capa donde está la pieza (p. ej. "ventilacion" para lo
                de dentro de un túnel): se mira si la tapan las piezas de esa capa
       centro_arriba  (en vez de foto, x, y) el centro de la cara de arriba de la
                máquina: para cintas planas, donde no hay detalles que seguir
  3. Si la máquina no tiene cámara aún (herramientas/puntos/camaras/), créala con camara.py.
  4. Ejecuta este script y mira la comprobación.
"""
import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont

AQUI = Path(__file__).resolve().parent
PROYECTO = AQUI.parents[1]
FOTOS = PROYECTO / "assets" / "maquinas"
SALIDA = PROYECTO / "js" / "puntos-posiciones.js"
N = 36
PASO = 2 * np.pi / N


def proyecta(J, P, k):
    """Igual que camara.proyecta, para la foto k (0 a 35)."""
    F, e, rho, cx, cy, ax = J["cam"]
    D = 10.0
    P = np.atleast_2d(P)
    t = J["sentido"] * k * PASO
    c, s = np.cos(t), np.sin(t)
    X, Y, Z = P[:, 0], P[:, 1], P[:, 2]
    Xr, Zr, Yr = X * c + Z * s + ax, -X * s + Z * c, Y
    xc = Xr
    yc = Yr * np.cos(e) - Zr * np.sin(e)
    zc = D - (Yr * np.sin(e) + Zr * np.cos(e))
    u, v = F * xc / zc, -F * yc / zc
    cr, sr = np.cos(rho), np.sin(rho)
    return np.stack([cx + u * cr - v * sr, cy + u * sr + v * cr, zc], -1)


def retroproyecta(J, u, v, zc, k):
    """Punto 3D que se ve en (u, v) de la foto k a la distancia zc de la cámara."""
    F, e, rho, cx, cy, ax = J["cam"]
    D = 10.0
    du, dv = u - cx, v - cy
    cr, sr = np.cos(-rho), np.sin(-rho)
    uu, vv = du * cr - dv * sr, du * sr + dv * cr
    xc, yc = uu * zc / F, -vv * zc / F
    w = D - zc
    Yr = yc * np.cos(e) + w * np.sin(e)
    Zr = -yc * np.sin(e) + w * np.cos(e)
    Xr = xc - ax
    t = J["sentido"] * k * PASO
    c, s = np.cos(t), np.sin(t)
    return np.array([Xr * c - Zr * s, Yr, Xr * s + Zr * c])


def puntos_capa(J, capa):
    P = np.array(J["puntos"])
    if capa:
        m = np.array([c == capa for c in J["capa_punto"]])
        if m.any():
            return P[m]
    return P


def ancla(J, marca):
    """Punto 3D de la marca: en la superficie de delante de lo que hay bajo la marca."""
    if marca.get("centro_arriba"):
        P = np.array(J["puntos"])
        bajo, alto = np.percentile(P, [5, 95], axis=0)
        return np.array([(bajo[0] + alto[0]) / 2, np.percentile(P[:, 1], 90), (bajo[2] + alto[2]) / 2])
    k = marca["foto"] - 1
    u, v = marca["x"] * J["ancho"], marca["y"] * J["alto"]
    pr = proyecta(J, puntos_capa(J, marca.get("capa")), k)
    d = np.hypot(pr[:, 0] - u, pr[:, 1] - v)
    for radio in (12, 20, 32, 50):
        cerca = d < radio
        if cerca.sum() >= 3:
            break
    z = pr[cerca, 2]
    delante = np.median(z[z <= np.percentile(z, 30) + 0.02])
    return retroproyecta(J, u, v, delante, k)


def posiciones(J, P3, capa, foto_marca=None):
    """(x, y, visible) en cada foto. Tapado = hay piezas de la capa bastante más
    cerca de la cámara que el punto. En la foto donde se marcó, el punto se ve
    seguro: lo que haya por delante allí se toma como referencia."""
    P = puntos_capa(J, capa)
    tolerancia = 0.035 * np.ptp(P[:, [0, 2]], axis=0).max()
    W, H = J["ancho"], J["alto"]
    datos = []
    for k in range(N):
        u, v, z = proyecta(J, P3, k)[0]
        pr = proyecta(J, P, k)
        vecinos = pr[np.hypot(pr[:, 0] - u, pr[:, 1] - v) < 22, 2]
        delante = np.percentile(vecinos, 10) if len(vecinos) >= 3 else z
        dentro = 0 <= u <= W and 0 <= v <= H
        datos.append((u, v, z - delante, dentro))
    referencia = max(0.0, datos[foto_marca - 1][2]) if foto_marca else 0.0
    salida = [(u / W, v / H, bool(dentro and detras <= referencia + tolerancia)) for u, v, detras, dentro in datos]
    # Fuera los cambios de una sola foto (ruido): el botón no parpadea al girar.
    vis = [s[2] for s in salida]
    for k in range(N):
        a, b = vis[k - 1], vis[(k + 1) % N]
        if a == b != vis[k]:
            salida[k] = (salida[k][0], salida[k][1], a)
    return salida


def comprobacion(carpeta, puntos, capa_foto):
    fuente = ImageFont.truetype("C:/Windows/Fonts/arialbd.ttf", 30)
    d0 = FOTOS / carpeta / (capa_foto or "") / "web" / "grande"
    if not d0.exists():   # máquina con capas: la principal
        d0 = next(FOTOS.glob(f"{carpeta}/*/web/grande"))
    teselas = []
    for k in range(0, N, 3):
        im = Image.open(d0 / f"{k + 1:04d}.webp").convert("RGBA")
        fondo = Image.new("RGBA", im.size, (38, 42, 50, 255))
        fondo.alpha_composite(im)
        im = fondo.convert("RGB")
        d = ImageDraw.Draw(im)
        r = im.width * 0.014
        for nombre, pos in puntos.items():
            x, y, vis = pos[k]
            X, Y = x * im.width, y * im.height
            if vis:
                d.ellipse([X - r, Y - r, X + r, Y + r], fill=(40, 140, 255), outline=(255, 255, 255), width=4)
            else:
                d.ellipse([X - r, Y - r, X + r, Y + r], outline=(255, 80, 80), width=4)
            d.text((X, Y), nombre, font=fuente, fill=(255, 255, 255), anchor="mm")
        d.text((14, 10), str(k + 1), font=fuente, fill=(255, 220, 0))
        teselas.append(im.resize((560, round(im.height * 560 / im.width))))
    w, h = teselas[0].size
    hoja = Image.new("RGB", (w * 4, h * 3))
    for i, t in enumerate(teselas):
        hoja.paste(t, ((i % 4) * w, (i // 4) * h))
    (AQUI / "comprobacion").mkdir(exist_ok=True)
    hoja.save(AQUI / "comprobacion" / f"{carpeta}.jpg", quality=85)


def main():
    marcas = json.loads((AQUI / "marcas.json").read_text(encoding="utf-8"))
    todas = {}
    for carpeta in dict.fromkeys(m["maquina"] for m in marcas):
        J = json.loads((AQUI / "camaras" / f"{carpeta}.json").read_text())
        puntos, capa_foto = {}, None
        for marca in (m for m in marcas if m["maquina"] == carpeta):
            capa = marca.get("capa")
            puntos[marca["punto"]] = posiciones(J, ancla(J, marca), capa, marca.get("foto"))
            capa_foto = capa_foto or capa
            visibles = sum(p[2] for p in puntos[marca["punto"]])
            print(f"{carpeta} punto {marca['punto']}: se ve en {visibles} de {N} fotos")
        todas[carpeta] = {n: [[round(x, 4), round(y, 4)] if vis else None for x, y, vis in pos] for n, pos in puntos.items()}
        comprobacion(carpeta, puntos, capa_foto)
    SALIDA.write_text(
        "// Generado por herramientas/puntos/puntos.py — no editar a mano.\n"
        "// Por máquina (carpeta) y punto (número de js/puntos.js): dónde está el punto en\n"
        "// cada una de las 36 fotos, de 0 a 1 sobre la foto entera; null = tapado en esa foto.\n\n"
        "window.PUNTOS_POSICIONES = " + json.dumps(todas, separators=(",", ":")).replace('},"', '},\n"') + ";\n",
        encoding="utf-8")
    print(f"Escrito {SALIDA.relative_to(PROYECTO)}; comprobación en herramientas/puntos/comprobacion/")


if __name__ == "__main__":
    main()
