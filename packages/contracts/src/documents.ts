import { expenseInputSchema } from './expenses.js';
import type { ExpenseSaved,ExpenseQuote } from './expenses.js';
import { saleInputSchema } from './sales.js';
import type { SaleSaved, SaleQuote } from './sales.js';
import { z } from 'zod';
import { idSchema } from './access.js';
import { decimalString } from './catalog.js';
export const documentTypes = ['PURCHASE', 'STOCK_OPENING', 'CONSUMPTION', 'PURCHASE_RETURN','SALE','SALE_REFUND','EXPENSE','PAYROLL'] as const;
export const documentTypeSchema = z.enum(documentTypes);
export const documentLabels = { PURCHASE: '买货收货', STOCK_OPENING: '期初库存', CONSUMPTION: '原料领用', PURCHASE_RETURN: '采购退货', SALE: '营业额', SALE_REFUND: '销售退款', EXPENSE:'日常费用', PAYROLL:'员工工资' } as const;
export type DocumentType = z.infer<typeof documentTypeSchema>;
export type DocumentStatus = 'DRAFT' | 'SUBMITTED' | 'RETURNED' | 'POSTED' | 'CANCELLED';
export const documentStatusLabels: Record<DocumentStatus, string> = { DRAFT: '草稿', SUBMITTED: '待复核', RETURNED: '已退回', POSTED: '已入账', CANCELLED:'已取消' };
const draftDecimal = z.union([z.literal(''), decimalString]);
export const documentCreateSchema = z.strictObject({ requestId: idSchema, type: documentTypeSchema, sourceDocumentId: idSchema.optional(), businessDate:z.iso.date().optional() });
export const documentLineSchema = z.strictObject({ id: idSchema, itemId: idSchema, unitId: idSchema, quantity: draftDecimal, unitPrice: draftDecimal, sourceLineId: idSchema.nullable() });
export const documentSaveSchema = z.strictObject({ requestId: idSchema, version: z.int().min(1), businessDate: z.iso.date().nullable(), supplierId: idSchema.nullable(), sourceDocumentId: idSchema.nullable(), accountId: idSchema.nullable(), paidAmount: draftDecimal, note: z.string().trim().max(500), lines: z.array(documentLineSchema).max(100), customValues: z.record(z.string().uuid(), z.string().max(500)), sales:saleInputSchema.optional(), expense:expenseInputSchema.optional() });
export const documentFinishSchema = documentSaveSchema.extend({ completion: z.enum(['SUBMIT', 'POST']) });
export const documentActionSchema = z.strictObject({ requestId: idSchema, version: z.int().min(1), reason: z.string().trim().max(500).default('') });
export const documentQuerySchema = z.strictObject({ cursor: idSchema.optional(), limit: z.coerce.number().int().min(1).max(50).default(30), status: z.enum(['DRAFT', 'SUBMITTED', 'RETURNED', 'POSTED', 'CANCELLED']).optional(), type: documentTypeSchema.optional(), group:z.enum(['sales','inventory','expenses']).optional(), businessDate:z.iso.date().optional() });
export const workflowPolicySchema = z.strictObject({ version: z.int().min(0), allowOwnerSelfReview: z.boolean() });
export type DocumentCreate = z.infer<typeof documentCreateSchema>;
export type DocumentSave = z.infer<typeof documentSaveSchema>;
export type DocumentFinish = z.infer<typeof documentFinishSchema>;
export type DocumentLineInput = z.infer<typeof documentLineSchema>;
export type DocumentAction = z.infer<typeof documentActionSchema>;
export type DocumentQuery = z.infer<typeof documentQuerySchema>;
export interface LineSnapshot { itemName: string; itemVersion: number; baseUnitId: string; baseUnitName: string; unitName: string; factor: string }
export interface SavedLine extends DocumentLineInput { snapshot: LineSnapshot }
export interface FieldSnapshot { id: string; name: string; version: number; valueType: 'TEXT' | 'NUMBER' | 'DATE' | 'CHOICE'; required: boolean; choices: string[] }
export interface DocumentData extends Omit<DocumentSave, 'requestId' | 'version' | 'businessDate' | 'lines'> { lines: SavedLine[]; sales?:SaleSaved; expense?:ExpenseSaved; supplierName: string; fields: FieldSnapshot[] }
export interface DocumentFile { id: string; name: string; mime: string; bytes: number }
export interface DocumentRecord { reversalOfId?:string|null; reversedById?:string|null; correctionCaseId?:string|null; id: string; orgId: string; storeId: string; authorUserId: string; type: DocumentType; status: DocumentStatus; version: number; businessDate: string | null; total: string; data: DocumentData; returnReason: string; createdAt: string; postedAt: string | null; files: DocumentFile[] }
export interface DocumentAuditRecord { id: string; action: string; actorName: string; fromStatus: DocumentStatus; toStatus: DocumentStatus; reason: string; version: number; createdAt: string }
export interface DocumentPreview { total: string | null; lines: { id: string; amount: string }[]; sales?:SaleQuote; expense?:ExpenseQuote }
export interface WorkflowPolicy { version: number; allowOwnerSelfReview: boolean }
