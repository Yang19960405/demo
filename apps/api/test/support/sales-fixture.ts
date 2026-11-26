import type { TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import type { DocumentCreate, DocumentRecord, DocumentSave, DocumentFinish, SaleInput, ItemRecord, FeeInput, FeeRecord } from '@store-ledger/contracts';
import { businessFixture } from './business-fixture.js';
export async function salesFixture(t: TestContext) {
    const f = await businessFixture(t), today = new Date(Date.now() + 28800000).toISOString().slice(0, 10), unit = await f.unit('份');
    const product = (await f.req<ItemRecord>('/items', { requestId: randomUUID(), kind: 'PRODUCT', name: '卤鸭翅', baseUnitId: unit.id, referencePrice: null, units: [{ unitId: unit.id, factor: '1' }] })).data!;
    const path = f.root + '/workflow/documents';
    const doc = <T>(tail: string, body?: object, token = f.token, method?: string) => f.request<T>(path + tail, body, token, method);
    async function rule(changes: Partial<FeeInput> = {}) { const r = await f.req<FeeRecord>('/fee-rules', { requestId: randomUUID(), channel: '超市', base: 'NET_SALES', percentage: '6', period: 'DAILY', startsOn: '2000-01-01', endsBefore: null, ...changes }); assert.equal(r.status, 200, JSON.stringify(r.payload)); return r.data!; }
    async function create(type: DocumentCreate['type'] = 'SALE', sourceDocumentId?: string, token = f.token) { const r = await doc<DocumentRecord>('', { type, requestId: randomUUID(), ...(sourceDocumentId ? { sourceDocumentId } : {}) }, token); assert.equal(r.status, 200, JSON.stringify(r.payload)); return r.data!; }
    function input(row: DocumentRecord, sales: Partial<SaleInput> = {}, changes: Partial<DocumentSave> = {}): DocumentSave { return { requestId: randomUUID(), version: row.version, businessDate: row.businessDate, supplierId: null, sourceDocumentId: row.data.sourceDocumentId, accountId: null, paidAmount: '', note: row.type === 'SALE_REFUND' ? '顾客退回部分商品' : '', customValues: {}, lines: [], sales: { ...row.data.sales!, lines: row.data.sales!.lines.map(({ snapshot: _s, ...line }) => line), ...sales }, ...changes }; }
    async function finish(row: DocumentRecord, sales: Partial<SaleInput> = {}, changes: Partial<DocumentSave> = {}, completion: DocumentFinish['completion'] = 'POST', token = f.token) { return doc<DocumentRecord>('/' + row.id + '/finish', { ...input(row, sales, changes), completion }, token); }
    async function posted(amount = '1000', changes: Partial<DocumentSave> = {}, sales: Partial<SaleInput> = {}) { const r = await finish(await create(), { channel: '超市', amount, ...sales }, changes); assert.equal(r.status, 200, JSON.stringify(r.payload)); return r.data!; }
    async function refund(original: DocumentRecord, amount = '100', changes: Partial<DocumentSave> = {}) { const r = await finish(await create('SALE_REFUND', original.id), { amount }, changes); assert.equal(r.status, 200, JSON.stringify(r.payload)); return r.data!; }
    function line(amount = '80', quantity = '', unitPrice = '') { return { id: randomUUID(), itemId: product.id, unitId: unit.id, amount, quantity, unitPrice }; }
    return { ...f, today, unit, product, path, doc, rule, create, input, finish, posted, refund, line };
}
