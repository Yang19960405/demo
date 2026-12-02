import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import type { AccessContext, InvitationProfile, MemberProfile, MembershipRole, StoreProfile } from '@store-ledger/contracts';
const org = '10000000-0000-4000-8000-000000000001', storeA = '20000000-0000-4000-8000-000000000001', storeB = '20000000-0000-4000-8000-000000000002';
const userId = '30000000-0000-4000-8000-000000000001', memberId = '40000000-0000-4000-8000-000000000002';
const ownerId = '40000000-0000-4000-8000-000000000001';
const screenshotDir = (process.env.UI_EVIDENCE_ROOT?process.env.UI_EVIDENCE_ROOT+'/iter02':'docs/architecture/validation/iter02');
async function capture(page: Page, file: string) {
  const viewport = page.viewportSize()!;
  const height = await page.locator('.access-page').evaluate(element => Math.ceil(element.getBoundingClientRect().height) + 24);
  await page.setViewportSize({ width: viewport.width, height: Math.max(viewport.height, height) });
  await page.screenshot({ path: screenshotDir + '/' + file, fullPage: true });
  await page.setViewportSize(viewport);
}
function store(id: string, name: string, role: MembershipRole): StoreProfile {
  return { id, orgId: org, name, location: '', managerName: '', status: 'ACTIVE', version: 1, memberCount: 2,
    currentRule: { businessDayStart: '00:00', timezone: 'Asia/Shanghai', effectiveAt: '1970-01-01T00:00:00.000Z', version: 1 }, pendingRule: null, actions: role === 'SHAREHOLDER' ? ['view'] : ['view', 'record', 'review'] };
}
async function setup(page: Page, role: MembershipRole = 'OWNER') {
  const context: AccessContext = { user: { id: userId, displayName: '展示负责人' }, memberships: [{ id: ownerId, orgId: org, organizationName: '展示经营组织', role, canManage: role === 'OWNER' }] };
  const stores = [store(storeA, '展示一店', role), store(storeB, '展示二店', role)];
  const member: MemberProfile = { id: memberId, userId: '30000000-0000-4000-8000-000000000002', displayName: '展示股东', memberName: '展示股东', role: 'SHAREHOLDER', status: 'ACTIVE', version: 1,
    grants: [{ storeId: storeA, storeName: '展示一店', canViewPayrollDetails: false, canExport: false }] };
  let storeWrites = 0, invitationWrites = 0, memberRequests = 0, failStore = false, conflict = false, denyStore = false;
  let lastCreation: Record<string, unknown> | undefined, lastInvitation: Record<string, unknown> | undefined;
  await page.addInitScript(({ userId, org, storeA }) => {
    if (!localStorage.getItem('store-ledger:auth:v1')) localStorage.setItem('store-ledger:auth:v1', JSON.stringify({ data: { accessToken: 'a'.repeat(43), refreshToken: 'b'.repeat(43), accessExpiresAt: '2099-01-01', sessionExpiresAt: '2099-02-01' } }));
    localStorage.setItem('store-ledger:selection:v1:' + encodeURIComponent(userId), JSON.stringify({ data: { orgId: org, storeId: storeA } }));
  }, { userId, org, storeA });
  await page.route('**/api/v1/**', async route => {
    const request = route.request(), path = new URL(request.url()).pathname, method = request.method();
    const respond = (data: unknown) => route.fulfill({ status: 200, json: { data, meta: { requestId: 'browser-fixture' } } });
    const reject = (status: number, code: string, message: string) => route.fulfill({ status, json: { error: { code, message, retryable: status >= 500 }, meta: { requestId: 'browser-fixture' } } });
    if (path.endsWith('/access')) return respond(context);
    if (path.endsWith('/auth/me')) return respond({ user: context.user, needsInvitation: false, memberships: [{ id: ownerId, role, organization: { id: org, name: '展示经营组织' }, stores: stores.map(s => ({ id: s.id, name: s.name })) }] });
    if (path.endsWith('/auth/config')) return respond({ wechatConfigured: false, legalReady: false, terms: null, privacy: null });
    if (path.endsWith('/stores') && method === 'GET') return respond({ items: stores, nextCursor: null });
    if (path.endsWith('/context')) {
      if (denyStore) return reject(403, 'ACCESS_DENIED', '门店权限已变化，请重新选店');
      const item = stores.find(s => path.includes(s.id)); return respond({ userId, membershipId: ownerId, orgId: org, role, store: item });
    }
    if (path.endsWith('/stores') && method === 'POST') {
      storeWrites++; lastCreation = request.postDataJSON();
      if (failStore) return reject(503, 'DEPENDENCY_UNAVAILABLE', '暂时连接不上，请稍后再试');
      const added = { ...store('20000000-0000-4000-8000-000000000003', String(lastCreation!.name), role), location: String(lastCreation!.location) }; stores.push(added); return respond(added);
    }
    const matching = stores.find(s => path.endsWith('/stores/' + s.id));
    if (matching && method === 'GET') return respond(matching);
    if (matching && method === 'PATCH') { const input = request.postDataJSON(); Object.assign(matching, input, { version: matching.version + 1 }); return respond(matching); }
    if (path.endsWith('/members')) { memberRequests++; return respond({ items: [member], nextCursor: null }); }
    if (path.endsWith('/members/' + memberId) && method === 'GET') { memberRequests++; return respond(member); }
    if (path.endsWith('/members/' + memberId) && method === 'PATCH') {
      if (conflict) return reject(409, 'VERSION_CONFLICT', '内容已被其他人修改，请重新载入后再保存');
      const input = request.postDataJSON(); Object.assign(member, input, { displayName: input.memberName, version: member.version + 1 }); return respond(member);
    }
    if (path.endsWith('/invitations') && method === 'GET') return respond({ items: [], nextCursor: null });
    if (path.endsWith('/invitations') && method === 'POST') {
      invitationWrites++; lastInvitation = request.postDataJSON();
      const invitation: InvitationProfile = { id: '50000000-0000-4000-8000-000000000001', role: 'SHAREHOLDER', status: 'AVAILABLE', version: 1, expiresAt: '2099-01-01T00:00:00Z', createdAt: '2026-11-23T00:00:00Z', storeNames: ['展示一店'], memberName: '展示股东' };
      return respond({ invitation, invitationCode: 'ABCD2345EFGH', alreadyCreated: false });
    }
    return reject(404, 'RESOURCE_NOT_FOUND', '测试未开放此接口');
  });
  return { context, stores, member, failStore: (value: boolean) => { failStore = value; }, conflict: (value: boolean) => { conflict = value; }, denyStore: () => { denyStore = true; }, get storeWrites() { return storeWrites; }, get invitationWrites() { return invitationWrites; }, get memberRequests() { return memberRequests; }, get lastCreation() { return lastCreation; }, get lastInvitation() { return lastInvitation; } };
}
test('owner selects a store and enters current context with matching scoped selection', async ({ page }) => {
  await setup(page); await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/#/pages/stores/index');
  await expect(page.getByRole('button', { name: '管理门店', exact: true })).toBeVisible();
  await capture(page, 'stores-mobile.png');
  await page.getByRole('button', { name: /展示二店/ }).click();
  await expect(page.locator('.auth-page__hero-title')).toHaveText('展示二店');
  const selection = await page.evaluate(userId => JSON.parse(localStorage.getItem('store-ledger:selection:v1:' + userId)!).data, userId);
  expect(selection).toEqual({ orgId: org, storeId: storeB });
});
test('shareholder sees read-only context and cannot request management pages through direct navigation', async ({ page }) => {
  const f = await setup(page, 'SHAREHOLDER');
  await page.goto('/#/pages/stores/index');
  await expect(page.getByRole('button', { name: '管理门店', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: /展示一店/ }).click();
  await expect(page).toHaveURL(/pages\/store-home\/index/);
  await page.getByRole('button', { name: '账目', exact: true }).click();
  await expect(page.getByRole('button', { name: '单据记录', exact: true })).toBeVisible();await expect(page.getByRole('button', { name: /^采购登记/ })).toHaveCount(0);
  await page.goto(`/#/pages/members/index?orgId=${org}`);
  await expect(page.getByText('当前没有管理权限，请联系负责人', { exact: true })).toBeVisible();
  expect(f.memberRequests).toBe(0);
});
test('revoked selected store clears the selection and shows an actionable refusal', async ({ page }) => {
  const f = await setup(page); f.denyStore();
  await page.goto(`/#/pages/store-home/index?orgId=${org}`);
  await expect(page.getByText('门店权限已变化，请重新选店', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: '重新选店', exact: true })).toBeVisible();
  expect(await page.evaluate(userId => localStorage.getItem('store-ledger:selection:v1:' + userId), userId)).toBeNull();
});
test('failed store creation retains input and retries with the same operation key', async ({ page }) => {
  const f = await setup(page); f.failStore(true);
  await page.goto(`/#/pages/store-edit/index?orgId=${org}`);
  await page.getByPlaceholder('例如：中山路店').fill('新建展示店');
  await page.getByPlaceholder('方便大家辨认这家店').fill('熟食区');
  await page.getByRole('button', { name: '保存门店资料', exact: true }).click();
  await expect(page.getByText('暂时连接不上，请稍后再试', { exact: true })).toBeVisible();
  const requestId = f.lastCreation!.requestId;
  await expect(page.getByPlaceholder('例如：中山路店')).toHaveValue('新建展示店');
  f.failStore(false); await page.getByRole('button', { name: '保存门店资料', exact: true }).click();
  await expect(page).toHaveURL(/id=20000000-0000-4000-8000-000000000003/);
  expect(f.storeWrites).toBe(2); expect(f.lastCreation!.requestId).toBe(requestId);
});
test('member editor keeps changes on conflict, then reloads authoritative data', async ({ page }) => {
  const f = await setup(page); f.conflict(true); await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`/#/pages/member-edit/index?orgId=${org}&id=${memberId}`);
  await expect(page.getByPlaceholder('例如：陈店长、李股东')).toHaveValue('展示股东');
  await page.getByPlaceholder('例如：陈店长、李股东').fill('新的称呼');
  await page.getByRole('button', { name: '保存权限', exact: true }).click();
  await expect(page.getByText('内容已被其他人修改，请重新载入后再保存', { exact: true })).toBeVisible();
  await expect(page.getByPlaceholder('例如：陈店长、李股东')).toHaveValue('新的称呼');
  await page.getByRole('button', { name: '重新载入', exact: true }).click();
  await expect(page.getByPlaceholder('例如：陈店长、李股东')).toHaveValue('展示股东');
  await capture(page, 'member-edit-mobile.png');
});
test('invitation specifies store/role independently and never saves its secret code in storage', async ({ page }) => {
  const f = await setup(page); await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`/#/pages/invitation/index?orgId=${org}`);
  await page.getByPlaceholder('例如：陈店长、李股东').fill('展示股东');
  await page.getByRole('button', { name: /^股东/ }).click();
  await page.getByRole('checkbox', { name: '展示一店', exact: true }).check();
  await page.getByRole('checkbox', { name: '允许导出账目', exact: true }).check();
  await capture(page, 'invitation-mobile.png');
  await page.getByRole('button', { name: '创建邀请码', exact: true }).click();
  await expect(page.getByText('ABCD 2345 EFGH', { exact: true })).toBeVisible();
  expect(f.invitationWrites).toBe(1); expect(f.lastInvitation!.role).toBe('SHAREHOLDER');
  expect(f.lastInvitation!.grants).toEqual([{ storeId: storeA, canViewPayrollDetails: false, canExport: true }]);
  const storage = await page.evaluate(() => JSON.stringify(Object.entries(localStorage)));
  expect(storage).not.toContain('ABCD2345EFGH'); expect(storage).not.toContain('ABCD 2345 EFGH');
});
for (const width of [320, 390, 1280]) test(`member permission cards and controls fit at ${width}px`, async ({ page }) => {
  await setup(page); await page.setViewportSize({ width, height: 900 }); const errors: string[] = []; page.on('pageerror', error => errors.push(error.message));
  await page.goto(`/#/pages/member-edit/index?orgId=${org}&id=${memberId}`);
  await expect(page.getByRole('button', { name: '保存权限', exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  expect((await page.getByRole('button', { name: '保存权限', exact: true }).boundingBox())!.height).toBeGreaterThanOrEqual(48);
  expect(errors).toEqual([]);
});
