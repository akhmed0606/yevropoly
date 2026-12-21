from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
class Handler(SimpleHTTPRequestHandler):
    def translate_path(self,path):
        resolved=super().translate_path(path)
        p=Path(resolved)
        if not p.exists() and not p.suffix and p.with_suffix('.html').is_file():
            return str(p.with_suffix('.html'))
        return resolved
ThreadingHTTPServer(('127.0.0.1',8765),Handler).serve_forever()
