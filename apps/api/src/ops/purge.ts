import { createPrisma } from '../prisma.js';
import { loadConfig } from '../config.js';
import { purgeExpiredExports } from '../modules/exports/cleanup.js';
const config=loadConfig(process.env),db=createPrisma(config.databaseUrl,config.databasePoolSize,config.databaseRsaPublicKeyFile);
try{const result=await purgeExpiredExports(db,config.fileStorageRoot);console.info(JSON.stringify(result));if(result.failed)process.exitCode=1;}catch{console.error('到期导出清理失败，请检查数据库与私有文件目录');process.exitCode=1;}finally{await db.$disconnect();}
