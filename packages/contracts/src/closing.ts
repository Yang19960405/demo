import { z } from 'zod';
import { idSchema } from './access.js';
import { decimalString } from './catalog.js';
export const closingGrainSchema=z.enum(['DAY','MONTH']);
export const closingPolicySchema=z.strictObject({requestId:idSchema,version:z.int().min(0),enabledFrom:z.iso.date(),weekdays:z.array(z.int().min(0).max(6)).min(1).max(7),requireConsumption:z.boolean(),payrollRequired:z.boolean(),monthlyCategoryIds:z.array(idSchema).max(50),reason:z.string().trim().min(1).max(500)});
export const closingQuerySchema=z.strictObject({grain:closingGrainSchema,key:z.string().regex(/^20\d{2}-(0[1-9]|1[0-2])(?:-\d{2})?$/)});
export const closingConfirmSchema=closingQuerySchema.extend({requestId:idSchema,token:z.string().length(64),noTrading:z.boolean(),noConsumption:z.boolean(),declarationReason:z.string().trim().max(500),acknowledged:z.literal(true)});
export const closingReopenSchema=closingQuerySchema.extend({requestId:idSchema,version:z.int().min(1),reason:z.string().trim().min(1).max(500)});
export const correctionKinds=['DOCUMENT','PURCHASE_PAYMENT','EXPENSE_PAYMENT','MARKET_CASH','SUPPLIER_REFUND','SETTLEMENT','ACCOUNT_OPENING'] as const;
export const correctionInputSchema=z.strictObject({requestId:idSchema,kind:z.enum(correctionKinds),sourceId:idSchema,businessDate:z.iso.date(),reason:z.string().trim().min(1).max(500),replacementAmount:decimalString.optional(),replacementLines:z.array(z.strictObject({lineId:idSchema,quantity:decimalString,unitPrice:z.union([decimalString,z.literal('')])})).min(1).max(100).optional(),openingAmount:decimalString.optional(),openingDirection:z.enum(['POSITIVE','OVERDRAFT']).optional()});
export const correctionPreviewSchema=correctionInputSchema.omit({requestId:true,reason:true});
export const correctionDecisionSchema=z.strictObject({requestId:idSchema,version:z.int().min(1),reason:z.string().trim().max(500).default('')});
export type ClosingPolicyInput=z.infer<typeof closingPolicySchema>;
export type ClosingQuery=z.infer<typeof closingQuerySchema>;
export type ClosingConfirm=z.infer<typeof closingConfirmSchema>;
export type ClosingReopen=z.infer<typeof closingReopenSchema>;
export type CorrectionInput=z.infer<typeof correctionInputSchema>;
export type CorrectionPreviewInput=z.infer<typeof correctionPreviewSchema>;
export interface ClosingPolicyRecord extends Omit<ClosingPolicyInput,'requestId'|'reason'>{}
export interface ClosingTotals{gross:string;refunds:string;contractFees:string;consumption:string;expenses:string;wages:string;settlementAdjustments:string;purchaseDue:string;supplierRefundDue:string;expenseDue:string|null;marketDue:string;stocks:{itemId:string;name:string;unitName:string;quantity:string;value:string}[];accounts:{id:string;name:string;opening:string|null;balance:string|null;restricted:boolean}[]}
export interface ClosingIssue{code:string;title:string;detail:string;action:'sales'|'inventory'|'documents'|'expenses'|'finance'|'funds'|'policy'|'closing'|null;date?:string}
export interface ClosingCheck extends ClosingQuery{version:number;closed:boolean;correctionOnly:boolean;token:string;policy:ClosingPolicyRecord|null;earliestDate:string|null;blockers:ClosingIssue[];warnings:ClosingIssue[];needsNoTrading:boolean;needsNoConsumption:boolean;latestSnapshotId:string|null;totals:ClosingTotals}
export interface ClosingRecord{ id:string;grain:'DAY'|'MONTH';key:string;version:number;action:'CLOSE'|'REOPEN';reason:string;createdAt:string;actorName:string;totals:ClosingTotals|null;noTrading:boolean;noConsumption:boolean;declarationReason:string }
export interface CorrectionPreview{kind:CorrectionInput['kind'];sourceId:string;title:string;businessDate:string;fingerprint:string;sourceDocumentId:string|null;accountId:string|null;cashDelta:string;balanceDelta:string;costDelta:string;effects:string[];storeNames:string[]}
export interface CorrectionRecord{ id:string;kind:CorrectionInput['kind'];sourceId:string;sourceDocumentId:string|null;status:'PENDING'|'APPROVED'|'REJECTED';version:number;reason:string;decisionReason:string;businessDate:string;createdAt:string;createdBy:string;preview:CorrectionPreview;reversalDocumentId:string|null;replacementDocumentId:string|null }
const draftMoney=z.union([z.literal(''),decimalString]);
export const correctionDraftSchema=correctionInputSchema.extend({reason:z.string().max(500),replacementAmount:draftMoney.optional(),replacementLines:z.array(z.strictObject({lineId:idSchema,quantity:draftMoney,unitPrice:draftMoney})).max(100).optional(),openingAmount:draftMoney.optional()});
