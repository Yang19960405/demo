"""Check a manually provisioned GitHub Secret without any deployment permissions."""
import os,secrets,sys,tempfile
from pathlib import Path
from common import DeliveryError,fail,run,sign

def check(key_value,public_key):
 if not key_value.strip():fail('LEDGER_RELEASE_KEY尚未配置')
 with tempfile.TemporaryDirectory(prefix='ledger-signing-check-') as td:
  root=Path(td);key=root/'key.pem';message=root/'message';signature=root/'signature'
  key.write_text(key_value);key.chmod(0o600);message.write_bytes(b'store-ledger-key-check:'+secrets.token_bytes(32))
  sign(message,key,signature)
  run(['openssl','pkeyutl','-verify','-pubin','-inkey',public_key,'-rawin','-in',message,'-sigfile',signature])
 return {'status':'verified','key':'LEDGER_RELEASE_KEY','deployed':False}

if __name__=='__main__':
 import json
 try:print(json.dumps(check(os.environ.get('LEDGER_RELEASE_KEY',''),Path(__file__).with_name('release-signing.pub'))))
 except Exception as e:
  print(str(e) if isinstance(e,DeliveryError) else '密钥校验未通过，未输出私钥或原始错误',file=sys.stderr);sys.exit(1)
