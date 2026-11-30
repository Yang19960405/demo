#!/usr/bin/env python3
"""Test-only transport: use the real MySQL 8.4 CLI inside the isolated Docker DB."""
import os,subprocess,sys,uuid
from pathlib import Path
container=os.environ['DELIVERY_TEST_MYSQL_CONTAINER'];tool=Path(sys.argv[0]).name
if tool not in ['mysql','mysqldump']:raise SystemExit(2)
config=next(a.split('=',1)[1] for a in sys.argv[1:] if a.startswith(('--defaults-extra-file=','--defaults-file=')))
path='/tmp/ledger-native-test-'+uuid.uuid4().hex+'.cnf'
result=subprocess.run(['docker','exec','-i',container,'sh','-c','umask 077; cat > "$1"','sh',path],input=Path(config).read_bytes(),stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
if result.returncode:raise SystemExit(1)
try:
 args=[a for a in sys.argv[1:] if not a.startswith(('--defaults-extra-file=','--defaults-file='))]
 p=subprocess.run(['docker','exec','-i',container,tool,'--defaults-file='+path,*args],stdin=sys.stdin,stdout=sys.stdout,stderr=sys.stderr)
 status=p.returncode
finally:subprocess.run(['docker','exec',container,'rm','-f',path],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
raise SystemExit(status)
