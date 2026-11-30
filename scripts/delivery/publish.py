#!/usr/bin/env python3
"""Trusted publish job only: validates tested bytes, signs, creates deployment."""
import argparse,json,os,re,sys,time
from pathlib import Path
from common import DeliveryError,REPOSITORY,fail,manifest,run,sha,sign,write_json

def api(path,body=None):
 args=['gh','api',path]
 if body is not None:args+=['--input','-']
 return json.loads(run(args,input=json.dumps(body).encode() if body is not None else None))
def previous_sha():
 for d in api('/repos/'+REPOSITORY+'/deployments?environment=production&per_page=30'):
  statuses=api('/repos/'+REPOSITORY+'/deployments/'+str(d['id'])+'/statuses')
  if statuses and statuses[0]['state']=='success':
   expected='ledger:'+str(d.get('payload',{}).get('releaseId'))+';sha:'+d['sha']+';step:healthy'
   if statuses[0].get('description')==expected:return d['sha']
 return None

def publish(directory,key,expected,request):
 directory=Path(directory)
 expected_key=run(['openssl','pkey','-pubin','-in',Path(__file__).with_name('release-signing.pub'),'-outform','DER'])
 actual_key=run(['openssl','pkey','-in',key,'-pubout','-outform','DER'])
 if expected_key!=actual_key:fail('发布私钥与服务器信任公钥不匹配，未创建部署')
 m=json.loads((directory/'candidate.json').read_text())
 if not re.fullmatch('[a-f0-9]{40}',expected) or m.get('sha')!=expected or m.get('repository')!=REPOSITORY:fail('候选来源不匹配')
 if not re.fullmatch('[a-f0-9-]{36}',request):fail('发布请求无效')
 archive=directory/'ledger.tar.gz'
 if sha(archive)!=m.get('archiveSha256') or archive.stat().st_size!=m.get('archiveBytes'):fail('候选包摘要不匹配')
 # An unfinished deployment must not be silently superseded by another release.
 prior=api('/repos/'+REPOSITORY+'/deployments?environment=production&per_page=1')
 if prior:
  states=api('/repos/'+REPOSITORY+'/deployments/'+str(prior[0]['id'])+'/statuses')
  if not states or states[0]['state'] not in ['success','failure','error','inactive']:fail('上一部署结果尚未确认，不自动覆盖发布')
 sequence=int(os.environ['GITHUB_RUN_NUMBER']);m.update(sequence=sequence,id='ledger-'+str(sequence)+'-'+expected[:12],previousSha=previous_sha())
 deployment=api('/repos/'+REPOSITORY+'/deployments',{'ref':expected,'environment':'production','auto_merge':False,'required_contexts':[],'production_environment':True,'payload':{'requestId':request,'sha':expected,'releaseId':m['id'],'runUrl':'https://github.com/'+REPOSITORY+'/actions/runs/'+os.environ['GITHUB_RUN_ID']}})
 m['deploymentId']=deployment['id'];write_json(directory/'release.json',m);manifest(directory/'release.json');sign(directory/'release.json',key,directory/'release.sig')
 # API also checks duplicate immutable version tags. A rerun never overwrites assets.
 try:
  run(['gh','release','create',m['id'],'--repo',REPOSITORY,'--draft','--target',expected,'--title',m['id'],'--notes','通过自动检查的Web/API成品。服务器应用结果见Deployment状态。'])
  run(['gh','release','upload',m['id'],str(archive),str(directory/'release.json'),str(directory/'release.sig'),'--repo',REPOSITORY])
  # Queue before visibility: never overwrite a fast server's in_progress/success.
  api('/repos/'+REPOSITORY+'/deployments/'+str(deployment['id'])+'/statuses',{'state':'queued','environment':'production','description':'ledger:'+m['id']+';awaiting-server','auto_inactive':False})
  run(['gh','release','edit',m['id'],'--repo',REPOSITORY,'--draft=false','--latest'])
 except Exception:
  api('/repos/'+REPOSITORY+'/deployments/'+str(deployment['id'])+'/statuses',{'state':'error','environment':'production','description':'release-upload-failed','auto_inactive':False});raise
 return {'status':'published_awaiting_server','deploymentId':deployment['id'],'release':m['id'],'sha':expected}
if __name__=='__main__':
 a=argparse.ArgumentParser();a.add_argument('--directory',required=True);a.add_argument('--key',required=True);a.add_argument('--sha',required=True);a.add_argument('--request',required=True);v=a.parse_args()
 try:print(json.dumps(publish(v.directory,v.key,v.sha,v.request)))
 except Exception as e:print(str(e) if isinstance(e,DeliveryError) else '发布未完成；未输出凭据或原始响应',file=sys.stderr);sys.exit(1)
