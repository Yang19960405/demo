import { z } from 'zod';
import { idSchema, stateSchema } from './access.js';
export const decimalString = z.string().regex(/^\d{1,16}(?:\.\d{1,8})?$/);
export const itemKindSchema = z.enum(['MATERIAL', 'PRODUCT']);
export const unitInputSchema = z.strictObject({ name: z.string().trim().min(1).max(20), requestId: idSchema });
export const unitUpdateSchema = z.strictObject({ name: z.string().trim().min(1).max(20), status: stateSchema, version: z.int().min(1) });
const itemFields = { kind: itemKindSchema, name: z.string().trim().min(1).max(100), baseUnitId: idSchema, referencePrice: decimalString.nullable(), units: z.array(z.strictObject({ unitId: idSchema, factor: decimalString })).min(1).max(20) };
export const itemInputSchema = z.strictObject({ ...itemFields, requestId: idSchema });
export const itemUpdateSchema = z.strictObject({ ...itemFields, status: stateSchema, version: z.int().min(1) });
const supplierFields = { name: z.string().trim().min(1).max(100), contactName: z.string().trim().max(80), phone: z.string().trim().max(40), note: z.string().trim().max(500) };
export const supplierInputSchema = z.strictObject({ ...supplierFields, requestId: idSchema });
export const supplierUpdateSchema = z.strictObject({ ...supplierFields, status: stateSchema, version: z.int().min(1) });
const categoryFields = { name: z.string().trim().min(1).max(60), parentId: idSchema.nullable() };
export const categoryInputSchema = z.strictObject({ ...categoryFields, requestId: idSchema });
export const categoryUpdateSchema = z.strictObject({ ...categoryFields, status: stateSchema, version: z.int().min(1) });
const fieldFields = { name: z.string().trim().min(1).max(60), documentType: z.enum(['PURCHASE', 'SALES', 'EXPENSE']), valueType: z.enum(['TEXT', 'NUMBER', 'DATE', 'CHOICE']), required: z.boolean(), sortOrder: z.int().min(0).max(999), choices: z.array(z.string().trim().min(1).max(60)).max(30) };
export const fieldInputSchema = z.strictObject({ ...fieldFields, requestId: idSchema });
export const fieldUpdateSchema = z.strictObject({ ...fieldFields, status: stateSchema, version: z.int().min(1) });
const feeFields = { channel: z.string().trim().min(1).max(60), base: z.enum(['NET_SALES', 'GROSS_SALES']), percentage: decimalString, period: z.enum(['DAILY', 'MONTHLY']), startsOn: z.iso.date(), endsBefore: z.iso.date().nullable() };
export const feeInputSchema = z.strictObject({ ...feeFields, requestId: idSchema }).refine(v => !v.endsBefore || v.startsOn < v.endsBefore, '结束日期必须晚于开始日期');
export const feeReplaceSchema = z.strictObject({ ...feeFields, version: z.int().min(1), requestId: idSchema }).refine(v => !v.endsBefore || v.startsOn < v.endsBefore, '结束日期必须晚于开始日期');
export const feePreviewSchema = z.strictObject({ base: feeFields.base, percentage: decimalString, period: feeFields.period, grossSales: decimalString, refunds: decimalString });
export const catalogQuerySchema = z.strictObject({ cursor: idSchema.optional(), limit: z.coerce.number().int().min(1).max(50).default(30), search: z.string().trim().max(80).optional(), kind: itemKindSchema.optional(), status: stateSchema.optional() });
export type CatalogQuery = z.infer<typeof catalogQuerySchema>;
export type UnitInput = z.infer<typeof unitInputSchema>;
export type UnitUpdate = z.infer<typeof unitUpdateSchema>;
export type ItemInput = z.infer<typeof itemInputSchema>;
export type ItemUpdate = z.infer<typeof itemUpdateSchema>;
export type SupplierInput = z.infer<typeof supplierInputSchema>;
export type SupplierUpdate = z.infer<typeof supplierUpdateSchema>;
export type CategoryInput = z.infer<typeof categoryInputSchema>;
export type CategoryUpdate = z.infer<typeof categoryUpdateSchema>;
export type FieldInput = z.infer<typeof fieldInputSchema>;
export type FieldUpdate = z.infer<typeof fieldUpdateSchema>;
export type FeeInput = z.infer<typeof feeInputSchema>;
export type FeeReplace = z.infer<typeof feeReplaceSchema>;
export type FeePreviewInput = z.infer<typeof feePreviewSchema>;
export interface CatalogBase { id: string; name: string; status: 'ACTIVE' | 'DISABLED'; version: number }
export interface UnitRecord extends CatalogBase {}
export interface ItemRecord extends CatalogBase { kind: 'MATERIAL' | 'PRODUCT'; baseUnitId: string; baseUnitName: string; referencePrice: string | null; units: { unitId: string; name: string; factor: string }[] }
export interface SupplierRecord extends CatalogBase { contact: { name: string; phone: string } | null; note: string }
export interface CategoryRecord extends CatalogBase { parentId: string | null }
export interface FieldRecord extends CatalogBase { documentType: FieldInput['documentType']; valueType: FieldInput['valueType']; required: boolean; sortOrder: number; choices: string[] }
export interface FeeRecord { id: string; channel: string; base: FeeInput['base']; percentage: string; rate: string; period: FeeInput['period']; startsOn: string; endsBefore: string | null; version: number }
export interface FeePreviewResult { basis: string; charge: string; netSales: string; expectedSettlement: string; rate: string; period: FeeInput['period'] }
