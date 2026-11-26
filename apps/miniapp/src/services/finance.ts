import type { AccountLedger, AccountOpeningInput, FinanceAccount, FinanceOverview, MarketCashInput, MarketSettlementRecord, PageResult, ReconciliationInput, ReconciliationPreviewInput, ReconciliationQuote, ReconciliationSource, SupplierRefundInput } from '@store-ledger/contracts';
import { authorizedRequest } from './api';
const path = (org: string, store: string) => `/orgs/${encodeURIComponent(org)}/stores/${encodeURIComponent(store)}/finance`;
const cursorQuery = (cursor?: string) => cursor ? '?cursor=' + encodeURIComponent(cursor) : '';
export const financeApi = {
  overview: (o: string, s: string) => authorizedRequest<FinanceOverview>(path(o,s)+'/overview','GET'),
  sources: (o: string, s: string, cursor?: string) => authorizedRequest<PageResult<ReconciliationSource>>(path(o,s)+'/sources'+cursorQuery(cursor),'GET'),
  settlements: (o: string, s: string, cursor?: string) => authorizedRequest<PageResult<MarketSettlementRecord>>(path(o,s)+'/settlements'+cursorQuery(cursor),'GET'),
  settlement: (o: string, s: string, id: string) => authorizedRequest<MarketSettlementRecord>(path(o,s)+'/settlements/'+id,'GET'),
  preview: (o: string, s: string, input: ReconciliationPreviewInput) => authorizedRequest<ReconciliationQuote>(path(o,s)+'/preview','POST',input),
  reconcile: (o: string, s: string, input: ReconciliationInput) => authorizedRequest<MarketSettlementRecord>(path(o,s)+'/settlements','POST',input),
  cashPreview: (o:string,s:string,input:MarketCashInput)=>authorizedRequest<{amount:string;allocations:{settlementId:string;amount:string;balanceAfter:string}[]}>(path(o,s)+'/cash-preview','POST',input),
  cash: (o: string, s: string, input: MarketCashInput) => authorizedRequest<{id:string;amount:string}>(path(o,s)+'/cash','POST',input),
  refund: (o: string, s: string, id: string, input: SupplierRefundInput) => authorizedRequest<{id:string;amount:string}>(path(o,s)+'/payables/'+id+'/refunds','POST',input),
  accounts: (o: string, s: string) => authorizedRequest<FinanceAccount[]>(path(o,s)+'/accounts','GET'),
  opening: (o: string, s: string, id: string, input: AccountOpeningInput) => authorizedRequest<{accountId:string}>(path(o,s)+'/accounts/'+id+'/opening','POST',input),
  ledger: (o: string, s: string, id: string, cursor?: string) => authorizedRequest<AccountLedger>(path(o,s)+'/accounts/'+id+'/ledger'+cursorQuery(cursor),'GET'),
};
export async function collectFinancePages<T>(load: (cursor?:string)=>Promise<PageResult<T>>):Promise<T[]> { const result:T[]=[];let cursor:string|undefined;do{const page=await load(cursor);result.push(...page.items);cursor=page.nextCursor??undefined;}while(cursor);return result; }
