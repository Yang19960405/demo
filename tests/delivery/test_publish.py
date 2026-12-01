import json,os,sys,unittest
from pathlib import Path
from unittest.mock import patch
sys.path.insert(0,str(Path(__file__).resolve().parents[2]/'scripts/delivery'))
import publish
from common import DeliveryError,run,verify,write_json
from test_protocol import Fixture

class PublishTests(unittest.TestCase):
 def test_queued_precedes_public_visibility_and_manifest_matches_deployment(self):
  f=Fixture();self.addCleanup(f.close);write_json(f.source/'candidate.json',f.m);events=[]
  def api(path,body=None):
   if path.endswith('/statuses'):
    events.append(body['state']);return {'id':1}
   if body is None:return []
   self.assertEqual(body['ref'],f.m['sha']);self.assertEqual(body['environment'],'production');return {'id':42}
  def command(args,**kwargs):
   if args[0]=='openssl':return run(args,**kwargs)
   self.assertEqual(args[:2],['gh','release']);events.append(args[2]);return b''
  with patch.object(publish,'api',side_effect=api),patch.object(publish,'run',side_effect=command),patch.object(publish,'__file__',str(f.root/'publish.py')),patch.dict(os.environ,{'GITHUB_RUN_NUMBER':'7','GITHUB_RUN_ID':'99'}):
   (f.root/'release-signing.pub').write_bytes(f.pub.read_bytes())
   result=publish.publish(f.source,f.key,f.m['sha'],'12345678-1234-1234-1234-123456789abc')
  self.assertEqual(events,['create','upload','queued','edit'])
  self.assertEqual(result['status'],'published_awaiting_server')
  signed=verify(f.source/'release.json',f.source/'release.sig',f.pub)
  self.assertEqual(signed['deploymentId'],42);self.assertEqual(signed['sequence'],7);self.assertEqual(signed['sha'],f.m['sha'])

 def test_key_mismatch_never_creates_deployment(self):
  f=Fixture();other=Fixture();self.addCleanup(f.close);self.addCleanup(other.close)
  (f.root/'release-signing.pub').write_bytes(f.pub.read_bytes())
  with patch.object(publish,'api') as remote,patch.object(publish,'__file__',str(f.root/'publish.py')):
   with self.assertRaises(DeliveryError):publish.publish(f.source,other.key,f.m['sha'],'12345678-1234-1234-1234-123456789abc')
   remote.assert_not_called()

 def test_frontend_publication_signs_both_versions_and_cannot_change_backend(self):
  f=Fixture();self.addCleanup(f.close);events=[];new='b'*40;old='a'*40
  hashes={'frontend':'1'*64,'backend':'2'*64,'delivery':'3'*64}
  previous={'sha':old,'payload':{'releaseId':'ledger-1-'+old[:12],'versions':{'frontend':old,'backend':old},'inputHashes':{**hashes,'frontend':'0'*64},'splitRelease':1}}
  f.m.update(sha=new,target='frontend',inputHashes=hashes);write_json(f.source/'candidate.json',f.m)
  def api(path,body=None):
   if body is None:return []
   if path.endswith('/statuses'):return {'id':1}
   events.append(body);return {'id':42}
  def command(args,**kwargs):return run(args,**kwargs) if args[0]=='openssl' else b''
  (f.root/'release-signing.pub').write_bytes(f.pub.read_bytes())
  with patch.object(publish,'api',side_effect=api),patch.object(publish,'run',side_effect=command),patch.object(publish,'__file__',str(f.root/'publish.py')),patch.object(publish,'previous_deployment',return_value=previous),patch.object(publish,'select',return_value={'target':'frontend','inputHashes':hashes}),patch.dict(os.environ,{'GITHUB_RUN_NUMBER':'7','GITHUB_RUN_ID':'99','DELIVERY_TARGET':'frontend'}):
   publish.publish(f.source,f.key,new,'12345678-1234-1234-1234-123456789abc')
  signed=verify(f.source/'release.json',f.source/'release.sig',f.pub)
  self.assertEqual(signed['versions'],{'frontend':new,'backend':old});self.assertEqual(signed['baseVersions'],{'frontend':old,'backend':old})
  self.assertEqual(events[0]['payload']['splitRelease'],1);self.assertEqual(events[0]['payload']['versions'],signed['versions'])
