#!/usr/bin/env python3
import os,json,secrets,subprocess,time,tempfile
from pathlib import Path
root=Path(__file__).resolve().parents[2];(root/'.cache').mkdir(exist_ok=True);name='ledger14-perf-'+secrets.token_hex(5)
with tempfile.TemporaryDirectory(prefix='iter14-perf-',dir=root/'.cache') as directory:
 envfile=Path(directory)/'mysql.env';envfile.write_text('MYSQL_ROOT_PASSWORD='+secrets.token_hex(24)+'\n');envfile.chmod(0o600)
 def run(args,capture=True):
  p=subprocess.run(args,stdout=subprocess.PIPE if capture else None,stderr=subprocess.PIPE if capture else None,text=True)
  if p.returncode:raise RuntimeError('isolated performance command failed (private output withheld)')
  return p.stdout.strip() if capture else ''
 try:
  run(['docker','run','-d','--name',name,'--memory','2g','-p','127.0.0.1::3306','--env-file',str(envfile),'--health-cmd','MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysql --protocol=TCP -h127.0.0.1 -uroot -Nse "SELECT 1"','--health-interval','2s','--health-retries','60','mysql:8.4@sha256:a81d043930e51745522bd5c430961cf8286f0a23f0a9a2a6e0108f7ea71b0902','--innodb-buffer-pool-size=1G','--max-connections=100'])
  for i in range(120):
   if run(['docker','inspect','--format','{{.State.Health.Status}}',name])=='healthy':break
   time.sleep(1)
  else:raise RuntimeError('isolated database not ready')
  port=run(['docker','port',name,'3306']).split(':')[-1];environment={**os.environ,'AUTH_TEST_MYSQL_CONTAINER':name,'MYSQL_PORT':port};print('Dedicated 1GiB buffer / 2GiB memory MySQL healthy',flush=True)
  p=subprocess.run(['node','scripts/test-auth-database.mjs','--release','--perf-only'],cwd=root,env=environment);print(json.dumps({'runnerExit':p.returncode}),flush=True)
  if p.returncode:raise SystemExit(p.returncode)
 finally:subprocess.run(['docker','rm','-f','-v',name],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
