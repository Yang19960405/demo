import { existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { runtimeEnvironment } from './dist/runtime-environment.js';
const env=runtimeEnvironment(process.env);
if(existsSync('/opt/prisma/schema-engine'))env.PRISMA_SCHEMA_ENGINE_BINARY='/opt/prisma/schema-engine';
const result=spawnSync(process.execPath,['node_modules/prisma/build/index.js','migrate','deploy','--config','prisma.config.ts'],{env,stdio:'inherit'});process.exitCode=result.status??1;
