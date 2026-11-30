#!/usr/bin/env node
import {spawnSync} from 'node:child_process';
import {randomUUID} from 'node:crypto';
const repo='Yang19960405/demo';
function run(command,args,parse=false){const r=spawnSync(command,args,{encoding:'utf8'});if(r.status!==0)throw new Error(`${command} 请求未完成；请检查平台授权/网络，原始输出已隐藏。`);return parse?JSON.parse(r.stdout):r.stdout.trim();}
const api=(path)=>run('gh',['api',path],true);
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
export function successfulReceipt(deployment,status,sha,releaseId){return deployment.environment==='production'&&deployment.sha===sha&&deployment.payload?.releaseId===releaseId&&status.state==='success'&&status.environment==='production'&&status.description===`ledger:${releaseId};sha:${sha};step:healthy`;}
async function waitReceipt(deployment,sha,url){
 const deadline=Date.now()+20*60000;
 while(Date.now()<deadline){
  const statuses=api(`/repos/${repo}/deployments/${deployment.id}/statuses`),status=statuses[0];
  if(status&&successfulReceipt(deployment,status,sha,deployment.payload.releaseId)){console.log(`已上线：${deployment.payload.releaseId}\n提交：${sha}\n地址：${status.environment_url}\n记录：${url}`);return;}
  if(status&&['failure','error'].includes(status.state))throw new Error(`服务器发布失败：${status.description}；${url}`);
  await sleep(15000);
 }
 throw new Error(`成品已发布，服务器结果待确认；未重复执行。${url}`);
}
export async function release(){
 if(run('git',['status','--porcelain']))throw new Error('工作区有未提交改动；AI需先核对并提交本任务内容，不自动上传所有文件。');
 run('git',['fetch','origin','master']);
 const sha=run('git',['rev-parse','HEAD']);
 if(!/^[a-f0-9]{40}$/.test(sha)||sha!==run('git',['rev-parse','origin/master']))throw new Error('请先按仓库规则将本次版本推送/合并到master，未自动绕过保护规则。');
 const recent=api(`/repos/${repo}/deployments?environment=production&per_page=1`)[0];
 if(recent?.payload?.releaseId){
  const latest=api(`/repos/${repo}/deployments/${recent.id}/statuses`)[0];
  if(latest&&successfulReceipt(recent,latest,sha,recent.payload.releaseId)){console.log(`当前版本已上线：${sha}\n地址：${latest.environment_url}`);return;}
  if(!latest||['pending','queued','in_progress'].includes(latest.state)){
   if(recent.sha!==sha)throw new Error('上一版本发布结果尚未确认，未覆盖发布。');
   console.log('接续跟踪同一版本，未重新打包或部署。');return waitReceipt(recent,sha,recent.payload.runUrl??`https://github.com/${repo}/deployments`);
  }
  if(latest.state==='error'&&latest.description?.includes('maintenance_'))throw new Error('服务器处于迁移/维护异常，需先处理回执所示故障，未重复发版。');
 }
 const request=randomUUID();
 run('gh',['workflow','run','verify.yml','--repo',repo,'--ref','master','-f','release=true','-f',`sha=${sha}`,'-f',`requestId=${request}`]);
 console.log('已发起打包发布，正在等待检查和可信服务器回执…');
 const deadline=Date.now()+75*60000;let seenRun;
 while(Date.now()<deadline){
  const runs=api(`/repos/${repo}/actions/workflows/verify.yml/runs?event=workflow_dispatch&per_page=30`).workflow_runs;
  seenRun=runs.find(r=>r.display_title===`Delivery ${request}`&&r.head_branch==='master');
  if(seenRun?.status==='completed'){
   if(seenRun.conclusion!=='success')throw new Error(`云端检查/打包未通过：${seenRun.html_url}`);
   break;
  }
  await sleep(10000);
 }
 if(!seenRun||seenRun.status!=='completed')throw new Error('云端任务结果待确认；未重新触发发布。');
 const candidates=api(`/repos/${repo}/deployments?sha=${sha}&environment=production&per_page=30`);
 const deployment=candidates.find(d=>d.payload?.requestId===request&&d.payload?.sha===sha);
 if(!deployment)throw new Error('未找到与本次请求一致的部署记录，不能宣称上线。');
 return waitReceipt(deployment,sha,seenRun.html_url);
}
if(process.argv[1]&&import.meta.url===new URL(process.argv[1],'file:').href){if(process.argv.includes('--help'))console.log('pnpm release：发布已推送到master的准确当前提交，并等待服务器可信回执。需要gh授权与首次服务器接入；普通pnpm build不会发布。');else release().catch(e=>{console.error(e.message);process.exitCode=1;});}
