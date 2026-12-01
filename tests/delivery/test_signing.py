import json,os,shutil,subprocess,sys,tempfile,unittest
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(ROOT/'scripts/delivery'))
from common import DeliveryError,run
from check_signing import check

class SigningCheckTests(unittest.TestCase):
 def test_real_cli_verifies_secret_without_printing_it(self):
  with tempfile.TemporaryDirectory() as td:
   root=Path(td);key=root/'private.pem';pub=root/'release-signing.pub'
   run(['openssl','genpkey','-algorithm','ED25519','-out',key]);run(['openssl','pkey','-in',key,'-pubout','-out',pub])
   for name in ['common.py','check_signing.py']:shutil.copyfile(ROOT/'scripts/delivery'/name,root/name)
   value=key.read_text();r=subprocess.run(['python3',root/'check_signing.py'],env={**os.environ,'LEDGER_RELEASE_KEY':value},capture_output=True,text=True)
   self.assertEqual(r.returncode,0,r.stderr);self.assertEqual(json.loads(r.stdout),{'status':'verified','key':'LEDGER_RELEASE_KEY','deployed':False})
   self.assertNotIn(value,r.stdout+r.stderr);self.assertNotIn('BEGIN PRIVATE KEY',r.stdout+r.stderr)
 def test_absent_or_wrong_secret_is_refused(self):
  with tempfile.TemporaryDirectory() as td:
   root=Path(td);key=root/'private.pem';other=root/'other.pem';pub=root/'public.pem'
   for p in [key,other]:run(['openssl','genpkey','-algorithm','ED25519','-out',p])
   run(['openssl','pkey','-in',key,'-pubout','-out',pub])
   for value in ['',other.read_text()]:
    with self.assertRaises(DeliveryError):check(value,pub)

class SigningModeTests(unittest.TestCase):
 def prepare(self,inputs,kind='workflow_dispatch',repo='Yang19960405/demo',ref='refs/heads/master'):
  with tempfile.TemporaryDirectory() as td:
   root=Path(td);event=root/'event.json';out=root/'output';event.write_text(json.dumps({'inputs':inputs}))
   env={**os.environ,'GITHUB_EVENT_PATH':str(event),'GITHUB_OUTPUT':str(out),'GITHUB_EVENT_NAME':kind,'GITHUB_REPOSITORY':repo,'GITHUB_REF':ref,'GITHUB_SHA':subprocess.check_output(['git','rev-parse','HEAD'],cwd=ROOT,text=True).strip()}
   r=subprocess.run(['python3',ROOT/'scripts/delivery/prepare-workflow.py'],env=env,capture_output=True,text=True)
   return r,dict(line.split('=',1) for line in out.read_text().splitlines()) if out.exists() else {}
 def test_signing_check_is_separate_from_release_and_ignores_input_sha(self):
  r,output=self.prepare({'checkSigning':'true','release':'false','sha':'b'*40,'requestId':'12345678-1234-1234-1234-123456789abc'})
  self.assertEqual(r.returncode,0,r.stderr);self.assertEqual(output['signing'],'true');self.assertEqual(output['release'],'false');self.assertEqual(output['sha'],subprocess.check_output(['git','rev-parse','HEAD'],cwd=ROOT,text=True).strip())
 def test_ambiguous_or_untrusted_signing_dispatch_is_refused(self):
  request={'checkSigning':'true','requestId':'12345678-1234-1234-1234-123456789abc'}
  for inputs,kwargs in [({**request,'release':'true'},{}),(request,{'repo':'untrusted/fork'}),(request,{'ref':'refs/heads/feature'})]:
   r,_=self.prepare(inputs,**kwargs);self.assertNotEqual(r.returncode,0)
 def test_pull_request_cannot_request_secret_check(self):
  r,output=self.prepare({'checkSigning':'true'},kind='pull_request',repo='untrusted/fork',ref='refs/pull/1/merge')
  self.assertEqual(r.returncode,0,r.stderr);self.assertEqual(output['signing'],'false');self.assertEqual(output['release'],'false')
