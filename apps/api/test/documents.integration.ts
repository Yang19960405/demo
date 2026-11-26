import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile, readdir, stat } from 'node:fs/promises';
import { join } from 'node:path';
import type { DocumentRecord, FieldRecord } from '@store-ledger/contracts';
import { documentFixture } from './support/document-fixture.js';
test('cloud drafts are author/store isolated; creation is idempotent and shareholder cannot read unfinished records', async t => {
  const f = await documentFixture(t), staff = await f.member('STAFF'), shareholder = await f.member('SHAREHOLDER');
  const input = { requestId: randomUUID(), type: 'PURCHASE' }, a = await f.doc<DocumentRecord>('', input), b = await f.doc<DocumentRecord>('', input);
  assert.equal(a.data!.id, b.data!.id);
  assert.equal((await f.doc('', { ...input, type: 'CONSUMPTION' })).status, 409);
  assert.equal((await f.doc('/' + a.data!.id, undefined, staff.tokens.accessToken)).status, 403);
  assert.equal((await f.doc('/' + a.data!.id, undefined, shareholder.tokens.accessToken)).status, 403);
  assert.equal((await f.doc('', input, shareholder.tokens.accessToken)).status, 403);
});
test('save replays safely, rejects stale edits and captures historical item/unit and custom field definitions', async t => {
  const f = await documentFixture(t);
  const field = (await f.req<FieldRecord>('/fields', { requestId: randomUUID(), name: '送货时段', documentType: 'PURCHASE', valueType: 'CHOICE', required: true, sortOrder: 0, choices: ['早上','下午'] })).data!;
  const row = await f.draft();
  const missing = await f.action(row, 'submit'); assert.equal(missing.status, 422);
  const input = { ...row.data, businessDate: row.businessDate, version: row.version, requestId: randomUUID(), customValues: { [field.id]: '早上' } };
  const { supplierName: _s, fields: _f, ...fields } = input;
  const body = { ...fields, lines: row.data.lines.map(({ snapshot: _v, ...line }) => line) };
  const saved = await f.doc<DocumentRecord>('/' + row.id, body, f.token, 'PATCH'); assert.equal(saved.status, 200);
  assert.equal((await f.doc<DocumentRecord>('/' + row.id, body, f.token, 'PATCH')).data!.version, saved.data!.version);
  assert.equal((await f.doc('/' + row.id, { ...body, requestId: randomUUID() }, f.token, 'PATCH')).status, 409);
  await f.req('/fields/' + field.id, { name: '新时段', documentType: 'PURCHASE', valueType: 'CHOICE', required: true, choices: ['晚上'], sortOrder: 0, version: 1, status: 'ACTIVE' }, 'PATCH');
  await f.req('/items/' + f.item.id, { kind: 'MATERIAL', name: '原料新名称', baseUnitId: f.unit.id, referencePrice: '99', units: [{ unitId: f.unit.id, factor: '1' }], status: 'ACTIVE', version: 1 }, 'PATCH');
  const submitted = await f.action(saved.data!, 'submit'); assert.equal(submitted.status, 200, JSON.stringify(submitted.payload));
  assert.equal(submitted.data!.data.fields[0]!.name, '送货时段'); assert.equal(submitted.data!.data.lines[0]!.snapshot.itemName, '测试原料'); assert.equal(submitted.data!.total, '360.00');
});
test('submit/return/edit respects versions, mandatory reason, review role and owner self-review policy', async t => {
  const f = await documentFixture(t), manager = await f.member('MANAGER'), staff = await f.member('STAFF');
  let row = await f.draft(); row = (await f.action(row, 'submit')).data!;
  assert.equal((await f.action(row, 'return', staff.tokens.accessToken, '数量不对')).status, 403);
  assert.equal((await f.action(row, 'return', manager.tokens.accessToken)).status, 422);
  const returned = await f.action(row, 'return', manager.tokens.accessToken, '请核对实收数量'); assert.equal(returned.status, 200); assert.equal(returned.data!.returnReason, '请核对实收数量');
  assert.equal((await f.action(row, 'return', manager.tokens.accessToken, '旧版本')).status, 403); // Returned drafts are private to their author.
  const policy = await f.request(f.root + '/workflow/policy', { version: 0, allowOwnerSelfReview: false }, f.token, 'PATCH'); assert.equal(policy.status, 200);
  const own = await f.draft(); const submitted = (await f.action(own, 'submit')).data!;
  assert.equal((await f.action(submitted, 'post')).status, 403);
  assert.equal((await f.action(submitted, 'post', manager.tokens.accessToken)).status, 200);
});
test('closed periods fence changes and failed writes leave no command/audit or financial rows', async t => {
  const f = await documentFixture(t), row = await f.draft();
  await f.db.storePeriod.update({ where: { storeId_month: { storeId: f.org.storeId, month: f.today.slice(0,7) } }, data: { closed: true } });
  const before = await f.db.documentAudit.count({ where: { documentId: row.id } });
  const result = await f.action(row, 'submit'); assert.equal(result.status, 409); assert.equal(result.error!.code, 'PERIOD_CLOSED');
  assert.equal((await f.db.document.findUniqueOrThrow({ where: { id: row.id } })).version, row.version);
  assert.equal(await f.db.documentAudit.count({ where: { documentId: row.id } }), before); assert.equal(await f.db.stockMovement.count({ where: { documentId: row.id } }), 0);
});
test('private attachment bytes are real, idempotent and scoped to document; draft denied to shareholder then readable after posting', async t => {
  const f = await documentFixture(t), shareholder = await f.member('SHAREHOLDER'), row = await f.draft(), requestId = randomUUID();
  const bytes = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Y9Zl1sAAAAASUVORK5CYII=', 'base64');
  async function upload(mime = 'image/png', content = bytes, token = f.token) {
    const form = new FormData(); form.append('requestId', requestId); form.append('version', String(row.version)); form.append('file', new Blob([content], { type: mime }), '测试票据.png');
    return fetch(f.base + '/api/v1' + f.path + '/' + row.id + '/files', { method: 'POST', headers: { Authorization: 'Bearer ' + token }, body: form });
  }
  assert.equal((await upload('image/png', Buffer.from('not an image'))).status, 422);
  const result = await upload(); assert.equal(result.status, 200); const uploaded = (await result.json()).data as DocumentRecord; assert.equal(uploaded.files.length, 1); assert.equal(uploaded.files[0]!.name, '测试票据.png');
  assert.equal((await upload()).status, 200); assert.equal(await f.db.privateAttachment.count({ where: { documentId: row.id } }), 1);
  const raw = await f.db.privateAttachment.findFirstOrThrow({ where: { documentId: row.id } });
  assert.equal((await stat(join(f.config.fileStorageRoot, raw.objectKey))).mode & 0o777, 0o600); assert.deepEqual(await readFile(join(f.config.fileStorageRoot, raw.objectKey)), bytes);
  const path = f.base + '/api/v1' + f.path + '/' + row.id + '/files/' + uploaded.files[0]!.id;
  assert.equal((await fetch(path, { headers: { Authorization: 'Bearer ' + shareholder.tokens.accessToken } })).status, 403);
  const posted = await f.posted(uploaded); assert.equal(posted.files.length, 1);
  const downloaded = await fetch(path, { headers: { Authorization: 'Bearer ' + shareholder.tokens.accessToken } }); assert.equal(downloaded.status, 200); assert.equal(downloaded.headers.get('x-content-type-options'), 'nosniff'); assert.match(downloaded.headers.get('content-disposition')!, /^attachment/); assert.deepEqual(Buffer.from(await downloaded.arrayBuffer()), bytes);
  assert.equal(JSON.stringify(posted).includes('objectKey'), false);
  assert.equal((await upload()).status, 200); // Replaying a completed authorized command is safe, not another attachment.
  assert.equal((await readdir(f.config.fileStorageRoot)).length, 1);
});
