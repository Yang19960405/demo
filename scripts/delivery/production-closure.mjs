// Trace declared runtime dependencies and required peers, not optional development peers.
import {readFileSync,existsSync,realpathSync,readdirSync,statSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {createRequire,isBuiltin} from 'node:module';
const root=resolve(process.argv[2]),wanted=new Set();
function packageAt(from,name){const req=createRequire(join(from,'package.json'));for(const base of req.resolve.paths(name)??req.resolve.paths('__ledger_dependency_probe__')??[]){const p=join(base,name);if(existsSync(join(p,'package.json')))return realpathSync(p);}return null;}
function visit(directory){directory=realpathSync(directory);if(wanted.has(directory))return;wanted.add(directory);const p=JSON.parse(readFileSync(join(directory,'package.json'),'utf8'));const deps={...p.dependencies,...p.optionalDependencies};for(const [name,version]of Object.entries(p.peerDependencies??{}))if(!p.peerDependenciesMeta?.[name]?.optional)deps[name]=version;for(const name of Object.keys(deps)){const dep=packageAt(directory,name);if(dep)visit(dep);else if(!isBuiltin(name)&&!p.optionalDependencies?.[name]&&!p.peerDependenciesMeta?.[name]?.optional)throw Error('Missing production dependency '+name);}}
visit(root);console.log(JSON.stringify([...wanted]));
