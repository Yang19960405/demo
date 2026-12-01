import json,os,re,subprocess
from pathlib import Path
from common import REPOSITORY,run
from release_scope import baseline,select,document_only

def git(*args):return subprocess.check_output(['git',*args],text=True).strip()
def api(path):return json.loads(run(['gh','api','/repos/'+REPOSITORY+path]))
def healthy():
 for d in api('/deployments?environment=production&per_page=30'):
  statuses=api('/deployments/'+str(d['id'])+'/statuses')
  if statuses and statuses[0]['state']=='success' and statuses[0].get('description')=='ledger:'+str((d.get('payload') or {}).get('releaseId'))+';sha:'+d['sha']+';step:healthy':return d
 return None

def main():
 event=json.loads(Path(os.environ['GITHUB_EVENT_PATH']).read_text());kind=os.environ['GITHUB_EVENT_NAME'];release=kind=='workflow_dispatch' and str(event.get('inputs',{}).get('release')).lower()=='true'
 signing=kind=='workflow_dispatch' and str(event.get('inputs',{}).get('checkSigning')).lower()=='true'
 if release and signing:raise ValueError('signing check cannot publish')
 sha=event.get('inputs',{}).get('sha') if release else os.environ['GITHUB_SHA']
 if not re.fullmatch('[a-f0-9]{40}',sha or ''):raise ValueError('invalid exact SHA')
 if release or signing:
  if os.environ['GITHUB_REPOSITORY']!=REPOSITORY or os.environ['GITHUB_REF']!='refs/heads/master':raise ValueError('invalid release source')
  if not re.fullmatch('[a-f0-9-]{36}',event['inputs'].get('requestId','')):raise ValueError('invalid request')
  if release:subprocess.run(['git','merge-base','--is-ancestor',sha,'origin/master'],check=True)
 before=event.get('pull_request',{}).get('base',{}).get('sha') or event.get('before')
 files=git('diff','--name-only',before,sha).splitlines() if before and re.fullmatch('[a-f0-9]{40}',before) and set(before)!={'0'} else []
 docs=not release and document_only(files)
 previous=None
 if not docs and not signing:
  try:previous=baseline(healthy())
  except Exception:
   if release:raise
 target='none' if docs or signing else select(sha,previous,event.get('inputs',{}).get('target','auto') if release else 'auto',release)['target']
 if release and target=='none':raise ValueError('运行代码没有变化，无需发布')
 check_target=target if target!='none' else 'all'
 if not release and not docs and target=='none':check_target='frontend' if files and all(p.startswith(('apps/miniapp/','tests/e2e/','tests/frontend/')) or p.endswith('-browser.integration.ts') or p.startswith('docs/') for p in files) else 'all'
 package=not docs and not signing and target!='none' and kind!='pull_request'
 reuse=''
 if release:
  for candidate in api('/actions/workflows/verify.yml/runs?event=push&head_sha='+sha+'&per_page=20')['workflow_runs']:
   if candidate['status']!='completed' or candidate['conclusion']!='success' or candidate['head_branch']!='master' or candidate['head_sha']!=sha:continue
   artifacts=api('/actions/runs/'+str(candidate['id'])+'/artifacts')['artifacts']
   if any(a['name']=='candidate-'+target+'-'+sha and not a['expired'] for a in artifacts):reuse=str(candidate['id']);break
 values={'reuse':reuse,'signing':str(signing).lower(),'sha':sha,'docs':str(docs).lower(),'release':str(release).lower(),'target':target,'check_target':check_target,'package':str(package).lower()}
 with open(os.environ['GITHUB_OUTPUT'],'a') as f:
  for key,value in values.items():f.write(key+'='+value+'\n')
if __name__=='__main__':main()
