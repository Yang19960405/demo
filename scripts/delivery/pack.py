#!/usr/bin/env python3
"""Package already built code; never includes workspace .env or private files."""
import argparse,json,os,platform,shutil,subprocess,sys,tarfile,tempfile
from pathlib import Path
from common import ENGINE,migrations,run,sha,write_json,fail,DeliveryError
ROOT=Path(__file__).resolve().parents[2]
def pack(output,commit,engine=None,target='all'):
 from release_scope import fingerprints
 import re
 if not re.fullmatch('[a-f0-9]{40}',commit):fail('需要完整提交SHA')
 if target not in ['frontend','backend','all']:fail('打包组件无效')
 hashes=fingerprints(commit,ROOT)
 if target=='frontend':
  output=Path(output).resolve();output.mkdir(parents=True,exist_ok=True)
  with tempfile.TemporaryDirectory(prefix='ledger-web-pack-') as td:
   tree=Path(td);shutil.copytree(ROOT/'apps/miniapp/dist-h5',tree/'web')
   if not (tree/'web/index.html').is_file():fail('缺少生产H5入口')
   write_json(tree/'web/version.json',{'sha':commit});(tree/'web/version.json').chmod(0o644)
   with tarfile.open(output/'ledger.tar.gz','w:gz') as archive:archive.add(tree/'web',arcname='web')
  candidate={'protocol':1,'repository':'Yang19960405/demo','environment':'production','sha':commit,'target':target,'inputHashes':hashes,'archive':'ledger.tar.gz','archiveSha256':sha(output/'ledger.tar.gz'),'archiveBytes':(output/'ledger.tar.gz').stat().st_size,'platform':{'arch':'x64','nodeMajor':24},'migrations':migrations(ROOT/'database/migrations'),'rollbackPolicy':'identical-migrations-only'}
  write_json(output/'candidate.json',candidate);return candidate
 if not engine:fail('后端打包需要匹配Prisma引擎')
 engine=Path(engine).resolve()
 if target=='all' and not (ROOT/'apps/miniapp/dist-h5/index.html').is_file():fail('缺少生产H5入口，请先完成生产构建；不从开发服务器打包')
 if ENGINE not in run([engine,'--version']).decode():fail('Prisma引擎版本不匹配')
 output=Path(output).resolve();output.mkdir(parents=True,exist_ok=True)
 with tempfile.TemporaryDirectory(prefix='ledger-pack-') as td:
  tree=Path(td)/'tree';tree.mkdir()
  for name,prod in [('api',True),('migration',False)]:
   args=['pnpm','--filter','@store-ledger/api','deploy','--legacy']+(['--prod'] if prod else[])+[str(tree/name)]
   run(args,cwd=ROOT)
  if target=='all':shutil.copytree(ROOT/'apps/miniapp/dist-h5',tree/'web')
  shutil.copytree(ROOT/'database',tree/'database')
  shutil.copytree(ROOT/'scripts/delivery',tree/'delivery',ignore=shutil.ignore_patterns('__pycache__','*.pyc'))
  shutil.copyfile(ROOT/'scripts/ops/backup.py',tree/'delivery/backup_core.py')
  shutil.copyfile(engine,tree/'migration/schema-engine');(tree/'migration/schema-engine').chmod(0o755)
  if shutil.which('strip'):run(['strip','--strip-unneeded',tree/'migration/schema-engine'])
  if ENGINE not in run([tree/'migration/schema-engine','--version']).decode():fail('精简后的引擎版本不匹配')
  (tree/'migration/prisma.config.ts').write_text("import {defineConfig} from 'prisma/config';export default defineConfig({schema:'../database/schema/schema.prisma',migrations:{path:'../database/migrations'},datasource:{url:process.env.DATABASE_URL}});\n")
  write_json(tree/'delivery/build-info.json',{'sha':commit,'target':target,'inputHashes':hashes,'migrations':migrations(ROOT/'database/migrations')})
  version={'sha':commit}
  for p in [tree/'api/dist/release-version.json']+([tree/'web/version.json'] if target=='all' else []):write_json(p,version);p.chmod(0o644)
  for folder,dirs,files in os.walk(tree,followlinks=False):
   for name in dirs+files:
    p=Path(folder)/name
    if not p.is_symlink():continue
    resolved=p.resolve()
    if resolved==(ROOT/'apps/api').resolve():
     resolved=tree/p.relative_to(tree).parts[0];p.unlink();p.symlink_to(os.path.relpath(resolved,p.parent))
    if tree.resolve() not in resolved.parents:fail('成品依赖仍指向包外：'+str(p.relative_to(tree))+' -> '+str(p.readlink()))
    if p.readlink().is_absolute():p.unlink();p.symlink_to(os.path.relpath(resolved,p.parent))
  closure=subprocess.run(['node',str(ROOT/'scripts/delivery/production-closure.mjs'),str(tree/'api')],stdout=subprocess.PIPE,stderr=subprocess.PIPE)
  if closure.returncode:
   diagnostic=ROOT/'.cache/delivery/closure-error.txt';diagnostic.parent.mkdir(parents=True,exist_ok=True);diagnostic.write_bytes(closure.stderr);diagnostic.chmod(0o600);fail('生产依赖闭包检查失败；本机模块诊断已保留')
  wanted={Path(p) for p in json.loads(closure.stdout)}
  store=tree/'api/node_modules/.pnpm'
  for dependency in list(store.glob('*/node_modules/*'))+list(store.glob('*/node_modules/@*/*')):
   if dependency.is_symlink() or not dependency.is_dir() or dependency.name.startswith('@'):continue
   if dependency.resolve() not in wanted:shutil.rmtree(dependency)
  # Remove links to optional development peers that were deliberately pruned.
  for folder,dirs,files in os.walk(tree/'api/node_modules',followlinks=False):
   for name in dirs+files:
    p=Path(folder)/name
    if p.is_symlink() and not p.exists():p.unlink()
  shutil.rmtree(tree/'api/node_modules/.bin',ignore_errors=True)
  # Validate dependency closure with only the portable package visible to module resolution.
  run(['node','--input-type=module','-e',"await import('./dist/app.js');await import('./dist/config.js');"],cwd=tree/'api')
  env={**os.environ,'PRISMA_SCHEMA_ENGINE_BINARY':str(tree/'migration/schema-engine')}
  run(['node','node_modules/prisma/build/index.js','validate','--config','prisma.config.ts'],cwd=tree/'migration',env=env)
  def regular(info):
   # pnpm can hardlink duplicate dependency files across the two deployments.
   if info.islnk():info.type=tarfile.REGTYPE;info.linkname='';info.size=(tree/info.name).stat().st_size
   return info
  with tarfile.open(output/'.ledger.tmp.tar.gz','w:gz') as tf:
   for p in sorted(tree.iterdir()):tf.add(p,arcname=p.name,recursive=True,filter=regular)
  os.replace(output/'.ledger.tmp.tar.gz',output/'ledger.tar.gz')
  candidate={'protocol':1,'repository':'Yang19960405/demo','environment':'production','sha':commit,'target':target,'inputHashes':hashes,'archive':'ledger.tar.gz','archiveSha256':sha(output/'ledger.tar.gz'),'archiveBytes':(output/'ledger.tar.gz').stat().st_size,'platform':{'arch':'x64','nodeMajor':24,'builder':platform.platform()},'migrations':migrations(ROOT/'database/migrations'),'rollbackPolicy':'identical-migrations-only'}
  write_json(output/'candidate.json',candidate)
 return candidate
if __name__=='__main__':
 a=argparse.ArgumentParser();a.add_argument('--output',required=True);a.add_argument('--sha',required=True);a.add_argument('--engine');a.add_argument('--target',choices=['frontend','backend','all'],default='all');v=a.parse_args()
 try:r=pack(v.output,v.sha,v.engine,v.target);print(json.dumps({'status':'packaged','sha':r['sha'],'bytes':r['archiveBytes']}))
 except Exception as e:print(str(e) if isinstance(e,DeliveryError) else '打包未完成；未输出环境或凭据',file=sys.stderr);sys.exit(1)
