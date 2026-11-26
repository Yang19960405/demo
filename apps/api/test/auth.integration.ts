import 'reflect-metadata';
import test from 'node:test';
import type { TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createApp } from '../src/app.js';
import { loadConfig } from '../src/config.js';
import { createPrisma } from '../src/prisma.js';
import { bootstrapOrganization, issueInvitation } from '../src/modules/auth/initialization.js';
import { digest } from '../src/modules/auth/crypto.js';
import type { ApiSuccess, ApiFailure, AuthContext, LoginResult, TokenPair } from '@store-ledger/contracts';

const url = process.env.AUTH_TEST_DATABASE_URL;
if (!url || !/^\/(?:iter0[1245678]|iter1[0123])_test_[a-f0-9]{12}$/.test(new URL(url).pathname)) throw new Error('Use the isolated integration runner; never point auth integration at a normal database');
const config = loadConfig({ NODE_ENV: 'test', DATABASE_URL: url, WECHAT_APP_ID: 'test-only-app', WECHAT_APP_SECRET: 'test-only-secret',
  AUTH_TERMS_VERSION: 'fixture-terms', AUTH_PRIVACY_VERSION: 'fixture-privacy', AUTH_TERMS_TEXT: '测试协议，不用于生产', AUTH_PRIVACY_TEXT: '测试隐私文本，不用于生产' });
async function fixture(t: TestContext) {
  const db = createPrisma(config.databaseUrl);
  let exchanges = 0;
  const app = await createApp(config, { wechatGateway: { exchange: async code => { exchanges++; return { appId: config.auth.appId, openId: code.split(':')[0]! }; } } });
  await app.listen(0, '127.0.0.1');
  const base = await app.getUrl();
  t.after(async () => { await app.close(); await db.$disconnect(); });
  async function request(path: string, body?: object, token?: string) {
    const response = await fetch(base + '/api/v1/auth' + path, { method: body ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
    return { status: response.status, headers: response.headers, body: await response.json() as ApiSuccess<unknown> | ApiFailure };
  }
  async function login(identity: string = randomUUID(), code: string = identity + ':' + randomUUID()) {
    const result = await request('/wechat/login', { code, accepted: true, termsVersion: 'fixture-terms', privacyVersion: 'fixture-privacy' });
    assert.equal(result.status, 200, JSON.stringify(result.body));
    return (result.body as ApiSuccess<LoginResult>).data;
  }
  const organization = () => bootstrapOrganization(db, { organizationName: '隔离测试组织-' + randomUUID(), storeName: '隔离测试门店' });
  return { db, request, login, organization, get exchanges() { return exchanges; } };
}
test('first-login concurrency produces one case-sensitive identity and only token digests at rest', async t => {
  const f = await fixture(t), identity = 'Concurrent-' + randomUUID();
  const users = await Promise.all([f.login(identity), f.login(identity), f.login(identity)]);
  assert.equal(new Set(users.map(u => u.context.user.id)).size, 1);
  const links = await f.db.wechatIdentity.findMany({ where: { appId: config.auth.appId, openId: identity } });
  assert.equal(links.length, 1);
  const zone = await f.db.$queryRaw<{ zone: string; offsetSeconds: bigint }[]>`SELECT @@session.time_zone AS zone, TIMESTAMPDIFF(SECOND, UTC_TIMESTAMP(), NOW()) AS offsetSeconds`;
  assert.equal(zone[0]!.zone, '+00:00'); assert.equal(String(zone[0]!.offsetSeconds), '0');
  const record = await f.db.user.findUniqueOrThrow({ where: { id: users[0]!.context.user.id } });
  assert.ok(Math.abs(Date.now() - record.createdAt.getTime()) < 10000);
  const lower = await f.login(identity.toLowerCase());
  assert.notEqual(lower.context.user.id, users[0]!.context.user.id);
  const sessions = await f.db.session.findMany({ where: { userId: users[0]!.context.user.id } });
  assert.equal(sessions.length, 3);
  assert.ok(sessions.some(s => s.accessDigest === digest(users[0]!.tokens.accessToken)));
  assert.ok(!JSON.stringify(sessions).includes(users[0]!.tokens.accessToken));
  assert.ok(!JSON.stringify(users).includes(identity));
  assert.equal(sessions[0]!.termsVersion, 'fixture-terms');
});
test('consent, schema, code replay and unauthenticated requests fail closed', async t => {
  const f = await fixture(t);
  const code = randomUUID();
  await f.login(code, code);
  const reused = await f.request('/wechat/login', { code, accepted: true, termsVersion: 'fixture-terms', privacyVersion: 'fixture-privacy' });
  assert.equal(reused.status, 401); assert.equal(f.exchanges, 1);
  const rejected = await f.request('/wechat/login', { code: 'unexchanged', accepted: false, termsVersion: 'fixture-terms', privacyVersion: 'fixture-privacy' });
  assert.equal(rejected.status, 422); assert.equal((rejected.body as ApiFailure).error.code, 'CONSENT_REQUIRED');
  const stale = await f.request('/wechat/login', { code: 'unexchanged', accepted: true, termsVersion: 'old', privacyVersion: 'fixture-privacy' });
  assert.equal(stale.status, 422); assert.equal((stale.body as ApiFailure).error.code, 'CONSENT_VERSION_CHANGED');
  const forged = await f.request('/wechat/login', { code: 'unexchanged', openid: 'forged-owner', accepted: true, termsVersion: 'fixture-terms', privacyVersion: 'fixture-privacy' });
  assert.equal(forged.status, 422); assert.equal(f.exchanges, 1);
  assert.equal((await f.request('/me')).status, 401);
  const cfg = await f.request('/config'); assert.equal(cfg.status, 200); assert.ok(!JSON.stringify(cfg.body).includes(config.auth.appSecret));
});
test('one invitation admits one concurrent user; retry is idempotent and grants only assigned stores', async t => {
  const f = await fixture(t), org = await f.organization();
  const users = await Promise.all([f.login(), f.login()]);
  const results = await Promise.all(users.map(u => f.request('/join', { invitationCode: org.invitationCode }, u.tokens.accessToken)));
  assert.deepEqual(results.map(r => r.status).sort(), [200, 422]);
  const index = results.findIndex(r => r.status === 200), winner = users[index]!;
  const context = (results[index]!.body as ApiSuccess<AuthContext>).data;
  assert.equal(context.memberships.length, 1); assert.deepEqual(context.memberships[0]!.stores, [{ id: org.storeId, name: '隔离测试门店' }]);
  assert.equal((await f.request('/join', { invitationCode: org.invitationCode }, winner.tokens.accessToken)).status, 200);
  assert.equal(await f.db.membership.count({ where: { orgId: org.orgId } }), 1);
  const invite = await f.db.invitation.findUniqueOrThrow({ where: { id: org.id } });
  assert.equal(invite.usedByUserId, winner.context.user.id);
  const other = await f.organization();
  await assert.rejects(() => f.db.membershipStore.create({ data: { orgId: org.orgId, membershipId: context.memberships[0]!.id, storeId: other.storeId } }), error => (error as { code?: string }).code === 'P2003');
});
test('invalid, expired and revoked invitations do not create membership or consume an invitation', async t => {
  const f = await fixture(t), user = await f.login();
  const expired = await f.organization(), revoked = await f.organization();
  await f.db.invitation.update({ where: { id: expired.id }, data: { expiresAt: new Date(Date.now() - 1) } });
  await f.db.invitation.update({ where: { id: revoked.id }, data: { revokedAt: new Date() } });
  for (const invitationCode of ['bad', 'AAAAAAAAAAAA', expired.invitationCode, revoked.invitationCode]) {
    assert.equal((await f.request('/join', { invitationCode }, user.tokens.accessToken)).status, 422);
  }
  assert.equal(await f.db.membership.count({ where: { userId: user.context.user.id } }), 0);
  assert.equal((await f.db.invitation.findUniqueOrThrow({ where: { id: expired.id } })).usedAt, null);
});
test('a member cannot promote their role by redeeming another invitation', async t => {
  const f = await fixture(t), user = await f.login(), org = await f.organization();
  const staff = await issueInvitation(f.db, { orgId: org.orgId, storeIds: [org.storeId], role: 'STAFF' });
  assert.equal((await f.request('/join', { invitationCode: staff.invitationCode }, user.tokens.accessToken)).status, 200);
  const upgraded = await f.request('/join', { invitationCode: org.invitationCode }, user.tokens.accessToken);
  assert.equal(upgraded.status, 200); assert.equal((upgraded.body as ApiSuccess<AuthContext>).data.memberships[0]!.role, 'STAFF');
  assert.equal((await f.db.invitation.findUniqueOrThrow({ where: { id: org.id } })).usedAt, null);
});
test('refresh rotates credentials; replay revokes the family and the revocation survives the error', async t => {
  const f = await fixture(t), user = await f.login();
  const first = await f.request('/refresh', { refreshToken: user.tokens.refreshToken }); assert.equal(first.status, 200);
  const rotated = (first.body as ApiSuccess<TokenPair>).data;
  assert.notEqual(rotated.accessToken, user.tokens.accessToken);
  assert.equal((await f.request('/me', undefined, user.tokens.accessToken)).status, 401);
  assert.equal((await f.request('/me', undefined, rotated.accessToken)).status, 200);
  const replay = await f.request('/refresh', { refreshToken: user.tokens.refreshToken });
  assert.equal(replay.status, 401); assert.equal((replay.body as ApiFailure).error.code, 'AUTH_SESSION_REVOKED');
  assert.equal((await f.request('/me', undefined, rotated.accessToken)).status, 401);
  assert.equal((await f.request('/refresh', { refreshToken: rotated.refreshToken })).status, 401);
  assert.ok((await f.db.session.findUniqueOrThrow({ where: { accessDigest: digest(rotated.accessToken) } })).revokedAt);
});
test('concurrent reuse of one refresh credential cannot mint two active sessions', async t => {
  const f = await fixture(t), user = await f.login();
  const responses = await Promise.all([f.request('/refresh', { refreshToken: user.tokens.refreshToken }), f.request('/refresh', { refreshToken: user.tokens.refreshToken })]);
  assert.deepEqual(responses.map(r => r.status).sort(), [200, 401]);
  const tokens = (responses.find(r => r.status === 200)!.body as ApiSuccess<TokenPair>).data;
  assert.equal((await f.request('/me', undefined, tokens.accessToken)).status, 401);
});
test('logout revokes current credentials, including expired access; account disabling blocks access', async t => {
  const f = await fixture(t), user = await f.login();
  await f.db.session.update({ where: { accessDigest: digest(user.tokens.accessToken) }, data: { accessExpiresAt: new Date(Date.now() - 1000) } });
  assert.equal((await f.request('/me', undefined, user.tokens.accessToken)).status, 401);
  assert.equal((await f.request('/logout', { refreshToken: user.tokens.refreshToken }, user.tokens.accessToken)).status, 200);
  assert.equal((await f.request('/refresh', { refreshToken: user.tokens.refreshToken })).status, 401);
  assert.equal((await f.request('/logout', {}, user.tokens.accessToken)).status, 200);
  const disabled = await f.login();
  await f.db.user.update({ where: { id: disabled.context.user.id }, data: { status: 'DISABLED' } });
  assert.equal((await f.request('/me', undefined, disabled.tokens.accessToken)).status, 401);
});
test('membership suspension removes organization/store context immediately', async t => {
  const f = await fixture(t), user = await f.login(), org = await f.organization();
  await f.request('/join', { invitationCode: org.invitationCode }, user.tokens.accessToken);
  await f.db.membership.updateMany({ where: { userId: user.context.user.id, orgId: org.orgId }, data: { status: 'DISABLED' } });
  const result = await f.request('/me', undefined, user.tokens.accessToken);
  assert.deepEqual((result.body as ApiSuccess<AuthContext>).data.memberships, []);
});
test('login throttling returns Retry-After without exchanging rejected input', async t => {
  const f = await fixture(t);
  for (let i = 0; i < 20; i++) assert.equal((await f.request('/wechat/login', { accepted: false })).status, 422);
  const limited = await f.request('/wechat/login', { accepted: false });
  assert.equal(limited.status, 429); assert.ok(Number(limited.headers.get('retry-after')) > 0); assert.equal(f.exchanges, 0);
});
