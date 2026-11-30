#!/usr/bin/env node
import {readFileSync,mkdirSync,writeFileSync,chmodSync} from 'node:fs';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
function run(command,args,input,binary=false){const r=spawnSync(command,args,{input,...(binary?{}:{encoding:'utf8'})});if(r.status!==0)throw new Error(command+' 配置未完成；原始输出已隐藏，请检查平台授权或网络。');return r.stdout;}
try{
 if(process.argv.includes('--help')){console.log('pnpm delivery:setup：核对授权，私下配置发布签名Secret，生成固定SHA/摘要的服务器一次接入脚本。需要gh仓库管理权限；私钥不进入仓库或日志。');process.exit(0);}
 if(run('git',['status','--porcelain']).trim())throw new Error('请先由AI核对并提交本任务文件，防止为未提交安装器生成接入命令。');
 const commit=run('git',['rev-parse','HEAD']).trim();if(!/^[a-f0-9]{40}$/.test(commit))throw Error('无法确认提交');
 const key=resolve('.cache/delivery-keys/release-private.pem'),pub=resolve('scripts/delivery/release-signing.pub');
 const actual=run('openssl',['pkey','-in',key,'-pubout','-outform','DER'],undefined,true);const expected=run('openssl',['pkey','-pubin','-in',pub,'-outform','DER'],undefined,true);
 if(!Buffer.from(actual).equals(Buffer.from(expected)))throw Error('本地私钥与服务器公钥不匹配，未写入Secret。');
 mkdirSync('.cache/delivery',{recursive:true});const archive=resolve('.cache/delivery/source.tar.gz');
 run('curl',['-fsSL','--proto','=https','--max-time','120',`https://codeload.github.com/Yang19960405/demo/tar.gz/${commit}`,'-o',archive]);
 const digest=createHash('sha256').update(readFileSync(archive)).digest('hex');
 const script=`#!/usr/bin/env bash\nset -euo pipefail\numask 077\nledger_install_dir=$(mktemp -d /tmp/ledger-install.XXXXXXXX)\ntrap 'rm -rf "$ledger_install_dir"' EXIT\ncurl -fsSL --proto '=https' --max-time 120 'https://codeload.github.com/Yang19960405/demo/tar.gz/${commit}' -o "$ledger_install_dir/source.tar.gz"\nprintf '%s  %s\\n' '${digest}' "$ledger_install_dir/source.tar.gz" | sha256sum --check --status\ntar -xzf "$ledger_install_dir/source.tar.gz" --strip-components=1 -C "$ledger_install_dir"\npython3 "$ledger_install_dir/scripts/delivery/install.py"\n`;
 writeFileSync('.cache/delivery/install-on-server.sh',script,{mode:0o700});chmodSync('.cache/delivery/install-on-server.sh',0o700);
 console.log('固定版本与摘要的接入脚本已准备：'+resolve('.cache/delivery/install-on-server.sh'));
 const repo=JSON.parse(run('gh',['api','repos/Yang19960405/demo']));if(!repo.permissions?.admin)throw new Error('首次配置需要本仓库管理授权。');
 const workflow=JSON.parse(run('gh',['api','repos/Yang19960405/demo/actions/workflows/verify.yml']));if(workflow.state!=='active')throw Error('Delivery工作流尚未启用，需账号所有者首次启用。');
 run('gh',['secret','set','LEDGER_RELEASE_KEY','--repo','Yang19960405/demo'],readFileSync(key));
 console.log('GitHub发布签名已配置。固定版本服务器接入脚本：'+resolve('.cache/delivery/install-on-server.sh')+'\n安装时仅需一次窄权限部署状态令牌，勿发送到聊天；实际接入前还会验证服务器下载通道。');
}catch(error){console.error(error.message);process.exitCode=1;}
