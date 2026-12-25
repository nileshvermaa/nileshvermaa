"""Preview and render the city.
Setup, in this folder: npm i three, then put Archivo.ttf and ArchivoBlack.ttf (Google Fonts) here.
Open http://127.0.0.1:5193/src/?scene=city (or scene=hero, add &night). In the console, for each scene:
await draw(0, 24)  or  film(90, 24, 'city-day')   then: bash encode.sh frames"""
import http.server, os
HERE = os.path.dirname(os.path.abspath(__file__)); os.makedirs(os.path.join(HERE, 'frames'), exist_ok=True)
class H(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
    def __init__(self, *a): super().__init__(*a, directory=HERE)
    def translate_path(self, p): return super().translate_path(p.replace('/three/', '/node_modules/three/', 1) if p.startswith('/three/') else p)
    def do_POST(self):
        with open(os.path.join(HERE, 'frames', os.path.basename(self.path)), 'wb') as f: f.write(self.rfile.read(int(self.headers['Content-Length'])))
        self.send_response(200); self.end_headers()
    def log_message(self, *a): pass
if __name__ == '__main__': http.server.ThreadingHTTPServer(('127.0.0.1', 5193), H).serve_forever()
