#!/usr/bin/env python3
"""Vista previa de Coquere con los datos de datos_local/, sin conectar con GitHub.
Uso: python3 scripts/vista_previa.py [puerto]   → http://localhost:8010

Sirve la app tal cual, salvo que cambia la dirección de la API de GitHub por la de este servidor, que
imita lo justo de la Contents API sobre la carpeta. Lo que se cambie en la app se guarda en datos_local/."""
import base64
import hashlib
import json
import sys
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Lock
from urllib.parse import unquote, urlparse

RAIZ = Path(__file__).resolve().parent.parent
DATOS = RAIZ / 'datos_local'
PUERTO = int(sys.argv[1]) if len(sys.argv) > 1 else 8010
API = 'https://api.github.com'
LOCAL = '/api-local'
CONTENIDOS = f'{LOCAL}/repos/demo/datos/contents/'
PUBLICO = ('js/', 'css/', 'fonts/', 'icono.svg')
CONFIG = """if (!localStorage.getItem('coquere.config')) localStorage.setItem('coquere.config', JSON.stringify({ nombre: 'familia', repo: 'demo/datos', token: 'local' }));"""
cerrojo = Lock()


def sha(b):
    return hashlib.sha1(b).hexdigest()


class Servidor(SimpleHTTPRequestHandler):
    def __init__(self, *a, **k):
        super().__init__(*a, directory=str(RAIZ), **k)

    def log_message(self, *a):
        pass

    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()

    def responder(self, codigo, cuerpo=b'', tipo='application/json'):
        if not isinstance(cuerpo, bytes):
            cuerpo = json.dumps(cuerpo).encode()
        self.send_response(codigo)
        self.send_header('Content-Type', tipo)
        self.send_header('Content-Length', str(len(cuerpo)))
        self.end_headers()
        self.wfile.write(cuerpo)

    def fichero(self):
        """Fichero de datos pedido, o None si se sale de la carpeta."""
        ruta = unquote(urlparse(self.path).path)
        if not ruta.startswith(CONTENIDOS):
            return None
        f = (DATOS / ruta[len(CONTENIDOS):]).resolve()
        return f if f.is_relative_to(DATOS) and '.git' not in f.parts else None

    def do_GET(self):
        ruta = unquote(urlparse(self.path).path)
        if ruta in ('/', '/index.html'):
            html = (RAIZ / 'index.html').read_text().replace(f'connect-src {API}', "connect-src 'self'")
            html = html.replace('<script type="importmap">', '<script src="vista-previa.js"></script>\n  <script type="importmap">', 1)
            return self.responder(200, html.encode(), 'text/html; charset=utf-8')
        if ruta == '/vista-previa.js':
            return self.responder(200, CONFIG.encode(), 'text/javascript')
        if ruta == '/js/github.js':
            return self.responder(200, (RAIZ / 'js/github.js').read_text().replace(f"'{API}'", f"'{LOCAL}'").encode(), 'text/javascript')
        if ruta.startswith(LOCAL):
            if ruta == f'{LOCAL}/repos/demo/datos':
                return self.responder(200, {})
            f = self.fichero()
            if not f or not f.is_file():
                return self.responder(404, {})
            b = f.read_bytes()
            if 'raw' in self.headers.get('Accept', ''):
                return self.responder(200, b, 'application/octet-stream')
            return self.responder(200, {'sha': sha(b), 'encoding': 'base64', 'content': base64.b64encode(b).decode()})
        if not ruta.lstrip('/').startswith(PUBLICO) or '..' in ruta:
            return self.responder(404, {})
        return super().do_GET()

    def escribir(self, borrar):
        f = self.fichero()
        cuerpo = json.loads(self.rfile.read(int(self.headers.get('Content-Length', 0))) or b'{}')
        if not f:
            return self.responder(404, {})
        with cerrojo:
            actual = sha(f.read_bytes()) if f.is_file() else None
            if cuerpo.get('sha') != actual:
                return self.responder(409, {})
            if borrar:
                f.unlink(missing_ok=True)
                return self.responder(200, {})
            b = base64.b64decode(cuerpo['content'])
            f.parent.mkdir(parents=True, exist_ok=True)
            f.write_bytes(b)
        return self.responder(200, {'content': {'sha': sha(b)}})

    def do_PUT(self):
        self.escribir(False)

    def do_DELETE(self):
        self.escribir(True)


print(f'Vista previa en http://localhost:{PUERTO}  (Ctrl+C para parar)')
ThreadingHTTPServer(('127.0.0.1', PUERTO), Servidor).serve_forever()
