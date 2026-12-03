import { Text,View } from '../../platform/elements';
import type { ReportFilter,ReportMetrics,ReportEntry } from '@store-ledger/contracts';
import { reportMonthRange, reportMonthSchema } from '@store-ledger/contracts';
import { businessNavigate } from '../ledger/shared';
export const today=()=>new Date(Date.now()+28800000).toISOString().slice(0,10);
export function monthlyReportFilter(params:Record<string,string|undefined>, currentStoreId?:string):ReportFilter {
 const candidate=params.month??params.end?.slice(0,7)??params.start?.slice(0,7)??today().slice(0,7);
 const month=reportMonthSchema.safeParse(candidate).success?candidate:today().slice(0,7);
 return {...reportMonthRange(month),...(params.storeIds?{storeIds:params.storeIds.split(',')}:currentStoreId?{storeIds:[currentStoreId]}:{})};
}
export function reportParams(f:ReportFilter){return{start:f.start,end:f.end,...(f.storeIds?{storeIds:f.storeIds.join(',')}:{})};}
export const amount=(v:string|null)=>v===null?'尚未记录':'¥'+v;
export function ProfitBreakdown({m}:{m:ReportMetrics}){const rows=[['净营业额',m.netSales],['原料领用',m.consumption],['退货成本差额',m.inventoryVariance],['经营毛利',m.grossProfit],['合同扣费',m.contractFees],['费用工资',m.expenses],['结算费用调整',m.settlementAdjustments],['经营利润',m.profit]] as const;return <View className='reports-calculation'>{rows.map(([label,value])=><View key={label} className={'reports-value-row'+(label==='经营毛利'||label==='经营利润'?' reports-calculation__total':'')}><Text>{label}</Text><Text className='reports-number'>{amount(value)}</Text></View>)}<Text className='reports-caption'>净营业额减去原料、差额、扣费和费用，即为经营利润。未核定时仅供参考。</Text></View>;}
export function openReportEntry(org:string,e:ReportEntry){if(e.documentId){businessNavigate(e.documentType==='EXPENSE'||e.documentType==='PAYROLL'?'expense-edit':e.documentType==='SALE'||e.documentType==='SALE_REFUND'?'sales-edit':'document-edit',org,e.documentId,{sourceStoreId:e.sourceStoreId??e.storeId});}else if(e.correctionId)businessNavigate('correction',org,e.correctionId,{sourceStoreId:e.storeId});else if(e.settlementId)businessNavigate('settlement-edit',org,e.settlementId,{sourceStoreId:e.storeId});}
