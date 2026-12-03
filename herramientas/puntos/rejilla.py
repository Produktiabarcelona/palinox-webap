"""
Foto de un ángulo con una rejilla de coordenadas (0 a 1) para buscar dónde va
un punto de interés (ver puntos.py).

Uso (desde la carpeta del proyecto):
    python herramientas/puntos/rejilla.py <carpeta> <capa | -> <foto> [x0 y0 x1 y1]
    p. ej.  python herramientas/puntos/rejilla.py 03_cyclone_iqf ventilacion 4
            python herramientas/puntos/rejilla.py 01_tolva - 7 0.2 0.1 0.6 0.5   (solo ese trozo, más grande)
"""
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

AQUI = Path(__file__).resolve().parent
FOTOS = AQUI.parents[1] / "assets" / "maquinas"

carpeta, capa, n = sys.argv[1], sys.argv[2], int(sys.argv[3])
recorte = [float(x) for x in sys.argv[4:8]] if len(sys.argv) >= 8 else [0, 0, 1, 1]
im = Image.open(FOTOS / carpeta / ("" if capa == "-" else capa) / "web" / "grande" / f"{n:04d}.webp").convert("RGBA")
W, H = im.size
fondo = Image.new("RGBA", im.size, (38, 42, 50, 255))
fondo.alpha_composite(im)
x0, y0, x1, y1 = recorte
im = fondo.crop((int(x0 * W), int(y0 * H), int(x1 * W), int(y1 * H)))
escala = 1400 / im.width
im = im.resize((1400, round(im.height * escala))).convert("RGB")
d = ImageDraw.Draw(im)
fuente = ImageFont.truetype("C:/Windows/Fonts/arialbd.ttf", 15)
paso = 0.05 if (x1 - x0) > 0.5 else 0.02
v = round(x0 / paso) * paso
while v <= x1 + 1e-9:
    X = (v - x0) * W * escala
    gruesa = abs(v * 10 - round(v * 10)) < 1e-6
    d.line([(X, 0), (X, im.height)], fill=(255, 220, 0), width=2 if gruesa else 1)
    d.text((X + 2, 2), f"{v:.2f}", font=fuente, fill=(255, 230, 60))
    v += paso
v = round(y0 / paso) * paso
while v <= y1 + 1e-9:
    Y = (v - y0) * H * escala
    gruesa = abs(v * 10 - round(v * 10)) < 1e-6
    d.line([(0, Y), (im.width, Y)], fill=(0, 220, 255), width=2 if gruesa else 1)
    d.text((2, Y + 2), f"{v:.2f}", font=fuente, fill=(80, 230, 255))
    v += paso
(AQUI / "comprobacion").mkdir(exist_ok=True)
salida = AQUI / "comprobacion" / f"rejilla_{carpeta}_{capa if capa != '-' else 'base'}_{n}.jpg"
im.save(salida, quality=88)
print(salida)
