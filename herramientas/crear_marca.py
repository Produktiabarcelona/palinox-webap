"""
Genera el logotipo provisional de PALINOX (blanco, para fondo oscuro) y los
iconos de la app instalable (PWA), con la Montserrat del proyecto.

    assets/logo/logo-blanco.webp     logotipo (texto + franjas de color)
    assets/logo/logo-blanco.png      el mismo en PNG (favicon grande, compartir)
    icons/icono-180.png · -192 · -512

Es una reconstrucción a partir del mockup. Cuando llegue el logo oficial,
sustituye assets/logo/logo-blanco.webp (mismas proporciones aproximadas, fondo
transparente) y vuelve a generar solo los iconos si hace falta.

Uso (desde la carpeta del proyecto):
    python herramientas/crear_marca.py
"""

import sys
from pathlib import Path

try:
    from PIL import Image, ImageDraw, ImageFont
except ImportError:
    sys.exit("Falta Pillow. Instálalo con:  python -m pip install pillow")

RAIZ = Path(__file__).resolve().parent.parent
FUENTE = RAIZ / "assets" / "fonts" / "Montserrat" / "static" / "Montserrat-BlackItalic.ttf"
LOGO = RAIZ / "assets" / "logo"
ICONOS = RAIZ / "icons"

BLANCO = (255, 255, 255, 255)
FONDO_ICONO = (14, 18, 27, 255)
# Franjas de debajo del nombre, de izquierda a derecha (como en el mockup).
FRANJAS = [((42, 128, 214), 0.30), ((214, 49, 47), 0.14), ((214, 49, 47), 0.12),
           ((47, 158, 68), 0.22), ((242, 194, 48), 0.22)]
INCLINACION = 0.12     # inclinación extra de las letras (además de la cursiva)


def inclinar(img: Image.Image, k: float) -> Image.Image:
    """Inclina la imagen hacia la derecha (como una cursiva más marcada)."""
    w, h = img.size
    extra = int(h * k)
    return img.transform((w + extra, h), Image.AFFINE, (1, k, -extra, 0, 1, 0), Image.BICUBIC)


def texto(palabra: str, alto: int) -> Image.Image:
    fuente = ImageFont.truetype(str(FUENTE), alto)
    x0, y0, x1, y1 = fuente.getbbox(palabra)
    img = Image.new("RGBA", (x1 - x0 + alto // 2, y1 - y0 + alto // 4), (0, 0, 0, 0))
    ImageDraw.Draw(img).text((alto // 4 - x0, alto // 8 - y0), palabra, font=fuente, fill=BLANCO)
    img = inclinar(img, INCLINACION)
    return img.crop(img.getbbox())


def franjas(draw: ImageDraw.ImageDraw, x: int, y: int, ancho: int, grueso: int, lista=FRANJAS) -> None:
    hueco = max(2, grueso // 2)
    total = sum(p for _, p in lista)
    cursor = x
    for i, (color, parte) in enumerate(lista):
        largo = round(ancho * parte / total) - (hueco if i < len(lista) - 1 else 0)
        draw.rounded_rectangle((cursor, y, cursor + largo, y + grueso), radius=grueso // 2, fill=color + (255,))
        cursor += largo + hueco


def logotipo(ancho: int) -> Image.Image:
    letras = texto("PALINOX", 400)
    escala = ancho / letras.width
    letras = letras.resize((ancho, round(letras.height * escala)), Image.LANCZOS)
    grueso = max(3, round(letras.height * 0.075))
    registrado = max(10, round(letras.height * 0.2))
    w = ancho + registrado + 8
    h = letras.height + grueso * 3
    img = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    img.alpha_composite(letras, (0, 0))
    d = ImageDraw.Draw(img)
    # ® pequeño arriba a la derecha.
    r = registrado // 2
    cx, cy = ancho + r + 2, r + 2
    d.ellipse((cx - r, cy - r, cx + r, cy + r), outline=BLANCO, width=max(1, r // 5))
    fuente_r = ImageFont.truetype(str(FUENTE), round(r * 1.3))
    d.text((cx, cy), "R", font=fuente_r, fill=BLANCO, anchor="mm")
    franjas(d, round(ancho * 0.01), letras.height + grueso, round(ancho * 0.97), grueso)
    return img


def icono(lado: int) -> Image.Image:
    img = Image.new("RGBA", (lado, lado), FONDO_ICONO)
    d = ImageDraw.Draw(img)
    # Zona segura de los iconos "maskable": el 70 % central.
    letra = texto("P", 400)
    alto = round(lado * 0.42)
    letra = letra.resize((round(letra.width * alto / letra.height), alto), Image.LANCZOS)
    x = (lado - letra.width) // 2
    y = round(lado * 0.24)
    img.alpha_composite(letra, (x, y))
    # En el icono, cuatro franjas iguales (las cortas no se verían).
    cuatro = [(FRANJAS[0][0], 1), (FRANJAS[1][0], 1), (FRANJAS[3][0], 1), (FRANJAS[4][0], 1)]
    franjas(d, round(lado * 0.27), y + alto + round(lado * 0.05), round(lado * 0.46), max(2, round(lado * 0.035)), cuatro)
    return img


def main() -> None:
    LOGO.mkdir(parents=True, exist_ok=True)
    ICONOS.mkdir(parents=True, exist_ok=True)
    logo = logotipo(1400)
    logo.save(LOGO / "logo-blanco.webp", "WEBP", quality=95, method=6)
    logotipo(512).save(LOGO / "logo-blanco.png", optimize=True)
    for lado in (180, 192, 512):
        icono(lado).convert("RGB").save(ICONOS / f"icono-{lado}.png", optimize=True)
    print("Logo e iconos generados.")


if __name__ == "__main__":
    main()
