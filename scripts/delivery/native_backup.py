"""Native MySQL adapter for the existing authenticated, consistent backup format."""
import argparse,importlib.util,json,os,re,subprocess,sys,tempfile
from pathlib import Path
from urllib.parse import urlsplit,unquote
from common import run,private,fail
core_path=Path(__file__).with_name('backup_core.py')
if not core_path.exists():core_path=Path(__file__).parents[1]/'ops/backup.py'
spec=importlib.util.spec_from_file_location('ledger_backup_core',core_path);core=importlib.util.module_from_spec(spec);spec.loader.exec_module(core)
class NativeMySQL(core.MySQL):
 def __init__(self,cfg):
  u=urlsplit(cfg['database_url']);self.database=unquote(u.path[1:])
  if u.scheme!='mysql' or u.hostname not in ['localhost','127.0.0.1','::1'] or not u.username or not u.password or not re.fullmatch(r'[A-Za-z0-9_]{1,64}',self.database):fail('只允许本机MySQL和明确数据库名')
  self.work=tempfile.TemporaryDirectory(prefix='ledger-mysql-');self.name=str(Path(self.work.name)/'client.cnf')
  text='[client]\nhost='+core.cnf(u.hostname)+'\nport='+str(u.port or 3306)+'\nuser='+core.cnf(unquote(u.username))+'\npassword='+core.cnf(unquote(u.password))+'\ndefault-character-set=utf8mb4\n'
  Path(self.name).write_text(text);os.chmod(self.name,0o600)
  self.mysql=cfg.get('mysql','mysql');self.mysqldump=cfg.get('mysqldump','mysqldump')
 def cmd(self,tool='mysql'):return [self.mysql if tool=='mysql' else self.mysqldump,'--defaults-file='+self.name]
 def unfreeze(self):
  super().unfreeze()
  p=getattr(self,'lock',None)
  if p:
   for stream in [p.stdout,p.stderr]:
    if stream and not stream.closed:stream.close()
 def close(self):self.unfreeze();self.work.cleanup()
def backup(cfg):
 previous=core.MySQL;core.MySQL=NativeMySQL
 try:return core.backup(cfg)
 finally:core.MySQL=previous
def restore(cfg):
 previous=core.MySQL;core.MySQL=NativeMySQL
 try:return core.restore(cfg)
 finally:core.MySQL=previous

def environment(env_file):
 # Only the required DB URL is captured privately. Never print the result or raw child errors.
 child={k:v for k,v in os.environ.items() if not k.startswith(('DATABASE_','WECHAT_','AUTH_'))}
 code="const f=require('node:fs');let u=process.env.DATABASE_URL;if(process.env.DATABASE_URL_FILE)u=f.readFileSync(process.env.DATABASE_URL_FILE,'utf8').trim();if(!u)process.exit(1);process.stdout.write(new URL(u).toString());"
 return run(['node','--env-file='+str(private(env_file)),'-e',code],env=child).decode()

def main():
 parser=argparse.ArgumentParser(description='Native MySQL encrypted backup / empty-target restore')
 parser.add_argument('action',choices=['backup','restore']);parser.add_argument('--config',required=True)
 args=parser.parse_args()
 try:
  cfg=json.loads(private(args.config).read_text())
  if cfg.get('env_file'):cfg['database_url']=environment(cfg.pop('env_file'))
  result=(backup if args.action=='backup' else restore)(cfg)
  print(json.dumps(result,ensure_ascii=False))
 except Exception:
  print('备份/空目标恢复未完成；未输出配置或原始错误，请保留现场。',file=sys.stderr);return 1
 return 0
if __name__=='__main__':sys.exit(main())
