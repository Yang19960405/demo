"""Narrow HTTPS GitHub transport; credentials never follow asset redirects."""
import json,os,re,urllib.error,urllib.parse,urllib.request
from pathlib import Path
from common import REPOSITORY,fail,private
class Redirect(urllib.request.HTTPRedirectHandler):
 def redirect_request(self,request,fp,code,msg,headers,newurl):
  u=urllib.parse.urlsplit(newurl)
  if u.scheme!='https' or u.hostname not in ['github.com','release-assets.githubusercontent.com','objects.githubusercontent.com']:fail('附件重定向目标不可信')
  return super().redirect_request(request,fp,code,msg,headers,newurl)
class NoRedirect(urllib.request.HTTPRedirectHandler):
 def redirect_request(self,*args):fail('GitHub API不允许跨地址重定向')
class GitHub:
 def __init__(self,token_file):self.token=private(token_file).read_text().strip()
 def api(self,path,body=None):
  if not path.startswith('/repos/'+REPOSITORY+'/'):fail('不允许访问其他仓库')
  request=urllib.request.Request('https://api.github.com'+path,data=json.dumps(body).encode() if body is not None else None,headers={'Authorization':'Bearer '+self.token,'Accept':'application/vnd.github+json','Content-Type':'application/json','X-GitHub-Api-Version':'2022-11-28','User-Agent':'store-ledger-delivery'})
  try:
   with urllib.request.build_opener(NoRedirect()).open(request,timeout=20) as response:return json.load(response)
  except urllib.error.HTTPError as e:fail('GitHub API请求失败 HTTP '+str(e.code))
  except OSError:fail('GitHub API网络暂不可用')
 def latest(self):return self.api('/repos/'+REPOSITORY+'/releases/latest')
 def status(self,m,state,actual,step,origin):
  if not re.fullmatch(r'[a-z_]{1,32}',step):step='unknown'
  description='ledger:'+m['id']+';sha:'+(actual or 'baseline')+';step:'+step
  if len(description)>140:fail('部署回执字段过长')
  return self.api('/repos/'+REPOSITORY+'/deployments/'+str(m['deploymentId'])+'/statuses',{'state':state,'description':description,'environment':'production','environment_url':origin,'auto_inactive':False})
 def download(self,tag,name,target,limit):
  if not re.fullmatch(r'ledger-[0-9]+-[a-f0-9]{12}',tag) or name not in ['ledger.tar.gz','release.json','release.sig']:fail('附件地址无效')
  url='https://github.com/'+REPOSITORY+'/releases/download/'+tag+'/'+name
  try:
   with urllib.request.build_opener(Redirect()).open(urllib.request.Request(url,headers={'User-Agent':'store-ledger-delivery'}),timeout=60) as response,open(target,'xb') as out:
    total=0
    while True:
     block=response.read(1024*1024)
     if not block:break
     total+=len(block)
     if total>limit:fail('附件超过大小限制')
     out.write(block)
  except urllib.error.HTTPError as e:fail('附件下载失败 HTTP '+str(e.code))
  except OSError:fail('附件下载网络暂不可用')
