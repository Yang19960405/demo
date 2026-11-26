import test from 'node:test';
import assert from 'node:assert/strict';
import { loadConfig } from '../../apps/api/dist/config.js';
import { createApp } from '../../apps/api/dist/app.js';

test('real MySQL readiness succeeds; invalid credentials fail without losing liveness', async () => {
  const config = loadConfig({ ...process.env, NODE_ENV: 'test' });
  const invalid = new URL(config.databaseUrl);
  invalid.password = 'deliberately-invalid-foundation-password';
  for (const [databaseUrl, expected] of [[config.databaseUrl, 200], [invalid.toString(), 503]]) {
    const app = await createApp({ ...config, databaseUrl });
    await app.listen(0, '127.0.0.1');
    try {
      const base = await app.getUrl();
      assert.equal((await fetch(base + '/api/v1/health/live')).status, 200);
      const response = await fetch(base + '/api/v1/health/ready');
      const body = await response.json();
      assert.equal(response.status, expected);
      assert.equal(response.headers.get('x-request-id'), body.meta.requestId);
      assert.ok(!JSON.stringify(body).includes('password'));
      if (expected === 503) assert.equal(body.error.code, 'DEPENDENCY_UNAVAILABLE');
      assert.equal((await fetch(base + '/api/v1/health/live')).status, 200);
    } finally { await app.close(); }
  }
});
