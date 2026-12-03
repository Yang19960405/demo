import { closeBrowser } from './support/ui-cleanup.js';
import 'reflect-metadata';
import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { chromium, expect } from '@playwright/test';
import { createApp } from '../src/app.js';
import { createPrisma } from '../src/prisma.js';
import { loadConfig } from '../src/config.js';
import { bootstrapOrganization } from '../src/modules/auth/initialization.js';
import type { ApiSuccess, AuthContext, InvitationIssued, LoginResult } from '@store-ledger/contracts';

const url = process.env.AUTH_TEST_DATABASE_URL;
if (!url || !/^\/(?:iter0[245678]|iter1[0123])_test_[a-f0-9]{12}$/.test(new URL(url).pathname)) throw new Error('Use isolated browser integration runner');
test('real Taro UI → NestJS → isolated MySQL: create store, invite shareholder, join and revoke', {timeout:120000}, async t => {
  const config = loadConfig({ NODE_ENV: 'test', DATABASE_URL: url, WECHAT_APP_ID: 'cross-stack-test', WECHAT_APP_SECRET: 'fixture-only', AUTH_TERMS_VERSION: 'test', AUTH_PRIVACY_VERSION: 'test', AUTH_TERMS_TEXT: '测试协议', AUTH_PRIVACY_TEXT: '测试隐私' });
  const db = createPrisma(url!); t.after(() => db.$disconnect());
  const app = await createApp(config, { wechatGateway: { exchange: async code => ({ appId: config.auth.appId, openId: code }) } });
  t.after(() => app.close()); await app.listen(0, '127.0.0.1'); const api = await app.getUrl();
  async function request<T>(path: string, body?: object, token?: string, method = body ? 'POST' : 'GET') {
    const r = await fetch(api + '/api/v1' + path, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
    assert.equal(r.status, 200); return (await r.json() as ApiSuccess<T>).data;
  }
  const login = () => request<LoginResult>('/auth/wechat/login', { code: randomUUID(), accepted: true, termsVersion: 'test', privacyVersion: 'test' });
  const organization = await bootstrapOrganization(db, { organizationName: '浏览器隔离测试组织', storeName: '原始测试店' });
  const owner = await login(); await request('/auth/join', { invitationCode: organization.invitationCode }, owner.tokens.accessToken);
  const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ?? (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined);
  const browser = await chromium.launch({ ...(executablePath ? { executablePath } : {}), headless: true });
  t.after(() => closeBrowser(browser));
  async function pageFor(tokens: LoginResult['tokens']) {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
    await context.addInitScript(tokens => localStorage.setItem('store-ledger:auth:v1', JSON.stringify({ data: tokens })), tokens);
    const page = await context.newPage();
    // Only HTTP routing is changed inside the test browser. API responses are real.
    await page.route('**/api/v1/**', async route => {
      const url = new URL(route.request().url()); const response = await route.fetch({ url: api + url.pathname + url.search }); await route.fulfill({ response });
    });
    return page;
  }
  const origin = process.env.H5_PREVIEW_URL ?? 'http://127.0.0.1:5173';
  const page = await pageFor(owner.tokens);
  await page.goto(`${origin}/#/pages/store-manage/index?orgId=${organization.orgId}`);
  await page.getByRole('button', { name: '新增门店', exact: true }).click();
  await page.getByPlaceholder('例如：中山路店').fill('端到端新店');
  await page.getByRole('button', { name: '保存门店资料', exact: true }).click();
  await expect(page).toHaveURL(/&id=/);
  const store = await db.store.findFirstOrThrow({ where: { orgId: organization.orgId, name: '端到端新店' } });
  assert.equal(await db.membershipStore.count({ where: { storeId: store.id } }), 1);
  await page.goto(`${origin}/#/pages/invitation/index?orgId=${organization.orgId}`);
  await page.getByPlaceholder('例如：陈店长、李股东').fill('测试股东');
  await page.getByRole('button', { name: /^股东/ }).click();
  await page.getByRole('checkbox', { name: '端到端新店', exact: true }).check();
  await page.getByRole('checkbox', { name: '允许导出账目', exact: true }).check();
  const response = page.waitForResponse(r => r.url().endsWith('/invitations') && r.request().method() === 'POST');
  await page.getByRole('button', { name: '创建邀请码', exact: true }).click();
  const invitation = (await (await response).json() as ApiSuccess<InvitationIssued>).data;
  assert.ok(invitation.invitationCode);
  const shareholder = await login();
  const joined = await request<AuthContext>('/auth/join', { invitationCode: invitation.invitationCode }, shareholder.tokens.accessToken);
  const memberId = joined.memberships[0]!.id;
  const grant = await db.membershipStore.findUniqueOrThrow({ where: { membershipId_storeId: { membershipId: memberId, storeId: store.id } } });
  assert.equal(grant.canExport, true); assert.equal(grant.canViewPayrollDetails, false);
  assert.equal((await db.membership.findUniqueOrThrow({ where: { id: memberId } })).memberName, '测试股东');
  const reader = await pageFor(shareholder.tokens); await reader.goto(`${origin}/#/pages/stores/index`);
  await expect(reader.getByRole('button', { name: /原始测试店/ })).toHaveCount(0);
  await reader.getByRole('button', { name: /端到端新店/ }).click();
  await reader.getByRole('navigation', { name: '功能分类' }).getByRole('button', { name: '账目', exact: true }).click();
  await expect(reader.getByRole('button', { name: '单据记录', exact: true })).toBeVisible();await expect(reader.getByRole('button', { name: /^采购登记/ })).toHaveCount(0);
  await expect(reader.getByRole('button', { name: '门店管理', exact: true })).toHaveCount(0);
  await request(`/orgs/${organization.orgId}/members/${memberId}`, { memberName: '测试股东', role: 'SHAREHOLDER', status: 'DISABLED', version: 1, grants: [{ storeId: store.id, canViewPayrollDetails: false, canExport: false }] }, owner.tokens.accessToken, 'PATCH');
  await reader.reload(); await expect(reader.getByText('门店权限已变化，请重新选店', { exact: true })).toBeVisible();
  assert.equal(await db.accessAudit.count({ where: { orgId: organization.orgId, action: 'MEMBERSHIP_UPDATED' } }), 1);
  // Stop live page reads before the fixture API and database are disposed.
  await closeBrowser(browser);
});
