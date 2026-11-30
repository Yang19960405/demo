import json,sys,tempfile,unittest
from pathlib import Path
from unittest.mock import patch
sys.path.insert(0,str(Path(__file__).resolve().parents[2]/'scripts/delivery'))
from common import write_json
from install import recover_pending
class InstallerRecoveryTests(unittest.TestCase):
 def test_interrupted_onboarding_restores_nginx_and_web_without_touching_data(self):
  with tempfile.TemporaryDirectory() as td:
   root=Path(td);base=root/'config';base.mkdir();state=root/'state';state.mkdir();nginx=root/'nginx.conf';nginx.write_text('modified');(base/'nginx-before.conf').write_text('original');(base/'nginx-before.conf').chmod(0o600)
   saved=root/'baseline-web';saved.mkdir();(saved/'index.html').write_text('original web');web=root/'web';web.symlink_to(saved);version=root/'agent-version';version.mkdir();entry=root/'agent-current';entry.symlink_to(version)
   sentinel=root/'business-record';sentinel.write_text('123.45 original');write_json(base/'delivery.json',{});write_json(state/'state.json',{})
   journal={'nginx':str(nginx),'web':str(web),'savedWeb':str(saved),'wasSymlink':False,'state':str(state),'agentLink':str(entry),'agentVersion':str(version)}
   write_json(base/'install-pending.json',journal)
   # Avoid touching even a hypothetical maintenance file in the test host /run.
   original_unlink=Path.unlink
   def safe_unlink(p,*a,**kw):
    if str(p)=='/run/store-ledger-maintenance':return
    return original_unlink(p,*a,**kw)
   with patch('install.run',return_value=b''),patch.object(Path,'unlink',safe_unlink):recover_pending(base)
   self.assertEqual(nginx.read_text(),'original');self.assertTrue(web.is_dir());self.assertFalse(web.is_symlink());self.assertEqual((web/'index.html').read_text(),'original web');self.assertEqual(sentinel.read_text(),'123.45 original');self.assertFalse((base/'delivery.json').exists());self.assertFalse(entry.is_symlink());self.assertFalse((base/'install-pending.json').exists())
