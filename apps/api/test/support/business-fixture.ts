import 'reflect-metadata';
import type { TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { createApp } from '../../src/app.js';
import { loadConfig } from '../../src/config.js';
import { createPrisma } from '../../src/prisma.js';
import { bootstrapOrganization } from '../../src/modules/auth/initialization.js';
import type { ApiFailure, ApiSuccess, AuthContext, InvitationIssued, LoginResult, UnitRecord } from '@store-ledger/contracts';
export async function businessFixture(t: TestContext) {
  const url = process.env.AUTH_TEST_DATABASE_URL;
  if (!url || !/^\/(?:iter0[45678]|iter1[01234])_test_[a-f0-9]{12}$/.test(new URL(url).pathname)) throw new Error('Use isolated business test runner');
  const fileStorageRoot = await mkdtemp(join(tmpdir(), 'store-ledger-test-files-'));
  t.after(() => rm(fileStorageRoot, { recursive: true, force: true }));
  const config = loadConfig({ FILE_STORAGE_ROOT: fileStorageRoot, NODE_ENV: 'test', DATABASE_URL: url, WECHAT_APP_ID: 'business-test-only', WECHAT_APP_SECRET: 'test-only', AUTH_TERMS_VERSION: 'fixture', AUTH_PRIVACY_VERSION: 'fixture', AUTH_TERMS_TEXT: '测试协议', AUTH_PRIVACY_TEXT: '测试隐私' });
  const db = createPrisma(url); const app = await createApp(config, { wechatGateway: { exchange: async code => ({ appId: config.auth.appId, openId: code }) } });
  await app.listen(0, '127.0.0.1'); const base = await app.getUrl(); t.after(async () => { await app.close(); await db.$disconnect(); });
  async function request<T>(path: string, body?: object, token?: string, method = body ? 'POST' : 'GET') {
    const response = await fetch(base + '/api/v1' + path, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
    const payload = await response.json() as ApiSuccess<T> | ApiFailure;
    return { status: response.status, data: 'data' in payload ? payload.data : undefined as T | undefined, error: 'error' in payload ? payload.error : undefined, payload };
  }
  async function login() {
    const r = await request<LoginResult>('/auth/wechat/login', { code: randomUUID(), accepted: true, termsVersion: 'fixture', privacyVersion: 'fixture' }); assert.equal(r.status, 200); return r.data!;
  }
  const org = await bootstrapOrganization(db, { organizationName: '业务隔离测试组织', storeName: '业务隔离测试店' }), owner = await login(), token = owner.tokens.accessToken;
  assert.equal((await request('/auth/join', { invitationCode: org.invitationCode }, token)).status, 200);
  const root = `/orgs/${org.orgId}/stores/${org.storeId}`, catalog = root + '/catalog';
  const req = <T>(path: string, body?: object, method?: string) => request<T>(catalog + path, body, token, method);
  async function unit(name: string) { const r = await req<UnitRecord>('/units', { name, requestId: randomUUID() }); assert.equal(r.status, 200, JSON.stringify(r.payload)); return r.data!; }
  async function member(role: 'STAFF' | 'MANAGER' | 'SHAREHOLDER') {
    const invite = await request<InvitationIssued>(`/orgs/${org.orgId}/invitations`, { role, grants: [{ storeId: org.storeId, canViewPayrollDetails: false, canExport: false }], requestId: randomUUID() }, token);
    assert.equal(invite.status, 200); const user = await login();
    const joined = await request<AuthContext>('/auth/join', { invitationCode: invite.data!.invitationCode }, user.tokens.accessToken); assert.equal(joined.status, 200);
    return { ...user, memberId: joined.data!.memberships[0]!.id };
  }
  return { db, app, config, base, org, owner, token, root, catalog, request, req, unit, member, login };
}
