#!/usr/bin/env python3
"""Read-only health probe; emits sanitized JSON and a nonzero alert exit code."""
import argparse,json,ssl,socket,sys,urllib.request,urllib.parse,time
p=argparse.ArgumentParser();p.add_argument('--origin',required=True);a=p.parse_args();result={'ready':False,'certificateDays':None}
try:
 u=urllib.parse.urlsplit(a.origin)
 if u.scheme!='https' or u.username or u.password or u.query or u.fragment or u.path not in ['','/']:raise ValueError()
 with socket.create_connection((u.hostname,u.port or 443),timeout=5)as s:
  with ssl.create_default_context().wrap_socket(s,server_hostname=u.hostname)as tls:result['certificateDays']=int((ssl.cert_time_to_seconds(tls.getpeercert()['notAfter'])-time.time())//86400)
 with urllib.request.urlopen(a.origin.rstrip('/')+'/api/v1/health/ready',timeout=8)as r:result['ready']=r.status==200 and json.load(r)['data']['status']=='ready'
except Exception:pass
result['status']='ok' if result['ready'] and result['certificateDays'] is not None and result['certificateDays']>=14 else 'alert';print(json.dumps(result));sys.exit(0 if result['status']=='ok'else 1)
