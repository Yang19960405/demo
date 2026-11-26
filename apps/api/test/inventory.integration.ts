import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import type { DocumentRecord, PayableRecord, PurchaseLineRecord, PageResult } from '@store-ledger/contracts';
import { documentFixture } from './support/document-fixture.js';
test('sample ledger: opening 200 plus receipt 360, consume 280, inventory 25/280; later payments only clear payable', async t => {
  const f = await documentFixture(t);
  await f.posted(await f.draft('STOCK_OPENING','20','10'));
  const submitted = (await f.action(await f.draft(),'submit')).data!, postKey=randomUUID();
  const duplicatePosts=await Promise.all([f.action(submitted,'post',f.token,'',postKey),f.action(submitted,'post',f.token,'',postKey)]);assert.deepEqual(duplicatePosts.map(r=>r.status),[200,200]);const purchase=duplicatePosts[0]!.data!;assert.equal(await f.db.stockMovement.count({where:{documentId:purchase.id}}),1);
  let balance = await f.db.stockBalance.findUniqueOrThrow({ where: { storeId_itemId: { storeId: f.org.storeId, itemId: f.item.id } } }); assert.equal(balance.quantity.toString(),'50'); assert.equal(balance.value.toFixed(2),'560.00');
  const consumed = await f.posted(await f.draft('CONSUMPTION','25','')); assert.equal(consumed.total,'280.00');
  balance = await f.db.stockBalance.findUniqueOrThrow({ where: { storeId_itemId: { storeId: f.org.storeId, itemId: f.item.id } } }); assert.equal(balance.quantity.toString(),'25'); assert.equal(balance.value.toFixed(2),'280.00');
  const payable = await f.db.payable.findUniqueOrThrow({ where: { documentId: purchase.id } }), account = await f.account();
  const payment = { requestId: randomUUID(), version: payable.version, amount:'100', accountId:account.id, businessDate:f.today, note:'已付供应商' };
  const path = f.root + '/inventory/payables/' + payable.id + '/payments';
  assert.equal((await f.request(path,payment,f.token)).status,200); assert.equal((await f.request(path,payment,f.token)).status,200);
  assert.equal((await f.db.payable.findUniqueOrThrow({where:{id:payable.id}})).balance.toFixed(2),'260.00'); assert.equal(await f.db.payment.count({where:{payableId:payable.id}}),1);
  assert.equal(await f.db.stockMovement.count({where:{storeId:f.org.storeId}}),3); assert.equal((await f.db.document.findUniqueOrThrow({where:{id:consumed.id}})).total.toFixed(2),'280.00');
});
test('fully paid return records refund receivable, not cash receipt, with original disabled item/unit snapshot', async t => {
  const f = await documentFixture(t), account = await f.account();
  const purchase = await f.posted(await f.draft('PURCHASE','10','10',{paidAmount:'100',accountId:account.id}));
  const lines = (await f.request<PurchaseLineRecord[]>(f.root + '/inventory/purchases/' + purchase.id + '/lines',undefined,f.token)).data!;
  await f.req('/items/' + f.item.id,{kind:'MATERIAL',name:'停用原料',baseUnitId:f.unit.id,referencePrice:null,units:[{unitId:f.unit.id,factor:'1'}],status:'DISABLED',version:1},'PATCH');
  const returned = await f.posted(await f.draft('PURCHASE_RETURN','10','',{sourceDocumentId:purchase.id,lines:[{id:randomUUID(),itemId:f.item.id,unitId:f.unit.id,quantity:'10',unitPrice:'',sourceLineId:lines[0]!.id}]})); assert.equal(returned.total,'100.00');
  const payables = await f.request<PageResult<PayableRecord>>(f.root + '/inventory/payables',undefined,f.token); const payable = payables.data!.items[0]!; assert.equal(payable.amountDue,'0.00'); assert.equal(payable.refundReceivable,'100.00'); assert.equal(payable.paid,'100.00');
  assert.equal(await f.db.payment.count({where:{storeId:f.org.storeId}}),1);
  const balance = await f.db.stockBalance.findUniqueOrThrow({where:{storeId_itemId:{storeId:f.org.storeId,itemId:f.item.id}}});assert.equal(balance.quantity.toString(),'0');assert.equal(balance.value.toString(),'0');
});
test('return uses current weighted inventory value and original supplier credit; variance is explicit', async t => {
  const f=await documentFixture(t); const original=await f.posted(await f.draft('PURCHASE','20','10'));await f.posted(await f.draft('PURCHASE','20','20'));
  const line=await f.db.purchaseLine.findFirstOrThrow({where:{documentId:original.id}});
  const returned=await f.posted(await f.draft('PURCHASE_RETURN','5','',{sourceDocumentId:original.id,lines:[{id:randomUUID(),itemId:f.item.id,unitId:f.unit.id,quantity:'5',unitPrice:'',sourceLineId:line.id}]}));
  const movement=await f.db.stockMovement.findFirstOrThrow({where:{documentId:returned.id}});assert.equal(movement.valueDelta.toFixed(2),'-75.00');assert.equal(movement.returnVariance.toFixed(2),'25.00');assert.equal(returned.total,'50.00');
  const excess=await f.draft('PURCHASE_RETURN','16','',{sourceDocumentId:original.id,lines:[{id:randomUUID(),itemId:f.item.id,unitId:f.unit.id,quantity:'16',unitPrice:'',sourceLineId:line.id}]});const sub=(await f.action(excess,'submit')).data!;assert.equal((await f.action(sub,'post')).status,422);
  assert.equal(await f.db.stockMovement.count({where:{documentId:sub.id}}),0);assert.equal((await f.db.purchaseLine.findUniqueOrThrow({where:{id:line.id}})).returnedBase.toString(),'5');
});
test('concurrent consumption cannot produce negative stock and failed posting leaves no partial command/audit', async t=>{
  const f=await documentFixture(t);await f.posted(await f.draft('STOCK_OPENING','10','1'));
  const a=(await f.action(await f.draft('CONSUMPTION','7',''),'submit')).data!, b=(await f.action(await f.draft('CONSUMPTION','7',''),'submit')).data!;
  const results=await Promise.all([f.action(a,'post'),f.action(b,'post')]);assert.deepEqual(results.map(r=>r.status).sort(),[200,409]);
  const failed=results[0]!.status===409?a:b;assert.equal((await f.db.document.findUniqueOrThrow({where:{id:failed.id}})).status,'SUBMITTED');assert.equal(await f.db.documentAudit.count({where:{documentId:failed.id,action:'post'}}),0);assert.equal(await f.db.documentCommand.count({where:{documentId:failed.id,action:'post'}}),0);
  assert.equal((await f.db.stockBalance.findUniqueOrThrow({where:{storeId_itemId:{storeId:f.org.storeId,itemId:f.item.id}}})).quantity.toString(),'3');
});
test('invalid actual payment rolls receipt, payable, purchase lines and status back together', async t=>{
  const f=await documentFixture(t);const draft=await f.draft('PURCHASE','30','12',{paidAmount:'360',accountId:randomUUID()});const sub=(await f.action(draft,'submit')).data!;
  const result=await f.action(sub,'post');assert.equal(result.status,422);assert.equal(await f.db.stockMovement.count({where:{documentId:sub.id}}),0);assert.equal(await f.db.payable.count({where:{documentId:sub.id}}),0);assert.equal(await f.db.purchaseLine.count({where:{documentId:sub.id}}),0);assert.equal(await f.db.stockBalance.count({where:{storeId:f.org.storeId}}),0);assert.equal((await f.db.document.findUniqueOrThrow({where:{id:sub.id}})).status,'SUBMITTED');
});
test('historical inserts and duplicate opening are refused; full consumption clears final cent',async t=>{
  const f=await documentFixture(t);await f.posted(await f.draft('STOCK_OPENING','3','0.33333333'));
  const duplicate=(await f.action(await f.draft('STOCK_OPENING','1','1'),'submit')).data!;assert.equal((await f.action(duplicate,'post')).error!.code,'STOCK_HISTORY_CONFLICT');
  const yesterday=new Date(new Date(f.today).getTime()-86400000).toISOString().slice(0,10);const old=(await f.action(await f.draft('PURCHASE','1','1',{businessDate:yesterday}),'submit')).data!;assert.equal((await f.action(old,'post')).error!.code,'STOCK_HISTORY_CONFLICT');
  const costs=[];for(let i=0;i<3;i++)costs.push((await f.posted(await f.draft('CONSUMPTION','1',''))).total);assert.deepEqual(costs,['0.33','0.34','0.33']);
  const balance=await f.db.stockBalance.findUniqueOrThrow({where:{storeId_itemId:{storeId:f.org.storeId,itemId:f.item.id}}});assert.equal(balance.quantity.toString(),'0');assert.equal(balance.value.toFixed(2),'0.00');
});
test('concurrent partial payments serialize, reject stale/overpaid amounts and cannot repeat inventory costs',async t=>{
  const f=await documentFixture(t), account=await f.account(), purchase=await f.posted(await f.draft('PURCHASE','10','10'));const payable=await f.db.payable.findUniqueOrThrow({where:{documentId:purchase.id}});
  const input={version:payable.version,amount:'80',accountId:account.id,businessDate:f.today,note:''};const path=f.root+'/inventory/payables/'+payable.id+'/payments';
  const results=await Promise.all([f.request(path,{...input,requestId:randomUUID()},f.token),f.request(path,{...input,requestId:randomUUID()},f.token)]);assert.deepEqual(results.map(r=>r.status).sort(),[200,409]);assert.equal((await f.db.payable.findUniqueOrThrow({where:{id:payable.id}})).balance.toFixed(2),'20.00');
  assert.equal(await f.db.stockMovement.count({where:{documentId:purchase.id}}),1);const staff=await f.member('STAFF');assert.equal((await f.request(path,{...input,requestId:randomUUID(),version:2,amount:'20'},staff.tokens.accessToken)).status,403);
});
test('purchase conversion is exact and server previews do not write; unsupported fractional base quantities are rejected', async t => {
  const f=await documentFixture(t), jin=await f.createUnit('斤');
  const update={kind:'MATERIAL',name:f.item.name,baseUnitId:f.unit.id,referencePrice:null,units:[{unitId:f.unit.id,factor:'1'},{unitId:jin.id,factor:'0.5'}],status:'ACTIVE',version:1};
  assert.equal((await f.req('/items/'+f.item.id,update,'PATCH')).status,200);
  const row=await f.draft('PURCHASE','60','6',{lines:[{id:randomUUID(),itemId:f.item.id,unitId:jin.id,quantity:'60',unitPrice:'6',sourceLineId:null}]});
  const {fields:_f,supplierName:_s,...data}=row.data;const body={...data,lines:data.lines.map(({snapshot:_v,...line})=>line),businessDate:row.businessDate,version:row.version,requestId:randomUUID()};
  const count=await f.db.documentCommand.count({where:{documentId:row.id}});const preview=await f.doc<{total:string}>('/'+row.id+'/preview',body);assert.equal(preview.data!.total,'360.00');assert.equal(await f.db.documentCommand.count({where:{documentId:row.id}}),count);
  await f.posted(row);assert.equal((await f.db.stockBalance.findUniqueOrThrow({where:{storeId_itemId:{storeId:f.org.storeId,itemId:f.item.id}}})).quantity.toString(),'30');
  assert.equal((await f.req('/items/'+f.item.id,{...update,version:2,units:[...update.units,{unitId:(await f.createUnit('微量单位')).id,factor:'0.00000001'}]},'PATCH')).status,200);
  const tinyUnit=await f.db.catalogUnit.findFirstOrThrow({where:{orgId:f.org.orgId,name:'微量单位'}});const tiny=await f.draft('PURCHASE','1','1',{lines:[{id:randomUUID(),itemId:f.item.id,unitId:tinyUnit.id,quantity:'1',unitPrice:'1',sourceLineId:null}]});assert.equal((await f.action(tiny,'submit')).status,422);
});
