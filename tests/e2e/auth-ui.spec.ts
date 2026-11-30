import { test, expect } from '@playwright/test';

test('Web login is independent of WeChat and never sends a WeChat login request', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  let wechatRequests = 0;
  page.on('request', request => { if (request.url().includes('/auth/wechat/login')) wechatRequests++; });
  await page.route('**/auth/config', route => route.fulfill({ contentType: 'application/json', body: JSON.stringify({ data: { passwordLoginEnabled: true, wechatConfigured: false, legalReady: false, terms: null, privacy: null }, meta: { requestId: 'ui-only' } }) }));
  await page.goto('/');
  await expect(page.locator('.login-page .auth-page__title')).toBeVisible();
  await expect(page.getByRole('button', { name: '登录账本', exact: true })).toBeEnabled();
  await page.getByRole('button', { name: '登录账本', exact: true }).click();
  await expect(page.getByText('请填写账号和密码', { exact: true })).toBeVisible();
  await expect(page.getByPlaceholder('填写登录密码')).toHaveAttribute('type', 'password');
  await expect(page.getByRole('checkbox')).toHaveCount(0);
  expect(wechatRequests).toBe(0);
});

test('anonymous account page returns to login without displaying account context', async ({ page }) => {
  await page.goto('/#/pages/account/index');
  await expect(page).toHaveURL(/pages\/login\/index/);
  await expect(page.locator('.login-page')).toBeVisible();
  await expect(page.getByText('已加入以下经营组织', { exact: true })).toHaveCount(0);
});

for (const width of [320, 1280]) {
  test(`login is readable without horizontal overflow at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    const errors: string[] = []; page.on('pageerror', error => errors.push(error.message));
    await page.goto('/');
    const button = page.getByRole('button', { name: '登录账本', exact: true });
    await expect(button).toBeVisible();
    expect((await button.boundingBox())!.height).toBeGreaterThanOrEqual(48);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    expect(errors).toEqual([]);
  });
}
