import { z } from 'zod';
import { idSchema } from './access.js';
import { reportFilterSchema } from './reports.js';
export const exportCreateSchema=z.strictObject({requestId:idSchema,filter:reportFilterSchema,format:z.enum(['XLSX','CSV']),reportToken:z.string().length(64)});
export type ExportCreate=z.infer<typeof exportCreateSchema>;
export const exportRetrySchema=z.strictObject({requestId:idSchema});
export const exportTicketSchema=z.strictObject({ticket:z.string().regex(/^[A-Za-z0-9_-]{43}$/)});
export interface ExportTaskRecord{id:string;format:'XLSX'|'CSV';status:'PENDING'|'READY'|'FAILED'|'EXPIRED';start:string;end:string;storeNames:string[];storeIds:string[];createdAt:string;completedAt:string|null;expiresAt:string;bytes:number;rowCount:number;error:string;snapshotDigest:string;verified:boolean;redacted:boolean}
export interface ExportTicket{ticket:string;expiresAt:string}
export const traceQuerySchema=z.strictObject({kind:z.enum(['DOCUMENT','CORRECTION','SETTLEMENT']),id:idSchema});
export type TraceQuery=z.infer<typeof traceQuerySchema>;
export const activityQuerySchema=z.strictObject({cursor:z.string().max(1000).optional()});
export interface TraceLink{kind:'DOCUMENT'|'CORRECTION'|'SETTLEMENT';id:string;storeId:string;title:string;documentType:string|null}
export interface TraceEvent{id:string;title:string;actorName:string;at:string;detail:string}
export interface TraceResult{title:string;summary:string;links:TraceLink[];events:TraceEvent[];files:{id:string;documentId:string;storeId:string;name:string;mime:string;bytes:number}[];facts:{label:string;value:string}[]}
export interface ActivityEntry{id:string;title:string;at:string;actorName:string;detail:string;link:TraceLink|null;exportId?:string}
