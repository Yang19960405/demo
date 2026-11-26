import 'reflect-metadata';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';
import { loadConfig } from '../src/config.js';
import type { ApiFailure, ApiSuccess, HealthStatus } from '@store-ledger/contracts';

const valid = { NODE_ENV: 'test', DATABASE_URL: 'mysql://test:secret@127.0.0.1:3306/test' };
test('configuration fails closed without exposing credentials', () => {
  for (const env of [{}, { ...valid, PORT: '3e3' }, { ...valid, PORT: '65536' }, { ...valid, NODE_ENV: 'prod' }, { ...valid, DATABASE_URL: 'postgres://test:secret@localhost/db' }, { ...valid, DATABASE_URL: valid.DATABASE_URL + '?password=secret' }]) {
    assert.throws(() => loadConfig(env), error => error instanceof Error && !error.message.includes('secret'));
  }
  assert.equal(loadConfig(valid).host, '127.0.0.1');
  assert.match(loadConfig({ ...valid, FILE_STORAGE_ROOT: '' }).fileStorageRoot, /\.cache\/private-files$/);
});
test('HTTP envelopes, dependency failure, malformed JSON, request IDs and shutdown', async () => {
  let available = true;
  const app = await createApp(loadConfig(valid), { databaseCheck: async () => {
    if (!available) throw new Error('mysql://credential-that-must-never-leak');
  } });
  await app.listen(0, '127.0.0.1');
  try {
    const base = await app.getUrl();
    const live = await fetch(base + '/api/v1/health/live', { headers: { 'X-Request-Id': 'untrusted-input' } });
    const body = await live.json() as ApiSuccess<HealthStatus>;
    assert.equal(live.status, 200);
    assert.equal(body.data.status, 'ok');
    assert.match(body.meta.requestId, /^[0-9a-f-]{36}$/);
    assert.equal(live.headers.get('x-request-id'), body.meta.requestId);
    assert.equal(live.headers.get('cache-control'), 'no-store');
    assert.equal((await fetch(base + '/api/v1/health/ready')).status, 200);
    available = false;
    const down = await fetch(base + '/api/v1/health/ready');
    const failure = await down.json() as ApiFailure;
    assert.equal(down.status, 503);
    assert.equal(failure.error.code, 'DEPENDENCY_UNAVAILABLE');
    assert.equal(failure.error.retryable, true);
    assert.ok(!JSON.stringify(failure).includes('credential'));
    assert.equal((await fetch(base + '/api/v1/health/live')).status, 200);
    const missing = await fetch(base + '/api/v1/does-not-exist');
    assert.equal(missing.status, 404);
    assert.equal((await missing.json() as ApiFailure).error.code, 'RESOURCE_NOT_FOUND');
    const malformed = await fetch(base + '/api/v1/no-route', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{' });
    assert.equal(malformed.status, 400);
    assert.equal((await malformed.json() as ApiFailure).error.code, 'INPUT_VALIDATION_FAILED');
    const oversized = await fetch(base + '/api/v1/no-route', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ content: 'x'.repeat(270_000) }) });
    assert.equal(oversized.status, 413);
    assert.equal((await oversized.json() as ApiFailure).error.code, 'REQUEST_TOO_LARGE');
  } finally { await app.close(); }
});
