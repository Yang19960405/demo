import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import type { DocumentFinish, DocumentRecord } from '@store-ledger/contracts';
import { documentFixture } from './support/document-fixture.js';
function body(row:DocumentRecord,completion:DocumentFinish['completion']='POST'):DocumentFinish{const {fields:_f,supplierName:_s,...input}=row.data;return{...input,lines:input.lines.map(({snapshot:_v,...line})=>line),businessDate:row.businessDate,requestId:randomUUID(),version:row.version,completion};}
test('one-tap owner completion is atomic and concurrent retries post stock/payable/audits once',async t=>{
  const f=await documentFixture(t),row=await f.draft(),input=body(row);
  const results=await Promise.all([f.doc<DocumentRecord>('/'+row.id+'/finish',input),f.doc<DocumentRecord>('/'+row.id+'/finish',input)]);
  for(const r of results){assert.equal(r.status,200,JSON.stringify(r.payload));assert.equal(r.data!.status,'POSTED');assert.equal(r.data!.total,'360.00');}
  assert.equal(results[0]!.data!.version,results[1]!.data!.version);
  assert.equal(await f.db.stockMovement.count({where:{documentId:row.id}}),1);
  assert.equal(await f.db.payable.count({where:{documentId:row.id}}),1);
  assert.equal(await f.db.documentAudit.count({where:{documentId:row.id,action:'submit'}}),1);
  assert.equal(await f.db.documentAudit.count({where:{documentId:row.id,action:'post'}}),1);
  assert.equal((await f.db.stockBalance.findUniqueOrThrow({where:{storeId_itemId:{storeId:f.org.storeId,itemId:f.item.id}}})).value.toFixed(2),'360.00');
  assert.equal((await f.doc('/'+row.id+'/finish',{...input,note:'same key changed'})).status,409);
});
test('staff/manager only hand over; policy still blocks owner self approval and another reviewer can post',async t=>{
  const f=await documentFixture(t),staff=await f.member('STAFF'),manager=await f.member('MANAGER');
  for(const user of [staff,manager]){const row=await f.draft('PURCHASE','2','10',{},user.tokens.accessToken);
    assert.equal((await f.doc('/'+row.id+'/finish',body(row),user.tokens.accessToken)).status,403);
    const submitted=await f.doc<DocumentRecord>('/'+row.id+'/finish',body(row,'SUBMIT'),user.tokens.accessToken);assert.equal(submitted.status,200,JSON.stringify(submitted.payload));assert.equal(submitted.data!.status,'SUBMITTED');
    assert.equal(await f.db.stockMovement.count({where:{documentId:row.id}}),0);
    assert.equal((await f.action(submitted.data!,'post')).status,200);
  }
  assert.equal((await f.request(f.root+'/workflow/policy',{version:0,allowOwnerSelfReview:false},f.token,'PATCH')).status,200);
  const own=await f.draft();assert.equal((await f.doc('/'+own.id+'/finish',body(own))).status,403);
  const submitted=await f.doc<DocumentRecord>('/'+own.id+'/finish',body(own,'SUBMIT'));assert.equal(submitted.status,200);
  assert.equal((await f.action(submitted.data!,'post')).status,403);assert.equal((await f.action(submitted.data!,'post',manager.tokens.accessToken)).status,200);
});
test('failed immediate posting rolls back saved fields, submission, stock, money and audit together',async t=>{
  const f=await documentFixture(t),row=await f.draft(),input={...body(row),note:'must roll back',paidAmount:'100',accountId:randomUUID()};
  const auditCount=await f.db.documentAudit.count({where:{documentId:row.id}}),commandCount=await f.db.documentCommand.count({where:{documentId:row.id}});
  const failed=await f.doc('/'+row.id+'/finish',input);assert.equal(failed.status,422,JSON.stringify(failed.payload));
  const after=await f.doc<DocumentRecord>('/'+row.id);assert.equal(after.data!.status,'DRAFT');assert.equal(after.data!.version,row.version);assert.equal(after.data!.data.note,row.data.note);
  assert.equal(await f.db.stockMovement.count({where:{documentId:row.id}}),0);assert.equal(await f.db.payable.count({where:{documentId:row.id}}),0);assert.equal(await f.db.payment.count({where:{storeId:f.org.storeId}}),0);
  assert.equal(await f.db.documentAudit.count({where:{documentId:row.id}}),auditCount);assert.equal(await f.db.documentCommand.count({where:{documentId:row.id}}),commandCount);
});
test('one-tap completion preserves optimistic versions, required fields and closed period fences',async t=>{
  const f=await documentFixture(t),row=await f.draft();
  assert.equal((await f.doc('/'+row.id+'/finish',{...body(row),lines:[]})).status,422);
  assert.equal((await f.doc('/'+row.id+'/finish',{...body(row),version:row.version-1})).status,409);
  await f.db.storePeriod.update({where:{storeId_month:{storeId:f.org.storeId,month:f.today.slice(0,7)}},data:{closed:true}});
  const closed=await f.doc('/'+row.id+'/finish',body(row));assert.equal(closed.status,409);assert.equal(closed.error!.code,'PERIOD_CLOSED');assert.equal((await f.doc<DocumentRecord>('/'+row.id)).data!.version,row.version);
});
