"""Runtime input fingerprints and fail-closed component release selection."""
import argparse,hashlib,json,re,subprocess,sys
from pathlib import Path
from common import DeliveryError,fail
ROOT=Path(__file__).resolve().parents[2]
COMPONENTS=('frontend','backend','delivery')
SHARED=('package.json','pnpm-lock.yaml','pnpm-workspace.yaml','tsconfig.base.json')

def owns(component,path):
 if path.endswith('.md'):return False
 if component=='frontend':return path in SHARED or path.startswith(('apps/miniapp/','packages/contracts/','packages/theme/','packages/design-tokens/'))
 if component=='backend':return path in SHARED or path.startswith(('apps/api/src/','apps/api/scripts/','database/','packages/contracts/')) or path in ('apps/api/package.json','apps/api/prisma.config.ts','apps/api/tsconfig.json','scripts/generate-prisma.mjs')
 return path.startswith(('scripts/delivery/','scripts/ops/','.github/workflows/'))

def fingerprints(commit,root=ROOT):
 if not re.fullmatch('[a-f0-9]{40}',commit or ''):fail('需要完整源码SHA')
 raw=subprocess.check_output(['git','ls-tree','-rz','--full-tree',commit],cwd=root)
 entries=[]
 for item in raw.split(b'\0'):
  if item:
   metadata,path=item.split(b'\t',1);entries.append((path.decode('utf8'),metadata+b'\t'+path+b'\0'))
 return {component:hashlib.sha256(b''.join(value for path,value in entries if owns(component,path))).hexdigest() for component in COMPONENTS}

def baseline(deployment,root=ROOT):
 if not deployment:return None
 sha=deployment['sha'];payload=deployment.get('payload') or {}
 return {'sha':sha,'versions':payload.get('versions') or {'frontend':sha,'backend':sha},'inputHashes':payload.get('inputHashes') or fingerprints(sha,root),'split':payload.get('splitRelease')==1}

def select(commit,previous,requested='auto',require_capability=True,root=ROOT):
 if requested not in ('auto','frontend','backend','all'):fail('发布目标无效')
 current=fingerprints(commit,root)
 changed={key for key in COMPONENTS if not previous or current[key]!=previous['inputHashes'][key]}
 if not changed:return {'target':'none','sha':commit,'inputHashes':current,'baseline':previous}
 target=requested
 if target=='auto':target='all' if 'delivery' in changed or {'frontend','backend'}<=changed or not previous else 'frontend' if 'frontend' in changed else 'backend'
 if target=='frontend' and changed-{'frontend'}:fail('含后端、契约或发布代理变更，不能按纯前端发布')
 if target=='backend' and changed-{'backend'}:fail('含前端、共享契约或发布代理变更，需要联合发布')
 if target!='all' and require_capability and (not previous or not previous['split']):fail('服务器尚未支持独立发布；需先明确执行一次 release:all 兼容升级，不能静默重启后端')
 return {'target':target,'sha':commit,'inputHashes':current,'baseline':previous}

def document_only(paths):
 return bool(paths) and all(p.startswith('docs/') or p in ('AGENTS.md','README.md','apps/miniapp/PRODUCT.md','apps/miniapp/DESIGN.md') for p in paths)

if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('--sha',required=True);p.add_argument('--target',default='auto');p.add_argument('--allow-legacy',action='store_true');a=p.parse_args()
 try:
  deployment=json.load(sys.stdin);print(json.dumps(select(a.sha,baseline(deployment),a.target,not a.allow_legacy),ensure_ascii=False))
 except DeliveryError as e:print(str(e),file=sys.stderr);sys.exit(1)
