#!/usr/bin/env python3
import argparse,io,json,os,re,subprocess,sys,tarfile
from pathlib import Path
p=argparse.ArgumentParser();p.add_argument('--certificate',required=True);p.add_argument('--key',required=True);p.add_argument('--volume',required=True);p.add_argument('--image',required=True);a=p.parse_args()
try:
 cert=Path(a.certificate);key=Path(a.key)
 if key.is_symlink()or not key.is_file()or key.stat().st_mode&0o077:raise ValueError()
 if not re.fullmatch(r'[a-zA-Z0-9][a-zA-Z0-9_.-]+',a.volume)or not re.fullmatch(r'(?:sha256:[a-f0-9]{64}|[a-zA-Z0-9./_:-]+@sha256:[a-f0-9]{64})',a.image):raise ValueError()
 def public(args):
  r=subprocess.run(args,stdout=subprocess.PIPE,stderr=subprocess.PIPE,check=True);return r.stdout
 pubcert=public(['openssl','x509','-in',str(cert),'-pubkey','-noout']);pubkey=public(['openssl','pkey','-in',str(key),'-pubout']);assert pubcert==pubkey
 public(['openssl','x509','-in',str(cert),'-checkend','86400','-noout'])
 # Stream through stdin; keys never enter a layer, env, command argument or log.
 b=io.BytesIO()
 with tarfile.open(fileobj=b,mode='w')as t:
  for path,name,mode in [(cert,'certificate.pem',0o644),(key,'private-key.pem',0o600)]:
   data=path.read_bytes();info=tarfile.TarInfo(name);info.size=len(data);info.mode=mode;info.uid=info.gid=1000;t.addfile(info,io.BytesIO(data))
 r=subprocess.run(['docker','run','--rm','-i','--user','0:0','--mount','type=volume,src='+a.volume+',dst=/tls','--entrypoint','sh',a.image,'-c','set -eu; umask 077; tar -xf - -C /tls; chown 1000:1000 /tls /tls/certificate.pem /tls/private-key.pem; chmod 700 /tls; chmod 600 /tls/private-key.pem'],input=b.getvalue(),stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);assert r.returncode==0
 print(json.dumps({'status':'installed','volume':a.volume,'note':'reload/recreate web to activate; verify hostname and TLS externally'}))
except Exception:print('{"status":"failed","message":"TLS install failed; no key contents output"}',file=sys.stderr);sys.exit(1)
