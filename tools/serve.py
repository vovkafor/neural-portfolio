"""Loopback-only preview with an optional same-origin, fixed-model Ollama bridge."""
import json,urllib.request
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from pathlib import Path
BASE='http://127.0.0.1:11434/api/'
MODEL='qwen2.5:1.5b'
class Handler(SimpleHTTPRequestHandler):
 def __init__(self,*a,**kw):super().__init__(*a,directory=str(Path(__file__).resolve().parents[1]/'dist'),**kw)
 def end_headers(self):
  self.send_header('Cache-Control','no-store');super().end_headers()
 def do_GET(self):
  if self.path!='/api/model':return super().do_GET()
  try:
   with urllib.request.urlopen(BASE+'tags',timeout=1) as r:ok=any(m['name']==MODEL for m in json.load(r)['models'])
  except Exception:ok=False
  self.send_response(200);self.send_header('Content-Type','application/json');self.end_headers();self.wfile.write(json.dumps(dict(model=MODEL if ok else None)).encode())
 def do_POST(self):
  if self.path!='/api/answer' or self.headers.get('Host')!='127.0.0.1:4178' or self.headers.get('Origin')!='http://127.0.0.1:4178':return self.send_error(403)
  try:
   n=int(self.headers['Content-Length'])
   if not 0<n<12000:raise ValueError()
   msgs=json.loads(self.rfile.read(n))['messages']
   if [m['role'] for m in msgs]!=['system','user']:raise ValueError()
   data=json.dumps(dict(model=MODEL,messages=[dict(role=m['role'],content=str(m['content'])) for m in msgs],stream=True,format={'type':'object','properties':{'ids':{'type':'array','items':{'type':'integer','minimum':0,'maximum':6},'maxItems':3},'focus':{'type':'string','enum':['overview','metrics','stack']}},'required':['ids','focus']},options=dict(temperature=.05,num_predict=170))).encode()
   response=urllib.request.urlopen(BASE+'chat',data,timeout=90)
  except Exception:return self.send_error(503)
  with response:
   self.send_response(200);self.send_header('Content-Type','application/x-ndjson');self.end_headers()
   try:
    for line in response:self.wfile.write(line);self.wfile.flush()
   except (BrokenPipeError,ConnectionResetError):pass
ThreadingHTTPServer(('127.0.0.1',4178),Handler).serve_forever()
