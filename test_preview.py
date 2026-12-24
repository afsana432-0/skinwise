"""Exercise the request handlers with the preview's terminal disconnected."""
import http.client
import json
from threading import Thread
import unittest
from unittest.mock import patch
from app import Handler, ThreadingHTTPServer


class DetachedPreviewTests(unittest.TestCase):
    def test_catalogue_and_screening_without_terminal(self):
        with ThreadingHTTPServer(('127.0.0.1',0),Handler) as server:
            worker = Thread(target=server.serve_forever,daemon=True)
            worker.start()
            try:
                with patch('sys.stderr') as terminal, patch('complaints.lookup',return_value=()), patch('international.live',return_value=(None,True,True)):
                    terminal.write.side_effect=BrokenPipeError()
                    client=http.client.HTTPConnection(*server.server_address, timeout=5)
                    client.request('GET','/extra.json')
                    r=client.getresponse()
                    self.assertEqual(r.status,200)
                    product=next(p for p in json.load(r) if p['id']=='m26022078')
                    client.request('POST','/screen',json.dumps([product]),{'Content-Type':'application/json'})
                    self.assertEqual(json.load(client.getresponse())[0]['status'],'show')
                    client.close()
            finally:
                server.shutdown()
                worker.join()
