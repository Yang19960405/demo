import { unlink } from 'node:fs/promises';
import { join } from 'node:path';
import type { PrismaClient } from '../../generated/prisma/client.js';
import { Prisma } from '../../generated/prisma/client.js';
export async function purgeExpiredExports(db:PrismaClient,root:string,at=new Date()){
 const rows=await db.exportTask.findMany({where:{expiresAt:{lte:at}},select:{id:true,orgId:true}});let removed=0,failed=0;
 for(const row of rows){const objectKey=await db.$transaction(async tx=>{await tx.$queryRaw`SELECT id FROM organizations WHERE id=${row.orgId} FOR UPDATE`;const current=await tx.exportTask.findUniqueOrThrow({where:{id:row.id}});if(current.expiresAt>at)return null;await tx.exportTask.update({where:{id:row.id},data:{status:'EXPIRED',snapshot:Prisma.DbNull}});await tx.exportDownloadTicket.deleteMany({where:{taskId:row.id}});return current.objectKey;});
  if(objectKey){if(!/^[a-f0-9-]{36}\.(xlsx|csv)$/.test(objectKey)){failed++;continue;}try{await unlink(join(root,'exports',objectKey));}catch(e){if((e as {code?:string}).code!=='ENOENT'){failed++;continue;}}await db.exportTask.update({where:{id:row.id},data:{objectKey:null}});}removed++;
 }
 await db.exportDownloadTicket.deleteMany({where:{expiresAt:{lte:at}}});return{expiredTasks:rows.length,removed,failed};
}
