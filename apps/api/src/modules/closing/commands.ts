import { randomUUID } from 'node:crypto';
import type { Tx } from '../documents/service.js';
import type { AuthorizedStore } from '../access/service.js';
import { AuthError } from '../auth/error.js';
import { fingerprint } from './support.js';
export async function replay(tx:Tx,scope:AuthorizedStore,requestId:string,action:string,input:unknown){const hash=fingerprint({action,input});const old=await tx.closingCommand.findUnique({where:{orgId_requestId:{orgId:scope.orgId,requestId}}});if(old&&(old.storeId!==scope.store.id||old.action!==action||old.requestDigest!==hash))throw new AuthError('IDEMPOTENCY_CONFLICT',409,'操作内容已经变化，请重新核对');return{hash,resultId:old?.resultId??null};}
export async function command(tx:Tx,scope:AuthorizedStore,requestId:string,action:string,hash:string,resultId:string){await tx.closingCommand.create({data:{id:randomUUID(),...scope.filter,requestId,action,requestDigest:hash,resultId}});}
