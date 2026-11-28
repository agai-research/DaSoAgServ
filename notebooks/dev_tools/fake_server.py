"""OpenAI-compatible fake model server backed by the MockClient (simulation of Kaggle runs)."""
import json, sys
from http.server import BaseHTTPRequestHandler, HTTPServer
sys.path.insert(0, sys.argv[1]); sys.path.insert(0, sys.argv[1] + "/experiments")
from llm_harness import MockClient
from baselines.llm import Prompt
M = MockClient()
class H(BaseHTTPRequestHandler):
    def log_message(self, *a): pass
    def _send(self, obj):
        b = json.dumps(obj).encode(); self.send_response(200); self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(b))); self.end_headers(); self.wfile.write(b)
    def do_GET(self):
        self._send({"models": [{"name": "qwen2.5:7b-instruct"}]})
    def do_POST(self):
        n = int(self.headers["Content-Length"]); req = json.loads(self.rfile.read(n))
        msgs = req["messages"]; system = msgs[0]["content"] if msgs[0]["role"] == "system" else ""
        rest = [m for m in msgs if m["role"] != "system"]
        out = M.complete(Prompt(system, rest, "x"))
        self._send({"choices": [{"message": {"content": out}}], "usage": {"prompt_tokens": sum(len(m["content"]) for m in msgs) // 4, "completion_tokens": len(out) // 4}})
HTTPServer(("127.0.0.1", 11434), H).serve_forever()
