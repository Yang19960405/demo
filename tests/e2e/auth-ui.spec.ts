import { test, expect } from '@playwright/test';

test('login preview preserves invitation through help navigation and never forges a WeChat login', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  let loginRequests = 0;
  page.on('request', request => { if (request.url().includes('/auth/wechat/login')) loginRequests++; });
  await page.goto('/');
  await expect(page.locator('.login-page').getByText('登录与加入门店', { exact: true })).toBeVisible();
  const invitation = page.getByPlaceholder('填写负责人给你的邀请码');
  await invitation.fill('ABCD-EFGH-JKMP');
  const checkbox = page.getByRole('checkbox');
  await expect(checkbox).not.toBeChecked();
  await checkbox.check();
  await expect(checkbox).toBeChecked();
  await expect(page.getByRole('button', { name: '微信登录并加入', exact: true })).toBeDisabled();
  await page.getByRole('button', { name: '隐私说明', exact: true }).click();
  await expect(page.locator('.help-page').getByText('帮助与隐私', { exact: true })).toBeVisible();
  await expect(page.getByText('隐私说明待经营方确认后提供，需写明收集内容、用途和联系处理方式。配置完成前不开放正式登录。', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: '返回', exact: true }).click();
  await expect(page.locator('.login-page')).toBeVisible();
  await expect(invitation).toHaveValue('ABCD-EFGH-JKMP');
  await expect(checkbox).toBeChecked();
  await expect(page.getByText('网页当前用于界面预览，请在微信小程序中完成微信登录。', { exact: true })).toBeVisible();
  expect(loginRequests).toBe(0);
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
    const button = page.getByRole('button', { name: '微信登录并加入', exact: true });
    await expect(button).toBeVisible();
    expect((await button.boundingBox())!.height).toBeGreaterThanOrEqual(48);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    expect(errors).toEqual([]);
  });
}
