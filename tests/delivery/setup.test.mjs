import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync,readFileSync,chmodSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {spawnSync} from 'node:child_process';
const script=resolve('scripts/delivery/setup.mjs');
function fixture(){
 const root=mkdtempSync(join(tmpdir(),'ledger-setup-')),bin=join(root,'bin');mkdirSync(bin);mkdirSync(join(root,'.cache/delivery-keys'),{recursive:true});mkdirSync(join(root,'scripts/delivery'),{recursive:true});
 const key=join(root,'.cache/delivery-keys/release-private.pem'),pub=join(root,'scripts/delivery/release-signing.pub');
 assert.equal(spawnSync('openssl',['genpkey','-algorithm','ED25519','-out',key]).status,0);chmodSync(key,0o600);assert.equal(spawnSync('openssl',['pkey','-in',key,'-pubout','-out',pub]).status,0);
 const scripts={git:`#!/usr/bin/env python3\nimport sys\nif 'rev-parse' in sys.argv:print('${'a'.repeat(40)}')\n`,gh:`#!/usr/bin/env python3\nimport sys,json,hashlib\nfrom pathlib import Path\nif 'secret' in sys.argv:Path('received-secret.sha256').write_text(hashlib.sha256(sys.stdin.buffer.read()).hexdigest())\nelif 'api' in sys.argv:print(json.dumps({'state':'active'} if 'actions/workflows' in sys.argv[-1] else {'permissions':{'admin':True}}))\n`,curl:`#!/usr/bin/env python3\nimport sys\nfrom pathlib import Path\nPath(sys.argv[sys.argv.index('-o')+1]).write_bytes(b'synthetic-fixed-source')\n`};
 for(const [name,body]of Object.entries(scripts)){writeFileSync(join(bin,name),body);chmodSync(join(bin,name),0o700);}
 return{root,key,pub,env:{...process.env,PATH:bin+':'+process.env.PATH},close:()=>rmSync(root,{recursive:true,force:true})};
}
test('setup passes signing key only through stdin and generates pinned, checked installer',()=>{
 const f=fixture();try{const r=spawnSync(process.execPath,[script],{cwd:f.root,env:f.env,encoding:'utf8'});assert.equal(r.status,0,r.stderr);const installer=readFileSync(join(f.root,'.cache/delivery/install-on-server.sh'),'utf8');assert.ok(installer.includes('sha256sum --check --status'));assert.ok(installer.includes('a'.repeat(40)));assert.ok(!installer.includes(readFileSync(f.key,'utf8')));assert.ok(!r.stdout.includes('BEGIN PRIVATE KEY'));assert.equal(readFileSync(join(f.root,'received-secret.sha256'),'utf8').length,64);}finally{f.close();}
});
test('mismatched private key stops before publishing credentials',()=>{
 const f=fixture();try{assert.equal(spawnSync('openssl',['genpkey','-algorithm','ED25519','-out',f.key]).status,0);const r=spawnSync(process.execPath,[script],{cwd:f.root,env:f.env,encoding:'utf8'});assert.notEqual(r.status,0);assert.match(r.stderr,/不匹配/);assert.throws(()=>readFileSync(join(f.root,'received-secret.sha256')));}finally{f.close();}
});
