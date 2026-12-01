import {spawn} from 'node:child_process';
import {mkdirSync,readFileSync,writeFileSync,readdirSync} from 'node:fs';
import {resolve} from 'node:path';
const children=[];const processes=[];
process.env.UI_EVIDENCE_ROOT=resolve('.cache/delivery/ui');
async function run(command,args){await new Promise((yes,no)=>{const c=spawn(command,args,{stdio:'inherit',env:process.env});processes.push(c);c.on('exit',code=>code===0?yes():no(new Error(command+' 检查失败')));c.on('error',no);});}
function serve(command,args,log){const fd=awaitlessOpen(log);const c=spawn(command,args,{stdio:['ignore',fd,fd],env:process.env,detached:true});children.push(c);closeSync(fd);return c;}
import {openSync,closeSync} from 'node:fs';
function awaitlessOpen(path){mkdirSync('.cache/delivery',{recursive:true});return openSync(path,'w',0o600);}
async function ready(url){for(let i=0;i<90;i++){try{const r=await fetch(url,{signal:AbortSignal.timeout(3000)});if(r.ok)return;}catch{} await new Promise(r=>setTimeout(r,1000));}throw new Error('本地测试服务未就绪');}
try{
 const frontend=process.env.DELIVERY_CHECK_TARGET==='frontend';
 await run('pnpm',['setup:local']);await run('pnpm',['db:up']);if(frontend){
  await run('pnpm',['build:packages']);await run('pnpm',['--filter','@store-ledger/miniapp','typecheck']);await run('pnpm',['test:client']);
  await run('pnpm',['--filter','@store-ledger/miniapp','build']);await run('pnpm',['--filter','@store-ledger/miniapp','build:h5']);
  // Compile the existing API only as an isolated browser fixture; it is never shipped in a frontend package.
  await run('pnpm',['--filter','@store-ledger/api','build']);
 }else await run('pnpm',['check']);
 if(!frontend){
 await run('pnpm',['test:exports']);await run('pnpm',['test:password']);
 await run('pnpm',['test:finance:upgrade']);await run('pnpm',['test:closing:upgrade']);await run('node',['scripts/test-reports-upgrade.mjs']);await run('node',['scripts/test-exports-upgrade.mjs']);await run('pnpm',['test:password:upgrade']);
 }
 // Upgrade tests create isolated DBs. The base local API only needs health/config.
 // Use production outputs: taro --watch deletes dist-h5 and would corrupt later packaging.
 serve('node',['--env-file=.env','apps/api/dist/main.js'],'.cache/delivery/api.log');serve('node',['scripts/delivery/serve-h5.mjs'],'.cache/delivery/h5.log');
 await ready('http://127.0.0.1:3000/api/v1/health/live');await ready('http://127.0.0.1:5173/');
 await run('pnpm',['test:h5']);await run('node',['scripts/test-auth-database.mjs','--frontend-ui']);
 await run('python3',['-m','unittest','discover','-s','tests/delivery','-p','test_*.py','-v']);
 await run('node',['--test',...readdirSync('tests/delivery').filter(p=>p.endsWith('.test.mjs')).map(p=>'tests/delivery/'+p)]);
}catch(error){console.error(error.message);process.exitCode=1;}
finally{for(const c of children){try{process.kill(-c.pid,'SIGTERM');}catch{}}}
