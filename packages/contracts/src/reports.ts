import { z } from 'zod';
import { idSchema } from './access.js';
const date=z.iso.date().refine(v=>v.startsWith('20'));
const stores=z.preprocess(v=>typeof v==='string'?v.split(',').filter(Boolean):v,z.array(idSchema).min(1).max(200).refine(v=>new Set(v).size===v.length).optional());
export const reportMonthSchema=z.string().regex(/^20\d{2}-(0[1-9]|1[0-2])$/);
export function reportMonthRange(month:string){reportMonthSchema.parse(month);return{start:month+'-01',end:new Date(Date.UTC(Number(month.slice(0,4)),Number(month.slice(5,7)),0)).toISOString().slice(0,10)};}
// Keep date-shaped source links compatible, but every live report is one month.
export const reportFilterSchema=z.strictObject({start:date,end:date,storeIds:stores}).refine(v=>v.start<=v.end&&v.start.slice(0,7)===v.end.slice(0,7),'请选择同一个月份');
export type ReportFilter=z.infer<typeof reportFilterSchema>;
export const reportKinds=['SALES','COST','EXPENSE','CASH'] as const;
export type ReportKind=typeof reportKinds[number];
export const reportEntriesSchema=z.strictObject({...reportFilterSchema.shape,kind:z.enum(reportKinds),cursor:z.string().max(200).optional(),token:z.string().length(64).optional()}).refine(v=>v.start<=v.end&&v.start.slice(0,7)===v.end.slice(0,7),'请选择同一个月份');
export type ReportEntriesQuery=z.infer<typeof reportEntriesSchema>;
export interface ReportMetrics {gross:string|null;refunds:string;netSales:string|null;consumption:string;inventoryVariance:string;contractFees:string;expenses:string;wages:string;settlementAdjustments:string;grossProfit:string|null;profit:string|null;expectedSettlement:string|null;cashIn:string|null;cashOut:string|null;cashRestricted:boolean;stockValue:string;hasStock:boolean;hasSales:boolean;hasConsumption:boolean;hasExpenses:boolean}
export interface ReportQuality {missingSalesDays:number;missingUsageDays:number;pendingDocuments:number;pendingCorrections:number;estimateCount:number;closedDays:number;expectedDays:number;verified:boolean;policyMissing:boolean;messages:string[]}
export interface ReportEntry {id:string;kind:ReportKind;storeId:string;storeName:string;date:string;title:string;amount:string;documentId:string|null;sourceStoreId:string|null;documentType:string|null;correctionId:string|null;settlementId:string|null;note:string;restricted:boolean;derived:boolean}
export interface ReportStore {id:string;name:string;metrics:ReportMetrics;quality:ReportQuality;versions:{grain:'DAY'|'MONTH';key:string;version:number;recordId:string|null;current:boolean}[]}
export interface ReportProduct {itemId:string;name:string;unitName:string;gross:string;quantity:string|null;quantityComplete:boolean}
export interface ReportResult {filter:ReportFilter;generatedAt:string;asOf?:string;token:string;metrics:ReportMetrics;quality:ReportQuality;stores:ReportStore[];availableStores:{id:string;name:string;canExport:boolean}[];/** V1 snapshot compatibility only; live monthly reports return an empty array. */ daily?:{date:string;metrics:ReportMetrics}[];products:ReportProduct[];unassignedSales:string;unassignedRefunds:string;categories:{name:string;amount:string}[];stocks:{storeId:string;storeName:string;itemId:string;name:string;unitName:string;quantity:string;value:string}[];canExport:boolean;basis:string}
export interface ReportEntries {filter:ReportFilter;kind:ReportKind;token:string;items:ReportEntry[];nextCursor:string|null;restrictedCash:boolean}
