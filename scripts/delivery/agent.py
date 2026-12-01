#!/usr/bin/env python3
"""Pull-only deployment agent for one existing PM2/MySQL host."""
import argparse,fcntl,json,os,platform,re,shlex,shutil,sys,tempfile,time,urllib.request
from pathlib import Path
from common import DeliveryError,ENGINE,PM2_OPTIONS,REPOSITORY,fail,manifest,migrations,private,run,safe_extract,sha,verify,write_json
from github import GitHub
from native_backup import NativeMySQL,backup,environment

def link(path,target):
 path=Path(path);tmp=path.with_name('.'+path.name+'.next')
 if tmp.is_symlink():tmp.unlink()
 if path.exists() and not path.is_symlink():fail('发布入口必须是已接管的符号链接')
 tmp.symlink_to(Path(target).resolve());os.replace(tmp,path)
class Agent:
 def __init__(self,cfg,github=None):
  self.cfg=cfg;self.state=Path(cfg['stateDir']);self.state.mkdir(parents=True,exist_ok=True,mode=0o700)
  self.path=self.state/'state.json';self.data=json.loads(self.path.read_text())
  self.gh=github or GitHub(cfg['tokenFile']);self.step='preflight'
 def save(self):write_json(self.path,self.data)
 def receipt(self,m,state,actual,step,strict=False):
  value={'manifest':m,'state':state,'actual':actual,'step':step}
  try:self.gh.status(m,state,actual,step,self.cfg['publicOrigin']);return True
  except Exception:
   if strict:fail('回执通道暂不可用，尚未停止生产服务')
   self.data.setdefault('pending',[]).append(value);self.save();return False
 def flush(self):
  pending=self.data.pop('pending',[])
  for item in pending:self.receipt(item['manifest'],item['state'],item['actual'],item['step'])
  self.save()
 def mysql(self):return NativeMySQL({'database_url':environment(self.cfg['envFile']),'mysql':self.cfg.get('mysql','mysql'),'mysqldump':self.cfg.get('mysqldump','mysqldump')})
 def schema(self):
  db=self.mysql()
  try:
   if db.sql("SELECT COUNT(*) FROM _prisma_migrations WHERE finished_at IS NULL AND rolled_back_at IS NULL;")!='0':fail('数据库存在未处理的失败迁移')
   rows=db.sql('SELECT migration_name,checksum FROM _prisma_migrations WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL ORDER BY migration_name;')
   pairs=[line.split('\t') for line in rows.splitlines()]
   if len(pairs)!=len({r[0] for r in pairs}):fail('数据库迁移历史重复')
   return dict(pairs)
  finally:db.close()
 def pm2(self,*args):return run([self.cfg.get('pm2','pm2'),*args])
 def start(self,spec):
  path=self.state/'active-process.json';write_json(path,{'apps':[spec]})
  # One named app only; preserve all unrelated PM2 processes.
  try:self.pm2('delete',self.cfg['processName'])
  except DeliveryError:pass
  self.pm2('start',str(path));self.pm2('save')
 def process_spec(self,target):
  baseline=self.data['baseline']['process'];args=baseline.get('node_args',[])
  if isinstance(args,str):args=shlex.split(args)
  flags=[];skip=False
  for arg in args:
   if skip:skip=False;continue
   if arg in ['--env-file','--env-file-if-exists']:skip=True;continue
   if arg.startswith(('--env-file=','--env-file-if-exists=')):continue
   flags.append(arg)
  return {**{k:baseline[k] for k in PM2_OPTIONS if k in baseline},'name':self.cfg['processName'],'script':str(target/'api/dist/main.js'),'cwd':str(target/'api'),'interpreter':'node','node_args':['--env-file='+self.cfg['envFile'],*flags],'env':{**baseline.get('env',{}),'NODE_ENV':'production','HOST':'127.0.0.1','PORT':str(self.cfg.get('port',3000))},'kill_timeout':baseline.get('kill_timeout',15000)}
 def health(self,commit=None,web_commit=None):
  deadline=time.monotonic()+self.cfg.get('healthSeconds',60)
  opener=urllib.request.build_opener(urllib.request.ProxyHandler({})) # loopback only
  while time.monotonic()<deadline:
   try:
    for endpoint,expected in [('live','ok'),('ready','ready')]:
     with opener.open(self.cfg['localOrigin']+'/api/v1/health/'+endpoint,timeout=4) as r:assert json.load(r)['data']['status']==expected
    if commit:
     with opener.open(self.cfg['localOrigin']+'/api/v1/health/version',timeout=4) as r:assert json.load(r)['data']['sha']==commit
     assert json.loads((Path(self.cfg['webRoot'])/'version.json').read_text())['sha']==(web_commit or commit)
    return
   except Exception:time.sleep(1)
  fail('应用/存储/数据库/版本未通过健康检查')
 def edge_health(self,commit,web_commit=None):
  if not self.cfg.get('edgeOrigin'):return
  from github import NoRedirect
  opener=urllib.request.build_opener(NoRedirect(),urllib.request.ProxyHandler({}))
  from urllib.parse import urlsplit
  for path,field in [('/version.json',False),('/api/v1/health/version',True)]:
   request=urllib.request.Request(self.cfg['edgeOrigin']+path,headers={'Host':urlsplit(self.cfg['publicOrigin']).netloc})
   with opener.open(request,timeout=5) as response:
    value=json.load(response);actual=value['data']['sha'] if field else value['sha']
    if actual!=(commit if field else web_commit or commit):fail('Nginx代理/静态资源版本未就绪')
 def versions(self,current=None):
  current=current if current is not None else self.data.get('current')
  return current.get('versions',{'frontend':current['sha'],'backend':current['sha']}) if current else None
 def current_health(self,edge=False):
  versions=self.versions()
  if versions:return (self.edge_health if edge else self.health)(versions['backend'],versions['frontend'])
  if not edge:self.health()
 def restore_app(self,target='all'):
  current=self.data.get('current');saved=current or self.data['baseline']
  if target!='backend':link(self.cfg['webRoot'],saved['web'])
  if target!='frontend':
   if self.cfg.get('agentHome'):link(Path(self.cfg['agentHome'])/'current',saved['agent'])
   self.start(saved['process'])
  self.current_health()
 def finish_restore(self,target='all'):
  self.restore_app(target)
  if target!='frontend':Path(self.cfg['maintenanceFile']).unlink(missing_ok=True)
  try:self.current_health(edge=True)
  except Exception:
   if target!='frontend':Path(self.cfg['maintenanceFile']).write_text('恢复检查未通过');os.chmod(self.cfg['maintenanceFile'],0o644)
   raise
 def upgrade_metadata(self):
  current=self.data.get('current')
  if not current or 'versions' in current or not current.get('agent'):return
  info=Path(current['agent'])/'build-info.json'
  if not info.is_file():return
  value=json.loads(info.read_text())
  if value.get('sha')!=current['sha'] or value.get('target')!='all':fail('代理升级与当前联合版本不匹配')
  if json.loads((Path(current['web'])/'version.json').read_text())['sha']!=current['sha']:fail('网页基线与代理升级版本不匹配')
  if json.loads((Path(current['process']['cwd'])/'dist/release-version.json').read_text())['sha']!=current['sha']:fail('后端基线与代理升级版本不匹配')
  current.update(versions={'frontend':current['sha'],'backend':current['sha']},inputHashes=value['inputHashes'],migrations=value['migrations']);self.save()
 def component_guard(self,m):
  if m.get('target','all')=='all':return
  current=self.data.get('current')
  if not current or not current.get('inputHashes') or m['baseVersions']!=self.versions():fail('独立发布缺少已验证的组件基线')
  other='backend' if m['target']=='frontend' else 'frontend'
  if m['inputHashes'][other]!=current['inputHashes'][other] or m['inputHashes']['delivery']!=current['inputHashes']['delivery']:fail('独立包与其他组件或代理不兼容')
  if m['target']=='frontend' and m['migrations']!=current['migrations']:fail('前端包不得携带数据库变化')
 def commit_release(self,m,current):
  self.data['previous']=self.data.get('current');self.data['current']=current;self.data['sequence']=m['sequence'];self.data['active']['phase']='committed'
  self.data.setdefault('pending',[]).append({'manifest':m,'state':'success','actual':m['sha'],'step':'healthy'});self.save()
  self.data['active']=None;self.data.setdefault('history',[]).append(m['id']);self.save();self.flush();self.prune_releases()
  return {'status':'deployed_receipt_pending' if any(p['manifest']['id']==m['id'] and p['state']=='success' for p in self.data.get('pending',[])) else 'deployed','sha':m['sha'],'id':m['id']}
 def apply_frontend(self,m,target):
  old=self.data['current'];self.data['active']={'manifest':m,'phase':'switching_web','compatible':True};self.save()
  try:
   link(self.cfg['webRoot'],target/'web')
   self.health(m['versions']['backend'],m['versions']['frontend']);self.edge_health(m['versions']['backend'],m['versions']['frontend'])
   current={**old,'id':m['id'],'sha':m['sha'],'web':str(target/'web'),'versions':m['versions'],'inputHashes':m['inputHashes'],'migrations':m['migrations']}
   return self.commit_release(m,current)
  except Exception:
   if (self.data.get('active') or {}).get('phase')=='committed' or (self.data.get('current') or {}).get('id')==m['id']:raise
   self.data['current']=old;restored=False
   try:self.finish_restore('frontend');restored=True
   except Exception:pass
   self.data['active']=None;self.data.setdefault('failed',[]).append(m['id']);self.save()
   self.receipt(m,'failure' if restored else 'error',old['sha'],'restored_web' if restored else 'web_restore_failed')
   return {'status':'failed_restored' if restored else 'failed_web','id':m['id']}
 def prune_releases(self):
  # Only successful, previously recorded releases are eligible; preserve baseline/data.
  history=self.data.get('history',[]);keep=set(history[-3:])
  keep.update(x['id'] for x in [self.data.get('current'),self.data.get('previous')] if x and 'id' in x)
  root=Path(self.cfg['releasesDir'])
  for saved in [self.data.get('current'),self.data.get('previous'),self.data.get('baseline')]:
   if not saved:continue
   for path in [saved.get('web'),saved.get('agent'),saved.get('process',{}).get('cwd')]:
    if not path:continue
    try:keep.add(Path(path).resolve().relative_to(root.resolve()).parts[0])
    except (ValueError,IndexError):pass
  for release_id in history:
   if release_id in keep or not re.fullmatch(r'ledger-[1-9][0-9]*-[a-f0-9]{12}',release_id):continue
   target=root/release_id
   if target.is_symlink():continue
   try:
    if target.is_dir():shutil.rmtree(target)
   except OSError:pass # Insufficient cleanup must not misreport a healthy deployment.
  self.data['history']=[x for x in history if x in keep];self.save()
 def recover_interrupted(self):
  active=self.data.get('active')
  if not active:return
  if active['manifest'].get('target')=='frontend':
   m=active['manifest']
   if active['phase']=='committed':
    try:self.current_health();self.current_health(edge=True);self.data['active']=None;self.save();return
    except Exception:
     self.data['current']=self.data['previous'];self.data['pending']=[p for p in self.data.get('pending',[]) if p['manifest']['id']!=m['id']]
   self.finish_restore('frontend');self.data['active']=None;self.data.setdefault('failed',[]).append(m['id']);self.save();self.receipt(m,'failure',self.data['current']['sha'],'interrupted_web');return
  if active['phase']=='committed':
   try:
    self.current_health();Path(self.cfg['maintenanceFile']).unlink(missing_ok=True);self.current_health(edge=True);self.data['active']=None;self.save();return
   except Exception:
    Path(self.cfg['maintenanceFile']).write_text('更新后检查未通过');os.chmod(self.cfg['maintenanceFile'],0o644)
    self.data['pending']=[p for p in self.data.get('pending',[]) if p['manifest']['id']!=active['manifest']['id']]
    self.data['active']=None;self.data.setdefault('failed',[]).append(active['manifest']['id']);self.save()
    self.receipt(active['manifest'],'error',self.data['current']['sha'],'committed_unhealthy');return
  # A crash during or after DDL is not proof that old code can read the new schema.
  if active['phase'] in ['stopped','backed_up'] or active.get('compatible') and active['phase'] in ['migrating','switching','checking']:
   self.finish_restore(active['manifest'].get('target','all'))
   state='failure';step='interrupted_restored'
  else:state='error';step='interrupted_migration'
  self.data.setdefault('failed',[]).append(active['manifest']['id']);self.data['active']=None;self.save()
  self.receipt(active['manifest'],state,(self.data.get('current') or {}).get('sha'),step)
 def tick(self,download_only=False):
  with open(self.state/'agent.lock','a') as lock:
   try:fcntl.flock(lock,fcntl.LOCK_EX|fcntl.LOCK_NB)
   except BlockingIOError:return {'status':'busy'}
   self.data=json.loads(self.path.read_text());self.upgrade_metadata();self.recover_interrupted();self.flush()
   if Path(self.cfg['maintenanceFile']).exists():fail('维护标志尚未解除，禁止自动继续发布')
   release=self.gh.latest()
   if release.get('draft') or release.get('prerelease'):return {'status':'ignored'}
   tag=release.get('tag_name','')
   with tempfile.TemporaryDirectory(prefix='download-',dir=self.state) as td:
    td=Path(td)
    self.gh.download(tag,'release.json',td/'release.json',1024*1024);self.gh.download(tag,'release.sig',td/'release.sig',1024)
    m=verify(td/'release.json',td/'release.sig',self.cfg['signingPublicKey'])
    if m['id']!=tag:fail('发布标签和签名清单不匹配')
    if m['id'] in self.data.get('failed',[]):return {'status':'blocked_failed_release','id':m['id']}
    if m['sequence']<=self.data.get('sequence',0):return {'status':'unchanged'}
    target=None;owned=False;preflight=True;stage='compatibility';checking=download_only or self.cfg.get('downloadOnly',False)
    try:
     if m.get('previousSha')!=(self.data.get('current') or {}).get('sha'):fail('服务器当前版本与发布前置版本不一致')
     self.component_guard(m)
     stage='download'
     if not checking:self.receipt(m,'in_progress',(self.data.get('current') or {}).get('sha'),stage,strict=True)
     self.gh.download(tag,'ledger.tar.gz',td/'ledger.tar.gz',m['archiveBytes'])
     stage='archive'
     if (td/'ledger.tar.gz').stat().st_size!=m['archiveBytes'] or sha(td/'ledger.tar.gz')!=m['archiveSha256']:fail('成品大小/摘要不一致')
     target=Path(self.cfg['releasesDir'])/m['id'];target.parent.mkdir(parents=True,exist_ok=True,mode=0o755);target.parent.chmod(0o755)
     if target.exists():fail('候选目录已存在，需核对上次发布现场')
     minimum=64*1024**2 if m.get('target')=='frontend' else 2*1024**3
     if shutil.disk_usage(target.parent).free<max(minimum,m['archiveBytes']*5):fail('可用磁盘不足，保留现有版本')
     roots={'frontend':{'web'},'backend':{'api','migration','database','delivery'},'all':{'api','web','migration','database','delivery'}}[m.get('target','all')]
     safe_extract(td/'ledger.tar.gz',target,allowed_roots=roots);owned=True;stage='preflight'
     if m.get('target')=='frontend':
      if not (target/'web/index.html').is_file() or json.loads((target/'web/version.json').read_text())['sha']!=m['sha']:fail('前端成品入口或版本无效')
      self.current_health()
      if checking:shutil.rmtree(target);return {'status':'verified','id':m['id']}
      self.receipt(m,'in_progress',self.data['current']['sha'],'preflight',strict=True);preflight=False;return self.apply_frontend(m,target)
     if migrations(target/'database/migrations')!=m['migrations']:fail('包内迁移与签名清单不一致')
     if ENGINE not in run([target/'migration/schema-engine','--version']).decode():fail('目标平台不能运行匹配引擎')
     if run(['node','-p','process.versions.node.split(".")[0]']).strip()!=b'24':fail('目标Node版本需要24')
     run(['node','--env-file='+self.cfg['envFile'],'--input-type=module','-e',"await import('./dist/app.js');const {loadConfig}=await import('./dist/config.js');loadConfig(process.env);"],cwd=target/'api')
     before=self.schema()
     if any(m['migrations'].get(k)!=v for k,v in before.items()):fail('候选改写或缺少已应用迁移')
     compatible=before==m['migrations']
     if checking:shutil.rmtree(target);return {'status':'verified','id':m['id']}
     self.receipt(m,'in_progress',(self.data.get('current') or {}).get('sha'),'preflight',strict=True)
     preflight=False;return self.apply(m,target,before,compatible)
    except Exception:
     if preflight:
      if owned:shutil.rmtree(target,ignore_errors=True)
      if not checking:self.receipt(m,'failure',(self.data.get('current') or {}).get('sha'),stage)
     raise
 def apply(self,m,target,before,compatible):
  current=self.data.get('current');old_sha=current['sha'] if current else None
  self.data['active']={'manifest':m,'phase':'stopped','compatible':compatible};self.save()
  Path(self.cfg['maintenanceFile']).write_text('更新中');os.chmod(self.cfg['maintenanceFile'],0o644)
  self.step='stop'
  try:
   self.pm2('stop',self.cfg['processName'])
   self.step='backup'
   result=backup({'database_url':environment(self.cfg['envFile']),'mysql':self.cfg.get('mysql','mysql'),'mysqldump':self.cfg.get('mysqldump','mysqldump'),'files_root':self.cfg['filesRoot'],'output':str(Path(self.cfg['backupDir'])/(m['id']+'.slbackup')),'backup_certificate':self.cfg['backupCertificate']})
   write_json(self.state/(m['id']+'-backup.json'),result)
   self.data['active']['phase']='backed_up';self.save()
   if not compatible:
    self.step='migration';self.data['active']['phase']='migrating';self.save()
    env={**os.environ,'DATABASE_URL':environment(self.cfg['envFile']),'PRISMA_SCHEMA_ENGINE_BINARY':str(target/'migration/schema-engine')}
    run(['node','node_modules/prisma/build/index.js','migrate','deploy','--config','prisma.config.ts'],cwd=target/'migration',env=env)
   if self.schema()!=m['migrations']:fail('数据库迁移结果不符合目标清单')
   self.step='switch';self.data['active']['phase']='switching';self.save()
   spec=self.process_spec(target)
   if m.get('target','all')!='backend':link(self.cfg['webRoot'],target/'web')
   self.start(spec)
   self.step='health';self.data['active']['phase']='checking';self.save();self.health(m['versions']['backend'],m['versions']['frontend']) if 'versions' in m else self.health(m['sha'])
   if self.cfg.get('nginx'):run([self.cfg['nginx'],'-t'])
   Path(self.cfg['maintenanceFile']).unlink(missing_ok=True)
   self.edge_health(m['versions']['backend'],m['versions']['frontend']) if 'versions' in m else self.edge_health(m['sha'])
   if self.cfg.get('agentHome'):link(Path(self.cfg['agentHome'])/'current',target/'delivery')
   saved={'id':m['id'],'sha':m['sha'],'web':current['web'] if m.get('target')=='backend' else str(target/'web'),'process':spec,**({'agent':str(target/'delivery')} if self.cfg.get('agentHome') else {}),**({k:m[k] for k in ['versions','inputHashes','migrations']} if 'versions' in m else {})}
   return self.commit_release(m,saved)
  except Exception:
   if (self.data.get('current') or {}).get('id')==m['id']:raise
   Path(self.cfg['maintenanceFile']).write_text('更新需恢复');os.chmod(self.cfg['maintenanceFile'],0o644)
   phase=self.data['active']['phase'] if self.data.get('active') else 'unknown'
   restored=False
   if phase in ['stopped','backed_up'] or compatible:
    try:self.finish_restore(m.get('target','all'));restored=True
    except Exception:pass
   self.data.setdefault('failed',[]).append(m['id']);self.data['active']=None;self.save()
   self.receipt(m,'failure' if restored else 'error',old_sha,'restored_'+self.step if restored else 'maintenance_'+self.step)
   return {'status':'failed_restored' if restored else 'failed_maintenance','step':self.step,'id':m['id']}

def load_config(path):
 cfg=json.loads(private(path).read_text())
 for name in ['stateDir','releasesDir','webRoot','envFile','tokenFile','signingPublicKey','filesRoot','backupDir','backupCertificate','maintenanceFile']:
  if not Path(cfg[name]).is_absolute():fail('配置路径必须为绝对路径')
 from urllib.parse import urlsplit
 origin=urlsplit(cfg['localOrigin'])
 if origin.scheme!='http' or origin.hostname not in ['127.0.0.1','localhost','::1'] or origin.path:fail('健康检查只允许本机HTTP地址')
 if cfg.get('edgeOrigin'):
  edge=urlsplit(cfg['edgeOrigin'])
  if edge.scheme!='http' or edge.hostname not in ['127.0.0.1','localhost','::1'] or edge.path:fail('边缘检查只允许本机HTTP地址')
 if cfg.get('repository')!=REPOSITORY or cfg.get('processName')!='ledger-api':fail('发布目标不匹配')
 return cfg
if __name__=='__main__':
 a=argparse.ArgumentParser();a.add_argument('action',choices=['poll','check','status','backup']);a.add_argument('--config',default='/etc/store-ledger/delivery.json');v=a.parse_args()
 try:
  cfg=load_config(v.config)
  if v.action=='status':
   d=json.loads((Path(cfg['stateDir'])/'state.json').read_text());print(json.dumps({k:d.get(k) for k in ['sequence','failed','active']},ensure_ascii=False));sys.exit(0)
  agent=Agent(cfg)
  if v.action=='backup':
   with open(Path(cfg['stateDir'])/'agent.lock','a') as backup_lock:
    fcntl.flock(backup_lock,fcntl.LOCK_EX)
    result=backup({'database_url':environment(cfg['envFile']),'files_root':cfg['filesRoot'],'output':str(Path(cfg['backupDir'])/('daily-'+str(time.time_ns())+'.slbackup')),'backup_certificate':cfg['backupCertificate']})
   print(json.dumps(result));sys.exit(0)
  result=agent.tick(download_only=v.action=='check');print(json.dumps(result,ensure_ascii=False));sys.exit(1 if result['status'].startswith('failed') else 0)
 except Exception as e:print(json.dumps({'status':'blocked','message':str(e) if isinstance(e,DeliveryError) else '操作未完成；未输出私有配置或原始错误'},ensure_ascii=False),file=sys.stderr);sys.exit(1)
