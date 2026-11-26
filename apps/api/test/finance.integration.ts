import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import type { AccountLedger, DocumentRecord, ExpenseSummary, FinanceAccount, MarketSettlementRecord, PageResult, PayableRecord, ReconciliationQuote } from '@store-ledger/contracts';
import { financeFixture } from './support/finance-fixture.js';
import { documentFixture } from './support/document-fixture.js';
import { dec } from '../src/common/decimal.js';
import { expensesFixture } from './support/expenses-fixture.js';

test('54 expected versus 55 actual previews 1 adjustment and confirms cost once, keeping sales rule and receivable immutable',async t=>{
 const f=await financeFixture(t);await f.sample();const original=await f.db.salesReceivable.findFirstOrThrow({where:{storeId:f.org.storeId}}),input=await f.reconciliationInput({actualFee:'55'});
 const{requestId:_k,confirmAdjustment:_c,cash:_a,...preview}=input;
 await f.db.storePeriod.deleteMany({where:{storeId:f.org.storeId,month:f.today.slice(0,7)}});
 const q=await f.fin<ReconciliationQuote>('/preview',preview);assert.equal(await f.db.storePeriod.count({where:{storeId:f.org.storeId}}),0);assert.equal(q.status,200,JSON.stringify(q.payload));assert.equal(q.data!.expectedFee,'54.00');assert.equal(q.data!.feeDifference,'1.00');assert.equal(q.data!.finalExpected,'845.00');assert.equal(await f.db.marketSettlement.count({where:{storeId:f.org.storeId}}),0);
 const r=await f.fin<MarketSettlementRecord>('/settlements',input);assert.equal(r.status,200,JSON.stringify(r.payload));assert.equal(r.data!.balance,'845.00');const replay=await f.fin<MarketSettlementRecord>('/settlements',input);assert.equal(replay.data!.id,r.data!.id);assert.equal(await f.db.settlementAdjustment.count({where:{storeId:f.org.storeId}}),1);
 const current=await f.db.salesReceivable.findUniqueOrThrow({where:{id:original.id}});assert.equal(current.fee.toFixed(2),'54.00');assert.equal(current.expected.toFixed(2),'846.00');assert.equal(current.version,original.version);
 const summary=await f.request<ExpenseSummary>(f.root+'/expenses/summary?month='+f.today.slice(0,7),undefined,f.token);assert.equal(summary.data!.total,'1.00');assert.equal(summary.data!.entries[0]!.settlementId,r.data!.id);
});
test('partial actual receipts only clear settlement, exact replay is safe, stale and excessive receipts leave cash unchanged',async t=>{
 const f=await financeFixture(t);await f.sample();const row=await f.reconcile({actualFee:'55'}),account=await f.account();
 const input={requestId:randomUUID(),businessDate:f.today,accountId:account.id,direction:'IN',note:'本次到账500',allocations:[{settlementId:row.id,version:row.version,amount:'500'}]};
 const a=await f.fin('/cash',input),b=await f.fin('/cash',input);assert.equal(a.status,200,JSON.stringify(a.payload));assert.deepEqual(b.data,a.data);
 let saved=(await f.fin<MarketSettlementRecord>('/settlements/'+row.id)).data!;assert.equal(saved.balance,'345.00');assert.equal(saved.received,'500.00');
 assert.equal((await f.fin('/cash',{...input,requestId:randomUUID()})).status,409);
 assert.equal((await f.fin('/cash',{...input,requestId:randomUUID(),allocations:[{settlementId:row.id,version:saved.version,amount:'346'}]})).status,422);
 assert.equal(await f.db.marketCash.count({where:{storeId:f.org.storeId}}),1);assert.equal(await f.db.salesPosting.count({where:{storeId:f.org.storeId}}),2);assert.equal(await f.db.stockMovement.count({where:{storeId:f.org.storeId}}),0);assert.equal(await f.db.settlementAdjustment.count({where:{storeId:f.org.storeId}}),1);
});
test('one real receipt allocates across multiple settlements with exact sum and rolls all allocations back on one invalid line',async t=>{
 const f=await financeFixture(t);await f.rule({percentage:'0',channel:'甲超市'});await f.rule({percentage:'0',channel:'乙超市'});await f.posted('10',{}, {channel:'甲超市'});await f.posted('20',{}, {channel:'乙超市'});
 const sources=await f.sources(),a=await f.reconcile({sources:[{id:sources[0]!.id,version:sources[0]!.version}],actualFee:'0'}),b=await f.reconcile({actualFee:'0'}),account=await f.account();
 const body={requestId:randomUUID(),businessDate:f.today,accountId:account.id,direction:'IN',note:'合并到账',allocations:[{settlementId:a.id,version:1,amount:'5'},{settlementId:b.id,version:1,amount:'5'}]};
 assert.equal((await f.fin('/cash',{...body,allocations:[body.allocations[0],{...body.allocations[1],amount:'100'}]})).status,422);assert.equal(await f.db.marketCash.count({where:{storeId:f.org.storeId}}),0);
 const r=await f.fin<{amount:string}>('/cash',body);assert.equal(r.status,200,JSON.stringify(r.payload));assert.equal(r.data!.amount,'10.00');assert.equal(await f.db.marketCashAllocation.count({where:{storeId:f.org.storeId}}),2);
 const aNow=await f.db.marketSettlement.findUniqueOrThrow({where:{id:a.id}});assert.equal(aNow.balance.toFixed(2),dec(a.finalExpected).sub('5').toFixed(2));
});
test('concurrent reconciliation cannot consume the same source twice and altered replay is refused',async t=>{
 const f=await financeFixture(t);await f.sample();const input=await f.reconciliationInput();const races=await Promise.all([f.fin('/settlements',input),f.fin('/settlements',{...input,requestId:randomUUID()})]);assert.deepEqual(races.map(r=>r.status).sort(),[200,409]);assert.equal(await f.db.marketSettlementLine.count({where:{storeId:f.org.storeId}}),1);assert.equal((await f.fin('/settlements',{...input,actualFee:'55'})).status,409);
});
test('after reconciling a detail source, later sale/refund reconciles only the unconsumed delta',async t=>{
 const f=await financeFixture(t);await f.rule();const a=await f.posted('',{}, {mode:'DETAIL',lines:[f.line('100')]}),first=await f.reconcile({actualFee:'6'});assert.equal(first.finalExpected,'94.00');
 await f.posted('',{}, {mode:'DETAIL',lines:[f.line('200')]});let sources=await f.sources();assert.equal(sources[0]!.gross,'200.00');assert.equal(sources[0]!.fee,'12.00');const second=await f.reconcile({actualFee:'12'});assert.equal(second.finalExpected,'188.00');
 await f.refund(a,'100');sources=await f.sources();assert.equal(sources[0]!.refunds,'100.00');assert.equal(sources[0]!.expected,'-94.00');const third=await f.reconcile({actualFee:'6',feeDirection:'RETURN'});assert.equal(third.finalExpected,'-94.00');assert.equal((await f.sources()).length,0);
});
test('cross-period reconciliation posts the adjustment in an open month and never rewrites a closed sales month',async t=>{
 const f=await financeFixture(t);await f.rule();const prior=new Date(f.today.slice(0,7)+'-01');prior.setUTCDate(0);const date=prior.toISOString().slice(0,10);await f.posted('1000',{businessDate:date});const old=await f.db.salesReceivable.findFirstOrThrow({where:{storeId:f.org.storeId}});await f.db.storePeriod.update({where:{storeId_month:{storeId:f.org.storeId,month:date.slice(0,7)}},data:{closed:true}});
 const row=await f.reconcile({actualFee:'61'});assert.equal(row.adjustment,'1.00');assert.equal((await f.db.salesReceivable.findUniqueOrThrow({where:{id:old.id}})).version,old.version);assert.equal((await f.db.settlementAdjustment.findUniqueOrThrow({where:{settlementId:row.id}})).businessDate.toISOString().slice(0,10),f.today);
});
test('negative cross-period refund settles as money paid back, wrong direction fails and the original closed receivable stays intact',async t=>{
 const f=await financeFixture(t);await f.rule();const prior=new Date(f.today.slice(0,7)+'-01');prior.setUTCDate(0);const date=prior.toISOString().slice(0,10),sale=await f.posted('1000',{businessDate:date});await f.db.storePeriod.update({where:{storeId_month:{storeId:f.org.storeId,month:date.slice(0,7)}},data:{closed:true}});await f.refund(sale,'100');const sources=await f.sources(),negative=sources.find(s=>s.expected==='-94.00')!;assert.ok(negative);const row=await f.reconcile({sources:[{id:negative.id,version:negative.version}],actualFee:'6',feeDirection:'RETURN'}),account=await f.account();
 const body={requestId:randomUUID(),businessDate:f.today,accountId:account.id,direction:'IN',note:'退回超市',allocations:[{settlementId:row.id,version:1,amount:'94'}]};assert.equal((await f.fin('/cash',body)).status,422);const paid=await f.fin<{amount:string}>('/cash',{...body,direction:'OUT'});assert.equal(paid.status,200,JSON.stringify(paid.payload));assert.equal(paid.data!.amount,'-94.00');assert.equal((await f.fin<MarketSettlementRecord>('/settlements/'+row.id)).data!.balance,'0.00');
});
test('missing confirmation/reason, invalid account and excessive initial receipt all roll reconciliation and adjustment back',async t=>{
 const f=await financeFixture(t);await f.sample();const input=await f.reconciliationInput({actualFee:'55'});for(const body of [{...input,reason:''},{...input,confirmAdjustment:false},{...input,cash:{accountId:randomUUID(),amount:'100'}}])assert.equal((await f.fin('/settlements',body)).status,422);
 const account=await f.account();assert.equal((await f.fin('/settlements',{...input,cash:{accountId:account.id,amount:'846'}})).status,422);assert.equal(await f.db.marketSettlement.count({where:{storeId:f.org.storeId}}),0);assert.equal(await f.db.settlementAdjustment.count({where:{storeId:f.org.storeId}}),0);assert.equal(await f.db.marketCash.count({where:{storeId:f.org.storeId}}),0);
});
test('closed periods and unauthorized readers block new reconciliation/cash/opening before any side effect',async t=>{
 const f=await financeFixture(t);await f.sample();const input=await f.reconciliationInput(),account=await f.account(),viewer=await f.member('SHAREHOLDER');assert.equal((await f.fin('/settlements',input,viewer.tokens.accessToken)).status,403);
 await f.db.storePeriod.upsert({where:{storeId_month:{storeId:f.org.storeId,month:f.today.slice(0,7)}},create:{orgId:f.org.orgId,storeId:f.org.storeId,month:f.today.slice(0,7),closed:true},update:{closed:true}});
 assert.equal((await f.fin('/settlements',input)).error!.code,'PERIOD_CLOSED');assert.equal((await f.fin('/accounts/'+account.id+'/opening',{requestId:randomUUID(),businessDate:f.today,amount:'0',direction:'POSITIVE',reason:'清点'})).error!.code,'PERIOD_CLOSED');assert.equal(await f.db.marketSettlement.count({where:{storeId:f.org.storeId}}),0);
});
test('actual supplier refund clears only existing refund receivable, preserves stock/cost, and cannot over-refund or replay differently',async t=>{
 const f=await documentFixture(t),account=await f.account(),purchase=await f.posted(await f.draft('PURCHASE','10','10',{paidAmount:'100',accountId:account.id})),line=await f.db.purchaseLine.findFirstOrThrow({where:{documentId:purchase.id}});
 await f.posted(await f.draft('PURCHASE_RETURN','10','',{sourceDocumentId:purchase.id,lines:[{id:randomUUID(),itemId:f.item.id,unitId:f.unit.id,quantity:'10',unitPrice:'',sourceLineId:line.id}]}));const payable=await f.db.payable.findUniqueOrThrow({where:{documentId:purchase.id}}),url=f.root+'/finance/payables/'+payable.id+'/refunds',body={requestId:randomUUID(),version:payable.version,accountId:account.id,businessDate:f.today,amount:'70',note:'先到账70'};
 assert.equal((await f.request(url,body,f.token)).status,200);assert.equal((await f.request(url,body,f.token)).status,200);const updated=await f.db.payable.findUniqueOrThrow({where:{id:payable.id}});assert.equal(updated.balance.toFixed(2),'-30.00');assert.equal((await f.request(url,{...body,requestId:randomUUID(),version:updated.version,amount:'31'},f.token)).status,422);assert.equal((await f.request(url,{...body,requestId:randomUUID(),version:updated.version,amount:'30'},f.token)).status,200);assert.equal((await f.db.payable.findUniqueOrThrow({where:{id:payable.id}})).balance.toFixed(2),'0.00');assert.equal(await f.db.stockMovement.count({where:{storeId:f.org.storeId}}),2);assert.equal(await f.db.payment.count({where:{storeId:f.org.storeId}}),1);
});
test('unknown opening never becomes zero balance; explicit opening and later money derive balance, account rename preserves historic cash snapshot',async t=>{
 const f=await financeFixture(t),account=await f.account();let accounts=(await f.fin<FinanceAccount[]>('/accounts')).data!;assert.equal(accounts[0]!.balance,null);
 const body={requestId:randomUUID(),businessDate:f.today,amount:'100',direction:'POSITIVE',reason:'银行余额核对'};assert.equal((await f.fin('/accounts/'+account.id+'/opening',body)).status,200);assert.equal((await f.fin('/accounts/'+account.id+'/opening',body)).status,200);assert.equal((await f.fin('/accounts/'+account.id+'/opening',{...body,requestId:randomUUID()})).status,409);
 await f.sample();await f.reconcile({cash:{accountId:account.id,amount:'500'}});assert.equal((await f.fin<FinanceAccount[]>('/accounts')).data![0]!.balance,'600.00');
 await f.request(f.root+'/inventory/accounts/'+account.id,{name:'新的账户名称',status:'DISABLED',version:1},f.token,'PATCH');const ledger=(await f.fin<AccountLedger>('/accounts/'+account.id+'/ledger')).data!;assert.equal(ledger.items[0]!.accountName,'门店收款账户');assert.equal((await f.fin<FinanceAccount[]>('/accounts')).data![0]!.status,'DISABLED');
});
test('wage cash entries and derived account totals are hidden without payroll grants, including direct ledger access',async t=>{
 const f=await expensesFixture(t),account=await f.account(),employeeId=await f.employee(),wage=await f.create('PAYROLL');const posted=await f.finish(wage,{employeeId,amount:'3000'},{paidAmount:'100',accountId:account.id});assert.equal(posted.status,200,JSON.stringify(posted.payload));const viewer=await f.member('SHAREHOLDER'),url=f.root+'/finance/accounts';
 const accounts=(await f.request<FinanceAccount[]>(url,undefined,viewer.tokens.accessToken)).data!;assert.equal(accounts[0]!.restricted,true);assert.equal(accounts[0]!.inflow,null);assert.equal(accounts[0]!.outflow,null);assert.equal(accounts[0]!.balance,null);
 const ledger=(await f.request<AccountLedger>(url+'/'+account.id+'/ledger',undefined,viewer.tokens.accessToken)).data!;assert.equal(ledger.restricted,true);assert.deepEqual(ledger.items,[]);assert.equal(JSON.stringify(ledger).includes(wage.id),false);assert.equal((await f.request<AccountLedger>(url+'/'+account.id+'/ledger',undefined,f.token)).data!.items.length,1);assert.equal((await f.request(url+'/'+randomUUID()+'/ledger',undefined,f.token)).status,404);
});
test('cash ledger pagination never drops or duplicates entries and totals remain exact across all pages',async t=>{
 const f=await financeFixture(t);await f.rule({percentage:'0'});await f.posted('100');const row=await f.reconcile({actualFee:'0'}),account=await f.account();for(let i=0;i<52;i++){const r=await f.fin('/cash',{requestId:randomUUID(),businessDate:f.today,accountId:account.id,direction:'IN',note:'分次到账',allocations:[{settlementId:row.id,version:i+1,amount:'1'}]});assert.equal(r.status,200,JSON.stringify(r.payload));}
 const a=(await f.fin<AccountLedger>('/accounts/'+account.id+'/ledger')).data!,b=(await f.fin<AccountLedger>('/accounts/'+account.id+'/ledger?cursor='+encodeURIComponent(a.nextCursor!))).data!;assert.equal(a.items.length,50);assert.equal(b.items.length,2);assert.equal(new Set([...a.items,...b.items].map(i=>i.id)).size,52);assert.equal((await f.fin<FinanceAccount[]>('/accounts')).data![0]!.inflow,'52.00');
});
test('other deductions use configurable historical names and only their incremental cost appears once in expense and daily views',async t=>{
 const f=await financeFixture(t);await f.sample();const category=await f.req<{id:string}>('/categories',{requestId:randomUUID(),name:'清洁服务',parentId:null});const row=await f.reconcile({deductions:[{categoryId:category.data!.id,amount:'5'}]});assert.equal(row.otherTotal,'5.00');assert.equal(row.finalExpected,'841.00');await f.req('/categories/'+category.data!.id,{name:'旧分类新名',status:'DISABLED',version:1,parentId:null},'PATCH');const saved=(await f.fin<MarketSettlementRecord>('/settlements/'+row.id)).data!;assert.equal(saved.deductions[0]!.name,'清洁服务');const daily=(await f.request<{date:string;expenses:string}[]>(f.root+'/expenses/daily?month='+f.today.slice(0,7),undefined,f.token)).data!;assert.equal(daily.find(d=>d.date===f.today)!.expenses,'5.00');
});
