"""
Convierte las descripciones de las máquinas (documentos Word) en
js/info-maquinas.js, que es lo que muestra la ventana "Detalles de máquina".

Cada documento empieza por el número de la máquina (o varios: "1 y 2 - ...")
y su primer párrafo es el título. Se respetan las negritas, los títulos de
sección ("Características", "Opciones:"...) y las listas, tanto las
listas de Word como las escritas a mano con "•" (y "o" para los subpuntos).

Uso (desde la carpeta del proyecto):
    python herramientas/textos_maquinas.py
    python herramientas/textos_maquinas.py "otra/carpeta/con/los/docx"

Si se cambia un texto, basta con volver a lanzarlo (y subir la versión en
js/version.js para que los aparatos descarguen el texto nuevo).
"""

import html
import json
import re
import sys
import zipfile
from pathlib import Path
from xml.etree import ElementTree as ET

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")

RAIZ = Path(__file__).resolve().parent.parent
CARPETA = RAIZ / "textos"
SALIDA_JS = RAIZ / "js" / "info-maquinas.js"
W = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"


# ---------- lectura del Word ----------

def leer_parrafos(ruta: Path) -> list:
    """Párrafos del documento: {lista, nivel, lineas: [[(texto, negrita), ...], ...]}.
    Cada párrafo se parte en líneas por los saltos de línea manuales."""
    raiz = ET.fromstring(zipfile.ZipFile(ruta).read("word/document.xml"))
    parrafos = []
    for p in raiz.iter(W + "p"):
        lineas = [[]]
        for r in p.iter(W + "r"):
            b = r.find(f"{W}rPr/{W}b")
            negrita = b is not None and b.get(W + "val") not in ("0", "false")
            for hijo in r:
                if hijo.tag == W + "t":
                    agregar(lineas[-1], hijo.text or "", negrita)
                elif hijo.tag == W + "tab":
                    agregar(lineas[-1], " ", negrita)
                elif hijo.tag in (W + "br", W + "cr"):
                    lineas.append([])
        lineas = [l for l in lineas if texto_de(l).strip()]
        if not lineas:
            continue
        num = p.find(f"{W}pPr/{W}numPr")
        nivel = p.find(f"{W}pPr/{W}numPr/{W}ilvl")
        parrafos.append({
            "lista": num is not None,
            "nivel": int(nivel.get(W + "val")) if nivel is not None else 0,
            "lineas": lineas,
        })
    return parrafos


def agregar(trozos: list, texto: str, negrita: bool) -> None:
    """Junta los trozos seguidos con el mismo formato (Word los parte mucho)."""
    if not texto:
        return
    if trozos and trozos[-1][1] == negrita:
        trozos[-1] = (trozos[-1][0] + texto, negrita)
    else:
        trozos.append((texto, negrita))


def texto_de(trozos: list) -> str:
    return "".join(t for t, _ in trozos)


# ---------- de trozos a HTML ----------

def a_html(trozos: list) -> str:
    """Texto con <strong> donde había negrita (espacios limpios)."""
    partes = []
    for texto, negrita in trozos:
        texto = re.sub(r"\s+", " ", texto)
        if negrita and texto.strip():
            inicio = " " if texto[0] == " " else ""
            final = " " if texto[-1] == " " else ""
            partes.append(f"{inicio}<strong>{html.escape(texto.strip())}</strong>{final}")
        else:
            partes.append(html.escape(texto))
    return re.sub(r"\s+", " ", "".join(partes)).strip()


def quitar_inicio(trozos: list, patron: str) -> list:
    """Quita del principio de la línea la viñeta escrita a mano ("•", "o")."""
    resto = list(trozos)
    while resto:
        texto, negrita = resto[0]
        nuevo = re.sub(patron, "", texto, count=1)
        if nuevo != texto:
            resto[0] = (nuevo, negrita)
            break
        if texto.strip():
            break
        resto.pop(0)
    return [(t, b) for t, b in resto if t]


VINETA = r"^\s*[•·▪●]\s*"
SUBVINETA = r"^\s*o[\s\t]+"


def es_titulo(trozos: list) -> bool:
    """Título de sección: corto y todo en negrita, o corto sin acabar en punto."""
    texto = texto_de(trozos).strip()
    if not texto or len(texto) > 80:
        return False
    if re.fullmatch(r"(key features|caracter[ií]sticas( principales)?|puntos clave):?", texto, re.I):
        return True
    toda_negrita = all(b for t, b in trozos if t.strip())
    if toda_negrita:
        return True
    return len(texto) <= 60 and not texto.endswith((".", ":", ",", ";"))


def convertir(ruta: Path) -> dict:
    parrafos = leer_parrafos(ruta)
    titulo = " ".join(texto_de(l).strip() for l in parrafos[0]["lineas"])
    bloques = []          # HTML de cada bloque
    lista = None          # lista abierta: [{"html": ..., "hijos": [...]}]

    def cerrar_lista():
        nonlocal lista
        if lista:
            bloques.append(lista_html(lista))
        lista = None

    def nuevo_punto(trozos, nivel):
        nonlocal lista
        if lista is None:
            lista = []
        if nivel > 0 and lista:
            lista[-1]["hijos"].append(a_html(trozos))
        else:
            lista.append({"html": a_html(trozos), "hijos": []})

    for p in parrafos[1:]:
        lineas = p["lineas"]
        if p["lista"]:
            nuevo_punto([t for l in lineas for t in l], p["nivel"])
            continue

        # Listas escritas a mano: líneas que empiezan por "•" (y "o" para subpuntos).
        if any(re.match(VINETA, texto_de(l)) for l in lineas):
            for l in lineas:
                if re.match(VINETA, texto_de(l)):
                    nuevo_punto(quitar_inicio(l, VINETA), 0)
                elif re.match(SUBVINETA, texto_de(l)):
                    nuevo_punto(quitar_inicio(l, SUBVINETA), 1)
                else:
                    nuevo_punto(l, 0)
            continue

        cerrar_lista()
        primera = lineas[0]
        # Un título en negrita y debajo su texto, en el mismo párrafo.
        if len(lineas) > 1 and es_titulo(primera):
            bloques.append(f"<h4>{html.escape(texto_de(primera).strip())}</h4>")
            bloques.append(f"<p>{a_html([t for l in lineas[1:] for t in l + [(' ', False)]])}</p>")
        elif len(lineas) == 1 and es_titulo(primera):
            bloques.append(f"<h3>{html.escape(texto_de(primera).strip().rstrip(':'))}</h3>")
        else:
            bloques.append(f"<p>{a_html([t for l in lineas for t in l + [(' ', False)]])}</p>")
    cerrar_lista()
    return {"titulo": titulo, "html": "\n".join(bloques)}


def lista_html(puntos: list) -> str:
    items = []
    for punto in puntos:
        hijos = "".join(f"<li>{h}</li>" for h in punto["hijos"])
        texto = f"<strong>{punto['html']}</strong>" if hijos and "<strong>" not in punto["html"] else punto["html"]
        items.append(f"<li>{texto}{f'<ul>{hijos}</ul>' if hijos else ''}</li>")
    # Las listas largas de frases cortas se ven en dos columnas.
    corta = len(puntos) >= 5 and not any(p["hijos"] for p in puntos)
    return f"<ul{' class=\"en-columnas\"' if corta else ''}>{''.join(items)}</ul>"


def main() -> None:
    carpeta = Path(sys.argv[1]) if len(sys.argv) > 1 else CARPETA
    info = {}
    for ruta in sorted(carpeta.glob("*.docx")):
        if ruta.name.startswith("~$"):
            continue   # archivo temporal de Word abierto
        prefijo = re.match(r"^\s*\d+(?:\s*(?:,|y|i|&|-)\s*\d+)*", ruta.stem)
        numeros = [int(n) for n in re.findall(r"\d+", prefijo.group(0))] if prefijo else []
        if not numeros:
            print(f"AVISO — sin número de máquina delante, se ignora: {ruta.name}")
            continue
        datos = convertir(ruta)
        for n in numeros:
            info[str(n)] = datos
        print(f"{', '.join(map(str, numeros)):>7}: {datos['titulo']}")

    info = dict(sorted(info.items(), key=lambda par: int(par[0])))
    SALIDA_JS.write_text(
        "// Generado por herramientas/textos_maquinas.py a partir de los Word de\n"
        "// descripciones — no editar a mano. Clave: número de máquina (id en js/maquinas.js).\n\n"
        f"window.INFO_MAQUINAS = {json.dumps(info, indent=2, ensure_ascii=False)};\n",
        encoding="utf-8",
    )
    print(f"\nEscrito {SALIDA_JS.relative_to(RAIZ)} ({len(info)} máquinas)")


if __name__ == "__main__":
    main()
