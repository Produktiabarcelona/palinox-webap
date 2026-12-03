"""
Servidor local de la web. Igual que "python -m http.server" pero pide al
navegador que compruebe siempre si hay cambios en html/css/js, para no ver
versiones viejas después de editar. Las fotos y los vídeos sí se guardan en
caché. Sirve los vídeos a trozos (cabecera Range), como GitHub Pages: sin eso
el navegador no puede saltar a un momento del vídeo.

Uso (desde la carpeta del proyecto):
    python herramientas/servidor.py            (puerto 8080)
    python herramientas/servidor.py 8081
"""

import http.server
import os
import re
import sys
from functools import partial

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


class Manejador(http.server.SimpleHTTPRequestHandler):
    extensions_map = {
        **http.server.SimpleHTTPRequestHandler.extensions_map,
        ".webmanifest": "application/manifest+json",
        ".webp": "image/webp",
        ".js": "text/javascript",
        ".mp4": "video/mp4",
    }
    restante = None   # bytes que faltan por enviar de un trozo pedido con Range

    def send_head(self):
        rango = self.headers.get("Range")
        ruta = self.translate_path(self.path)
        m = re.fullmatch(r"bytes=(\d*)-(\d*)", (rango or "").strip())
        if not m or not os.path.isfile(ruta) or m.groups() == ("", ""):
            return super().send_head()
        total = os.path.getsize(ruta)
        a, b = m.groups()
        if a:
            inicio, fin = int(a), min(int(b), total - 1) if b else total - 1
        else:   # "bytes=-500": los últimos 500
            inicio, fin = max(0, total - int(b)), total - 1
        if inicio >= total or inicio > fin:
            self.send_response(416)
            self.send_header("Content-Range", f"bytes */{total}")
            self.end_headers()
            return None
        f = open(ruta, "rb")
        f.seek(inicio)
        self.send_response(206)
        self.send_header("Content-Type", self.guess_type(ruta))
        self.send_header("Content-Range", f"bytes {inicio}-{fin}/{total}")
        self.send_header("Content-Length", str(fin - inicio + 1))
        self.send_header("Accept-Ranges", "bytes")
        self.end_headers()
        self.restante = fin - inicio + 1
        return f

    def copyfile(self, origen, destino):
        restante, self.restante = self.restante, None
        try:
            if restante is None:
                return super().copyfile(origen, destino)
            while restante > 0:
                trozo = origen.read(min(256 * 1024, restante))
                if not trozo:
                    break
                destino.write(trozo)
                restante -= len(trozo)
        except (ConnectionResetError, BrokenPipeError, ConnectionAbortedError):
            pass   # el navegador ha dejado de pedir el vídeo (normal al saltar o cerrar)

    def end_headers(self):
        ruta = self.path.split("?")[0]
        if "/assets/maquinas/" in ruta or "/assets/videos/" in ruta:
            self.send_header("Cache-Control", "public, max-age=604800")
        else:
            self.send_header("Cache-Control", "no-cache")
        super().end_headers()


def main():
    puerto = int(sys.argv[1]) if len(sys.argv) > 1 else 8080
    servidor = http.server.ThreadingHTTPServer(("0.0.0.0", puerto), partial(Manejador, directory=RAIZ))
    print(f"Sirviendo {RAIZ} en http://localhost:{puerto}")
    try:
        servidor.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
