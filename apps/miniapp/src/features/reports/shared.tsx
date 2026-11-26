import { Text,View } from '@tarojs/components';
import type { ReportFilter,ReportMetrics,ReportEntry } from '@store-ledger/contracts';
import { businessNavigate } from '../ledger/shared';
export const today=()=>new Date(Date.now()+28800000).toISOString().slice(0,10);
export function reportParams(f:ReportFilter){return{start:f.start,end:f.end,...(f.storeIds?{storeIds:f.storeIds.join(',')}:{})};}
export const amount=(v:string|null)=>v===null?'尚未记录':'¥'+v;
export function ProfitBreakdown({m}:{m:ReportMetrics}){return <View className='ledger-detail'><Text>净营业额 {amount(m.netSales)}</Text><Text>减：已记原料领用 ¥{m.consumption}</Text><Text>减：退货成本差额 ¥{m.inventoryVariance}</Text><Text>经营毛利 {amount(m.grossProfit)}</Text><Text>减：合同扣费 ¥{m.contractFees}</Text><Text>减：费用与工资 ¥{m.expenses}</Text><Text>减：结算费用调整 ¥{m.settlementAdjustments}</Text><Text className='ledger-amount'>经营利润 {amount(m.profit)}</Text><Text className='auth-page__hint'>采购和付款不重复扣成本；费用按确认月分到每天，月末接尾差。未录齐时只是已登记数的参考。</Text></View>;}
export function openReportEntry(org:string,e:ReportEntry){if(e.documentId){businessNavigate(e.documentType==='EXPENSE'||e.documentType==='PAYROLL'?'expense-edit':e.documentType==='SALE'||e.documentType==='SALE_REFUND'?'sales-edit':'document-edit',org,e.documentId,{sourceStoreId:e.sourceStoreId??e.storeId});}else if(e.correctionId)businessNavigate('correction',org,e.correctionId,{sourceStoreId:e.storeId});else if(e.settlementId)businessNavigate('settlement-edit',org,e.settlementId,{sourceStoreId:e.storeId});}
