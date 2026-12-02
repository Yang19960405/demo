import { test, expect } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import { ids, webFixture } from './support/web-fixture';
const evidence = process.env.WEB_EVIDENCE_ROOT || 'docs/design/web-ezbookkeeping-20261202/screenshots';
test.beforeAll(async () => { await mkdir(evidence, { recursive: true }); });

for (const width of [320, 390, 1280]) test(`home uses live response values and all five functional sections at ${width}`, async ({ page }) => {
  await page.setViewportSize({ width, height: 844 }); const f = await webFixture(page);
  const errors: string[] = []; page.on('pageerror', error => errors.push(error.message));
  await page.goto('/#/pages/store-home/index?orgId=' + ids.org);
  await expect(page.getByRole('region', { name: '本月经营概览' })).toContainText('¥3820.00');
  await expect(page.getByText('¥1930.80', { exact: true })).toBeVisible();
  await expect(page.getByText('待核对', { exact: true })).toBeVisible();
  await expect(page.getByRole('navigation', { name: '功能分类' }).getByRole('button')).toHaveCount(5);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: `${evidence}/home-${width}.png`, fullPage: true });
  await page.getByRole('button', { name: '货品', exact: true }).click();
  await expect(page.getByRole('button', { name: '添加原料', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: '添加商品', exact: true })).toBeVisible();
  await page.screenshot({ path: `${evidence}/goods-${width}.png`, fullPage: true });
  await page.getByRole('button', { name: '添加原料', exact: true }).click();
  await expect(page.getByLabel('名称（必填）')).toBeVisible();
  await expect(page).toHaveURL(/kind=MATERIAL/);
  await expect(page.getByRole('heading', { name: '新增原料' })).toBeVisible();
  expect(errors).toEqual([]); expect(f.unknown).toEqual([]);
});

test('missing sales remain visibly missing instead of becoming zero', async ({ page }) => {
  const f = await webFixture(page); f.noSales();
  await page.goto('/#/pages/store-home/index?orgId=' + ids.org);
  const summary = page.getByRole('region', { name: '本月经营概览' });
  await expect(summary.getByText('未登记', { exact: true })).toHaveCount(2);
  await expect(summary).not.toContainText('¥0.00');
});

for (const role of ['SHAREHOLDER', 'STAFF'] as const) test(`${role} sees only authorized recording, goods, payroll and export actions`, async ({ page }) => {
  await webFixture(page, role); await page.goto('/#/pages/store-home/index?orgId=' + ids.org);
  await expect(page.getByText('示例·老君堂店', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: '费用登记', exact: true })).toHaveCount(role === 'STAFF' ? 1 : 0);
  await page.getByRole('button', { name: role === 'STAFF' ? '记账' : '账目', exact: true }).click();
  await expect(page.getByRole('button', { name: '工资登记', exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: '收付款与超市结算', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: '货品', exact: true }).click();
  await expect(page.getByRole('button', { name: '添加原料', exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: '库存查询', exact: true })).toBeVisible();
  await page.getByRole('button', { name: '报表', exact: true }).click();
  await expect(page.getByRole('button', { name: '导出账目', exact: true })).toHaveCount(0);
  await page.goto('/#/pages/catalog-edit/index?orgId=' + ids.org + '&kind=MATERIAL');
  await expect(page.getByText('当前没有管理权限，请联系负责人', { exact: true })).toBeVisible();
  await expect(page.getByLabel('名称（必填）')).toHaveCount(0);
});

test('expense creation, selection, failed submission and retry preserve input and request identity', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 }); const f = await webFixture(page);
  await page.goto('/#/pages/store-home/index?orgId=' + ids.org);
  await page.getByRole('button', { name: '费用登记', exact: true }).click();
  const amount = page.getByLabel('费用金额（元）'); await amount.fill('123.45');
  await page.getByRole('button', { name: /费用分类.*请选择/ }).click();
  await page.getByRole('dialog', { name: '费用分类' }).getByRole('button', { name: '水电费', exact: true }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('button', { name: /费用分类.*水电费/ })).toBeVisible();
  await expect(page.locator('.ledger-complete')).toContainText('¥123.45');
  await amount.blur(); await page.screenshot({ path: `${evidence}/expense-390.png`, fullPage: true });
  await page.reload(); await expect(amount).toHaveValue('123.45');
  await expect(page.getByRole('button', { name: /费用分类.*水电费/ })).toBeVisible();
  f.failNextFinish(); await page.getByRole('button', { name: '确认入账', exact: true }).click();
  await expect(page.getByText('暂时未能保存，请重试', { exact: true })).toBeVisible();
  await expect(amount).toHaveValue('123.45');
  await page.getByRole('button', { name: '确认入账', exact: true }).click();
  await expect(page.getByText('已入账', { exact: true })).toBeVisible();
  expect(f.writes).toHaveLength(2); expect(f.writes[0]!.requestId).toBe(f.writes[1]!.requestId);
  expect(f.writes[1]!.expense!.amount).toBe('123.45'); expect(f.writes[1]!.expense!.categoryId).toBe(ids.category);
  expect(f.unknown).toEqual([]);
});

test('catalog entry is visible above the list, selection sheet returns focus, and browser back works', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 }); await webFixture(page);
  await page.goto('/#/pages/store-home/index?orgId=' + ids.org);
  await page.getByRole('button', { name: '货品', exact: true }).click();
  await page.getByRole('button', { name: '原料档案', exact: true }).click();
  await expect(page.getByRole('button', { name: '新增原料', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: '鸡腿', exact: true })).toBeVisible();
  await page.screenshot({ path: `${evidence}/catalog-390.png`, fullPage: true });
  await page.getByRole('button', { name: '新增原料', exact: true }).click();
  await page.getByLabel('名称（必填）').fill('新增鸡翅');
  const unit = page.getByRole('button', { name: /基本单位/ }); await unit.click();
  await expect(page.getByRole('dialog')).toBeVisible(); await page.keyboard.press('Escape');
  await expect(unit).toBeFocused();
  await page.getByRole('button', { name: '返回', exact: true }).click();
  await expect(page.getByRole('heading', { name: '原料', exact: true })).toBeVisible();
});

test('report shortcut still has exactly one selection after the route is replaced', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 }); await webFixture(page);
  await page.goto('/#/pages/reports/index?orgId=' + ids.org);
  await expect(page.locator('.reports-period[aria-pressed=true]')).toHaveCount(1);
  await page.getByRole('button', { name: '今天', exact: true }).click();
  await expect(page).toHaveURL(/period=today/);
  await expect(page.locator('.reports-period[aria-pressed=true]')).toHaveCount(1);
  await expect(page.getByRole('button', { name: '今天', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await page.screenshot({ path: `${evidence}/reports-390.png`, fullPage: true });
});

test('both goods creation entries save a real request with the selected unit and retain the goods section on return', async ({ page }) => {
  const f = await webFixture(page);
  await page.goto('/#/pages/store-home/index?orgId=' + ids.org);
  await page.getByRole('button', { name: '货品', exact: true }).click();
  for (const [kind, entry, name] of [['MATERIAL','添加原料','示例鸡翅'],['PRODUCT','添加商品','示例卤鸡翅']] as const) {
    await page.getByRole('button', { name: entry, exact: true }).click();
    await page.getByLabel('名称（必填）').fill(name);
    await page.getByRole('button', { name: /基本单位/ }).click();
    await page.getByRole('dialog').getByRole('button', { name: '公斤', exact: true }).click();
    await page.getByRole('button', { name: '确定选择', exact: true }).click();
    await page.getByRole('button', { name: '保存资料', exact: true }).click();
    await expect(page).toHaveURL(/&id=/); await expect(page.getByLabel('名称（必填）')).toHaveValue(name);
    expect(f.itemWrites.at(-1)).toMatchObject({ kind, name, baseUnitId: ids.unit, units: [{ unitId: ids.unit, factor: '1' }] });
    await page.getByRole('button', { name: '返回', exact: true }).click();
    await expect(page.getByRole('navigation').getByRole('button', { name: '货品', exact: true })).toHaveAttribute('aria-pressed','true');
  }
  expect(f.itemWrites).toHaveLength(2); expect(f.unknown).toEqual([]);
});

test('document list keeps category, date, posting status and exact amount in a compact row', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 }); const f = await webFixture(page);
  await page.goto('/#/pages/documents/index?orgId=' + ids.org);
  const row = page.getByRole('button', { name: /水电费.*已入账/ });
  await expect(row).toContainText('¥120.00');
  await expect(row).toContainText('日常费用');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: `${evidence}/documents-390.png`, fullPage: true });
  await row.click(); await expect(page).toHaveURL(/expense-edit\/index.*id=50000000-0000-4000-8000-000000000002/);
  await expect(page.getByText('已入账', { exact: true })).toBeVisible();
  expect(f.unknown).toEqual([]);
});

test('browser back cancels a pending destructive confirmation before any update is sent', async ({ page }) => {
  const f = await webFixture(page);
  await page.goto('/#/pages/store-home/index?orgId=' + ids.org);
  await page.getByRole('button', { name: '货品', exact: true }).click();
  await page.getByRole('button', { name: '原料档案', exact: true }).click();
  await page.getByRole('button', { name: '鸡腿', exact: true }).click();
  await page.getByRole('button', { name: '停用', exact: true }).click();
  await page.getByRole('button', { name: '保存资料', exact: true }).click();
  await expect(page.getByRole('dialog', { name: '确认停用资料' })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('heading', { name: '原料', exact: true })).toBeVisible();
  expect(f.unknown).toEqual([]);
});
