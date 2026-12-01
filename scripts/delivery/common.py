"""Versioned release protocol. Standard library + OpenSSL, no third-party runtime."""
import hashlib,json,os,re,subprocess,tarfile,tempfile
from pathlib import Path,PurePosixPath
REPOSITORY='Yang19960405/demo'
ENGINE='d1b3f377ca835d73fd50954a5e22128b9ebdd6b8'
PM2_OPTIONS=('max_memory_restart','restart_delay','exp_backoff_restart_delay','max_restarts','min_uptime','autorestart','kill_timeout','listen_timeout')
class DeliveryError(Exception): pass
def fail(message): raise DeliveryError(message)
def run(args,**kwargs):
 p=subprocess.run([str(x) for x in args],stdout=subprocess.PIPE,stderr=subprocess.PIPE,**kwargs)
 if p.returncode:fail('命令未完成：'+Path(str(args[0])).name+'（原始输出已隐藏）')
 return p.stdout

def sha(path):
 h=hashlib.sha256()
 with open(path,'rb') as f:
  for block in iter(lambda:f.read(1024*1024),b''):h.update(block)
 return h.hexdigest()
def write_json(path,value):
 path=Path(path);path.parent.mkdir(parents=True,exist_ok=True,mode=0o700)
 tmp=path.with_name(path.name+'.tmp')
 with open(tmp,'w',encoding='utf8') as f:os.chmod(tmp,0o600);json.dump(value,f,ensure_ascii=False,sort_keys=True);f.flush();os.fsync(f.fileno())
 os.replace(tmp,path)
def private(path):
 p=Path(path)
 if p.is_symlink() or not p.is_file() or p.stat().st_mode&0o077:fail('凭据文件必须是权限600的普通文件')
 return p

def manifest(path):
 p=Path(path)
 if p.stat().st_size>1024*1024:fail('版本清单过大')
 m=json.loads(p.read_text())
 if m.get('protocol')!=1 or m.get('repository')!=REPOSITORY or m.get('environment')!='production':fail('发布仓库/协议/环境不匹配')
 if not re.fullmatch(r'[a-f0-9]{40}',m.get('sha','')) or not re.fullmatch(r'ledger-[0-9]+-[a-f0-9]{12}',m.get('id','')):fail('版本标识无效')
 if not isinstance(m.get('sequence'),int) or m['sequence']<=0 or not isinstance(m.get('deploymentId'),int) or m['deploymentId']<=0:fail('发布序号或部署回执标识无效')
 if not re.fullmatch(r'[a-f0-9]{64}',m.get('archiveSha256','')) or not isinstance(m.get('archiveBytes'),int) or not 0<m['archiveBytes']<=1024**3:fail('成品摘要/大小无效')
 if m.get('archive')!='ledger.tar.gz' or m.get('platform',{}).get('arch')!='x64' or m['platform'].get('nodeMajor')!=24:fail('成品平台无效')
 if not isinstance(m.get('migrations'),dict) or any(not re.fullmatch(r'[0-9]{12}_[a-z0-9_]+',k) or not re.fullmatch(r'[a-f0-9]{64}',v) for k,v in m['migrations'].items()):fail('迁移清单无效')
 if m['id']!='ledger-'+str(m['sequence'])+'-'+m['sha'][:12]:fail('发布序号/SHA与标签不一致')
 if m.get('previousSha') is not None and not re.fullmatch(r'[a-f0-9]{40}',m['previousSha']):fail('前置版本无效')
 if m.get('rollbackPolicy')!='identical-migrations-only':fail('不支持未经验证的数据库回退策略')
 target=m.get('target','all')
 if target not in ['all','frontend','backend']:fail('发布组件无效')
 if 'target' in m:
  for key in ['versions','baseVersions']:
   values=m.get(key)
   if not isinstance(values,dict) or set(values)!={'frontend','backend'}:fail('组件版本清单无效')
   if any(not re.fullmatch('[a-f0-9]{40}',v or '') and not (key=='baseVersions' and target=='all' and v is None) for v in values.values()):fail('组件版本SHA无效')
  hashes=m.get('inputHashes')
  if not isinstance(hashes,dict) or set(hashes)!={'frontend','backend','delivery'} or any(not re.fullmatch('[a-f0-9]{64}',v or '') for v in hashes.values()):fail('组件输入摘要无效')
  changed=['frontend','backend'] if target=='all' else [target]
  if any(m['versions'][c]!=m['sha'] for c in changed):fail('组件版本与发布SHA不一致')
  if target!='all':
   other='backend' if target=='frontend' else 'frontend'
   if not m.get('previousSha') or m['versions'][other]!=m['baseVersions'][other]:fail('独立发布不得改写其他组件版本')
 return m

def verify(manifest_path,signature,key):
 run(['openssl','pkeyutl','-verify','-pubin','-inkey',key,'-rawin','-in',manifest_path,'-sigfile',signature])
 return manifest(manifest_path)
def sign(manifest_path,key,signature):
 run(['openssl','pkeyutl','-sign','-inkey',private(key),'-rawin','-in',manifest_path,'-out',signature])
def migrations(root):return {p.parent.name:sha(p) for p in sorted(Path(root).glob('*/migration.sql'))}
def safe_extract(archive,directory,max_bytes=3*1024**3,allowed_roots=None):
 dest=Path(directory);allowed_roots=set(allowed_roots or {'api','web','migration','database','delivery'})
 if dest.exists():fail('成品解包目录必须不存在')
 with tarfile.open(archive,'r:gz') as tf:
  members=tf.getmembers();seen=set();total=0
  for m in members:
   name=PurePosixPath(m.name)
   if name.is_absolute() or '..' in name.parts or not name.parts or name.parts[0] not in allowed_roots:fail('成品含不安全路径')
   normalized=str(name)
   if normalized in seen:fail('成品含重复路径')
   seen.add(normalized)
   if not (m.isdir() or m.isfile() or m.issym()):fail('成品含不允许的文件类型')
   total+=m.size
   if total>max_bytes:fail('成品解包大小超限')
   if m.issym():
    target=PurePosixPath(m.linkname)
    if target.is_absolute():fail('成品依赖链接指向包外')
    parts=list(name.parent.parts)
    for part in target.parts:
     if part=='..':
      if not parts:fail('成品依赖链接指向包外')
      parts.pop()
     elif part!='.':parts.append(part)
    if not parts:fail('不安全依赖链接')
  # No file can be extracted through another archive member's symlink.
  links={str(PurePosixPath(m.name)) for m in members if m.issym()}
  for m in members:
   if any(str(parent) in links for parent in PurePosixPath(m.name).parents):fail('成品通过符号链接写文件')
  dest.mkdir(parents=True,mode=0o755);dest.chmod(0o755)
  try:
   for m in members:
    p=dest/m.name
    if m.isdir():p.mkdir(parents=True,exist_ok=True,mode=0o755);p.chmod(0o755)
    elif m.isfile():
     p.parent.mkdir(parents=True,exist_ok=True,mode=0o755)
     with tf.extractfile(m) as src,open(p,'xb') as out:
      import shutil;shutil.copyfileobj(src,out)
     p.chmod(0o755 if m.mode&0o111 else 0o644)
   for m in members:
    if m.issym():
     p=dest/m.name;p.parent.mkdir(parents=True,exist_ok=True,mode=0o755);p.symlink_to(m.linkname)
   for m in members:
    p=dest/m.name
    if m.issym() and (not p.exists() or dest.resolve() not in p.resolve().parents):fail('成品依赖链接无效')
  except Exception:
   import shutil;shutil.rmtree(dest);raise
 return dest
