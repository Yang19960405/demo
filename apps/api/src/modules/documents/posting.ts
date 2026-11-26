import type { Document, Prisma } from '../../generated/prisma/client.js';
import type { AuthorizedStore } from '../access/service.js';
export const DOCUMENT_POSTER = Symbol('DOCUMENT_POSTER');
export type DocumentPoster = (tx: Prisma.TransactionClient, scope: AuthorizedStore, document: Document) => Promise<string>;

import type { DocumentCreate, DocumentData, DocumentSave, DocumentPreview } from '@store-ledger/contracts';
export const DOCUMENT_CONTENT = Symbol('DOCUMENT_CONTENT');
export interface DocumentContent {create(tx:Prisma.TransactionClient,scope:AuthorizedStore,input:DocumentCreate):Promise<Partial<DocumentData>>;prepare(tx:Prisma.TransactionClient,scope:AuthorizedStore,row:Document,input:DocumentSave):Promise<DocumentData>;validate(row:Document):string;preview(tx:Prisma.TransactionClient,scope:AuthorizedStore,row:Document):Promise<DocumentPreview>;visible?(tx:Prisma.TransactionClient,scope:AuthorizedStore,row:Document):Promise<void>}
export const isSales = (type: string) => type==='SALE'||type==='SALE_REFUND';

export const isExpense=(type:string)=>type==='EXPENSE'||type==='PAYROLL';
export const hasContent=(type:string)=>isSales(type)||isExpense(type);
