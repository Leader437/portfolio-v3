"""Local preview server for the portfolio: like `python -m http.server`, but it tells the
browser never to cache, so every refresh shows the files as they are on disk."""
import http.server, sys

class NoCache(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store, must-revalidate")
        super().end_headers()

port = int(sys.argv[1]) if len(sys.argv) > 1 else 5173

class Server(http.server.ThreadingHTTPServer):
    request_queue_size = 128   # the default of 5 refuses connections when a page asks for many files at once

Server(("127.0.0.1", port), NoCache).serve_forever()
