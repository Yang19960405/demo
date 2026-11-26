import type { TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import type { FundsAccountRecord, MarketSettlementRecord, PageResult, ReconciliationInput, ReconciliationSource } from '@store-ledger/contracts';
import { salesFixture } from './sales-fixture.js';
export async function financeFixture(t:TestContext){
 const f=await salesFixture(t),finance=f.root+'/finance';
 const req=<T>(tail:string,body?:object,token=f.token,method?:string)=>f.request<T>(finance+tail,body,token,method);
 async function account(name='门店收款账户'){const r=await f.request<FundsAccountRecord>(f.root+'/inventory/accounts',{requestId:randomUUID(),name},f.token);assert.equal(r.status,200,JSON.stringify(r.payload));return r.data!;}
 async function sources(){const r=await req<PageResult<ReconciliationSource>>('/sources');assert.equal(r.status,200);return r.data!.items;}
 async function input(changes:Partial<ReconciliationInput>={}):Promise<ReconciliationInput>{return{requestId:randomUUID(),businessDate:f.today,sources:(await sources()).map(s=>({id:s.id,version:s.version})),actualFee:'54',feeDirection:'DEDUCT',deductions:[],reason:'按超市实际结算单核对',confirmAdjustment:true,cash:null,...changes};}
 async function reconcile(changes:Partial<ReconciliationInput>={}){const r=await req<MarketSettlementRecord>('/settlements',await input(changes));assert.equal(r.status,200,JSON.stringify(r.payload));return r.data!;}
 async function sample(){await f.rule();const sale=await f.posted('1000');await f.refund(sale,'100');return sale;}
 return{...f,finance,fin:req,account,sources,reconciliationInput:input,reconcile,sample};
}
