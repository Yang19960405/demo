import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { businessFixture } from './support/business-fixture.js';
import { defaultExpenseCategories, seedExpenseCategories } from '../src/modules/catalog/expense-defaults.js';
import { CatalogService } from '../src/modules/catalog/service.js';
import type { CategoryRecord, FeeRecord, FeePreviewResult, FieldRecord, ItemRecord, PageResult, SupplierRecord, UnitRecord } from '@store-ledger/contracts';
test('catalog mutations require current configured store permission; supplier contacts are filtered for shareholders', async t => {
  const f = await businessFixture(t), shareholder = await f.member('SHAREHOLDER');
  const supplier = await f.req<SupplierRecord>('/suppliers', { name: '测试供应商', contactName: '测试联系人', phone: 'test-contact-only', note: '', requestId: randomUUID() });
  assert.equal(supplier.status, 200); assert.equal(supplier.data!.contact!.phone, 'test-contact-only');
  const read = await f.request<PageResult<SupplierRecord>>(f.catalog + '/suppliers', undefined, shareholder.tokens.accessToken);
  assert.equal(read.status, 200); assert.equal(read.data!.items[0]!.contact, null); assert.ok(!JSON.stringify(read.payload).includes('test-contact-only'));
  const write = await f.request(f.catalog + '/units', { name: '无权新增', requestId: randomUUID() }, shareholder.tokens.accessToken); assert.equal(write.status, 403);
  assert.equal((await f.request(f.catalog + '/suppliers')).status, 401);
});
test('unit creation is idempotent; duplicate names, different request payloads and stale versions fail atomically', async t => {
  const f = await businessFixture(t), input = { name: '千克', requestId: randomUUID() };
  const [a, b] = await Promise.all([f.req<UnitRecord>('/units', input), f.req<UnitRecord>('/units', input)]);
  assert.equal(a.status, 200); assert.equal(b.status, 200); assert.equal(a.data!.id, b.data!.id);
  assert.equal((await f.req('/units', { ...input, name: '斤' })).status, 409);
  assert.equal((await f.req('/units', { name: '千克', requestId: randomUUID() })).status, 409);
  assert.equal((await f.req(`/units/${a.data!.id}`, { name: '公斤', status: 'ACTIVE', version: 1 }, 'PATCH')).status, 200);
  assert.equal((await f.req(`/units/${a.data!.id}`, { name: '覆盖', status: 'ACTIVE', version: 1 }, 'PATCH')).status, 409);
  assert.equal(await f.db.catalogRevision.count({ where: { entityId: a.data!.id } }), 2);
});
test('material and product remain separate; conversion and immutable base units preserve historical snapshots', async t => {
  const f = await businessFixture(t), kg = await f.unit('千克'), jin = await f.unit('斤');
  const input = { kind: 'MATERIAL', name: '测试原料', baseUnitId: kg.id, referencePrice: '12.00000001', units: [{ unitId: kg.id, factor: '1' }, { unitId: jin.id, factor: '0.5' }], requestId: randomUUID() };
  const r = await f.req<ItemRecord>('/items', input); assert.equal(r.status, 200, JSON.stringify(r.payload)); assert.equal(r.data!.units.find(u => u.unitId === jin.id)!.factor, '0.50000000');
  const { requestId, ...fields } = input;
  assert.equal((await f.req(`/items/${r.data!.id}`, { ...fields, name: '新原料名', status: 'ACTIVE', version: 1 }, 'PATCH')).status, 200);
  const snapshots = await f.db.catalogRevision.findMany({ where: { entityId: r.data!.id }, orderBy: { version: 'asc' } });
  assert.equal((snapshots[0]!.snapshot as { name: string }).name, '测试原料'); assert.equal((snapshots[1]!.snapshot as { name: string }).name, '新原料名');
  assert.equal((await f.req(`/items/${r.data!.id}`, { ...fields, kind: 'PRODUCT', status: 'ACTIVE', version: 2 }, 'PATCH')).status, 409);
  assert.equal((await f.req(`/units/${kg.id}`, { name: '千克', status: 'DISABLED', version: 1 }, 'PATCH')).status, 409);
  assert.equal((await f.req('/items', { ...input, name: '同名不同类', kind: 'PRODUCT', requestId: randomUUID() })).status, 200);
});
test('invalid zero factors, cross-org units and missing base factor cannot create partial items', async t => {
  const f = await businessFixture(t), unit = await f.unit('个');
  const input = { kind: 'MATERIAL', name: '坏档案', baseUnitId: unit.id, referencePrice: null, units: [{ unitId: unit.id, factor: '0' }], requestId: randomUUID() };
  assert.equal((await f.req('/items', input)).status, 409);
  assert.equal((await f.req('/items', { ...input, units: [{ unitId: randomUUID(), factor: '1' }] })).status, 409);
  const other = await f.db.organization.create({ data: { id: randomUUID(), name: '另一隔离组织' } });
  const foreign = await f.db.catalogUnit.create({ data: { id: randomUUID(), orgId: other.id, name: '外组织单位', creationKey: randomUUID(), requestDigest: '0'.repeat(64) } });
  assert.equal((await f.req('/items', { ...input, baseUnitId: foreign.id, units: [{ unitId: foreign.id, factor: '1' }] })).status, 409);
  await assert.rejects(f.db.catalogItem.create({ data: { id: randomUUID(), orgId: f.org.orgId, kind: 'MATERIAL', name: '外键应拒绝', baseUnitId: foreign.id, creationKey: randomUUID(), requestDigest: '0'.repeat(64) } }), error => (error as { code?: string }).code === 'P2003');
  assert.equal(await f.db.catalogItem.count({ where: { orgId: f.org.orgId } }), 0);
});
test('categories enforce two levels and reject cycles or disabling a parent with active children', async t => {
  const f = await businessFixture(t);
  const parent = await f.req<CategoryRecord>('/categories', { name: '日常杂费', parentId: null, requestId: randomUUID() }); assert.equal(parent.status, 200);
  const child = await f.req<CategoryRecord>('/categories', { name: '清洁用品', parentId: parent.data!.id, requestId: randomUUID() }); assert.equal(child.status, 200);
  assert.equal((await f.req('/categories', { name: '第三层', parentId: child.data!.id, requestId: randomUUID() })).status, 409);
  assert.equal((await f.req(`/categories/${parent.data!.id}`, { name: '日常杂费', parentId: child.data!.id, status: 'ACTIVE', version: 1 }, 'PATCH')).status, 409);
  assert.equal((await f.req(`/categories/${parent.data!.id}`, { name: '日常杂费', parentId: null, status: 'DISABLED', version: 1 }, 'PATCH')).status, 409);
});
test('custom field changes preserve prior type/options and never accept scripts as a field type', async t => {
  const f = await businessFixture(t);
  const input = { name: '包装情况', documentType: 'PURCHASE', valueType: 'CHOICE', choices: ['完好', '需检查'], required: true, sortOrder: 1, requestId: randomUUID() };
  const field = await f.req<FieldRecord>('/fields', input); assert.equal(field.status, 200);
  const { requestId, ...payload } = input;
  assert.equal((await f.req(`/fields/${field.data!.id}`, { ...payload, valueType: 'TEXT', choices: [], status: 'ACTIVE', version: 1 }, 'PATCH')).status, 200);
  const old = await f.db.catalogRevision.findFirstOrThrow({ where: { entityId: field.data!.id, version: 1 } }); assert.equal((old.snapshot as { valueType: string }).valueType, 'CHOICE');
  assert.equal((await f.req('/fields', { ...input, valueType: 'SCRIPT', requestId: randomUUID() })).status, 422);
  assert.equal((await f.req('/fields', { ...input, name: '重复选项', choices: ['一样', '一样'], requestId: randomUUID() })).status, 422);
});
test('fee preview uses exact decimals, supports configurable bases and rounds once per supplied settlement period', async t => {
  const f = await businessFixture(t), input = { base: 'NET_SALES', percentage: '6', period: 'DAILY', grossSales: '1000.00', refunds: '100.00' };
  const r = await f.req<FeePreviewResult>('/fee-rules/preview', input); assert.equal(r.status, 200); assert.equal(r.data!.charge, '54.00'); assert.equal(r.data!.expectedSettlement, '846.00');
  assert.equal((await f.req<FeePreviewResult>('/fee-rules/preview', { ...input, base: 'GROSS_SALES' })).data!.charge, '60.00');
  assert.equal((await f.req<FeePreviewResult>('/fee-rules/preview', { ...input, grossSales: '1.00', refunds: '0', percentage: '0.5', period: 'MONTHLY' })).data!.charge, '0.01');
  assert.equal((await f.req('/fee-rules/preview', { ...input, percentage: '101' })).status, 422);
  assert.equal((await f.req('/fee-rules/preview', { ...input, grossSales: '1.001' })).status, 422);
});
test('concurrent overlapping fee rules serialize; channels remain independent and replacement preserves prior rate', async t => {
  const f = await businessFixture(t), input = { channel: '超市前台', base: 'NET_SALES', percentage: '6', period: 'DAILY', startsOn: '2030-01-01', endsBefore: null };
  const [a, b] = await Promise.all([f.req<FeeRecord>('/fee-rules', { ...input, requestId: randomUUID() }), f.req<FeeRecord>('/fee-rules', { ...input, requestId: randomUUID() })]);
  assert.deepEqual([a.status, b.status].sort(), [200, 409]); const current = (a.data ?? b.data)!;
  assert.equal((await f.req('/fee-rules', { ...input, channel: '线上', percentage: '0', requestId: randomUUID() })).status, 200);
  const replacement = await f.req<FeeRecord>(`/fee-rules/${current.id}/replace`, { ...input, startsOn: '2030-02-01', percentage: '5', version: 1, requestId: randomUUID() }); assert.equal(replacement.status, 200, JSON.stringify(replacement.payload));
  const before = await f.db.feeRule.findUniqueOrThrow({ where: { id: current.id } }); assert.equal(before.rate.toFixed(8), '0.06000000'); assert.equal(before.endsBefore!.toISOString().slice(0, 10), '2030-02-01');
  assert.equal(replacement.data!.rate, '0.05000000'); assert.equal(await f.db.catalogRevision.count({ where: { entityId: current.id } }), 2);
});


test('new organizations receive editable expense defaults once; renamed and disabled presets stay unchanged',async t=>{
 const f=await businessFixture(t),names=['房租','水费','电费','燃气费','员工宿舍','包装耗材','维修维护','运输费','其他费用'];
 const rows=await f.db.expenseCategory.findMany({where:{orgId:f.org.orgId}});assert.equal(rows.length,9);assert.deepEqual(rows.map(r=>r.name).sort(),names.sort());
 const rent=rows.find(r=>r.name==='房租')!,water=rows.find(r=>r.name==='水费')!;
 assert.equal((await f.req('/categories/'+rent.id,{name:'门店租赁',parentId:null,status:'ACTIVE',version:1},'PATCH')).status,200);
 assert.equal((await f.req('/categories/'+water.id,{name:'水费',parentId:null,status:'DISABLED',version:1},'PATCH')).status,200);
 const before=await f.db.expenseCategory.findMany({where:{orgId:f.org.orgId},orderBy:{id:'asc'}});
 const counts=await Promise.all([f.db.$transaction(tx=>seedExpenseCategories(tx,f.org.orgId)),f.db.$transaction(tx=>seedExpenseCategories(tx,f.org.orgId))]);assert.deepEqual(counts,[0,0]);
 assert.deepEqual(await f.db.expenseCategory.findMany({where:{orgId:f.org.orgId},orderBy:{id:'asc'}}),before);
 const staff=await f.member('STAFF'),read=await f.request<PageResult<CategoryRecord>>(f.catalog+'/categories?status=ACTIVE',undefined,staff.tokens.accessToken);assert.equal(read.status,200);assert.equal(read.data!.items.length,8);
 assert.equal((await f.request(f.catalog+'/categories',{name:'越权分类',parentId:null,requestId:randomUUID()},staff.tokens.accessToken)).status,403);
 const org=await f.db.organization.create({data:{id:randomUUID(),name:'并发初始化隔离组织'}});
 const seeded=await Promise.all([f.db.$transaction(tx=>seedExpenseCategories(tx,org.id)),f.db.$transaction(tx=>seedExpenseCategories(tx,org.id))]);assert.equal(seeded.reduce((a,b)=>a+b),9);
 const own=await f.db.expenseCategory.findMany({where:{orgId:org.id}});assert.equal(own.length,defaultExpenseCategories.length);assert.ok(own.every(r=>!rows.some(other=>other.id===r.id)));
});
