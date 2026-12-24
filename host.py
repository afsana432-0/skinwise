"""Password-protected entry point for Render's HTTPS proxy."""
import base64
import hmac
import os
from app import Handler, ThreadingHTTPServer

class PrivateHandler(Handler):
    def parse_request(self):
        if not super().parse_request():
            return False
        if self.path == '/healthz' and self.command in ('GET','HEAD'):
            self.send_response(200)
            self.send_header('Content-Length','0')
            self.end_headers()
            return False
        supplied = self.headers.get('Authorization','').encode('latin1')
        if hmac.compare_digest(supplied,self.server.auth):
            return True
        self.send_response(401)
        self.send_header('WWW-Authenticate','Basic realm="Skinwise", charset="UTF-8"')
        self.send_header('Content-Length','0')
        self.end_headers()
        return False

    def end_headers(self):
        self.send_header('Cache-Control','private, no-store')
        self.send_header('X-Frame-Options','DENY')
        super().end_headers()

if __name__=='__main__':
    password=os.environ.get('SKINWISE_PASSWORD','')
    if len(password)<16:
        raise SystemExit('Set SKINWISE_PASSWORD to at least 16 characters in the Render environment.')
    with ThreadingHTTPServer(('0.0.0.0',int(os.environ.get('PORT','10000'))),PrivateHandler) as server:
        server.auth=b'Basic '+base64.b64encode(('skinwise:'+password).encode())
        server.serve_forever()
