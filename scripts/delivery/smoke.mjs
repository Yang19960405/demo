import {mkdtemp,rm,readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {resolve,join,normalize} from 'node:path';
import {spawn,spawnSync} from 'node:child_process';
import {createServer} from 'node:http';
import {randomBytes} from 'node:crypto';
import assert from 'node:assert/strict';
import {chromium} from '@playwright/test';
import {createH5Server} from './serve-h5.mjs';
const directory=resolve(process.argv[2]??'.cache/delivery/candidate');
const container=process.env.AUTH_TEST_MYSQL_CONTAINER??'store-ledger-dev-mysql-1';
const name='delivery_smoke_'+randomBytes(6).toString('hex'),secret=randomBytes(24).toString('hex');
const work=await mkdtemp(join(tmpdir(),'ledger-candidate-'));let created=false,api,web,browser;
function sql(input){const r=spawnSync('docker',['exec','-i',container,'sh','-c','MYSQL_PWD="$MYSQL_ROOT_PASSWORD" exec mysql -uroot --batch --skip-column-names'],{input,encoding:'utf8'});if(r.status!==0)throw new Error('隔离MySQL命令未完成，原始输出已隐藏');return r.stdout;}
function command(args,env,input){const r=spawnSync(args[0],args.slice(1),{env,input,encoding:'utf8'});if(r.status!==0)throw new Error('成品命令未完成，原始输出已隐藏：'+args[0]);}
async function port(){const s=createServer();await new Promise(r=>s.listen(0,'127.0.0.1',r));const n=s.address().port;await new Promise(r=>s.close(r));return n;}
try{
 const candidate=JSON.parse(await readFile(join(directory,'candidate.json'),'utf8'));
 command(['python3','-c',"import sys;sys.path.insert(0,'scripts/delivery');from common import safe_extract;safe_extract(sys.argv[1],sys.argv[2])",join(directory,'ledger.tar.gz'),join(work,'release')]);
 const root=join(work,'release'),target=candidate.target??'all';
 if(target==='frontend'){
  assert.equal(JSON.parse(await readFile(join(root,'web/version.json'),'utf8')).sha,candidate.sha);
  const {readdir}=await import('node:fs/promises');assert.deepEqual(await readdir(root),['web']);
  web=createH5Server(join(root,'web'),'http://127.0.0.1:1');await new Promise(r=>web.listen(0,'127.0.0.1',r));
  browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH??'/usr/bin/chromium',headless:true});const page=await browser.newPage({viewport:{width:390,height:844}});
  await page.route('**/api/v1/auth/config',route=>route.fulfill({json:{data:{passwordLoginEnabled:true},meta:{requestId:'artifact-smoke'}}}));
  await page.goto('http://127.0.0.1:'+web.address().port+'/#/pages/login/index');await page.getByPlaceholder('填写登录账号').waitFor();assert.equal(await page.getByRole('button',{name:'登录账本',exact:true}).isEnabled(),true);
  console.log('PASS: frontend-only artifact contains only web; version and production login render verified. No MySQL/API process was created.');
 }else{

 sql(`CREATE DATABASE \`${name}\`; CREATE USER '${name}'@'%' IDENTIFIED BY '${secret}'; GRANT ALL ON \`${name}\`.* TO '${name}'@'%';`);created=true;
 const apiPort=await port();const env={...process.env,NODE_ENV:'test',PORT:String(apiPort),HOST:'127.0.0.1',DATABASE_URL:`mysql://${name}:${secret}@127.0.0.1:${process.env.MYSQL_PORT??3306}/${name}`,FILE_STORAGE_ROOT:join(work,'private'),PRISMA_SCHEMA_ENGINE_BINARY:join(root,'migration/schema-engine')};
 for(const key of ['DATABASE_URL_FILE','DATABASE_RSA_PUBLIC_KEY_FILE','WECHAT_APP_ID','WECHAT_APP_SECRET','WECHAT_APP_SECRET_FILE'])delete env[key];
 const result=spawnSync('node',['node_modules/prisma/build/index.js','migrate','deploy','--config','prisma.config.ts'],{cwd:join(root,'migration'),env,encoding:'utf8'});if(result.status!==0)throw new Error('成品迁移失败，原始输出已隐藏');
 const ownerSecret='Smoke-'+randomBytes(20).toString('hex');
 command(['node',join(root,'api/dist/ops/password-admin.js'),'bootstrap','--username','smoke-owner','--organization','成品隔离测试','--store','烟测门店'],env,ownerSecret);
 api=spawn('node',[join(root,'api/dist/main.js')],{cwd:join(root,'api'),env,stdio:'ignore'});
 const origin=`http://127.0.0.1:${apiPort}`;
 let ready=false;for(let i=0;i<60;i++){try{const r=await fetch(origin+'/api/v1/health/ready');if(r.ok){ready=true;break;}}catch{} await new Promise(r=>setTimeout(r,500));}assert.equal(ready,true,'成品API未就绪');
 assert.equal((await (await fetch(origin+'/api/v1/health/version')).json()).data.sha,candidate.sha);
 if(target==='backend'){
  const {readdir}=await import('node:fs/promises');assert.equal((await readdir(root)).includes('web'),false);
  const response=await fetch(origin+'/api/v1/auth/password/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username:'smoke-owner',password:ownerSecret})});assert.equal(response.status,200);
  console.log('PASS: backend-only artifact → real migration → packaged API/password login; no static payload.');
 }else{
 web=createH5Server(join(root,'web'),origin);
 await new Promise(r=>web.listen(0,'127.0.0.1',r));const webOrigin='http://127.0.0.1:'+web.address().port;
 const executablePath=process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH??'/usr/bin/chromium';browser=await chromium.launch({executablePath,headless:true});const page=await browser.newPage({viewport:{width:390,height:844}});
 await page.goto(webOrigin+'/#/pages/login/index');await page.getByPlaceholder('填写登录账号').fill('smoke-owner');await page.getByPlaceholder('填写登录密码').fill(ownerSecret);await page.getByRole('button',{name:'登录账本',exact:true}).click();await page.waitForURL(/pages\/stores\/index/);await page.getByRole('button',{name:/烟测门店/}).waitFor();
 console.log('PASS: unpacked candidate → real migration → packaged API/production dependencies → production H5 password login → isolated MySQL.');
 }
 }
}catch(error){console.error(error.message);process.exitCode=1;}
finally{await browser?.close();api?.kill('SIGTERM');if(web)await new Promise(r=>web.close(r));if(created)sql(`DROP DATABASE \`${name}\`; DROP USER '${name}'@'%';`);await rm(work,{recursive:true,force:true});}
