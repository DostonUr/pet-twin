"""Serves a site folder at http://127.0.0.1:PORT with its _headers file applied, like the real host."""
import fnmatch,http.server,os,sys
root,port=sys.argv[1],int(sys.argv[2]); rules=[]
for l in open(os.path.join(root,"_headers"),encoding="utf8"):
    if l.startswith("/"): rules.append((l.strip(),[]))
    elif l.strip(): rules[-1][1].append(l.strip().split(": ",1))
class H(http.server.SimpleHTTPRequestHandler):
    extensions_map={**http.server.SimpleHTTPRequestHandler.extensions_map,".mjs":"text/javascript",".js":"text/javascript",".wasm":"application/wasm"}
    def __init__(s,*a): super().__init__(*a,directory=root)
    def end_headers(s):
        for p,hs in rules:
            if fnmatch.fnmatch(s.path.split("?")[0],p):
                for k,v in hs: s.send_header(k,v)
        super().end_headers()
    def log_message(s,*a): pass
http.server.ThreadingHTTPServer(("127.0.0.1",port),H).serve_forever()
