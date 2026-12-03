import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdtemp, readFile, readdir, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {includeApk, validateRelease} from '../../apps/miniapp/scripts/include-android-apk.mjs';
const bytes=Buffer.from('PK\x03\x04synthetic verified APK fixture');
const release={versionName:'0.1.1-internal',versionCode:2,fileName:'store-ledger-test.apk',bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex'),sources:['http://123.56.156.229/downloads/store-ledger-test.apk','https://files.catbox.moe/test.apk']};
async function directory(t){const folder=await mkdtemp(join(tmpdir(),'ledger-apk-'));t.after(()=>rm(folder,{recursive:true,force:true}));return folder;}
test('APK release rejects path traversal, unexpected sources, credentials and oversized declarations',()=>{
 for(const change of [{fileName:'../other.apk'},{bytes:100*1024*1024},{sources:['https://evil.example/test.apk']},{sources:['https://user:secret@files.catbox.moe/test.apk']}])assert.throws(()=>validateRelease({...release,...change}));
});
test('first deployment falls back from the old server HTML and stages a self-hosted link with exact APK bytes',async t=>{
 const folder=await directory(t),calls=[];const result=await includeApk({release,outputDirectory:folder,delay:async()=>{},fetcher:async url=>{calls.push(url);return new Response(calls.length===1?'old SPA fallback':bytes,{headers:{'content-length':String(calls.length===1?16:bytes.length)}});}});
 assert.equal(calls.length,2);assert.deepEqual(await readFile(join(folder,'downloads',release.fileName)),bytes);assert.equal(result.url,'/downloads/'+release.fileName);
 const info=JSON.parse(await readFile(join(folder,'downloads/latest.json'),'utf8'));assert.equal(info.sha256,release.sha256);assert.equal('sources' in info,false);
 assert.match(await readFile(join(folder,'downloads/index.html'),'utf8'),/download>下载安装包/);
});
test('future web builds reuse the existing server APK without a third-party request',async t=>{
 const folder=await directory(t),calls=[];await includeApk({release,outputDirectory:folder,fetcher:async url=>{calls.push(url);return new Response(bytes);}});assert.deepEqual(calls,[release.sources[0]]);
});
test('corrupt or oversized downloads fail without producing an installable file or download metadata',async t=>{
 const folder=await directory(t);let calls=0;await assert.rejects(includeApk({release,outputDirectory:folder,delay:async()=>{},fetcher:async()=>{calls++;return new Response(calls%2?Buffer.alloc(bytes.length):Buffer.alloc(bytes.length+1));}}));
 assert.deepEqual(await readdir(folder),[]);
});
test('new release preserves the previous version link while updating the icon page and latest metadata',async t=>{
 const folder=await directory(t);
 const previous={...release,fileName:'store-ledger-previous.apk'};
 await includeApk({release:previous,outputDirectory:folder,fetcher:async()=>new Response(bytes)});
 const next={...release,versionName:'0.1.2-internal',versionCode:3,fileName:'store-ledger-current.apk'};
 await includeApk({release:next,outputDirectory:folder,fetcher:async()=>new Response(bytes)});
 assert.deepEqual(await readFile(join(folder,'downloads',previous.fileName)),bytes);
 assert.deepEqual(await readFile(join(folder,'downloads',next.fileName)),bytes);
 const latest=JSON.parse(await readFile(join(folder,'downloads/latest.json'),'utf8'));
 assert.equal(latest.versionName,'0.1.2-internal');assert.equal(latest.url,'/downloads/'+next.fileName);
 const page=await readFile(join(folder,'downloads/index.html'),'utf8');
 assert.match(page,/<img src="\/brand\/app-icon.png"/);assert.ok(page.includes(next.fileName));assert.ok(!page.includes(previous.fileName));
});
