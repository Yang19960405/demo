import 'reflect-metadata';
import test from 'node:test';
import type { TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createApp } from '../src/app.js';
import { loadConfig } from '../src/config.js';
import { createPrisma } from '../src/prisma.js';
import { bootstrapOrganization } from '../src/modules/auth/initialization.js';
import { AccessService, projectFields, nextShanghaiMidnight } from '../src/modules/access/service.js';
import type { ApiFailure, ApiSuccess, AuthContext, InvitationIssued, LoginResult, MemberProfile, PageResult, StoreGrant, StoreProfile } from '@store-ledger/contracts';

const url = process.env.AUTH_TEST_DATABASE_URL;
if (!url || !/^\/(?:iter0[245678]|iter1[0123])_test_[a-f0-9]{12}$/.test(new URL(url).pathname)) throw new Error('Use isolated access/business runner');
const config = loadConfig({ NODE_ENV: 'test', DATABASE_URL: url, WECHAT_APP_ID: 'access-fixture', WECHAT_APP_SECRET: 'test-only',
  AUTH_TERMS_VERSION: 'fixture', AUTH_PRIVACY_VERSION: 'fixture', AUTH_TERMS_TEXT: '测试协议', AUTH_PRIVACY_TEXT: '测试隐私' });
const grant = (storeId: string, payroll = false, exportData = false): StoreGrant => ({ storeId, canViewPayrollDetails: payroll, canExport: exportData });
const profile = (name = '新测试店') => ({ requestId: randomUUID(), name, location: '隔离测试位置', managerName: '', businessDayStart: '00:00' });
async function fixture(t: TestContext) {
  const db = createPrisma(url!);
  const app = await createApp(config, { wechatGateway: { exchange: async code => ({ appId: config.auth.appId, openId: code }) } });
  await app.listen(0, '127.0.0.1'); const base = await app.getUrl();
  t.after(async () => { await app.close(); await db.$disconnect(); });
  async function req<T>(path: string, token?: string, body?: object, method = body ? 'POST' : 'GET') {
    const response = await fetch(base + '/api/v1' + path, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
    const payload = await response.json() as ApiSuccess<T> | ApiFailure;
    return { status: response.status, data: 'data' in payload ? payload.data : undefined as T | undefined, error: 'error' in payload ? payload.error : undefined, payload };
  }
  async function login() {
    const r = await req<LoginResult>('/auth/wechat/login', undefined, { code: randomUUID(), accepted: true, termsVersion: 'fixture', privacyVersion: 'fixture' });
    assert.equal(r.status, 200); return r.data!;
  }
  const organization = await bootstrapOrganization(db, { organizationName: '权限隔离测试组织', storeName: '一店' });
  const owner = await login();
  const joined = await req<AuthContext>('/auth/join', owner.tokens.accessToken, { invitationCode: organization.invitationCode });
  assert.equal(joined.status, 200); const ownerMember = joined.data!.memberships[0]!;
  const root = `/orgs/${organization.orgId}`; const ownerToken = owner.tokens.accessToken;
  async function addStore(name = '二店') { const r = await req<StoreProfile>(root + '/stores', ownerToken, profile(name)); assert.equal(r.status, 200, JSON.stringify(r.payload)); return r.data!; }
  async function invite(role: 'MANAGER' | 'STAFF' | 'SHAREHOLDER', grants: StoreGrant[]) {
    const input = { role, grants, requestId: randomUUID() };
    const r = await req<InvitationIssued>(root + '/invitations', ownerToken, input);
    assert.equal(r.status, 200, JSON.stringify(r.payload)); return r.data!;
  }
  async function member(role: 'MANAGER' | 'STAFF' | 'SHAREHOLDER', grants = [grant(organization.storeId)]) {
    const user = await login(); const invitation = await invite(role, grants);
    const joined = await req<AuthContext>('/auth/join', user.tokens.accessToken, { invitationCode: invitation.invitationCode }); assert.equal(joined.status, 200, JSON.stringify(joined.payload));
    return { token: user.tokens.accessToken, userId: user.context.user.id, memberId: joined.data!.memberships[0]!.id };
  }
  return { db, app, access: app.get(AccessService), req, login, root, org: organization, ownerToken, ownerMember, addStore, invite, member };
}
test('organization/store scope: anonymous, forged organization and unassigned store fail closed', async t => {
  const f = await fixture(t), second = await f.addStore(), staff = await f.member('STAFF');
  assert.equal((await f.req('/access')).status, 401);
  assert.equal((await f.req(f.root + '/stores', staff.token)).data && true, true);
  const list = await f.req<PageResult<StoreProfile>>(f.root + '/stores', staff.token);
  assert.deepEqual(list.data!.items.map(s => s.id), [f.org.storeId]);
  assert.equal((await f.req(f.root + `/stores/${second.id}/context`, staff.token)).status, 403);
  assert.equal((await f.req(`/orgs/${randomUUID()}/stores`, f.ownerToken)).status, 403);
  assert.equal((await f.req(f.root + '/stores?management=true', staff.token)).status, 403);
  assert.equal((await f.req(f.root + '/stores?limit=501', f.ownerToken)).status, 422);
});
test('fixed roles enforce read-only shareholders and reject management by manager/staff', async t => {
  const f = await fixture(t);
  for (const role of ['MANAGER', 'STAFF', 'SHAREHOLDER'] as const) {
    const user = await f.member(role);
    for (const path of ['/members', '/invitations', '/access-audits']) assert.equal((await f.req(f.root + path, user.token)).status, 403);
    assert.equal((await f.req(f.root + '/stores', user.token, profile())).status, 403);
    await f.access.withStoreAccess(user.token, f.org.orgId, f.org.storeId, 'view', async () => {});
    if (role === 'SHAREHOLDER') await assert.rejects(f.access.withStoreAccess(user.token, f.org.orgId, f.org.storeId, 'record', async () => {}));
    else await f.access.withStoreAccess(user.token, f.org.orgId, f.org.storeId, 'record', async () => {});
    if (role !== 'MANAGER') await assert.rejects(f.access.withStoreAccess(user.token, f.org.orgId, f.org.storeId, 'review', async () => {}));
  }
});
test('cross-organization member/store IDs and injected fields cannot expand permissions', async t => {
  const f = await fixture(t), other = await bootstrapOrganization(f.db, { organizationName: '另一组织', storeName: '外店' }), staff = await f.member('STAFF');
  assert.equal((await f.req(f.root + `/stores/${other.storeId}`, f.ownerToken)).status, 404);
  const bad = await f.req(f.root + `/members/${staff.memberId}`, f.ownerToken, { version: 1, role: 'MANAGER', status: 'ACTIVE', grants: [grant(other.storeId)] }, 'PATCH');
  assert.equal(bad.status, 422);
  assert.equal((await f.db.membership.findUniqueOrThrow({ where: { id: staff.memberId } })).role, 'STAFF');
  assert.equal((await f.req(f.root + '/stores', f.ownerToken, { ...profile(), orgId: other.orgId })).status, 422);
  assert.equal((await f.req(f.root + '/invitations', f.ownerToken, { role: 'OWNER', grants: [grant(f.org.storeId)], requestId: randomUUID() })).status, 422);
  await assert.rejects(f.db.membershipStore.create({ data: { orgId: f.org.orgId, membershipId: staff.memberId, storeId: other.storeId } }), e => (e as { code?: string }).code === 'P2003');
});
test('permissions are per-store: payroll and exports require independent explicit grants and field whitelist', async t => {
  const f = await fixture(t), second = await f.addStore(), user = await f.member('SHAREHOLDER', [grant(f.org.storeId, false, true), grant(second.id, true, false)]);
  const rows = [{ id: 'synthetic-payroll', total: '100.00', employeeName: '测试员工', salary: '100.00', hiddenInternal: 'never ship' }];
  await f.access.withStoreAccess(user.token, f.org.orgId, f.org.storeId, 'export', async (_tx, scope) => {
    assert.deepEqual(scope.filter, { orgId: f.org.orgId, storeId: f.org.storeId });
    assert.deepEqual(projectFields(scope, rows, { public: ['id', 'total'], payroll: ['employeeName', 'salary'] }, 'export'), [{ id: 'synthetic-payroll', total: '100.00' }]);
  });
  await f.access.withStoreAccess(user.token, f.org.orgId, second.id, 'payrollDetails', async (_tx, scope) => {
    assert.equal(projectFields(scope, rows, { public: ['id'], payroll: ['salary'] })[0]!.salary, '100.00');
    assert.throws(() => projectFields(scope, rows, { public: ['id'], payroll: ['salary'] }, 'export'));
  });
  await assert.rejects(f.access.withStoreAccess(user.token, f.org.orgId, second.id, 'export', async () => {}));
  await assert.rejects(f.access.withStoreAccess(user.token, f.org.orgId, f.org.storeId, 'payrollDetails', async () => {}));
});
test('member changes take effect with existing tokens and optimistic version rejects stale updates', async t => {
  const f = await fixture(t), second = await f.addStore(), user = await f.member('MANAGER');
  const input = { version: 1, role: 'SHAREHOLDER', status: 'ACTIVE', grants: [grant(second.id)] };
  assert.equal((await f.req(f.root + `/members/${user.memberId}`, f.ownerToken, input, 'PATCH')).status, 200);
  assert.equal((await f.req(f.root + `/stores/${f.org.storeId}/context`, user.token)).status, 403);
  await assert.rejects(f.access.withStoreAccess(user.token, f.org.orgId, second.id, 'record', async () => {}));
  assert.equal((await f.req(f.root + `/members/${user.memberId}`, f.ownerToken, input, 'PATCH')).status, 409);
  assert.equal(await f.db.accessAudit.count({ where: { targetId: user.memberId, action: 'MEMBERSHIP_UPDATED' } }), 1);
});
test('membership suspension blocks old tokens and cannot be bypassed by joining again', async t => {
  const f = await fixture(t), user = await f.member('STAFF'), invitation = await f.invite('STAFF', [grant(f.org.storeId)]);
  assert.equal((await f.req(f.root + `/members/${user.memberId}`, f.ownerToken, { role: 'STAFF', status: 'DISABLED', version: 1, grants: [grant(f.org.storeId)] }, 'PATCH')).status, 200);
  assert.equal((await f.req(f.root + '/stores', user.token)).status, 403);
  assert.equal((await f.req('/auth/join', user.token, { invitationCode: invitation.invitationCode })).status, 403);
  assert.equal((await f.db.invitation.findUniqueOrThrow({ where: { id: invitation.invitation.id } })).usedAt, null);
});
test('owner/self protection prevents loss of the only administrator', async t => {
  const f = await fixture(t);
  const result = await f.req(f.root + `/members/${f.ownerMember.id}`, f.ownerToken, { role: 'STAFF', status: 'DISABLED', version: 1, grants: [grant(f.org.storeId)] }, 'PATCH');
  assert.equal(result.status, 403); assert.equal(result.error!.code, 'MEMBERSHIP_PROTECTED');
  assert.equal((await f.db.membership.findUniqueOrThrow({ where: { id: f.ownerMember.id } })).role, 'OWNER');
});
test('disabled stores keep authorized history read-only and reject pending invite redemption', async t => {
  const f = await fixture(t), user = await f.member('STAFF'), invitation = await f.invite('STAFF', [grant(f.org.storeId)]), newcomer = await f.login();
  const result = await f.req<StoreProfile>(f.root + `/stores/${f.org.storeId}`, f.ownerToken, { ...profile(), requestId: undefined, status: 'DISABLED', version: 1 }, 'PATCH');
  assert.equal(result.status, 200, JSON.stringify(result.payload));
  assert.equal((await f.req(f.root + `/stores/${f.org.storeId}/context`, user.token)).status, 200);
  await assert.rejects(f.access.withStoreAccess(user.token, f.org.orgId, f.org.storeId, 'record', async () => {}));
  assert.equal((await f.req('/auth/join', newcomer.tokens.accessToken, { invitationCode: invitation.invitationCode })).status, 422);
  assert.equal(await f.db.membershipStore.count({ where: { storeId: f.org.storeId } }), 2);
});
test('store creation is idempotent, grants only creator, and paginates without duplicates', async t => {
  const f = await fixture(t), user = await f.member('STAFF'), input = profile();
  const [a, b] = await Promise.all([f.req<StoreProfile>(f.root + '/stores', f.ownerToken, input), f.req<StoreProfile>(f.root + '/stores', f.ownerToken, input)]);
  assert.equal(a.status, 200); assert.equal(b.status, 200); assert.equal(a.data!.id, b.data!.id);
  assert.equal(await f.db.membershipStore.count({ where: { storeId: a.data!.id } }), 1);
  assert.equal((await f.req(f.root + `/stores/${a.data!.id}/context`, user.token)).status, 403);
  assert.equal((await f.req(f.root + '/stores', f.ownerToken, { ...input, name: '异参' })).status, 409);
  const first = await f.req<PageResult<StoreProfile>>(f.root + '/stores?management=true&limit=1', f.ownerToken);
  const next = await f.req<PageResult<StoreProfile>>(f.root + `/stores?management=true&limit=1&cursor=${first.data!.nextCursor}`, f.ownerToken);
  assert.notEqual(first.data!.items[0]!.id, next.data!.items[0]!.id); assert.equal(next.data!.nextCursor, null);
});
test('calendar changes are future-effective and historical rule resolution is stable', async t => {
  const f = await fixture(t), at = new Date();
  const r = await f.req<StoreProfile>(f.root + `/stores/${f.org.storeId}`, f.ownerToken, { name: '新店名', location: '', managerName: '', businessDayStart: '04:00', status: 'ACTIVE', version: 1 }, 'PATCH');
  assert.equal(r.status, 200); assert.equal(r.data!.currentRule.businessDayStart, '00:00'); assert.equal(r.data!.pendingRule!.businessDayStart, '04:00');
  assert.equal(r.data!.pendingRule!.effectiveAt, nextShanghaiMidnight(at).toISOString());
  await f.access.withOrganization(f.ownerToken, f.org.orgId, false, async tx => {
    assert.equal((await f.access.calendarAt(tx, f.org.orgId, f.org.storeId, at)).businessDayStart, '00:00');
    assert.equal((await f.access.calendarAt(tx, f.org.orgId, f.org.storeId, new Date(nextShanghaiMidnight(at).getTime() + 1))).businessDayStart, '04:00');
  });
  assert.equal((await f.req(f.root + `/stores/${f.org.storeId}`, f.ownerToken, { name: '过期写入', location: '', managerName: '', businessDayStart: '05:00', status: 'ACTIVE', version: 1 }, 'PATCH')).status, 409);
  assert.equal(await f.db.storeCalendarRule.count({ where: { storeId: f.org.storeId } }), 2);
});
test('invitation retries never persist/reveal the raw code again; revoke blocks redemption', async t => {
  const f = await fixture(t), input = { role: 'SHAREHOLDER', grants: [grant(f.org.storeId)], requestId: randomUUID() };
  const first = await f.req<InvitationIssued>(f.root + '/invitations', f.ownerToken, input);
  const repeated = await f.req<InvitationIssued>(f.root + '/invitations', f.ownerToken, input);
  assert.equal(first.status, 200); assert.equal(repeated.status, 200); assert.equal(repeated.data!.invitationCode, null); assert.equal(repeated.data!.alreadyCreated, true);
  const id = first.data!.invitation.id, code = first.data!.invitationCode!;
  assert.ok(!JSON.stringify(await f.db.invitation.findUniqueOrThrow({ where: { id } })).includes(code));
  assert.ok(!JSON.stringify(await f.db.accessAudit.findMany({ where: { targetId: id } })).includes(code));
  assert.ok(!JSON.stringify((await f.req(f.root + '/invitations', f.ownerToken)).payload).includes(code));
  assert.equal((await f.req(f.root + `/invitations/${id}/revoke`, f.ownerToken, { version: 1 })).status, 200);
  const user = await f.login(); assert.equal((await f.req('/auth/join', user.tokens.accessToken, { invitationCode: code })).status, 422);
});
test('invitation issuer invalidation prevents grants from being consumed later', async t => {
  const f = await fixture(t), invitation = await f.invite('STAFF', [grant(f.org.storeId)]), user = await f.login();
  await f.db.membership.update({ where: { id: f.ownerMember.id }, data: { status: 'DISABLED' } });
  assert.equal((await f.req('/auth/join', user.tokens.accessToken, { invitationCode: invitation.invitationCode })).status, 422);
});
test('revocation waits for an in-flight protected transaction, then fences later writes', async t => {
  const f = await fixture(t), second = await f.addStore(), user = await f.member('STAFF');
  let release!: () => void, entered!: () => void;
  const hold = new Promise<void>(r => { release = r; }); const started = new Promise<void>(r => { entered = r; });
  const write = f.access.withStoreAccess(user.token, f.org.orgId, f.org.storeId, 'record', async tx => {
    entered(); await hold; await tx.store.update({ where: { id: f.org.storeId }, data: { managerName: '在途测试已完成' } });
  });
  await started; let revoked = false;
  const revoke = f.req(f.root + `/members/${user.memberId}`, f.ownerToken, { role: 'STAFF', status: 'ACTIVE', version: 1, grants: [grant(second.id)] }, 'PATCH').then(r => { revoked = true; return r; });
  await new Promise(r => setTimeout(r, 80)); assert.equal(revoked, false); release(); await write;
  assert.equal((await revoke).status, 200);
  assert.equal((await f.db.store.findUniqueOrThrow({ where: { id: f.org.storeId } })).managerName, '在途测试已完成');
  await assert.rejects(f.access.withStoreAccess(user.token, f.org.orgId, f.org.storeId, 'record', async () => {}));
});
