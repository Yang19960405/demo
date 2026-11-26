import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { createAuthClient, ApiError } = require('../../.cache/client-tests/session-client.js');
const pair = character => ({ accessToken: character.repeat(43), refreshToken: character.toUpperCase().repeat(43), accessExpiresAt: '2030-01-01T00:00:00Z', sessionExpiresAt: '2030-01-02T00:00:00Z' });
const context = id => ({ user: { id, displayName: null }, memberships: [], needsInvitation: true });
const deferred = () => { let resolve; const promise = new Promise(r => { resolve = r; }); return { promise, resolve }; };
function client(send) {
  let stored = pair('a');
  const api = createAuthClient({ read: () => stored, write: value => { stored = value; }, clear: () => { stored = null; }, send });
  return { ...api, stored: () => stored };
}
test('parallel expired requests share one refresh; late 401 uses the already rotated token', async () => {
  let oldRequests = 0, refreshes = 0;
  const late = deferred();
  const c = client(async (path, method, body, token) => {
    if (path === '/auth/refresh') { refreshes++; return pair('b'); }
    if (token === pair('a').accessToken) { oldRequests++; if (oldRequests === 3) await late.promise; throw new ApiError('AUTH_UNAUTHENTICATED', 'expired'); }
    assert.equal(token, pair('b').accessToken); return context('one');
  });
  const first = c.authApi.me(), second = c.authApi.me(), third = c.authApi.me();
  await Promise.all([first, second]); late.resolve(); await third;
  assert.equal(refreshes, 1); assert.equal(c.stored().accessToken, pair('b').accessToken);
});
test('old refresh completion cannot replace or erase a new account session', async () => {
  const entered = deferred(), resume = deferred();
  const c = client(async path => {
    if (path === '/auth/wechat/login') return { tokens: pair('c'), context: context('new') };
    if (path === '/auth/refresh') { entered.resolve(); await resume.promise; return pair('b'); }
    throw new ApiError('AUTH_UNAUTHENTICATED', 'expired');
  });
  const old = assert.rejects(c.authApi.me());
  await entered.promise; c.forgetCredentials();
  await c.authApi.login({ code: 'test-only', accepted: true, termsVersion: 'fixture', privacyVersion: 'fixture' });
  resume.resolve(); await old;
  assert.equal(c.stored().accessToken, pair('c').accessToken);
});
test('old account response is discarded after an account change', async () => {
  const resume = deferred();
  const c = client(async path => {
    if (path === '/auth/wechat/login') return { tokens: pair('c'), context: context('new') };
    await resume.promise; return context('old');
  });
  const old = assert.rejects(c.authApi.me(), error => error.code === 'AUTH_STATE_CHANGED');
  c.forgetCredentials(); await c.authApi.login({ code: 'test-only', accepted: true, termsVersion: 'fixture', privacyVersion: 'fixture' });
  resume.resolve(); await old; assert.equal(c.stored().accessToken, pair('c').accessToken);
});
test('revoked credentials clear locally; transient refresh failure preserves retryability', async () => {
  const revoked = client(async path => { throw new ApiError(path === '/auth/refresh' ? 'AUTH_SESSION_REVOKED' : 'AUTH_UNAUTHENTICATED', 'expired'); });
  await assert.rejects(revoked.authApi.me()); assert.equal(revoked.stored(), null);
  const network = client(async path => { throw new ApiError(path === '/auth/refresh' ? 'NETWORK' : 'AUTH_UNAUTHENTICATED', 'unavailable'); });
  await assert.rejects(network.authApi.me()); assert.equal(network.stored().accessToken, pair('a').accessToken);
});
test('failed logout retains proof for retry and successful logout clears it', async () => {
  let fail = true;
  const c = client(async (path, method, body, token) => {
    assert.equal(path, '/auth/logout'); assert.equal(token, pair('a').accessToken); assert.equal(body.refreshToken, pair('a').refreshToken);
    if (fail) throw new ApiError('NETWORK', 'unavailable'); return { loggedOut: true };
  });
  await assert.rejects(c.authApi.logout()); assert.ok(c.stored());
  fail = false; await c.authApi.logout(); assert.equal(c.stored(), null);
});
test('pending old-account logout cannot erase a new account login', async () => {
  const entered = deferred(), resume = deferred();
  const c = client(async path => {
    if (path === '/auth/wechat/login') return { tokens: pair('c'), context: context('new') };
    entered.resolve(); await resume.promise; return { loggedOut: true };
  });
  const oldLogout = assert.rejects(c.authApi.logout(), error => error.code === 'AUTH_STATE_CHANGED');
  await entered.promise; c.forgetCredentials();
  await c.authApi.login({ code: 'test-only', accepted: true, termsVersion: 'fixture', privacyVersion: 'fixture' });
  resume.resolve(); await oldLogout;
  assert.equal(c.stored().accessToken, pair('c').accessToken);
});

test('binary transfers share refresh with JSON requests and discard responses after an account change', async () => {
  let refreshes = 0;
  const c = client(async (path, method, body, token) => {
    if (path === '/auth/refresh') { refreshes++; return pair('b'); }
    if (token === pair('a').accessToken) throw new ApiError('AUTH_UNAUTHENTICATED', 'expired');
    return context('one');
  });
  const transfer = () => c.authorizedOperation(async token => {
    if (token === pair('a').accessToken) throw new ApiError('AUTH_UNAUTHENTICATED', 'expired');
    return 'private-file';
  });
  const [file] = await Promise.all([transfer(), c.authApi.me()]);
  assert.equal(file, 'private-file'); assert.equal(refreshes, 1);
  const entered = deferred(), resume = deferred();
  const old = assert.rejects(c.authorizedOperation(async () => { entered.resolve(); await resume.promise; return 'old-account-file'; }), error => error.code === 'AUTH_STATE_CHANGED');
  await entered.promise; c.forgetCredentials(); resume.resolve(); await old;
});
