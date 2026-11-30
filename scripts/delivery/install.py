#!/usr/bin/env python3
"""One-time onboarding, preserving existing PM2 app, nginx, data and secrets."""
import argparse,getpass,json,os,re,shutil,sys,tempfile,time
from pathlib import Path
from common import DeliveryError,PM2_OPTIONS,REPOSITORY,fail,private,run,write_json
from native_backup import core,environment,NativeMySQL

def nginx_guard(text):
 pattern=r'(location\s+(?:\^~\s+)?/(?:api/)?\s*\{)'
 matches=list(re.finditer(pattern,text))
 if len(matches)<2 or not re.search(r'location\s+(?:\^~\s+)?/api/\s*\{',text):fail('Nginx路由不符合已知结构，未自动覆盖配置')
 marker='# ledger-delivery-maintenance'
 if marker in text:return text
 return re.sub(pattern,lambda m:m[0]+'\n        '+marker+'\n        if (-f /run/store-ledger-maintenance) { return 503; }',text)

def recover_pending(base):
 pending=base/'install-pending.json'
 if not pending.exists():return
 journal=json.loads(private(pending).read_text())
 for timer in ['ledger-delivery.timer','ledger-delivery-backup.timer']:
  try:run(['systemctl','disable','--now',timer])
  except DeliveryError:pass
 nginx=Path(journal['nginx']);nginx.write_text((base/'nginx-before.conf').read_text());run(['nginx','-t']);run(['systemctl','reload','nginx'])
 web=Path(journal['web']);saved=Path(journal['savedWeb'])
 if not journal['wasSymlink'] and saved.exists():
  if web.is_symlink():web.unlink()
  if not web.exists():saved.rename(web)
 Path('/run/store-ledger-maintenance').unlink(missing_ok=True)
 for file in [base/'delivery.json',Path(journal['state'])/'state.json']:file.unlink(missing_ok=True)
 link=Path(journal['agentLink'])
 if link.is_symlink() and str(link.resolve())==journal['agentVersion']:link.unlink()
 pending.unlink()

def start_timers():
 run(['systemctl','daemon-reload']);run(['systemctl','enable','ledger-delivery.timer','ledger-delivery-backup.timer']);run(['systemctl','start','ledger-delivery.timer','ledger-delivery-backup.timer'])

def install(v):
 if os.geteuid()!=0:fail('请在服务器root控制台执行一次接入')
 base=Path(v.directory);base.mkdir(parents=True,exist_ok=True,mode=0o700)
 recover_pending(base)
 if (base/'delivery.json').exists():
  private(base/'delivery.json');start_timers();return {'status':'already_installed','config':str(base/'delivery.json')}
 env=private(v.env_file);nginx=Path(v.nginx_config);web=Path(v.web_root)
 if not nginx.is_file() or not web.is_dir():fail('首次接入需要现有Nginx配置和H5目录')
 if run(['node','-p','process.versions.node.split(".")[0]']).strip()!=b'24':fail('服务器需要Node24')
 run(['mysql','--version']);run(['mysqldump','--version']);run(['nginx','-t'])
 rows=json.loads(run(['pm2','jlist']));apps=[r for r in rows if r.get('name')=='ledger-api']
 if len(apps)!=1:fail('没有找到唯一的ledger-api进程')
 p=apps[0]['pm2_env'];baseline={'name':'ledger-api','script':p['pm_exec_path'],'cwd':p['pm_cwd'],'interpreter':p.get('exec_interpreter','node'),'args':p.get('args',[]),'node_args':p.get('node_args',[]),'env':p.get('env',{})}
 baseline.update({k:p[k] for k in PM2_OPTIONS if k in p})
 modules=[Path(p['pm_exec_path']).parent/'config.js',Path(p['pm_cwd'])/'apps/api/dist/config.js',env.parent/'apps/api/dist/config.js']
 config_module=next((m.resolve().as_uri() for m in modules if m.is_file()),None)
 if not config_module:fail('未能找到当前API配置模块，未接管服务')
 code="const {loadConfig}=await import("+json.dumps(config_module)+");const c=loadConfig(process.env);process.stdout.write(JSON.stringify({port:c.port,host:c.host,files:c.fileStorageRoot,database:c.databaseUrl}));"
 runtime_env={**os.environ,**{k:str(v) for k,v in baseline['env'].items() if isinstance(v,(str,int,float))}}
 meta=json.loads(run(['node','--env-file='+str(env),'--input-type=module','-e',code],cwd=p['pm_cwd'],env=runtime_env))
 if meta['database']!=environment(env):fail('PM2数据库配置与私有env文件不一致，未接管或备份其他账库')
 if meta['host'] not in ['127.0.0.1','localhost']:fail('API需要本机监听配置，未自动开放端口')
 files=Path(meta['files']).resolve()
 if v.files_root and Path(v.files_root).resolve()!=files:fail('票据路径与实际API配置不一致')
 db=NativeMySQL({'database_url':environment(env)})
 try:
  if db.sql('SELECT COUNT(*) FROM _prisma_migrations WHERE finished_at IS NULL AND rolled_back_at IS NULL;')!='0':fail('请先处理数据库失败迁移')
 finally:db.close()
 token_file=base/'github.token'
 token=private(v.token_file).read_text().strip() if v.token_file else getpass.getpass('一次接入：填写仅此仓库 Deployments:write 的GitHub令牌（不回显）：').strip()
 if not token:fail('缺少部署回执授权，未接管服务')
 token_file.write_text(token);token_file.chmod(0o600)
 from github import GitHub
 gh=GitHub(token_file)
 try:gh.latest()
 except DeliveryError as e:
  if '404' not in str(e):raise
 # Exercise actual narrow status-write permission before any production service changes.
 probe=gh.api('/repos/'+REPOSITORY+'/deployments',{'ref':'master','environment':'delivery-onboarding','auto_merge':False,'required_contexts':[],'transient_environment':True,'production_environment':False,'description':'Verify server callback authorization'})
 for phase in ['success','inactive']:
  gh.api('/repos/'+REPOSITORY+'/deployments/'+str(probe['id'])+'/statuses',{'state':phase,'environment':'delivery-onboarding','description':'callback-authorized','auto_inactive':False})
 public_key=Path(__file__).with_name('release-signing.pub');run(['openssl','pkey','-pubin','-in',public_key,'-noout'])
 agent_home=Path('/opt/store-ledger-delivery');installed=agent_home/'versions'/('bootstrap-'+str(time.time_ns()));installed.mkdir(parents=True,exist_ok=False,mode=0o755)
 agent_link=agent_home/'current'
 if agent_link.exists() or agent_link.is_symlink():fail('已有发布代理，未覆盖其入口')
 state=Path('/var/lib/store-ledger-deploy');state.mkdir(parents=True,exist_ok=True,mode=0o700)
 if (state/'state.json').exists():fail('已有部署状态，未覆盖未知现场')
 for source in Path(__file__).parent.glob('*.py'):shutil.copy2(source,installed/source.name)
 source_core=Path(__file__).parents[1]/'ops/backup.py'
 if source_core.exists():shutil.copy2(source_core,installed/'backup_core.py')
 elif not (installed/'backup_core.py').exists():fail('缺少备份工具')
 shutil.copyfile(public_key,base/'release-signing.pub')
 env_copy=base/'api.env';shutil.copyfile(env,env_copy);env_copy.chmod(0o600)
 key_dir=base/'backup-keys'
 if not key_dir.exists():core.keygen(key_dir)
 backup_dir=Path('/root/ledger-backups');backup_dir.mkdir(parents=True,exist_ok=True,mode=0o700)
 # Freeze writes with the existing consistent-backup locks, before changing nginx/PM2 paths.
 from native_backup import backup
 initial=backup({'database_url':environment(env),'files_root':str(files),'output':str(backup_dir/('onboard-'+str(time.time_ns())+'.slbackup')),'backup_certificate':str(key_dir/'certificate.pem')})
 write_json(base/'onboarding-backup.json',initial);write_json(base/'baseline-process.json',baseline)
 original_nginx=nginx.read_text();guarded=nginx_guard(original_nginx)
 nginx_backup=base/'nginx-before.conf';nginx_backup.write_text(original_nginx);nginx_backup.chmod(0o600)
 was_symlink=web.is_symlink();web_baseline=web.resolve() if was_symlink else web.with_name('ledger-h5-baseline-'+str(time.time_ns()))
 cfg={'repository':REPOSITORY,'agentHome':str(agent_home),'stateDir':str(state),'releasesDir':'/srv/store-ledger-releases','webRoot':str(web),'envFile':str(env_copy),'tokenFile':str(token_file),'signingPublicKey':str(base/'release-signing.pub'),'filesRoot':str(files),'backupDir':str(backup_dir),'backupCertificate':str(key_dir/'certificate.pem'),'maintenanceFile':'/run/store-ledger-maintenance','nginx':'nginx','edgeOrigin':'http://127.0.0.1:80','localOrigin':'http://127.0.0.1:'+str(meta['port']),'publicOrigin':v.origin,'processName':'ledger-api','port':meta['port']}
 runtime_path=':'.join(dict.fromkeys([str(Path(shutil.which(x)).parent) for x in ['node','pm2','mysql','mysqldump','nginx']]+['/usr/local/sbin','/usr/local/bin','/usr/sbin','/usr/bin','/sbin','/bin']))
 service='[Unit]\nDescription=Store ledger signed release pull\nAfter=network-online.target mysqld.service pm2-root.service\n[Service]\nType=oneshot\nUser=root\nUMask=0077\nEnvironment=PM2_HOME=/root/.pm2\nEnvironment="PATH='+runtime_path+'"\nExecStart=/usr/bin/python3 /opt/store-ledger-delivery/current/agent.py poll --config CONFIG\nTimeoutStartSec=15min\n'
 service=service.replace('CONFIG',str(base/'delivery.json'))
 units={'ledger-delivery.service':service,'ledger-delivery.timer':'[Unit]\nDescription=Check ledger approved releases\n[Timer]\nOnBootSec=2min\nOnUnitInactiveSec=5min\nRandomizedDelaySec=20s\n[Install]\nWantedBy=timers.target\n','ledger-delivery-backup.service':service.replace(' poll ',' backup '),'ledger-delivery-backup.timer':'[Unit]\nDescription=Daily ledger backup\n[Timer]\nOnCalendar=*-*-* 03:30:00 Asia/Shanghai\nPersistent=true\n[Install]\nWantedBy=timers.target\n'}
 journal={'nginx':str(nginx),'web':str(web),'savedWeb':str(web_baseline),'wasSymlink':was_symlink,'state':str(state),'agentLink':str(agent_link),'agentVersion':str(installed)}
 write_json(base/'install-pending.json',journal)
 try:
  agent_link.symlink_to(installed)
  Path(cfg['maintenanceFile']).write_text('接入中');Path(cfg['maintenanceFile']).chmod(0o644)
  nginx.write_text(guarded);run(['nginx','-t']);run(['systemctl','reload','nginx'])
  if not was_symlink:web.rename(web_baseline);web.symlink_to(web_baseline)
  write_json(state/'state.json',{'sequence':0,'baseline':{'process':baseline,'web':str(web_baseline),'agent':str(installed)},'failed':[],'pending':[]})
  write_json(base/'delivery.json',cfg)
  for name,text in units.items():(Path('/etc/systemd/system')/name).write_text(text)
  run(['systemctl','daemon-reload']);run(['systemctl','enable','ledger-delivery.timer','ledger-delivery-backup.timer'])
  Path(cfg['maintenanceFile']).unlink(missing_ok=True);(base/'install-pending.json').unlink()
 except Exception:recover_pending(base);raise
 # Configuration is committed before the timers can apply any release; reruns resume start safely.
 start_timers()
 return {'status':'installed','config':str(base/'delivery.json'),'note':'自动拉取已启用。备份私钥请独立安全保存；异地副本需已有存储授权，未自动配置。'}
if __name__=='__main__':
 a=argparse.ArgumentParser();a.add_argument('--directory',default='/etc/store-ledger');a.add_argument('--env-file',default='/srv/store-ledger/.env');a.add_argument('--nginx-config',default='/etc/nginx/conf.d/store-ledger.conf');a.add_argument('--web-root',default='/var/www/h5');a.add_argument('--files-root');a.add_argument('--origin',default='http://123.56.156.229');a.add_argument('--token-file');v=a.parse_args()
 try:print(json.dumps(install(v),ensure_ascii=False))
 except Exception as e:print(str(e) if isinstance(e,DeliveryError) else '接入未完成，保留现场；未输出私有配置',file=sys.stderr);sys.exit(1)
