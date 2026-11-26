#!/usr/bin/env python3
"""Offline operator tools. No SQL, credentials, private keys or file contents in output."""
import argparse,hashlib,json,os,re,selectors,shutil,stat,subprocess,sys,tarfile,tempfile,time,uuid
from pathlib import Path
from urllib.parse import urlsplit,unquote
class OpsError(Exception):
 def __init__(self,code,message):super().__init__(message);self.code=code

def fail(code,message):raise OpsError(code,message)
def run(args,**kwargs):
 p=subprocess.run(args,stdout=subprocess.PIPE,stderr=subprocess.PIPE,**kwargs)
 if p.returncode:fail('COMMAND_FAILED','操作未完成，未输出SQL、凭证或私有内容')
 return p.stdout

def private(path):
 p=Path(path)
 if p.is_symlink() or not p.is_file() or p.stat().st_mode&0o077:fail('PRIVATE_CONFIG','私有配置或私钥必须是仅本人可读的普通文件')
 return p

def load(path):
 try:return json.loads(private(path).read_text())
 except OpsError:raise
 except Exception:fail('CONFIG_INVALID','配置文件不是有效JSON')
def sha(path):
 h=hashlib.sha256()
 with open(path,'rb') as f:
  for b in iter(lambda:f.read(1024*1024),b''):h.update(b)
 return h.hexdigest()
def owned_root(path,empty=False):
 p=Path(path).absolute()
 if not Path(path).is_absolute() or p.is_symlink():fail('TARGET_INVALID','文件目录必须是明确的绝对路径，不能是符号链接')
 if p.exists() and (not p.is_dir() or empty and any(p.iterdir())):fail('TARGET_NOT_EMPTY','恢复文件目录必须不存在或为空')
 return p

def cnf(value):return '"'+value.replace('\\','\\\\').replace('"','\\"').replace('\n','\\n').replace('\r','\\r')+'"'
class MySQL:
 def __init__(self,cfg):
  self.container=cfg.get('mysql_container','');self.name='/tmp/.ledger-ops-'+uuid.uuid4().hex+'.cnf'
  if not re.fullmatch(r'[A-Za-z0-9][A-Za-z0-9_.-]{0,100}',self.container):fail('CONFIG_INVALID','需要明确的MySQL客户端容器名')
  try:u=urlsplit(cfg['database_url']);self.database=unquote(u.path[1:]);port=cfg.get('container_port',3306)
  except Exception:fail('CONFIG_INVALID','数据库配置无效')
  if u.scheme!='mysql' or not u.hostname or not u.username or not u.password or u.query or u.fragment or not re.fullmatch(r'[A-Za-z0-9_]{1,64}',self.database) or not isinstance(port,int) or not 0<port<65536:fail('CONFIG_INVALID','需要完整MySQL配置和安全数据库名')
  text='[client]\nhost='+cnf(u.hostname)+'\nport='+str(port)+'\nuser='+cnf(unquote(u.username))+'\npassword='+cnf(unquote(u.password))+'\ndefault-character-set=utf8mb4\n'
  run(['docker','exec','-i',self.container,'sh','-c','umask 077; cat > "$1"','sh',self.name],input=text.encode())
 def close(self):subprocess.run(['docker','exec',self.container,'rm','-f',self.name],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
 def cmd(self,tool='mysql'):return ['docker','exec','-i',self.container,tool,'--defaults-extra-file='+self.name]
 def sql(self,text):return run(self.cmd()+['--batch','--raw','--skip-column-names',self.database],input=text.encode()).decode().strip()
 def count(self):return int(self.sql('SELECT COUNT(*) FROM information_schema.tables WHERE table_schema=DATABASE();'))
 def freeze(self):
  self.lock=subprocess.Popen(self.cmd()+['--batch','--raw','--skip-column-names','--unbuffered',self.database],stdin=subprocess.PIPE,stdout=subprocess.PIPE,stderr=subprocess.DEVNULL)
  self.lock.stdin.write(b"SET SESSION TRANSACTION ISOLATION LEVEL REPEATABLE READ; START TRANSACTION; SELECT id FROM organizations ORDER BY id FOR UPDATE; SELECT 'LEDGER_BACKUP_LOCKED';\n");self.lock.stdin.flush()
  selection=selectors.DefaultSelector();selection.register(self.lock.stdout,selectors.EVENT_READ);deadline=time.monotonic()+30;data=b''
  while b'LEDGER_BACKUP_LOCKED\n' not in data:
   if time.monotonic()>deadline or self.lock.poll() is not None:fail('LOCK_TIMEOUT','未能冻结账目写入，请检查维护状态并重试')
   if selection.select(1):data+=os.read(self.lock.stdout.fileno(),65536)
  selection.close()
 def unfreeze(self):
  p=getattr(self,'lock',None)
  if p:
   try:p.stdin.write(b'COMMIT;\n');p.stdin.close();p.wait(timeout=10)
   except Exception:p.kill();p.wait()
 def dump(self,target):
  with open(target,'xb') as f:
   os.chmod(target,0o600);p=subprocess.run(self.cmd('mysqldump')+['--single-transaction','--skip-lock-tables','--routines','--triggers','--no-tablespaces','--set-gtid-purged=OFF','--hex-blob','--skip-comments',self.database],stdout=f,stderr=subprocess.PIPE)
   if p.returncode:fail('DUMP_FAILED','数据库备份未完成')
 def restore(self,path):
  with open(path,'rb') as f:
   p=subprocess.run(self.cmd()+[self.database],stdin=f,stdout=subprocess.DEVNULL,stderr=subprocess.PIPE)
   if p.returncode:fail('RESTORE_SQL_FAILED','新目标恢复未完成，已保留现场；不要启动服务，请使用新的空目标重试')

def keygen(directory):
 p=Path(directory).absolute()
 if p.exists():fail('TARGET_NOT_EMPTY','密钥目录必须是新的目录')
 p.mkdir(parents=True,mode=0o700)
 run(['openssl','req','-x509','-newkey','rsa:3072','-nodes','-keyout',str(p/'private-key.pem'),'-out',str(p/'certificate.pem'),'-days','3650','-subj','/CN=StoreLedger Backup'])
 os.chmod(p/'private-key.pem',0o600);os.chmod(p/'certificate.pem',0o644)
 return {'status':'created','privateKey':str(p/'private-key.pem'),'publicCertificate':str(p/'certificate.pem'),'note':'私钥移至独立安全位置；不进入源码、镜像或备份'}

def backup(cfg):
 root=owned_root(cfg['files_root']);output=Path(cfg['output']).absolute();cert=Path(cfg['backup_certificate']).absolute()
 if not root.is_dir() or output.exists() or output.suffix!='.slbackup' or root==output.parent or root in output.parents:fail('TARGET_INVALID','需要现有私有文件目录及新的.slbackup输出文件')
 output.parent.mkdir(parents=True,exist_ok=True,mode=0o700);db=MySQL(cfg);began=time.monotonic()
 try:
  with tempfile.TemporaryDirectory(prefix='ledger-backup-',dir=output.parent) as td:
   work=Path(td);tree=work/'backup';tree.mkdir(mode=0o700);has_tables=db.count()>0
   if has_tables:db.freeze()
   try:
    rows=db.sql("SELECT JSON_OBJECT('kind','receipt','key',object_key,'sha256',sha256,'bytes',bytes) FROM private_attachments UNION ALL SELECT JSON_OBJECT('kind','export','key',object_key,'sha256',sha256,'bytes',bytes) FROM export_tasks WHERE status='READY' AND expires_at>UTC_TIMESTAMP(3) AND object_key IS NOT NULL ORDER BY 1;") if has_tables else ''
    files=[]
    for line in rows.splitlines():
     r=json.loads(line);key=r['key'];kind=r['kind']
     pattern=r'[a-f0-9-]{36}' if kind=='receipt' else r'[a-f0-9-]{36}\.(xlsx|csv)'
     if not re.fullmatch(pattern,key):fail('OBJECT_INVALID','存在不安全的私有文件引用')
     source=root/key if kind=='receipt' else root/'exports'/key
     if source.is_symlink() or not source.is_file():fail('FILE_MISSING','原票据或有效导出文件缺失，备份未发布')
     relative='files/'+('receipts' if kind=='receipt' else 'exports')+'/'+key;dest=tree/relative;dest.parent.mkdir(parents=True,exist_ok=True,mode=0o700);shutil.copyfile(source,dest);os.chmod(dest,0o600)
     if dest.stat().st_size!=r['bytes'] or sha(dest)!=r['sha256']:fail('FILE_INTEGRITY','私有文件摘要与数据库不一致，备份未发布')
     files.append({'path':relative,'bytes':r['bytes'],'sha256':r['sha256']})
    db.dump(tree/'database.sql')
    manifest={'version':1,'source':{'database':db.database,'server':db.sql('SELECT @@server_uuid;')},'createdAt':db.sql("SELECT DATE_FORMAT(UTC_TIMESTAMP(3),'%Y-%m-%dT%H:%i:%s.%fZ');"),'database':{'bytes':(tree/'database.sql').stat().st_size,'sha256':sha(tree/'database.sql')},'files':files,'exportPolicy':'active-ready-only; original receipts complete; expired exports cannot download','encryption':'CMS AES-256-GCM / RSA-OAEP-SHA256'}
    (tree/'manifest.json').write_text(json.dumps(manifest,separators=(',',':')));os.chmod(tree/'manifest.json',0o600)
   finally:db.unfreeze()
   tar=work/'backup.tar.gz';run(['tar','-czf',str(tar),'-C',str(work),'backup'])
   encrypted=work/'archive.slbackup';run(['openssl','cms','-encrypt','-binary','-aes-256-gcm','-in',str(tar),'-out',str(encrypted),'-outform','DER','-recip',str(cert),'-keyopt','rsa_padding_mode:oaep','-keyopt','rsa_oaep_md:sha256']);os.chmod(encrypted,0o600)
   os.link(encrypted,output)
   result={'status':'backed_up','archive':str(output),'bytes':output.stat().st_size,'sha256':sha(output),'fileCount':len(files),'elapsedSeconds':round(time.monotonic()-began,3),'encrypted':True,'sourceUntouched':True}
   return result
 finally:db.unfreeze();db.close()

def restore(cfg):
 archive=Path(cfg['archive']).absolute();expected=cfg.get('expected_sha256','')
 if not re.fullmatch(r'[a-f0-9]{64}',expected) or sha(archive)!=expected:fail('ARCHIVE_INTEGRITY','备份摘要不符合独立记录，未写入任何目标')
 key=private(cfg['backup_private_key']);target=owned_root(cfg['files_root'],empty=True);db=MySQL(cfg);began=time.monotonic()
 try:
  if db.count()!=0:fail('TARGET_NOT_EMPTY','拒绝覆盖已有数据库，请创建新的空数据库')
  with tempfile.TemporaryDirectory(prefix='ledger-restore-') as td:
   work=Path(td);tar=work/'archive.tar.gz'
   try:run(['openssl','cms','-decrypt','-binary','-inform','DER','-in',str(archive),'-inkey',str(key),'-out',str(tar)])
   except OpsError:fail('DECRYPT_FAILED','密钥或备份认证校验失败，未写入任何目标')
   with tarfile.open(tar,'r:gz') as tf:
    members=tf.getmembers();names=[]
    for m in members:
     name=m.name.rstrip('/')
     if not(m.isdir() or m.isfile()) or not re.fullmatch(r'backup(?:/(?:manifest\.json|database\.sql|files(?:/(?:receipts|exports)(?:/[a-f0-9-]{36}(?:\.(?:xlsx|csv))?)?)?))?',name):fail('ARCHIVE_STRUCTURE','备份包结构不安全，未写入任何目标')
     if m.isfile():names.append(name)
    if len(names)!=len(set(names)):fail('ARCHIVE_STRUCTURE','备份包存在重复文件')
    tf.extractall(work,filter='data')
   tree=work/'backup';manifest=json.loads((tree/'manifest.json').read_text())
   if manifest.get('version')!=1:fail('ARCHIVE_STRUCTURE','不支持此备份版本')
   if manifest['source']['server']==db.sql('SELECT @@server_uuid;') and manifest['source']['database']==db.database:fail('TARGET_IS_SOURCE','拒绝恢复到备份来源数据库')
   expectedNames={'backup/database.sql','backup/manifest.json'}|{'backup/'+f['path'] for f in manifest['files']}
   if set(names)!=expectedNames:fail('ARCHIVE_STRUCTURE','备份文件清单不一致')
   for path,meta in [(tree/'database.sql',manifest['database'])]+[(tree/f['path'],f)for f in manifest['files']]:
    if path.is_symlink() or not path.is_file() or path.stat().st_size!=meta['bytes'] or sha(path)!=meta['sha256']:fail('FILE_INTEGRITY','备份内容摘要校验失败，未写入任何目标')
   # All authentication/integrity/path/empty-target checks finish before the first import.
   db.restore(tree/'database.sql')
   if db.count()>0:db.sql('UPDATE sessions SET revoked_at=UTC_TIMESTAMP(3) WHERE revoked_at IS NULL; DELETE FROM export_download_tickets;')
   target.mkdir(parents=True,exist_ok=True,mode=0o700)
   for f in manifest['files']:
    rel=f['path'];dest=target/Path(rel).name if '/receipts/' in rel else target/'exports'/Path(rel).name;dest.parent.mkdir(parents=True,exist_ok=True,mode=0o700);shutil.copyfile(tree/rel,dest);os.chmod(dest,0o600)
   return {'status':'restored','targetDatabase':db.database,'fileCount':len(manifest['files']),'tableCount':db.count(),'sessionsRevoked':True,'downloadTicketsInvalidated':True,'elapsedSeconds':round(time.monotonic()-began,3),'sourceUntouched':True}
 finally:db.close()

def main():
 parser=argparse.ArgumentParser();parser.add_argument('action',choices=['keygen','backup','restore']);parser.add_argument('--config');parser.add_argument('--directory');args=parser.parse_args();os.umask(0o077)
 try:result=keygen(args.directory)if args.action=='keygen'else(backup if args.action=='backup'else restore)(load(args.config));print(json.dumps(result,ensure_ascii=False))
 except OpsError as e:print(json.dumps({'status':'failed','code':e.code,'message':str(e)},ensure_ascii=False),file=sys.stderr);sys.exit(1)
 except Exception:print(json.dumps({'status':'failed','code':'OPERATION_FAILED','message':'操作失败，未输出私有内容；请检查配置与目标状态'},ensure_ascii=False),file=sys.stderr);sys.exit(1)
if __name__=='__main__':main()
