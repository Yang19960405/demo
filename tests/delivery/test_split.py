import io,json,shutil,subprocess,sys,tarfile,tempfile,unittest
from pathlib import Path
from unittest.mock import patch
sys.path.insert(0,str(Path(__file__).resolve().parents[2]/'scripts/delivery'))
from common import DeliveryError,manifest,run,sha,write_json,safe_extract
from release_scope import fingerprints,select,document_only
from agent import link
from test_protocol import Fixture
import pack

class ScopeTests(unittest.TestCase):
 def setUp(self):
  self.temp=tempfile.TemporaryDirectory();self.addCleanup(self.temp.cleanup);self.root=Path(self.temp.name)
  for args in [['init','-q'],['config','user.email','fixture@example.invalid'],['config','user.name','Fixture']]:subprocess.run(['git',*args],cwd=self.root,check=True)
  self.write('apps/miniapp/src/page.tsx','old');self.write('apps/api/src/api.ts','old');self.write('packages/contracts/src/index.ts','old');self.write('scripts/delivery/agent.py','old');self.first=self.commit()
  self.base={'sha':self.first,'versions':{'frontend':self.first,'backend':self.first},'inputHashes':fingerprints(self.first,self.root),'split':True}
 def write(self,path,value):p=self.root/path;p.parent.mkdir(parents=True,exist_ok=True);p.write_text(value)
 def commit(self):
  subprocess.run(['git','add','.'],cwd=self.root,check=True);subprocess.run(['git','commit','-qm','fixture'],cwd=self.root,check=True)
  return subprocess.check_output(['git','rev-parse','HEAD'],cwd=self.root,text=True).strip()
 def test_ui_targets_only_frontend_and_backend_tests_do_not_ship(self):
  self.write('apps/miniapp/src/page.tsx','new');self.write('apps/api/test/sales-browser.integration.ts','new UI test');head=self.commit()
  self.assertEqual(select(head,self.base,root=self.root)['target'],'frontend')
  with self.assertRaises(DeliveryError):select(head,self.base,'backend',root=self.root)
 def test_server_targets_only_backend(self):
  self.write('apps/api/src/api.ts','new');head=self.commit();self.assertEqual(select(head,self.base,root=self.root)['target'],'backend')
  with self.assertRaises(DeliveryError):select(head,self.base,'frontend',root=self.root)
 def test_shared_contract_forces_coordinated_release(self):
  self.write('packages/contracts/src/index.ts','breaking');head=self.commit();self.assertEqual(select(head,self.base,root=self.root)['target'],'all')
  for target in ['frontend','backend']:
   with self.assertRaises(DeliveryError):select(head,self.base,target,root=self.root)
 def test_legacy_server_cannot_receive_component_by_silent_full_fallback(self):
  self.write('apps/miniapp/src/page.tsx','new');head=self.commit();self.base['split']=False
  with self.assertRaises(DeliveryError):select(head,self.base,'frontend',root=self.root)
  self.assertEqual(select(head,self.base,'all',root=self.root)['target'],'all')
 def test_doc_only_is_noop_and_runtime_paths_cannot_be_ignored(self):
  self.write('docs/result.json','{}');self.write('AGENTS.md','note');head=self.commit()
  self.assertEqual(select(head,self.base,root=self.root)['target'],'none')
  self.assertTrue(document_only(['docs/proof.json','AGENTS.md']));self.assertFalse(document_only(['docs/a.md','scripts/delivery/agent.py']))
 def test_frontend_archive_contains_only_public_web_and_needs_no_engine(self):
  self.write('apps/miniapp/dist-h5/index.html','<html>fixture</html>');self.write('.env','private-not-packed');out=self.root/'out'
  with patch.object(pack,'ROOT',self.root):candidate=pack.pack(out,self.first,target='frontend')
  with tarfile.open(out/'ledger.tar.gz') as tf:self.assertEqual({p.name.split('/')[0] for p in tf.getmembers()},{'web'});self.assertNotIn('.env',tf.getnames())
  self.assertLess(candidate['archiveBytes'],1024*1024)

class SplitAgentTests(unittest.TestCase):
 def ready(self):
  f=Fixture();self.addCleanup(f.close);self.assertEqual(f.tick()['status'],'deployed')
  f.client.data['current'].update(versions={'frontend':'a'*40,'backend':'a'*40},inputHashes={'frontend':'1'*64,'backend':'2'*64,'delivery':'3'*64},migrations={});f.client.save();f.events.clear();f.posts.clear();return f
 def package(self,f,target='frontend',character='b',sequence=2,extra=False):
  previous=f.client.data['current'];f.package(sequence=sequence)
  tree=f.root/('tree'+str(sequence));commit=character*40
  (tree/'web/version.json').write_text(json.dumps({'sha':commit}));(tree/'api/dist/release-version.json').write_text(json.dumps({'sha':commit}))
  roots=['web'] if target=='frontend' else ['api','database','migration']
  if extra:roots.append('api')
  with tarfile.open(f.source/'ledger.tar.gz','w:gz') as tf:
   for name in roots:tf.add(tree/name,arcname=name)
  hashes={**previous['inputHashes'],target:character*64};versions={**previous['versions'],target:commit}
  f.m.update(sha=commit,id='ledger-'+str(sequence)+'-'+commit[:12],previousSha=previous['sha'],target=target,versions=versions,baseVersions=previous['versions'],inputHashes=hashes,archiveBytes=(f.source/'ledger.tar.gz').stat().st_size,archiveSha256=sha(f.source/'ledger.tar.gz'));f.resign()
 def test_frontend_switch_never_stops_or_backs_up_or_migrates_backend(self):
  f=self.ready();old_process=dict(f.client.data['current']['process']);self.package(f)
  with patch.object(f.client,'schema',side_effect=AssertionError('frontend must not access MySQL')):self.assertEqual(f.tick()['status'],'deployed')
  self.assertFalse(any(x[0] in ['pm2','start','backup','command'] for x in f.events));self.assertFalse(Path(f.cfg['maintenanceFile']).exists())
  self.assertEqual(f.client.data['current']['process'],old_process);self.assertEqual(f.client.data['current']['versions'],{'frontend':'b'*40,'backend':'a'*40});self.assertEqual(json.loads((f.web/'version.json').read_text())['sha'],'b'*40)
 def test_frontend_failure_restores_only_web(self):
  f=self.ready();old=f.web.resolve();self.package(f);health=f.client.health
  def check(commit=None,web_commit=None):
   if web_commit=='b'*40:raise DeliveryError('new UI unhealthy')
   return health(commit,web_commit)
  with patch.object(f.client,'health',side_effect=check):self.assertEqual(f.tick()['status'],'failed_restored')
  self.assertEqual(f.web.resolve(),old);self.assertFalse(any(e[0] in ['start','pm2','backup','command'] for e in f.events));self.assertEqual(f.posts[-1][2],'restored_web')
 def test_backend_switch_keeps_exact_web_link_and_frontend_version(self):
  f=self.ready();old=f.web.resolve();inode=f.web.lstat().st_ino;self.package(f,'backend')
  self.assertEqual(f.tick()['status'],'deployed');self.assertEqual(f.web.resolve(),old);self.assertEqual(f.web.lstat().st_ino,inode)
  self.assertTrue(any(e[0]=='backup' for e in f.events));self.assertEqual(f.client.data['current']['versions'],{'frontend':'a'*40,'backend':'b'*40})
 def test_frontend_cannot_smuggle_api_or_change_backend_hash(self):
  f=self.ready();old=f.web.resolve();self.package(f,extra=True)
  with self.assertRaises(DeliveryError):f.tick()
  self.assertEqual(f.web.resolve(),old);self.assertEqual(f.events,[])
  self.package(f,sequence=3);f.m['inputHashes']['backend']='f'*64;f.resign()
  with self.assertRaises(DeliveryError):f.tick()
  self.assertEqual(f.events,[])
 def test_repeated_ui_updates_preserve_running_old_backend_directory(self):
  f=self.ready();api=Path(f.client.data['current']['process']['cwd'])/'dist/main.js'
  for sequence,character in enumerate('bcdef',2):self.package(f,character=character,sequence=sequence);self.assertEqual(f.tick()['status'],'deployed')
  self.assertTrue(api.is_file());self.assertFalse(any(e[0] in ['start','pm2','backup','command'] for e in f.events))
 def test_crash_during_web_switch_restores_without_backend_restart(self):
  f=self.ready();old=f.web.resolve();self.package(f);target=Path(f.cfg['releasesDir'])/f.m['id'];safe_extract(f.source/'ledger.tar.gz',target)
  f.client.data['active']={'manifest':f.m,'phase':'switching_web','compatible':True};f.client.save();link(f.web,target/'web')
  self.assertEqual(f.tick()['status'],'blocked_failed_release');self.assertEqual(f.web.resolve(),old);self.assertFalse(any(e[0] in ['start','pm2','backup','command'] for e in f.events))
 def test_success_receipt_retry_does_not_repeat_frontend_switch(self):
  f=self.ready();self.package(f);f.fail_success_once=True;self.assertEqual(f.tick()['status'],'deployed_receipt_pending');inode=f.web.lstat().st_ino
  self.assertEqual(f.tick()['status'],'unchanged');self.assertEqual(f.web.lstat().st_ino,inode);self.assertEqual(f.posts[-1],('success','b'*40,'healthy'))
 def test_known_signed_download_failure_is_reported_before_any_switch(self):
  f=self.ready();self.package(f);download=f.download
  def offline(tag,name,target,limit):
   if name=='ledger.tar.gz':raise DeliveryError('network unavailable')
   return download(tag,name,target,limit)
  with patch.object(f,'download',side_effect=offline):
   with self.assertRaises(DeliveryError):f.tick()
  self.assertEqual(f.posts[-1],('failure','a'*40,'download'));self.assertEqual(f.events,[])
 def test_readonly_check_does_not_publish_progress_or_touch_backend(self):
  f=self.ready();self.package(f);self.assertEqual(f.tick(download_only=True)['status'],'verified');self.assertEqual(f.posts,[]);self.assertFalse(any(e[0] in ['start','pm2','backup','command'] for e in f.events))
 def test_old_full_agent_state_adopts_signed_package_build_metadata(self):
  f=self.ready();current=f.client.data['current'];info=Path(current['process']['cwd']).parent/'delivery';info.mkdir();current['agent']=str(info)
  (Path(current['process']['cwd'])/'dist/release-version.json').write_text(json.dumps({'sha':'a'*40}))
  write_json(info/'build-info.json',{'sha':'a'*40,'target':'all','inputHashes':current.pop('inputHashes'),'migrations':current.pop('migrations')});current.pop('versions');f.client.save();self.package_legacy_front(f)
  self.assertEqual(f.tick()['status'],'deployed');self.assertEqual(f.client.data['current']['versions']['backend'],'a'*40)
 def package_legacy_front(self,f):
  # Build the signed next manifest, then restore an old-agent state. tick must adopt metadata under its own lock.
  old=json.loads(json.dumps(f.client.data));f.client.upgrade_metadata();self.package(f);f.client.data=old;f.client.save()
