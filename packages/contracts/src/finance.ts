import { z } from 'zod';
import { idSchema } from './access.js';
import { decimalString } from './catalog.js';
import type { SaleRuleSnapshot } from './sales.js';
export const sourceSelectionSchema = z.strictObject({ id: idSchema, version: z.int().min(1) });
const reconciliationFields = {
  businessDate: z.iso.date(), sources: z.array(sourceSelectionSchema).min(1).max(50),
  actualFee: decimalString, feeDirection: z.enum(['DEDUCT', 'RETURN']),
  deductions: z.array(z.strictObject({ categoryId: idSchema, amount: decimalString })).max(20),
  reason: z.string().trim().max(500),
};
export const reconciliationPreviewSchema = z.strictObject(reconciliationFields);
export const reconciliationSchema = z.strictObject({ ...reconciliationFields, requestId: idSchema, confirmAdjustment: z.boolean(),
  cash: z.strictObject({ accountId: idSchema, amount: decimalString }).nullable() });
export const marketCashSchema = z.strictObject({ requestId: idSchema, businessDate: z.iso.date(), accountId: idSchema, direction: z.enum(['IN', 'OUT']), note: z.string().trim().max(500), allocations: z.array(z.strictObject({ settlementId: idSchema, version: z.int().min(1), amount: decimalString })).min(1).max(50) });
export const supplierRefundSchema = z.strictObject({ requestId: idSchema, version: z.int().min(1), accountId: idSchema, businessDate: z.iso.date(), amount: decimalString, note: z.string().trim().max(500) });
export const accountOpeningSchema = z.strictObject({ requestId: idSchema, businessDate: z.iso.date(), amount: decimalString, direction: z.enum(['POSITIVE', 'OVERDRAFT']), reason: z.string().trim().min(1).max(500) });
export type ReconciliationInput = z.infer<typeof reconciliationSchema>;
export type ReconciliationPreviewInput = z.infer<typeof reconciliationPreviewSchema>;
export type MarketCashInput = z.infer<typeof marketCashSchema>;
export type SupplierRefundInput = z.infer<typeof supplierRefundSchema>;
export type AccountOpeningInput = z.infer<typeof accountOpeningSchema>;
export interface ReconciliationSource { id: string; version: number; channel: string; periodKey: string; bookingMonth: string; gross: string; refunds: string; fee: string; expected: string; rule: SaleRuleSnapshot }
export interface ReconciliationQuote { sources: ReconciliationSource[]; netSales: string; expectedFee: string; actualFee: string; feeDifference: string; deductions: { categoryId: string; name: string; amount: string }[]; otherTotal: string; adjustment: string; expected: string; finalExpected: string; businessDate: string }
export interface MarketSettlementRecord extends ReconciliationQuote { cancelled?:boolean; id: string; reason: string; received: string; balance: string; version: number; cash: { reversed?:boolean;id: string; amount: string; accountName: string; businessDate: string; note: string }[] }
export interface FinanceOverview { unreconciled: string; unreconciledCount: number; marketDue: string; marketRefundDue: string; purchaseDue: string; supplierRefundDue: string; adjustment: string }
export interface FinanceAccount { id: string; name: string; status: 'ACTIVE' | 'DISABLED'; version: number; opening: { amount: string; businessDate: string; reason: string } | null; inflow: string | null; outflow: string | null; balance: string | null; restricted: boolean }
export interface CashEntry { correctionId?:string; balanceOnly?:boolean; id: string; kind: 'PURCHASE_PAYMENT' | 'EXPENSE_PAYMENT' | 'MARKET_CASH' | 'SUPPLIER_REFUND' | 'CASH_CORRECTION' | 'ACCOUNT_CORRECTION'; amount: string; businessDate: string; accountName: string; note: string; documentId: string | null; payableId: string | null; settlementIds: string[] }
export interface AccountLedger { items: CashEntry[]; nextCursor: string | null; restricted: boolean }
const draftMoney = z.union([z.literal(''), decimalString]);
export const reconciliationDraftSchema = reconciliationSchema.extend({ actualFee: draftMoney, deductions: z.array(z.strictObject({ categoryId: idSchema, amount: draftMoney })).max(20), cash: z.strictObject({ accountId: z.union([idSchema,z.literal('')]), amount: draftMoney }).nullable() });
