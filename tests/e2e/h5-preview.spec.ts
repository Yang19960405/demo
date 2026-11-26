import { test, expect } from '@playwright/test';

for (const viewport of [{ width: 320, height: 740 }, { width: 390, height: 844 }, { width: 1280, height: 900 }]) {
  test(`renders usable H5 and reaches the real API at ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize(viewport);
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto('/#/pages/foundation/index');
    await expect(page.locator('.foundation').getByText('工程基础验证', { exact: true })).toBeVisible();
    const button = page.getByRole('button', { name: '检查服务连接', exact: true });
    await expect(button).toBeVisible();
    const bounds = await button.boundingBox();
    expect(bounds?.height).toBeGreaterThanOrEqual(48);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    const response = page.waitForResponse(response => response.url().endsWith('/api/v1/health/live'));
    await button.click();
    expect((await response).status()).toBe(200);
    await expect(page.getByText('服务已连接，可以继续开发。', { exact: true })).toBeVisible();
    expect(errors).toEqual([]);
  });
}

test('failed connection keeps a clear retry action and then recovers', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route('**/api/v1/health/live', route => route.fulfill({ status: 503, contentType: 'application/json', body: '{"error":{"code":"DEPENDENCY_UNAVAILABLE"}}' }));
  await page.goto('/#/pages/foundation/index');
  await page.getByRole('button', { name: '检查服务连接', exact: true }).click();
  await expect(page.getByText('暂时连不上服务。请确认后端已启动，并检查网络和开发者工具配置。', { exact: true })).toBeVisible();
  await page.unroute('**/api/v1/health/live');
  await page.getByRole('button', { name: '重新检查连接', exact: true }).click();
  await expect(page.getByText('服务已连接，可以继续开发。', { exact: true })).toBeVisible();
});

test('keyboard activation exposes loading and prevents further activation until complete', async ({ page }) => {
  let release: () => void = () => {};
  const pending = new Promise<void>(resolve => { release = resolve; });
  await page.route('**/api/v1/health/live', async route => { await pending; await route.continue(); });
  try {
    await page.goto('/#/pages/foundation/index');
    const button = page.getByRole('button', { name: '检查服务连接', exact: true });
    await button.focus();
    await expect(button).toBeFocused();
    await button.press('Enter');
    const loading = page.getByRole('button', { name: '正在检查…', exact: true });
    await expect(loading).toBeDisabled();
    await expect(loading).toHaveAttribute('aria-busy', 'true');
    release();
    await expect(page.getByText('服务已连接，可以继续开发。', { exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: '检查服务连接', exact: true })).toBeEnabled();
  } finally { release(); }
});
