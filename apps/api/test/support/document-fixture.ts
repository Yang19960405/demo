import type { TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import type { DocumentRecord, DocumentSave, DocumentType, FundsAccountRecord, ItemRecord, SupplierRecord } from '@store-ledger/contracts';
import { businessFixture } from './business-fixture.js';
export async function documentFixture(t: TestContext) {
  const f = await businessFixture(t);
  const unit = await f.unit('kg'), supplier = (await f.req<SupplierRecord>('/suppliers', { requestId: randomUUID(), name: '测试供货商', contactName: '', phone: '', note: '' })).data!;
  async function material(name = '测试原料', factor = '1') {
    const r = await f.req<ItemRecord>('/items', { requestId: randomUUID(), kind: 'MATERIAL', name, baseUnitId: unit.id, referencePrice: null, units: [{ unitId: unit.id, factor }] }); assert.equal(r.status, 200, JSON.stringify(r.payload)); return r.data!;
  }
  const item = await material();
  const today = new Date(Date.now() + 28800000).toISOString().slice(0, 10), path = f.root + '/workflow/documents';
  const doc = <T>(tail: string, body?: object, token = f.token, method?: string) => f.request<T>(path + tail, body, token, method);
  async function draft(type: DocumentType = 'PURCHASE', quantity = '30', price = '12', changes: Partial<DocumentSave> = {}, token = f.token) {
    const created = await doc<DocumentRecord>('', { requestId: randomUUID(), type }, token); assert.equal(created.status, 200, JSON.stringify(created.payload));
    const row = created.data!;
    const input: DocumentSave = { requestId: randomUUID(), version: row.version, businessDate: today, supplierId: type === 'PURCHASE' ? supplier.id : null, sourceDocumentId: null, accountId: null, paidAmount: '', note: '', customValues: {}, lines: [{ id: randomUUID(), itemId: item.id, unitId: unit.id, quantity, unitPrice: price, sourceLineId: null }], ...changes };
    const saved = await doc<DocumentRecord>('/' + row.id, input, token, 'PATCH'); assert.equal(saved.status, 200, JSON.stringify(saved.payload)); return saved.data!;
  }
  async function action(row: DocumentRecord, action: 'submit'|'return'|'post', token = f.token, reason = '', requestId = randomUUID()) { return doc<DocumentRecord>('/' + row.id + '/actions/' + action, { requestId, version: row.version, reason }, token); }
  async function posted(row: DocumentRecord, author = f.token, reviewer = f.token) {
    const submitted = await action(row, 'submit', author); assert.equal(submitted.status, 200, JSON.stringify(submitted.payload));
    const result = await action(submitted.data!, 'post', reviewer); assert.equal(result.status, 200, JSON.stringify(result.payload)); return result.data!;
  }
  async function account() { const r = await f.request<FundsAccountRecord>(f.root + '/inventory/accounts', { requestId: randomUUID(), name: '门店现金' }, f.token); assert.equal(r.status, 200); return r.data!; }
  return { ...f, createUnit: f.unit, unit, supplier, item, material, today, path, doc, draft, action, posted, account };
}
