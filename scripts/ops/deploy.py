#!/usr/bin/env python3
"""Single-instance deployment. No env/config/SQL content is printed."""
import argparse,hashlib,json,os,re,stat,subprocess,sys,time
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
def fail(message):raise RuntimeError(message)
def run(args,env=None,capture=False):
 p=subprocess.run(args,cwd=ROOT,env=env,stdout=subprocess.PIPE if capture else subprocess.DEVNULL,stderr=subprocess.PIPE)
 if p.returncode:fail('命令未成功，停止发布；错误输出已隐藏以保护配置')
 return p.stdout.decode().strip() if capture else ''
def up_service(base,service,env,recreate=False):
 # Migration exit status is checked separately. Inspect each application service
 # explicitly instead of conflating dependency completion with runtime readiness.
 run(base+['up','-d','--no-deps']+(['--force-recreate']if recreate else[])+[service],env)
 deadline=time.monotonic()+90
 while time.monotonic()<deadline:
  identity=run(base+['ps','-aq',service],env,capture=True)
  if identity:
   state=run(['docker','inspect','--format','{{.State.Status}}:{{if .State.Health}}{{.State.Health.Status}}{{end}}',identity],env,capture=True)
   if state=='running:healthy':return
   if state.startswith(('exited:','dead:')):fail(service+'启动失败')
  time.sleep(1)
 fail(service+'未通过独立健康检查')

def private(path):
 p=Path(path).absolute()
 if p.is_symlink() or not p.is_file() or p.stat().st_mode&0o077:fail('配置必须是仅本人可读的普通文件')
 return p

def main():
 a=argparse.ArgumentParser();a.add_argument('action',choices=['check','apply','rollback']);a.add_argument('--env',required=True);a.add_argument('--backup-record');a.add_argument('--previous-state');a.add_argument('--state',required=True);args=a.parse_args()
 config=private(args.env);state=Path(args.state).absolute();values={}
 for line in config.read_text().splitlines():
  if line.strip() and not line.lstrip().startswith('#'):
   k,sep,v=line.partition('=')
   if not sep or not re.fullmatch(r'[A-Z_]+',k.strip()) or any(c in v for c in ['\r','\x00','\"',"'"]):fail('部署配置请使用无引号的KEY=value格式')
   values[k.strip()]=v.strip()
 for key in ['API_IMAGE','MIGRATE_IMAGE','WEB_IMAGE']:
  if not re.fullmatch(r'(?:sha256:[a-f0-9]{64}|[a-zA-Z0-9./_:-]+@sha256:[a-f0-9]{64})',values.get(key,'')):fail('必须使用不可变镜像摘要')
 if not re.fullmatch(r'[a-zA-Z0-9.-]+',values.get('PUBLIC_HOST','')) or values.get('PUBLIC_ORIGIN')!='https://'+values['PUBLIC_HOST']:fail('需要明确的HTTPS生产域名')
 private(values.get('API_ENV_FILE',''))
 for key in ['mysql-password','mysql-root-password']:private(Path(values.get('SECRETS_DIR',''))/key)
 env={**os.environ,**values};base=['docker','compose','--env-file',str(config),'-f','deploy/docker/compose.production.yml']
 run(base+['config','--quiet'],env)
 if args.action!='rollback':run(['docker','run','--rm','--read-only','--tmpfs','/tmp','--env-file',values['API_ENV_FILE'],'--entrypoint','node',values['API_IMAGE'],'-e',"import('./dist/config.js').then(({loadConfig})=>loadConfig(process.env)).catch(()=>process.exit(1))"],env)
 if args.action=='check':print(json.dumps({'status':'configuration_valid','note':'不验证真实微信、DNS、证书或试点；未发布'} ,ensure_ascii=False));return
 if args.action=='rollback':
  saved=json.loads(private(state).read_text());previous=saved.get('previous',{})
  if not previous.get('API_IMAGE') or not previous.get('WEB_IMAGE'):fail('没有已记录的上一稳定镜像，停止自动回滚')
  rollback={**env,**previous};up_service(base,'api',rollback);up_service(base,'web',rollback,True)
  print(json.dumps({'status':'application_rolled_back','databaseReversed':False,'note':'未覆盖数据库；核对新旧版本兼容性与账目'},ensure_ascii=False));return
 if not args.backup_record:fail('发布前需要独立保存的本次备份JSON记录')
 backup=json.loads(private(args.backup_record).read_text())
 if backup.get('status')!='backed_up' or not re.fullmatch(r'[a-f0-9]{64}',backup.get('sha256','')) or time.time()-Path(args.backup_record).stat().st_mtime>86400:fail('需要24小时内的成功备份与摘要记录')
 if state.exists():fail('版本状态文件必须是新的文件；保留旧发布记录')
 archive=private(backup.get('archive',''));digest=hashlib.sha256()
 with archive.open('rb')as f:
  for part in iter(lambda:f.read(1024*1024),b''):digest.update(part)
 if digest.hexdigest()!=backup['sha256']:fail('实际备份归档与独立记录不一致，停止发布')
 previous={}
 for service,key in [('api','API_IMAGE'),('web','WEB_IMAGE')]:
  result=run(base+['ps','-q',service],env,capture=True)
  if result:previous[key]=run(['docker','inspect','--format','{{.Image}}',result],env,capture=True)
 if previous:
  if not args.previous_state:fail('更新已有服务需要上一成功发布记录，确保旧环境文件和镜像可恢复')
  prior=json.loads(private(args.previous_state).read_text())
  if prior.get('status')!='containers_ready' or any(run(['docker','image','inspect','--format','{{.Id}}',prior.get('candidate',{}).get(k,'')],env,capture=True)!=v for k,v in previous.items()):fail('上一记录与运行镜像不一致，停止发布')
  previous['API_ENV_FILE']=str(private(prior.get('apiEnvFile','')))
 state.parent.mkdir(parents=True,exist_ok=True,mode=0o700)
 with open(state,'x') as f:os.chmod(state,0o600);json.dump({'previous':previous,'candidate':{k:values[k]for k in ['API_IMAGE','MIGRATE_IMAGE','WEB_IMAGE']},'apiEnvFile':str(private(values['API_ENV_FILE'])),'backupSha256':backup['sha256'],'startedAt':time.time(),'status':'started'},f)
 run(base+['up','-d','--wait','--wait-timeout','120','mysql'],env)
 mysql_container=run(base+['ps','-q','mysql'],env,capture=True);project=env.get('COMPOSE_PROJECT_NAME','store-ledger')
 run(['docker','run','--rm','--user','0:0','--mount','type=volume,src='+project+'_private-files,dst=/data/private','--entrypoint','sh',values['API_IMAGE'],'-c','set -eu; chown 1000:1000 /data/private; chmod 700 /data/private'],env)
 run(['python3','scripts/ops/install-db-key.py','--mysql-container',mysql_container,'--volume',project+'_db-auth','--image',values['API_IMAGE']],env)
 run(base+['up','--no-deps','--force-recreate','--abort-on-container-exit','--exit-code-from','migrate','migrate'],env) # A failed migration exits here, before replacing application containers.
 try:up_service(base,'api',env);up_service(base,'web',env,True)
 except RuntimeError:
  if previous:
   fallback={**env,**previous};up_service(base,'api',fallback);up_service(base,'web',fallback,True)
  fail('候选服务未就绪；'+('已恢复上一镜像和配置并检查健康；'if previous else'没有上一稳定版本，已停止推广；')+'数据库未回滚，请核对账目')
 saved=json.loads(state.read_text());saved['status']='containers_ready';state.write_text(json.dumps(saved));print(json.dumps({'status':'containers_ready','databaseReversed':False,'note':'继续执行真实登录、票据与门店验账；不代表业务验收完成'},ensure_ascii=False))
if __name__=='__main__':
 try:main()
 except Exception as e:print(json.dumps({'status':'failed','message':str(e) if isinstance(e,RuntimeError)else'操作未完成，未输出私有配置'},ensure_ascii=False),file=sys.stderr);sys.exit(1)
