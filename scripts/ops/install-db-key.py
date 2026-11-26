#!/usr/bin/env python3
"""Pin the public MySQL authentication key; never mount database data in the API."""
import argparse,hashlib,json,re,subprocess,sys
p=argparse.ArgumentParser();p.add_argument('--mysql-container',required=True);p.add_argument('--volume',required=True);p.add_argument('--image',required=True);a=p.parse_args()
try:
 if not re.fullmatch(r'[a-zA-Z0-9][a-zA-Z0-9_.-]{0,100}',a.mysql_container)or not re.fullmatch(r'[a-zA-Z0-9][a-zA-Z0-9_.-]+',a.volume)or not re.fullmatch(r'(?:sha256:[a-f0-9]{64}|[a-zA-Z0-9./_:-]+@sha256:[a-f0-9]{64})',a.image):raise ValueError()
 r=subprocess.run(['docker','exec',a.mysql_container,'cat','/var/lib/mysql/public_key.pem'],stdout=subprocess.PIPE,stderr=subprocess.PIPE,check=True);key=r.stdout
 if len(key)>16384 or b'PRIVATE' in key or not key.startswith(b'-----BEGIN PUBLIC KEY-----'):raise ValueError()
 subprocess.run(['openssl','pkey','-pubin','-noout'],input=key,stdout=subprocess.DEVNULL,stderr=subprocess.PIPE,check=True)
 subprocess.run(['docker','run','--rm','-i','--user','0:0','--mount','type=volume,src='+a.volume+',dst=/db-auth','--entrypoint','sh',a.image,'-c','set -eu; umask 077; cat > /db-auth/public-key.pem; chown 1000:1000 /db-auth /db-auth/public-key.pem; chmod 700 /db-auth; chmod 644 /db-auth/public-key.pem'],input=key,stdout=subprocess.DEVNULL,stderr=subprocess.PIPE,check=True)
 print(json.dumps({'status':'pinned','sha256':hashlib.sha256(key).hexdigest(),'note':'Only public authentication key; no private key or database volume exposed to API'}))
except Exception:print('{"status":"failed","message":"MySQL public key installation failed; private output withheld"}',file=sys.stderr);sys.exit(1)
