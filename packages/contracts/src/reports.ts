import { z } from 'zod';
import { idSchema } from './access.js';
const date=z.iso.date().refine(v=>v.startsWith('20'));
const stores=z.preprocess(v=>typeof v==='string'?v.split(',').filter(Boolean):v,z.array(idSchema).min(1).max(200).refine(v=>new Set(v).size===v.length).optional());
export const reportFilterSchema=z.strictObject({start:date,end:date,storeIds:stores}).refine(v=>v.start<=v.end&&new Date(v.end).getTime()-new Date(v.start).getTime()<366*86400000,'最多查看366天');
export type ReportFilter=z.infer<typeof reportFilterSchema>;
export const reportKinds=['SALES','COST','EXPENSE','CASH'] as const;
export type ReportKind=typeof reportKinds[number];
export const reportEntriesSchema=z.strictObject({...reportFilterSchema.shape,kind:z.enum(reportKinds),cursor:z.string().max(200).optional(),token:z.string().length(64).optional()}).refine(v=>v.start<=v.end&&new Date(v.end).getTime()-new Date(v.start).getTime()<366*86400000);
export type ReportEntriesQuery=z.infer<typeof reportEntriesSchema>;
export interface ReportMetrics {gross:string|null;refunds:string;netSales:string|null;consumption:string;inventoryVariance:string;contractFees:string;expenses:string;wages:string;settlementAdjustments:string;grossProfit:string|null;profit:string|null;expectedSettlement:string|null;cashIn:string|null;cashOut:string|null;cashRestricted:boolean;stockValue:string;hasStock:boolean;hasSales:boolean;hasConsumption:boolean;hasExpenses:boolean}
export interface ReportQuality {missingSalesDays:number;missingUsageDays:number;pendingDocuments:number;pendingCorrections:number;estimateCount:number;closedDays:number;expectedDays:number;verified:boolean;policyMissing:boolean;messages:string[]}
export interface ReportEntry {id:string;kind:ReportKind;storeId:string;storeName:string;date:string;title:string;amount:string;documentId:string|null;sourceStoreId:string|null;documentType:string|null;correctionId:string|null;settlementId:string|null;note:string;restricted:boolean;derived:boolean}
export interface ReportStore {id:string;name:string;metrics:ReportMetrics;quality:ReportQuality;versions:{grain:'DAY'|'MONTH';key:string;version:number;recordId:string|null;current:boolean}[]}
export interface ReportProduct {itemId:string;name:string;unitName:string;gross:string;quantity:string|null;quantityComplete:boolean}
export interface ReportResult {filter:ReportFilter;generatedAt:string;token:string;metrics:ReportMetrics;quality:ReportQuality;stores:ReportStore[];availableStores:{id:string;name:string;canExport:boolean}[];daily:{date:string;metrics:ReportMetrics}[];products:ReportProduct[];unassignedSales:string;unassignedRefunds:string;categories:{name:string;amount:string}[];stocks:{storeId:string;storeName:string;itemId:string;name:string;unitName:string;quantity:string;value:string}[];canExport:boolean;basis:string}
export interface ReportEntries {filter:ReportFilter;kind:ReportKind;token:string;items:ReportEntry[];nextCursor:string|null;restrictedCash:boolean}
