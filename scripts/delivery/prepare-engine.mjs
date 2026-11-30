import {existsSync,readdirSync,copyFileSync,mkdirSync,chmodSync} from 'node:fs';
import {resolve} from 'node:path';
import {spawnSync} from 'node:child_process';
const expected='d1b3f377ca835d73fd50954a5e22128b9ebdd6b8';
const execute=(cmd,args,env=process.env)=>spawnSync(cmd,args,{env,encoding:'utf8'});
const declared=process.env.PRISMA_SCHEMA_ENGINE_BINARY;
function valid(path){if(!path||!existsSync(path))return false;const r=execute(path,['--version']);return r.status===0&&r.stdout.includes(expected);}
let engine=valid(declared)?declared:null;
if(!engine){
 const downloadEnv={...process.env};delete downloadEnv.PRISMA_SCHEMA_ENGINE_BINARY;
 const generated=execute('node',['scripts/generate-prisma.mjs'],downloadEnv);
 if(generated.status!==0){console.error('Prisma官方引擎准备失败，未跳过生成；请提供核验后的PRISMA_SCHEMA_ENGINE_BINARY。');process.exit(1);}
 for(const dir of readdirSync('node_modules/.pnpm').filter(v=>v.startsWith('@prisma+engines@7.10.1'))){
  const root=resolve('node_modules/.pnpm',dir,'node_modules/@prisma/engines');
  for(const file of readdirSync(root).filter(v=>v.startsWith('schema-engine-'))){const p=resolve(root,file);if(valid(p)){engine=p;break;}}
 }
}
if(!engine){console.error('未找到准确版本的Prisma引擎');process.exit(1);}
mkdirSync('.cache/delivery',{recursive:true});const target=resolve('.cache/delivery/schema-engine');if(resolve(engine)!==target)copyFileSync(engine,target);chmodSync(target,0o755);
console.log(target);
