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

test('missing sales count as zero while recorded expenses remain visible as a loss', async ({ page }) => {
  await page.setViewportSize({width:390,height:844});
  const f = await webFixture(page); f.noSales();
  await page.goto('/#/pages/store-home/index?orgId=' + ids.org);
  const summary = page.getByRole('region', { name: '本月经营概览' });
  await expect(summary.getByText('¥-1726.00', { exact: true })).toBeVisible();
  await expect(summary).toContainText('净营业额 ¥0.00（暂按0计）');
  await expect(summary).toContainText('费用工资 ¥1726.00');
  await expect(summary).toContainText('待核对');
  await page.goto('/#/pages/reports/index?orgId=' + ids.org);
  await expect(page.locator('.reports-profit-value')).toHaveText('¥-1726.00');
  await expect(page.locator('.reports-metric').filter({hasText:'净营业额'})).toContainText('¥0.00');
  await expect(page.locator('.reports-summary')).toContainText('营业额未登记，暂按0计');
  await expect(page.locator('.reports-summary')).toContainText('待核对');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await page.screenshot({path:`${evidence}/cost-only-loss-390.png`,fullPage:true});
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
  await expect(page.getByRole('heading', { name: '原料列表', exact: true })).toBeVisible();
});

test('legacy day links use the full month and expose no daily report controls', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 }); await webFixture(page);
  const day=new Date(Date.now()+28800000).toISOString().slice(0,10),month=day.slice(0,7);
  const reads:URL[]=[];page.on('request',request=>{const url=new URL(request.url());if(url.pathname.endsWith('/reports'))reads.push(url);});
  await page.goto('/#/pages/reports/index?orgId='+ids.org+'&start='+day+'&end='+day+'&period=today');
  await expect(page.locator('.reports-profit-value')).toHaveText('¥1930.80');await expect(page.getByLabel('统计月份')).toHaveValue(month);
  await expect(page.locator('.reports-period')).toHaveCount(0);await expect(page.getByRole('button',{name:'每天的账',exact:true})).toHaveCount(0);
  expect(reads.at(-1)!.searchParams.get('start')).toBe(month+'-01');expect(reads.at(-1)!.searchParams.get('end')).toBe(new Date(Date.UTC(Number(month.slice(0,4)),Number(month.slice(5,7)),0)).toISOString().slice(0,10));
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
  await expect(page.getByRole('heading', { name: '原料列表', exact: true })).toBeVisible();
  expect(f.unknown).toEqual([]);
});

function deferred() {
  let release!: () => void;
  const promise = new Promise<void>(resolve => { release = resolve; });
  return { promise, release };
}

for (const width of [320, 390, 1280]) test(`slow first load reserves page and summary space at ${width}`, async ({ page }) => {
  await page.setViewportSize({ width, height: 844 }); await page.emulateMedia({ reducedMotion: 'reduce' });
  await webFixture(page); const access = deferred(), report = deferred();
  await page.route('**/api/v1/**/access', async route => { await access.promise; await route.fallback(); });
  await page.route('**/api/v1/**/reports?*', async route => { await report.promise; await route.fallback(); });
  try {
    await page.goto('/#/pages/store-home/index?orgId=' + ids.org);
    await expect(page.locator('.access-page > .ui-skeleton')).toBeVisible();
    await expect(page.getByRole('heading', { name: '多店账本', exact: true })).toBeAttached();
    expect(await page.locator('.ui-skeleton__shapes').first().evaluate(el => getComputedStyle(el).animationName)).toBe('none');
    access.release();
    await expect(page.getByRole('status', { name: '正在加载经营概览', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: '费用登记', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: '货品', exact: true })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.screenshot({ path: `docs/design/loading-tabs-20261202/screenshots/loading-${width}.png`, fullPage: true });
    report.release(); await expect(page.getByText('¥1930.80', { exact: true })).toBeVisible();
  } finally { access.release(); report.release(); }
});

test('bottom categories retain the same shell and overview without duplicate reads or document navigation', async ({ page }) => {
  await webFixture(page); let reads = 0, navigations = 0;
  page.on('request', req => { if (/\/reports\?|\/workflow\/documents\?/.test(req.url())) reads++; if (req.isNavigationRequest() && req.frame() === page.mainFrame()) navigations++; });
  await page.goto('/#/pages/store-home/index?orgId=' + ids.org);
  await expect(page.getByText('¥1930.80', { exact: true })).toBeVisible();
  const count = reads;
  await page.evaluate(() => { (window as any).retainedNav = document.querySelector('.workspace-tabs'); (window as any).retainedSummary = document.querySelector('.workspace-summary'); });
  for (const name of ['货品', '报表', '管理', '记账', '首页', '首页']) {
    await page.getByRole('navigation', { name: '功能分类' }).getByRole('button', { name, exact: true }).click();
    await expect(page.getByRole('navigation', { name: '功能分类' })).toBeVisible();
    expect(await page.evaluate(() => (window as any).retainedNav === document.querySelector('.workspace-tabs'))).toBe(true);
  }
  await expect(page.getByText('¥1930.80', { exact: true })).toBeVisible();
  expect(await page.evaluate(() => (window as any).retainedSummary === document.querySelector('.workspace-summary'))).toBe(true);
  expect(reads).toBe(count); expect(navigations).toBe(1);
  await expect(page.locator('.ui-skeleton')).toHaveCount(0);
});

test('rapid month changes retain controls and selected view; late response never overwrites the latest filter', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const f = await webFixture(page); await page.goto('/#/pages/reports/index?orgId=' + ids.org);
  await expect(page.locator('.reports-profit-value')).toHaveText('¥1930.80');
  await page.getByRole('button', { name: '费用分类', exact: true }).click();
  const tabY = (await page.locator('.reports-tabs').boundingBox())!.y;
  await page.evaluate(() => { (window as any).reportHeader = document.querySelector('.access-page__top'); (window as any).reportTabs = document.querySelector('.reports-tabs'); });
  const week = deferred(), day = deferred(); let requests = 0;
  const now=new Date(Date.now()+28800000);const earlier=(n:number)=>new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth()-n,1)).toISOString().slice(0,7);const firstMonth=earlier(1),lastMonth=earlier(2);
  await page.route('**/api/v1/**/reports?*', async route => {
    const url = new URL(route.request().url()), start = url.searchParams.get('start')!, end = url.searchParams.get('end')!;
    const isDay = start.slice(0,7) === lastMonth; requests++;
    const response = structuredClone(f.report); response.filter = { ...response.filter, start, end }; response.metrics.profit = isDay ? '100.00' : '999.00'; response.categories = response.categories.map(category => ({ ...category, amount: isDay ? '100.00' : '999.00' }));
    await (isDay ? day.promise : week.promise);
    await route.fulfill({ json: { data: response, meta: { requestId: 'loading-test' } } });
  });
  try {
    await page.getByLabel('统计月份').fill(firstMonth);
    await expect.poll(() => requests).toBe(1);
    await expect(page.getByRole('status', { name: '正在更新报表', exact: true })).toBeVisible();
    await expect(page.locator('.reports-profit-value')).toHaveCount(0);
    await expect(page.getByRole('button', { name: '费用分类', exact: true })).toHaveAttribute('aria-pressed', 'true');
    expect((await page.locator('.reports-tabs').boundingBox())!.y).toBeCloseTo(tabY, 0);
    await page.getByLabel('统计月份').fill(lastMonth);
    await expect.poll(() => requests).toBe(2);
    expect(await page.evaluate(() => (window as any).reportHeader === document.querySelector('.access-page__top') && (window as any).reportTabs === document.querySelector('.reports-tabs'))).toBe(true);
    await page.screenshot({ path: 'docs/design/loading-tabs-20261202/screenshots/report-updating.png', fullPage: true });
    day.release(); await expect(page.getByRole('region', { name: '费用分类', exact: true }).getByText('¥100.00', { exact: true })).toBeVisible();
    week.release(); await page.waitForLoadState('networkidle');
    await expect(page.getByRole('region', { name: '费用分类', exact: true }).getByText('¥100.00', { exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: '费用分类', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByLabel('统计月份')).toHaveValue(lastMonth);
    await expect(page.locator('.reports-page')).toContainText('水电费');
    await page.getByRole('button', { name: '筛选门店', exact: true }).click();
    await page.getByRole('button', { name: '查看门店汇总', exact: true }).click();
    await expect(page.getByRole('button', { name: '筛选门店', exact: true })).toHaveAttribute('aria-expanded', 'false');
    await expect(page.getByRole('region', { name: '费用分类', exact: true }).getByText('¥100.00', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: '经营汇总', exact: true }).click();
    await expect(page.locator('.reports-profit-value')).toHaveText('¥100.00');
  } finally { week.release(); day.release(); }
});

test('failed report filter hides old amounts, stops skeleton and retries in the same frame', async ({ page }) => {
  await webFixture(page); await page.goto('/#/pages/reports/index?orgId=' + ids.org);
  await expect(page.locator('.reports-profit-value')).toHaveText('¥1930.80'); let failed = false;const previous=new Date(Date.now()+28800000);previous.setUTCDate(1);previous.setUTCMonth(previous.getUTCMonth()-1);const month=previous.toISOString().slice(0,7);
  await page.route('**/api/v1/**/reports?*', async route => {
    if (!failed) { failed = true; await route.fulfill({ status: 503, json: { error: { code: 'DEPENDENCY_UNAVAILABLE', message: '报表暂不可用，请重试' }, meta: { requestId: 'loading-test' } } }); }
    else await route.fallback();
  });
  await page.getByLabel('统计月份').fill(month);
  await expect(page.getByText('报表暂不可用，请重试', { exact: true })).toBeVisible();
  await expect(page.locator('.reports-profit-value')).toHaveCount(0);
  await expect(page.locator('.ui-skeleton')).toHaveCount(0);
  await expect(page.getByLabel('统计月份')).toHaveValue(month);
  await page.getByRole('button', { name: '重新载入', exact: true }).click();
  await expect(page.locator('.reports-profit-value')).toHaveText('¥1930.80');
});

test('background refresh retains navigation, blocks recording and clears content immediately on revoked permission', async ({ page }) => {
  const f = await webFixture(page); await page.goto('/#/pages/store-home/index?orgId=' + ids.org);
  await expect(page.getByText('¥1930.80', { exact: true })).toBeVisible(); const gate = deferred();
  await page.route('**/api/v1/**/access', async route => { await gate.promise; await route.fulfill({ status: 403, json: { error: { code: 'ACCESS_DENIED', message: '门店权限已变化，请重新选店' }, meta: { requestId: 'loading-test' } } }); });
  try {
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await expect(page.getByRole('status', { name: '正在更新', exact: true })).toBeVisible();
    expect(await page.locator('.access-page__content').evaluate(el => (el as HTMLElement).inert)).toBe(true);
    await expect(page.getByRole('navigation', { name: '功能分类' })).toBeVisible();
    await page.getByRole('navigation').getByRole('button', { name: '货品', exact: true }).click();
    expect(f.writes).toHaveLength(0);
    gate.release();
    await expect(page.getByText('门店权限已变化，请重新选店', { exact: true })).toBeVisible();
    await expect(page.getByRole('navigation', { name: '功能分类' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: '添加原料', exact: true })).toHaveCount(0);
    await expect(page.getByText('¥1930.80', { exact: true })).toHaveCount(0);
  } finally { gate.release(); }
});

for (const width of [320,390,1280]) test(`persistent navigation keeps editor actions above the bar at ${width}`, async ({page}) => {
  await page.setViewportSize({width,height:844}); await webFixture(page);
  await page.goto('/#/pages/store-home/index?orgId='+ids.org);
  await page.getByRole('button',{name:'费用登记',exact:true}).click();
  await expect(page.getByLabel('费用金额（元）')).toBeVisible();
  const nav=page.getByRole('navigation',{name:'功能分类'}); await expect(nav).toBeVisible();
  await expect(nav.getByRole('button',{name:'记账',exact:true})).toHaveAttribute('aria-pressed','true');
  const bar=await nav.boundingBox(),actions=await page.locator('.ledger-complete').boundingBox();
  expect(actions!.y+actions!.height).toBeLessThanOrEqual(bar!.y);
  expect(bar!.y+bar!.height).toBeLessThanOrEqual(844);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await page.getByLabel('费用金额（元）').fill('123.45');
  await nav.getByRole('button',{name:'货品',exact:true}).click();
  await expect(page.getByRole('button',{name:'添加原料',exact:true})).toBeVisible();
  await page.goto('/#/pages/expense-edit/index?orgId='+ids.org+'&id='+ids.doc);
  await expect(page.getByLabel('费用金额（元）')).toHaveValue('123.45');
});

test('switching a category resets the task trail so header Back never returns to the old category',async({page})=>{
  await webFixture(page);await page.goto('/#/pages/store-home/index?orgId='+ids.org);
  const nav=page.getByRole('navigation',{name:'功能分类'});
  await nav.getByRole('button',{name:'货品',exact:true}).click();
  await page.getByRole('button',{name:'原料档案',exact:true}).click();
  await expect(page.getByRole('heading',{name:'原料列表',exact:true})).toBeVisible();
  await nav.getByRole('button',{name:'报表',exact:true}).click();
  await page.getByRole('button',{name:'经营概览',exact:true}).click();
  await expect(page.locator('.reports-profit-value')).toHaveText('¥1930.80');
  await page.getByRole('button',{name:'返回',exact:true}).click();
  await expect(page).toHaveURL(/store-home\/index.*section=reports/);
  await expect(nav.getByRole('button',{name:'报表',exact:true})).toHaveAttribute('aria-pressed','true');
  await expect(page.getByRole('heading',{name:'原料列表',exact:true})).toHaveCount(0);
  await nav.getByRole('button',{name:'货品',exact:true}).click();
  await page.getByRole('button',{name:'原料档案',exact:true}).click();
  await page.getByRole('button',{name:'新增原料',exact:true}).click();
  await page.getByRole('button',{name:'返回',exact:true}).click();
  await expect(page.getByRole('heading',{name:'原料列表',exact:true})).toBeVisible();
  await page.getByRole('button',{name:'返回',exact:true}).click();
  await expect(page).toHaveURL(/store-home\/index.*section=goods/);
});

test('direct links have a predictable parent and explicit return-to-store cannot push a loop',async({page})=>{
  await webFixture(page);await page.goto('/#/pages/expense-edit/index?orgId='+ids.org+'&id='+ids.doc);
  await expect(page.getByLabel('费用金额（元）')).toBeVisible();
  await page.getByRole('button',{name:'返回',exact:true}).click();
  await expect(page).toHaveURL(/pages\/expenses\/index/);
  await page.getByRole('navigation').getByRole('button',{name:'报表',exact:true}).click();
  await page.getByRole('button',{name:'经营概览',exact:true}).click();
  await expect(page.locator('.reports-profit-value')).toBeVisible();
  await page.getByRole('button',{name:'返回',exact:true}).click();
  await expect(page).toHaveURL(/store-home\/index.*section=reports/);
});

test('financial confirmation locks global navigation until the result and releases it after an error',async({page})=>{
  const f=await webFixture(page);await page.goto('/#/pages/store-home/index?orgId='+ids.org);
  await page.getByRole('button',{name:'费用登记',exact:true}).click();
  await page.getByLabel('费用金额（元）').fill('80');
  await page.getByRole('button',{name:/费用分类.*请选择/}).click();
  await page.getByRole('dialog').getByRole('button',{name:'水电费',exact:true}).click();
  const gate=deferred();f.failNextFinish();await page.route('**/finish',async route=>{await gate.promise;await route.fallback();});
  try{
    await page.getByRole('button',{name:'确认入账',exact:true}).click();
    await expect(page.getByRole('navigation').getByRole('button',{name:'货品',exact:true})).toBeDisabled();
    await expect(page.getByRole('button',{name:'返回',exact:true})).toBeDisabled();
    gate.release();await expect(page.getByText('暂时未能保存，请重试',{exact:true})).toBeVisible();
    await expect(page.getByRole('navigation').getByRole('button',{name:'货品',exact:true})).toBeEnabled();
    await expect(page.getByLabel('费用金额（元）')).toHaveValue('80');
  }finally{gate.release();}
});

for (const width of [320, 390, 430]) test(`report categories immediately replace the summary at ${width}px`, async ({ page }) => {
  await page.setViewportSize({ width, height: 844 });
  const f = await webFixture(page);
  f.report.products = [{ itemId: ids.item, name: '卤鸡腿', unitName: '份', gross: '128.00', quantity: '8', quantityComplete: true }];
  f.report.stocks = [{ storeId: ids.store, storeName: f.store.name, itemId: ids.item, name: '原料鸡腿', unitName: 'kg', quantity: '12.5', value: '187.50' }];
  let reads = 0;
  page.on('request', request => { if (new URL(request.url()).pathname.endsWith('/reports')) reads++; });
  await page.goto('/#/pages/reports/index?orgId=' + ids.org);
  await expect(page.locator('.reports-profit-value')).toHaveText('¥1930.80');
  const initialReads = reads;
  const cases = [
    { name: '商品销量', value: '已记销售 ¥128.00 · 数量 8 份' },
    { name: '费用分类', value: '水电费' },
    { name: '截止库存', value: '12.5 kg · 价值 ¥187.50' },
  ];
  for (const item of cases) {
    await page.getByRole('group', { name: '报表分类' }).getByRole('button', { name: item.name, exact: true }).click();
    const panel = page.getByRole('region', { name: item.name, exact: true });
    await expect(panel.getByText(item.value, { exact: true })).toBeVisible();
    await expect(panel.getByText('仅供参考，尚未核定', { exact: true })).toBeVisible();
    await expect(page.locator('.reports-summary')).toHaveCount(0);
    await expect(page.locator('.reports-metrics')).toHaveCount(0);
    await expect(page.getByRole('button', { name: /结账记录/ })).toHaveCount(0);
    await expect(page.locator('.reports-tab[aria-pressed=true]')).toHaveCount(1);
    const tabs = (await page.locator('.reports-tabs').boundingBox())!, body = (await panel.boundingBox())!;
    expect(body.y - (tabs.y + tabs.height)).toBeLessThanOrEqual(20);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    expect(reads).toBe(initialReads);
    if (width === 390) await page.screenshot({ path: `${evidence}/report-${item.name}-390.png`, fullPage: true });
  }
  await page.getByRole('button', { name: '经营汇总', exact: true }).click();
  await expect(page.locator('.reports-profit-value')).toHaveText('¥1930.80');
  await expect(page.getByRole('button', { name: /结账记录/ })).toBeVisible();
  expect(f.unknown).toEqual([]);
});

test('empty report categories show their own empty state and keyboard selection works', async ({ page }) => {
  const f = await webFixture(page); f.report.categories = [];
  await page.goto('/#/pages/reports/index?orgId=' + ids.org);
  for (const [name, message] of [
    ['商品销量', '还没有记录到具体商品'],
    ['费用分类', '这段日期还没有费用记录'], ['截止库存', '还没有库存记录'],
  ]) {
    const tab = page.getByRole('group', { name: '报表分类' }).getByRole('button', { name, exact: true });
    await tab.focus(); await tab.press('Enter');
    await expect(page.getByRole('region', { name, exact: true }).getByText(message, { exact: true })).toBeVisible();
    await expect(tab).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('.reports-summary')).toHaveCount(0);
  }
});
