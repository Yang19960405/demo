import { test, expect } from '@playwright/test';
test('decimal editing preserves precision and rejects scientific notation without coercion', async ({ page }) => {
  await page.goto('/#/pages/components/index');
  const money = page.getByLabel('金额（元）');
  await money.fill('0.10'); await expect(money).toHaveValue('0.10');
  await money.fill('1e3'); await expect(page.getByRole('alert')).toHaveText('只填数字，最多2位小数');
  await expect(money).toHaveValue('0.10');
  await money.fill('１２。３４'); await expect(money).toHaveValue('12.34');
  const quantity = page.getByLabel('数量（千克）'); await quantity.fill('0.000001'); await expect(quantity).toHaveValue('0.000001');
});
test('selection sheet cancels safely, traps focus, handles keyboard and restores focus', async ({ page }) => {
  await page.goto('/#/pages/components/index');
  const opener = page.getByRole('button', { name: /选择一项/ }); await opener.click();
  const dialog = page.getByRole('dialog', { name: '选择名称' }); await expect(dialog).toBeVisible();
  await page.getByRole('button', { name: '原料一', exact: true }).click();
  await page.getByRole('button', { name: '取消', exact: true }).click();
  await expect(opener).toContainText('尚未选择'); await expect(opener).toBeFocused();
  await opener.click(); await page.getByLabel('搜索名称').fill('原料二');
  await page.getByRole('button', { name: '原料二', exact: true }).click();
  const confirm = page.getByRole('button', { name: '确定选择', exact: true }); await confirm.focus(); await confirm.press('Tab');
  await expect(page.getByRole('button', { name: '取消', exact: true })).toBeFocused();
  await confirm.click(); await expect(opener).toContainText('原料二'); await expect(dialog).toHaveCount(0);
  await opener.click(); await page.keyboard.press('Escape'); await expect(dialog).toHaveCount(0);
});
for (const width of [320, 390, 1280]) test(`shared controls and sheet fit ${width}px with enlarged text`, async ({ page }) => {
  await page.setViewportSize({ width, height: 844 }); await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/#/pages/components/index');
  await page.evaluate(() => document.documentElement.style.setProperty('font-size', '125%', 'important'));
  await expect(page.getByLabel('名称')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.getByRole('button', { name: /选择一项/ }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect((await page.getByRole('button', { name: '取消', exact: true }).boundingBox())!.height).toBeGreaterThanOrEqual(48);
});
