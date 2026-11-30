import json,os,re,subprocess
from pathlib import Path

def git(*args):return subprocess.check_output(['git',*args],text=True).strip()
def main():
 event=json.loads(Path(os.environ['GITHUB_EVENT_PATH']).read_text());kind=os.environ['GITHUB_EVENT_NAME'];release=kind=='workflow_dispatch' and str(event.get('inputs',{}).get('release')).lower()=='true'
 signing=kind=='workflow_dispatch' and str(event.get('inputs',{}).get('checkSigning')).lower()=='true'
 if release and signing:raise ValueError('signing check cannot publish')
 sha=event.get('inputs',{}).get('sha') if release else os.environ['GITHUB_SHA']
 if not re.fullmatch('[a-f0-9]{40}',sha or ''):raise ValueError('invalid exact SHA')
 if release or signing:
  if os.environ['GITHUB_REPOSITORY']!='Yang19960405/demo' or os.environ['GITHUB_REF']!='refs/heads/master':raise ValueError('invalid release source')
  if not re.fullmatch('[a-f0-9-]{36}',event['inputs'].get('requestId','')):raise ValueError('invalid request')
  if release:subprocess.run(['git','merge-base','--is-ancestor',sha,'origin/master'],check=True)
 base=event.get('pull_request',{}).get('base',{}).get('sha') or event.get('before')
 docs=False
 if not release and base and re.fullmatch('[a-f0-9]{40}',base) and set(base)!={'0'}:
  files=git('diff','--name-only',base,sha).splitlines();docs=bool(files) and all(p.endswith('.md') for p in files)
 reuse=''
 if release:
  try:
   from common import run
   runs=json.loads(run(['gh','api','/repos/Yang19960405/demo/actions/workflows/verify.yml/runs?event=push&head_sha='+sha+'&per_page=20']))['workflow_runs']
   for candidate in runs:
    if candidate['status']!='completed' or candidate['conclusion']!='success' or candidate['head_branch']!='master' or candidate['head_sha']!=sha:continue
    artifacts=json.loads(run(['gh','api','/repos/Yang19960405/demo/actions/runs/'+str(candidate['id'])+'/artifacts']))['artifacts']
    if any(a['name']=='candidate-'+sha and not a['expired'] for a in artifacts):reuse=str(candidate['id']);break
  except Exception:reuse=''
 with open(os.environ['GITHUB_OUTPUT'],'a') as f:f.write('reuse='+reuse+'\n')
 with open(os.environ['GITHUB_OUTPUT'],'a') as f:f.write('signing='+str(signing).lower()+'\n')
 with open(os.environ['GITHUB_OUTPUT'],'a') as f:f.write('sha='+sha+'\ndocs='+str(docs).lower()+'\nrelease='+str(release).lower()+'\n')
if __name__=='__main__':main()
