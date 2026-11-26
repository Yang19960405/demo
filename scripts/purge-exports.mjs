import { loadEnvFile } from 'node:process';
import { existsSync } from 'node:fs';
if(existsSync('.env'))loadEnvFile('.env');
const {createPrisma}=await import('../apps/api/dist/prisma.js');
const{loadConfig}=await import('../apps/api/dist/config.js');
const{purgeExpiredExports}=await import('../apps/api/dist/modules/exports/cleanup.js');
const config=loadConfig(process.env),db=createPrisma(config.databaseUrl);
try{const result=await purgeExpiredExports(db,config.fileStorageRoot);console.info(JSON.stringify(result));if(result.failed)process.exitCode=1;}finally{await db.$disconnect();}
