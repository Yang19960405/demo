import type { ReportResult,ReportFilter,ReportEntries,ReportEntriesQuery } from '@store-ledger/contracts';
import { authorizedRequest } from './api';
export function reportQuery(q:ReportFilter|ReportEntriesQuery){return Object.entries(q).filter(([,v])=>v!==undefined).map(([k,v])=>encodeURIComponent(k)+'='+encodeURIComponent(Array.isArray(v)?v.join(','):String(v))).join('&');}
export const reportsApi={get:(o:string,q:ReportFilter)=>authorizedRequest<ReportResult>('/orgs/'+o+'/reports?'+reportQuery(q),'GET'),entries:(o:string,q:ReportEntriesQuery)=>authorizedRequest<ReportEntries>('/orgs/'+o+'/reports/entries?'+reportQuery(q),'GET')};
