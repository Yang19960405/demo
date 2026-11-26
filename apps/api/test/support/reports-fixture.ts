import type { TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import type { DocumentRecord,ReportFilter,ReportResult,ReportEntries,ReportKind } from '@store-ledger/contracts';
import { closingFixture } from './closing-fixture.js';
export async function reportsFixture(t:TestContext){const f=await closingFixture(t),reportRoot='/orgs/'+f.org.orgId+'/reports',date=new Date(f.today.slice(0,7)+'-01');date.setUTCDate(0);const end=date.toISOString().slice(0,10),start=end.slice(0,7)+'-01',filter:ReportFilter={start,end};
 const query=(q:object)=>Object.entries(q).filter(([,v])=>v!==undefined).map(([k,v])=>encodeURIComponent(k)+'='+encodeURIComponent(Array.isArray(v)?v.join(','):String(v))).join('&');
 async function report(q:Partial<ReportFilter>={},token=f.token){const r=await f.request<ReportResult>(reportRoot+'?'+query({...filter,...q}),undefined,token);assert.equal(r.status,200,JSON.stringify(r.payload));return r.data!;}
 async function entries(kind:ReportKind='SALES',q:object={},token=f.token){return f.request<ReportEntries>(reportRoot+'/entries?'+query({...filter,kind,...q}),undefined,token);}
 async function stockSample(){const u=await f.req<{id:string}>('/units',{requestId:randomUUID(),name:'kg'}),unit=u.data!,supplier=(await f.req<{id:string}>('/suppliers',{requestId:randomUUID(),name:'测试供货商',contactName:'',phone:'',note:''})).data!,item=(await f.req<{id:string}>('/items',{requestId:randomUUID(),kind:'MATERIAL',name:'原料鸡肉',baseUnitId:unit.id,referencePrice:null,units:[{unitId:unit.id,factor:'1'}]})).data!;
  async function post(type:'STOCK_OPENING'|'PURCHASE'|'CONSUMPTION',quantity:string,price:string){const c=(await f.doc<DocumentRecord>('',{requestId:randomUUID(),type,businessDate:end})).data!;const r=await f.doc<DocumentRecord>('/'+c.id+'/finish',{requestId:randomUUID(),version:c.version,businessDate:end,supplierId:type==='PURCHASE'?supplier.id:null,sourceDocumentId:null,accountId:null,paidAmount:'',note:'',customValues:{},lines:[{id:randomUUID(),itemId:item.id,unitId:unit.id,quantity,unitPrice:price,sourceLineId:null}],completion:'POST'});assert.equal(r.status,200,JSON.stringify(r.payload));return r.data!;}
  await post('STOCK_OPENING','20','10');const purchase=await post('PURCHASE','30','12');await post('CONSUMPTION','25','');return{item,purchase,post};}
 async function sample(){await f.rule();const sale=await f.posted('1000',{businessDate:end});await f.refund(sale,'100',{businessDate:end});const stock=await stockSample();await f.expense('100','PAYROLL',{serviceMonth:end.slice(0,7)},end);for(const amount of ['20','30','30'])await f.expense(amount,'EXPENSE',{serviceMonth:end.slice(0,7)},end);return{sale,...stock};}
 return{...f,reportRoot,filter,start,end,report,entries,sample,stockSample,query};
}
