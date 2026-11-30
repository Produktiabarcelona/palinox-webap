"""
Servidor local de la web. Igual que "python -m http.server" pero pide al
navegador que compruebe siempre si hay cambios en html/css/js, para no ver
versiones viejas después de editar. Las fotos sí se guardan en caché.

Uso (desde la carpeta del proyecto):
    python herramientas/servidor.py            (puerto 8080)
    python herramientas/servidor.py 8081
"""

import http.server
import os
import sys
from functools import partial

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


class Manejador(http.server.SimpleHTTPRequestHandler):
    extensions_map = {
        **http.server.SimpleHTTPRequestHandler.extensions_map,
        ".webmanifest": "application/manifest+json",
        ".webp": "image/webp",
        ".js": "text/javascript",
    }

    def end_headers(self):
        ruta = self.path.split("?")[0]
        if "/assets/maquinas/" in ruta:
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
