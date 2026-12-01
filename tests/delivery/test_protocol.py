import io,json,os,shutil,sys,tarfile,tempfile,unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[2]/'scripts/delivery'))
from common import DeliveryError,REPOSITORY,ENGINE,manifest,migrations,run,safe_extract,sha,sign,verify,write_json
from install import nginx_guard
from unittest.mock import patch
import agent

class Fixture:
 def __init__(self):
  self.temp=tempfile.TemporaryDirectory();self.root=Path(self.temp.name);self.state=self.root/'state';self.state.mkdir();self.source=self.root/'source';self.source.mkdir();self.files=self.root/'files';self.files.mkdir();self.events=[];self.posts=[];self.fail_health=False;self.fail_migration=False;self.fail_backup=False;self.fail_receipt=False
  self.key=self.root/'key';self.pub=self.root/'pub';run(['openssl','genpkey','-algorithm','ED25519','-out',self.key]);self.key.chmod(0o600);run(['openssl','pkey','-in',self.key,'-pubout','-out',self.pub])
  self.legacy=self.root/'legacy';self.legacy.mkdir();self.web=self.root/'web';self.web.symlink_to(self.legacy)
  self.cfg={'repository':REPOSITORY,'stateDir':str(self.state),'releasesDir':str(self.root/'releases'),'webRoot':str(self.web),'envFile':str(self.root/'env'),'tokenFile':str(self.root/'token'),'signingPublicKey':str(self.pub),'filesRoot':str(self.files),'backupDir':str(self.root/'backups'),'backupCertificate':str(self.root/'cert'),'maintenanceFile':str(self.root/'maintenance'),'localOrigin':'http://127.0.0.1:3000','publicOrigin':'http://example.test','processName':'ledger-api'}
  (self.root/'env').write_text('DATABASE_URL=mysql://fixture:secret@127.0.0.1/test');(self.root/'env').chmod(0o600)
  (self.root/'token').write_text('synthetic-not-used');(self.root/'token').chmod(0o600)
  self.baseline={'name':'ledger-api','script':'legacy.js'};self.current_schema={}
  write_json(self.state/'state.json',{'sequence':0,'baseline':{'process':self.baseline,'web':str(self.legacy)},'pending':[],'failed':[]})
  self.package()
  fixture=self
  class TestAgent(agent.Agent):
   def schema(self):return dict(fixture.current_schema)
   def pm2(self,*args):fixture.events.append(('pm2',args));return b''
   def start(self,spec):fixture.events.append(('start',spec))
   def health(self,commit=None,web_commit=None):
    fixture.events.append(('health',commit))
    if commit and fixture.fail_health:raise DeliveryError('synthetic health failure')
  self.client=TestAgent(self.cfg,self)
 def package(self,pending=False,sequence=1):
  tree=self.root/('tree'+str(sequence));tree.mkdir()
  for path,data in {'api/dist/main.js':'// synthetic','web/index.html':'synthetic','web/version.json':json.dumps({'sha':'a'*40}),'migration/schema-engine':'synthetic'}.items():
   p=tree/path;p.parent.mkdir(parents=True,exist_ok=True);p.write_text(data)
  if pending:
   p=tree/'database/migrations/202611300001_probe/migration.sql';p.parent.mkdir(parents=True);p.write_text('SELECT 1;')
  else:(tree/'database/migrations').mkdir(parents=True)
  self.m={'protocol':1,'repository':REPOSITORY,'environment':'production','sha':'a'*40,'id':'ledger-'+str(sequence)+'-'+'a'*12,'sequence':sequence,'deploymentId':1,'previousSha':None,'archive':'ledger.tar.gz','platform':{'arch':'x64','nodeMajor':24},'migrations':migrations(tree/'database/migrations'),'rollbackPolicy':'identical-migrations-only'}
  with tarfile.open(self.source/'ledger.tar.gz','w:gz') as tf:
   for p in tree.iterdir():tf.add(p,arcname=p.name)
  self.m.update(archiveBytes=(self.source/'ledger.tar.gz').stat().st_size,archiveSha256=sha(self.source/'ledger.tar.gz'));self.resign()
 def resign(self):write_json(self.source/'release.json',self.m);sign(self.source/'release.json',self.key,self.source/'release.sig')
 def latest(self):return {'tag_name':self.m['id'],'draft':False,'prerelease':False}
 def download(self,tag,name,target,limit):shutil.copyfile(self.source/name,target)
 def status(self,m,state,actual,step,origin):
  if self.fail_receipt:raise DeliveryError('synthetic offline')
  if state=='success' and getattr(self,'fail_success_once',False):self.fail_success_once=False;raise DeliveryError('synthetic receipt interruption')
  self.posts.append((state,actual,step))
 def command(self,args,**kwargs):
  self.events.append(('command',tuple(str(a) for a in args)))
  if args[-1]=='--version':return ENGINE.encode()
  if args[0]=='node' and args[1]=='-p':return b'24'
  if 'migrate' in args:
   if self.fail_migration:raise DeliveryError('synthetic partial DDL')
   self.current_schema=dict(self.m['migrations'])
  return b''
 def backup(self,cfg):
  self.events.append(('backup',None))
  if self.fail_backup:raise DeliveryError('synthetic backup failure')
  return {'status':'backed_up','sha256':'b'*64}
 def tick(self,**kwargs):
  with patch.object(agent,'run',side_effect=self.command),patch.object(agent,'environment',return_value='mysql://fixture:secret@127.0.0.1/test'),patch.object(agent,'backup',side_effect=self.backup):return self.client.tick(**kwargs)
 def close(self):self.temp.cleanup()
class ProtocolTests(unittest.TestCase):
 def fixture(self):f=Fixture();self.addCleanup(f.close);return f
 def test_signed_package_tamper_and_wrong_key_refused_before_any_server_change(self):
  f=self.fixture();(f.source/'release.json').write_text('{}')
  with self.assertRaises(DeliveryError):f.tick()
  self.assertEqual(f.events,[]);self.assertEqual(f.posts,[])
 def test_wrong_repository_and_previous_version_fail_closed(self):
  f=self.fixture();f.m['repository']='other/repo';f.resign()
  with self.assertRaises(DeliveryError):f.tick()
  f.m['repository']=REPOSITORY;f.m['previousSha']='b'*40;f.resign()
  with self.assertRaises(DeliveryError):f.tick()
  self.assertEqual(f.events,[])
 def test_archive_corruption_is_rejected_before_stopping_app(self):
  f=self.fixture();(f.source/'ledger.tar.gz').write_bytes(b'corrupted')
  with self.assertRaises(DeliveryError):f.tick()
  self.assertEqual(f.events,[])
 def test_download_check_can_be_repeated_then_applied(self):
  f=self.fixture();self.assertEqual(f.tick(download_only=True)['status'],'verified');self.assertEqual(f.tick(download_only=True)['status'],'verified')
  self.assertFalse(any(x[0]=='pm2' for x in f.events));self.assertEqual(f.tick()['status'],'deployed');self.assertEqual(f.tick()['status'],'unchanged')
 def test_success_persists_current_and_never_replays_migration(self):
  f=self.fixture();r=f.tick();self.assertEqual(r['status'],'deployed');self.assertFalse(Path(f.cfg['maintenanceFile']).exists());self.assertEqual(f.posts[-1],('success','a'*40,'healthy'))
  n=len(f.events);self.assertEqual(f.tick()['status'],'unchanged');self.assertEqual(len(f.events),n)
 def test_backup_failure_restores_exact_previous_app_without_migrating(self):
  f=self.fixture();f.fail_backup=True;self.assertEqual(f.tick()['status'],'failed_restored');self.assertEqual(f.posts[-1][2],'restored_backup');self.assertFalse(Path(f.cfg['maintenanceFile']).exists());self.assertEqual(f.tick()['status'],'blocked_failed_release')
  self.assertTrue(any(e[0]=='start' and e[1]==f.baseline for e in f.events))
 def test_partial_migration_keeps_maintenance_and_never_restores_old_code(self):
  f=self.fixture();f.package(pending=True,sequence=2);f.fail_migration=True
  self.assertEqual(f.tick()['status'],'failed_maintenance');self.assertTrue(Path(f.cfg['maintenanceFile']).exists());self.assertFalse(any(e[0]=='start' for e in f.events))
 def test_new_app_failure_with_identical_schema_restores_baseline(self):
  f=self.fixture();f.fail_health=True;self.assertEqual(f.tick()['status'],'failed_restored');self.assertEqual(f.posts[-1][2],'restored_health')
 def test_changed_applied_migration_stops_before_backup(self):
  f=self.fixture();f.current_schema={'202611300001_probe':'b'*64}
  with self.assertRaises(DeliveryError):f.tick()
  self.assertFalse(any(e[0]=='backup' for e in f.events))
  self.assertEqual(f.posts[-1],('failure',None,'preflight'))
 def test_unexpected_error_after_apply_handoff_never_deletes_running_release(self):
  f=self.fixture()
  def committed_then_interrupted(m,target,before,compatible):
   f.client.data['current']={'id':m['id'],'sha':m['sha'],'web':str(target/'web')}
   f.client.data['active']=None
   raise DeliveryError('synthetic interruption after durable commit')
  with patch.object(f.client,'apply',side_effect=committed_then_interrupted):
   with self.assertRaises(DeliveryError):f.tick()
  self.assertTrue((Path(f.cfg['releasesDir'])/f.m['id']/'api/dist/main.js').is_file())
  self.assertFalse(any(p[0]=='failure' for p in f.posts))
 def test_receipt_channel_required_before_stop(self):
  f=self.fixture();f.fail_receipt=True
  with self.assertRaises(DeliveryError):f.tick()
  self.assertFalse(any(e[0]=='pm2' for e in f.events))
 def test_signed_manifest_requires_rollback_policy(self):
  f=self.fixture();f.m['rollbackPolicy']='guess';f.resign()
  with self.assertRaises(DeliveryError):verify(f.source/'release.json',f.source/'release.sig',f.pub)
 def test_traversal_and_symlink_parent_archives_are_rejected(self):
  for names in [[('../escaped','x')],[('/escaped','x')]]:
   with tempfile.TemporaryDirectory() as td:
    p=Path(td)/'bad.tgz'
    with tarfile.open(p,'w:gz') as tf:
     for name,data in names:m=tarfile.TarInfo(name);m.size=len(data);tf.addfile(m,io.BytesIO(data.encode()))
    with self.assertRaises(DeliveryError):safe_extract(p,Path(td)/'out')
  with tempfile.TemporaryDirectory() as td:
   p=Path(td)/'bad.tgz'
   with tarfile.open(p,'w:gz') as tf:
    m=tarfile.TarInfo('api/link');m.type=tarfile.SYMTYPE;m.linkname='../web';tf.addfile(m);m=tarfile.TarInfo('api/link/overwrite');m.size=1;tf.addfile(m,io.BytesIO(b'x'))
   with self.assertRaises(DeliveryError):safe_extract(p,Path(td)/'out')
 def test_wrong_signing_key_is_rejected(self):
  f=self.fixture();other=self.fixture()
  with self.assertRaises(DeliveryError):verify(f.source/'release.json',f.source/'release.sig',other.pub)
 def test_success_receipt_retries_without_reapplying_or_rebacking_up(self):
  f=self.fixture();f.fail_success_once=True
  self.assertEqual(f.tick()['status'],'deployed_receipt_pending');count=len(f.events)
  self.assertEqual(f.tick()['status'],'unchanged');self.assertEqual(len(f.events),count);self.assertEqual(f.posts[-1],('success','a'*40,'healthy'))
 def test_crash_during_migration_retains_maintenance_and_does_not_restart_old_code(self):
  f=self.fixture();f.client.data['active']={'manifest':f.m,'phase':'migrating','compatible':False};f.client.save();Path(f.cfg['maintenanceFile']).write_text('maintenance')
  with self.assertRaises(DeliveryError):f.tick()
  self.assertTrue(Path(f.cfg['maintenanceFile']).exists());self.assertEqual(f.posts[-1][2],'interrupted_migration');self.assertFalse(any(e[0]=='start' for e in f.events))
 def test_crash_before_migration_restores_previous_app_and_does_not_retry_release(self):
  f=self.fixture();f.client.data['active']={'manifest':f.m,'phase':'backed_up','compatible':False};f.client.save();Path(f.cfg['maintenanceFile']).write_text('maintenance')
  self.assertEqual(f.tick()['status'],'blocked_failed_release');self.assertFalse(Path(f.cfg['maintenanceFile']).exists());self.assertEqual(f.posts[-1][2],'interrupted_restored')
 def test_committed_release_after_crash_reports_without_repeating_update(self):
  f=self.fixture();f.client.data.update(sequence=1,current={'sha':'a'*40,'process':f.baseline,'web':str(f.legacy)},active={'manifest':f.m,'phase':'committed','compatible':True},pending=[{'manifest':f.m,'state':'success','actual':'a'*40,'step':'healthy'}]);f.client.save();Path(f.cfg['maintenanceFile']).write_text('maintenance')
  self.assertEqual(f.tick()['status'],'unchanged');self.assertFalse(Path(f.cfg['maintenanceFile']).exists());self.assertFalse(any(e[0]=='backup' for e in f.events));self.assertEqual(f.posts[-1],('success','a'*40,'healthy'))
 def test_nginx_guard_preserves_existing_routes_and_is_idempotent(self):
  original='server { location / { try_files $uri /index.html; } location /api/ { proxy_pass http://127.0.0.1:3000; } location /.well-known/acme-challenge/ { root /var/www/acme; } }'
  guarded=nginx_guard(original);self.assertEqual(nginx_guard(guarded),guarded);self.assertEqual(guarded.count('# ledger-delivery-maintenance'),2);self.assertIn('location /.well-known/acme-challenge/ { root /var/www/acme; }',guarded)
  with self.assertRaises(DeliveryError):nginx_guard('server {}')
 def test_pruning_keeps_three_successful_versions_and_preserves_unknown_data(self):
  f=self.fixture();root=Path(f.cfg['releasesDir']);root.mkdir()
  ids=['ledger-'+str(n)+'-'+'a'*12 for n in range(1,6)]
  for item in ids:(root/item).mkdir()
  unknown=root/'manual-data';unknown.mkdir();(unknown/'receipt').write_text('preserve')
  f.client.data.update(history=ids,current={'id':ids[-1]},previous={'id':ids[-2]})
  f.client.prune_releases()
  self.assertEqual(sorted(p.name for p in root.iterdir()),sorted(ids[-3:]+['manual-data']))
  self.assertEqual((unknown/'receipt').read_text(),'preserve');self.assertTrue(f.legacy.exists())
 def test_process_spec_preserves_existing_memory_and_restart_guards(self):
  f=self.fixture();f.client.data['baseline']['process'].update(max_memory_restart=536870912,restart_delay=2500,node_args='--max-old-space-size=384 --env-file /old.env',env={'DATABASE_POOL_SIZE':'3'})
  spec=f.client.process_spec(f.root/'candidate')
  self.assertEqual(spec['max_memory_restart'],536870912);self.assertEqual(spec['restart_delay'],2500)
  self.assertIn('--max-old-space-size=384',spec['node_args']);self.assertNotIn('/old.env',spec['node_args']);self.assertIn('--env-file='+f.cfg['envFile'],spec['node_args'])
  self.assertEqual(spec['env']['DATABASE_POOL_SIZE'],'3')
