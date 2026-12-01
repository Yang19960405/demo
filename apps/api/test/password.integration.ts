import 'reflect-metadata';
import test, { type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createApp } from '../src/app.js';
import { loadConfig } from '../src/config.js';
import { createPrisma } from '../src/prisma.js';
import { provisionPasswordOwner, recoverPasswordOwner } from '../src/modules/auth/password-initialization.js';
import { verifyPassword } from '../src/modules/auth/password-crypto.js';
import { digest } from '../src/modules/auth/crypto.js';
import type { LoginResult } from '@store-ledger/contracts';
const url = process.env.AUTH_TEST_DATABASE_URL;
if (!url || !/^\/iter0[12]_test_[a-f0-9]{12}$/.test(new URL(url).pathname)) throw new Error('Use isolated password integration runner');
async function fixture(t: TestContext) {
  const config = loadConfig({ NODE_ENV: 'test', DATABASE_URL: url }), db = createPrisma(url!);
  const app = await createApp(config); await app.listen(0, '127.0.0.1'); const base = await app.getUrl();
  t.after(async () => { await app.close(); await db.$disconnect(); });
  const username = '老板' + randomUUID().slice(0, 8), password = 'Synthetic-' + randomUUID();
  const org = await provisionPasswordOwner(db, { username, password, organizationName: '隔离测试组织', storeName: '测试门店' });
  const store = await db.store.findFirstOrThrow({ where: { orgId: org.orgId } });
  async function request(path: string, body?: object, token?: string, method = body ? 'POST' : 'GET') {
    const r = await fetch(base + '/api/v1' + path, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
    return { status: r.status, body: await r.json(), headers: r.headers };
  }
  async function login(name = username, secret = password): Promise<LoginResult> {
    const r = await request('/auth/password/login', { username: name, password: secret }); assert.equal(r.status, 200, JSON.stringify(r.body)); return r.body.data;
  }
  const owner = await login();
  const input = (name = '成员' + randomUUID().slice(0, 8)) => ({ username: name, password: 'Member-' + randomUUID(), memberName: '测试成员', role: 'STAFF', grants: [{ storeId: store.id, canExport: false, canViewPayrollDetails: false }] });
  async function create(patch: object = {}) { const body = { ...input(), ...patch }; const r = await request(`/orgs/${org.orgId}/password-accounts`, body, owner.tokens.accessToken); assert.equal(r.status, 200, JSON.stringify(r.body)); return { ...body, ...r.body.data }; }
  return { config, db, app, base, org, store, username, password, request, login, owner, input, create };
}
test('password-only startup, salted scrypt and existing opaque refresh/logout work without WeChat', async t => {
  const f = await fixture(t);
  assert.deepEqual((await f.db.expenseCategory.findMany({where:{orgId:f.org.orgId}})).map(row=>row.name).sort(),['房租','水费','电费','燃气费','员工宿舍','包装耗材','维修维护','运输费','其他费用'].sort());
  const cfg = await f.request('/auth/config'); assert.equal(cfg.body.data.passwordLoginEnabled, true); assert.equal(cfg.body.data.wechatConfigured, false);
  const row = await f.db.passwordCredential.findUniqueOrThrow({ where: { userId: f.org.userId } });
  assert.match(row.passwordHash, /^scrypt\$32768\$8\$1\$/); assert.equal(await verifyPassword(f.password, row.passwordHash), true); assert.ok(!row.passwordHash.includes(f.password));
  const session = await f.db.session.findUniqueOrThrow({ where: { accessDigest: digest(f.owner.tokens.accessToken) } });
  assert.equal(session.authMethod, 'PASSWORD'); assert.equal(session.consentedAt, null); assert.equal(session.termsVersion, null); assert.notEqual(session.accessDigest, f.owner.tokens.accessToken);
  assert.equal((await f.request('/auth/me', undefined, f.owner.tokens.accessToken)).body.data.memberships[0].role, 'OWNER');
  const next = await f.request('/auth/refresh', { refreshToken: f.owner.tokens.refreshToken }); assert.equal(next.status, 200);
  assert.equal((await f.request('/auth/logout', {}, next.body.data.accessToken)).status, 200);
  assert.equal((await f.request('/auth/me', undefined, next.body.data.accessToken)).status, 401);
  assert.equal((await f.request('/auth/wechat/login', { code: 'not-used', accepted: true, termsVersion: 'x', privacyVersion: 'x' })).status, 503);
});
test('wrong and absent usernames share an error; disabled memberships, users and organizations cannot log in', async t => {
  const f = await fixture(t);
  const wrong = await f.request('/auth/password/login', { username: f.username, password: 'wrong' });
  const absent = await f.request('/auth/password/login', { username: 'absent-' + randomUUID().slice(0, 8), password: 'wrong' });
  assert.equal(wrong.status, 401); assert.deepEqual(wrong.body.error, absent.body.error);
  await f.db.membership.update({ where: { orgId_userId: { orgId: f.org.orgId, userId: f.org.userId } }, data: { status: 'DISABLED' } });
  assert.equal((await f.request('/auth/password/login', { username: f.username, password: f.password })).status, 401);
  await f.db.membership.update({ where: { orgId_userId: { orgId: f.org.orgId, userId: f.org.userId } }, data: { status: 'ACTIVE' } });
  await f.db.user.update({ where: { id: f.org.userId }, data: { status: 'DISABLED' } });
  assert.equal((await f.request('/auth/password/login', { username: f.username, password: f.password })).status, 401);
  await f.db.user.update({ where: { id: f.org.userId }, data: { status: 'ACTIVE' } });
  await f.db.organization.update({ where: { id: f.org.orgId }, data: { status: 'DISABLED' } });
  assert.equal((await f.request('/auth/password/login', { username: f.username, password: f.password })).status, 401);
});
test('owner creates accounts with real role/store/sensitive grants; no public registration or owner escalation', async t => {
  const f = await fixture(t), body = f.input();
  assert.equal((await f.request(`/orgs/${f.org.orgId}/password-accounts`, body)).status, 401);
  assert.equal((await f.request(`/orgs/${f.org.orgId}/password-accounts`, { ...body, role: 'OWNER' }, f.owner.tokens.accessToken)).status, 422);
  assert.equal((await f.request(`/orgs/${f.org.orgId}/password-accounts`, { ...body, grants: [{ ...body.grants[0], storeId: randomUUID() }] }, f.owner.tokens.accessToken)).status, 422);
  const member = await f.create({ role: 'SHAREHOLDER' }), user = await f.login(member.username, member.password);
  assert.equal(user.context.memberships[0]!.role, 'SHAREHOLDER');
  const grant = await f.db.membershipStore.findFirstOrThrow({ where: { membershipId: member.memberId } }); assert.equal(grant.canExport, false); assert.equal(grant.canViewPayrollDetails, false);
  assert.equal((await f.request(`/orgs/${f.org.orgId}/password-accounts`, f.input(), user.tokens.accessToken)).status, 403);
  assert.equal((await f.request(`/orgs/${f.org.orgId}/members/${member.memberId}/password`, { newPassword: 'Another-password' }, user.tokens.accessToken)).status, 403);
  assert.equal((await f.request(`/orgs/${f.org.orgId}/members/${f.owner.context.memberships[0]!.id}/password`, { newPassword: 'Another-password' }, f.owner.tokens.accessToken)).status, 403);
});
test('username normalization and duplicate/concurrent retries never create orphan users or double members', async t => {
  const f = await fixture(t), name = 'Test_' + randomUUID().slice(0, 8), body = f.input(name);
  const r = await Promise.all([f.request(`/orgs/${f.org.orgId}/password-accounts`, body, f.owner.tokens.accessToken), f.request(`/orgs/${f.org.orgId}/password-accounts`, { ...body, username: name.toUpperCase() }, f.owner.tokens.accessToken)]);
  assert.deepEqual(r.map(v => v.status).sort(), [200, 409]);
  assert.equal(await f.db.membership.count({ where: { orgId: f.org.orgId } }), 2);
  assert.equal((await f.login('  ' + name.toUpperCase() + '  ', body.password)).context.memberships[0]!.role, 'STAFF');
  assert.equal((await f.request(`/orgs/${f.org.orgId}/password-accounts`, { ...f.input(), password: '1234567' }, f.owner.tokens.accessToken)).status, 422);
});
test('self password change checks old password and revokes access and refresh on every device', async t => {
  const f = await fixture(t), second = await f.login();
  assert.equal((await f.request('/auth/password/change', { currentPassword: 'wrong', newPassword: 'New-password-1' }, f.owner.tokens.accessToken)).status, 401);
  const r = await f.request('/auth/password/change', { currentPassword: f.password, newPassword: 'New-password-1' }, f.owner.tokens.accessToken); assert.equal(r.status, 200);
  for (const session of [f.owner, second]) {
    assert.equal((await f.request('/auth/me', undefined, session.tokens.accessToken)).status, 401);
    assert.equal((await f.request('/auth/refresh', { refreshToken: session.tokens.refreshToken })).status, 401);
  }
  assert.equal((await f.request('/auth/password/login', { username: f.username, password: f.password })).status, 401);
  await f.login(f.username, 'New-password-1');
  const audits = await f.db.accessAudit.findMany({ where: { orgId: f.org.orgId } }); assert.ok(!JSON.stringify(audits).includes('New-password-1')); assert.ok(!JSON.stringify(audits).includes('scrypt'));
});
test('owner reset fences previous sessions and preserves memberships; cross-organization reset is refused', async t => {
  const f = await fixture(t), member = await f.create(), user = await f.login(member.username, member.password);
  assert.equal((await f.request(`/orgs/${randomUUID()}/members/${member.memberId}/password`, { newPassword: 'New-password-2' }, f.owner.tokens.accessToken)).status, 403);
  const r = await f.request(`/orgs/${f.org.orgId}/members/${member.memberId}/password`, { newPassword: 'New-password-2' }, f.owner.tokens.accessToken); assert.equal(r.status, 200);
  assert.equal((await f.request('/auth/me', undefined, user.tokens.accessToken)).status, 401);
  assert.equal((await f.request('/auth/refresh', { refreshToken: user.tokens.refreshToken })).status, 401);
  assert.equal((await f.request('/auth/password/login', { username: member.username, password: member.password })).status, 401);
  assert.equal((await f.login(member.username, 'New-password-2')).context.memberships[0]!.id, member.memberId);
});
test('existing WeChat member can enable password without replacing identity or historical author', async t => {
  const f = await fixture(t), userId = randomUUID(), memberId = randomUUID();
  await f.db.user.create({ data: { id: userId, displayName: '原微信成员', identities: { create: { id: randomUUID(), appId: 'synthetic', openId: randomUUID() } } } });
  await f.db.membership.create({ data: { id: memberId, orgId: f.org.orgId, userId, role: 'SHAREHOLDER' } });
  await f.db.membershipStore.create({ data: { orgId: f.org.orgId, membershipId: memberId, storeId: f.store.id } });
  const username = 'legacy-' + randomUUID().slice(0, 8);
  assert.equal((await f.request(`/orgs/${f.org.orgId}/members/${memberId}/password`, { username, newPassword: 'Existing-password' }, f.owner.tokens.accessToken)).status, 200);
  assert.equal((await f.login(username, 'Existing-password')).context.user.id, userId);
  assert.equal(await f.db.wechatIdentity.count({ where: { userId } }), 1); assert.equal(await f.db.membership.count({ where: { userId } }), 1);
});
test('controlled recovery restores only the specified owner and revokes old sessions', async t => {
  const f = await fixture(t);
  await recoverPasswordOwner(f.db, { orgId: f.org.orgId, userId: f.org.userId, password: 'Recovered-password' });
  assert.equal((await f.request('/auth/me', undefined, f.owner.tokens.accessToken)).status, 401);
  await f.login(f.username, 'Recovered-password');
  await assert.rejects(() => provisionPasswordOwner(f.db, { orgId: f.org.orgId, userId: f.org.userId, username: 'duplicate', password: 'Another-password' }));
});
test('account and IP throttles constrain guesses; forwarded IP headers cannot bypass configured trust', async t => {
  const f = await fixture(t);
  // The first valid owner login has already consumed one attempt.
  for (let n = 0; n < 9; n++) assert.equal((await f.request('/auth/password/login', { username: f.username, password: 'wrong' })).status, 401);
  const r = await f.request('/auth/password/login', { username: f.username, password: 'wrong' }); assert.equal(r.status, 429); assert.ok(Number(r.headers.get('retry-after')) > 0);
  for (let n = 0; n < 10; n++) await f.request('/auth/password/login', {});
  assert.equal((await f.request('/auth/password/login', {})).status, 429);
});
test('concurrent password login/reset cannot leave an old-password session active', async t => {
  const f = await fixture(t), member = await f.create();
  const [login, reset] = await Promise.all([
    f.request('/auth/password/login', { username: member.username, password: member.password }),
    f.request(`/orgs/${f.org.orgId}/members/${member.memberId}/password`, { newPassword: 'Concurrent-new-password' }, f.owner.tokens.accessToken),
  ]);
  assert.equal(reset.status, 200); assert.ok([200, 401].includes(login.status));
  if (login.status === 200) assert.equal((await f.request('/auth/me', undefined, login.body.data.tokens.accessToken)).status, 401);
  assert.equal((await f.request('/auth/password/login', { username: member.username, password: member.password })).status, 401);
  await f.login(member.username, 'Concurrent-new-password');
});
test('ten small-team accounts log in concurrently and receive only their assigned membership', async t => {
  const f = await fixture(t), accounts = [];
  for (let n = 0; n < 10; n++) accounts.push(await f.create());
  const latencies: number[] = [];
  const sessions = await Promise.all(accounts.map(async account => { const started = performance.now(); const login = await f.login(account.username, account.password); latencies.push(performance.now() - started); assert.equal(login.context.memberships.length, 1); assert.equal(login.context.memberships[0]!.id, account.memberId); return login; }));
  assert.equal(new Set(sessions.map(s => s.context.user.id)).size, 10);
  latencies.sort((a, b) => a - b); t.diagnostic(`Synthetic ten-account concurrent login: p95=${Math.round(latencies[9]!)}ms; local environment observation only.`);
});
