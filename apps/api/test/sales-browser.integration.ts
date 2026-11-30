import test from 'node:test';
import type { TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdir } from 'node:fs/promises';
import { chromium, expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import type { LoginResult } from '@store-ledger/contracts';
import { salesFixture } from './support/sales-fixture.js';
const evidence = '../../docs/architecture/validation/iter07';
async function ui(t: TestContext) {
    const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ?? '/usr/bin/chromium', headless: true });
    t.after(() => browser.close());
    const f = await salesFixture(t);
    await f.rule();
    await mkdir(evidence, { recursive: true });
    async function pageFor(user: LoginResult = f.owner) { const context = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'zh-CN' }); await context.addInitScript(({ tokens, userId, orgId, storeId }) => { localStorage.setItem('store-ledger:auth:v1', JSON.stringify({ data: tokens })); localStorage.setItem('store-ledger:selection:v1:' + userId, JSON.stringify({ data: { orgId, storeId } })); }, { tokens: user.tokens, userId: user.context.user.id, orgId: f.org.orgId, storeId: f.org.storeId }); const page = await context.newPage(); await page.route('**/api/v1/**', async (route) => { const u = new URL(route.request().url()); const response = await route.fetch({ url: f.base + u.pathname + u.search }); await route.fulfill({ response }); }); return page; }
    const page = await pageFor();
    const go = (page: Page, route: string, id?: string) => page.goto('http://127.0.0.1:5173/#/pages/' + route + '/index?orgId=' + f.org.orgId + (id ? '&id=' + id : ''));
    return { ...f, page, pageFor, go };
}
async function shot(page: Page, name: string, full = false) { await page.waitForLoadState('networkidle'); if (full) {
    const height = await page.locator('.access-page').last().evaluate(e => Math.ceil(e.getBoundingClientRect().height) + 24);
    await page.setViewportSize({ width: 390, height: Math.max(height, 844) });
} await page.screenshot({ path: evidence + '/' + name + '.png', fullPage: true }); if (full)
    await page.setViewportSize({ width: 390, height: 844 }); }
async function begin(f: Awaited<ReturnType<typeof ui>>, page = f.page) { await f.go(page, 'store-home'); await page.getByRole('button', { name: /^记营业额/ }).click(); await expect(page.getByLabel('今天卖了多少钱？（元）', { exact: true })).toBeVisible(); }
async function done(page: Page) { await page.getByRole('button', { name: '确认记账', exact: true }).click(); await expect(page.getByText('已记好了', { exact: true })).toBeVisible(); }
test('real H5 owner: one amount → inline fee → post → original refund → 900/54/846 summary and receivable', { timeout: 60000 }, async (t) => {
    const f = await ui(t), page = f.page;
    await f.go(page, 'store-home');
    await expect(page.getByRole('button', { name: /^记营业额/ })).toBeVisible();
    await shot(page, '01-home');
    await page.getByRole('button', { name: /^记营业额/ }).click();
    await page.getByLabel('今天卖了多少钱？（元）', { exact: true }).fill('1000');
    await expect(page.getByText('¥60.00', { exact: true })).toBeVisible();
    await expect(page.getByText('¥940.00', { exact: true })).toBeVisible();
    await shot(page, '02-summary-entry');
    await done(page);
    await shot(page, '03-sale-posted', true);
    await page.getByRole('button', { name: '登记这笔的退款', exact: true }).click();
    await page.getByLabel('这次退了多少钱？（元）', { exact: true }).fill('100');
    await page.getByLabel('为什么退款？（必填）', { exact: true }).fill('顾客退回一部分');
    await expect(page.getByText('¥6.00', { exact: true })).toBeVisible();
    await expect(page.getByText('¥94.00', { exact: true })).toBeVisible();
    await shot(page, '04-refund-entry');
    await page.getByRole('button', { name: '确认记录退款', exact: true }).click();
    await expect(page.getByText('已记好了', { exact: true })).toBeVisible();
    await shot(page, '05-refund-posted', true);
    await f.go(page, 'sales');
    await expect(page.getByText('净营业额 ¥900.00', { exact: true })).toBeVisible();
    await expect(page.getByText('扣费 ¥54.00 · 预计应结 ¥846.00', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: '各期应该结多少？', exact: true }).click();
    await expect(page.getByText('预计应结 ¥846.00', { exact: true })).toBeVisible();
    await shot(page, '06-sales-list', true);
    await f.go(page, 'store-home');
    await page.getByRole('button', { name: /^记营业额/ }).click();
    await expect(page.getByText('已记好了', { exact: true })).toBeVisible();
    assert.equal(await f.db.document.count({ where: { storeId: f.org.storeId, type: 'SALE' } }), 1);
    assert.equal(await f.db.salesPosting.count({ where: { storeId: f.org.storeId } }), 2);
    assert.equal(await f.db.stockMovement.count({ where: { storeId: f.org.storeId } }), 0);
});
test('real detail UI supports amount-only plus optional quantity pricing and a single final action', { timeout: 60000 }, async (t) => { const f = await ui(t), page = f.page; await begin(f); await page.getByRole('button', { name: '改为按商品记', exact: true }).click(); await page.getByRole('button', { name: '选择卖了哪些商品', exact: true }).click(); await page.getByRole('button', { name: /^卤鸭翅/ }).click(); await page.getByLabel('卖了多少钱（元）', { exact: true }).fill('100'); await page.getByRole('button', { name: '改为只记总额', exact: true }).click(); await page.getByRole('button', { name: '改为按商品记', exact: true }).click(); await expect(page.getByLabel('卖了多少钱（元）', { exact: true })).toHaveValue('100'); await page.getByRole('button', { name: '再加一种商品', exact: true }).click(); await page.getByRole('button', { name: /^卤鸭翅/ }).click(); await page.getByRole('button', { name: '记数量和单价（选填）', exact: true }).last().click(); await page.getByLabel('卖了多少（份）', { exact: true }).fill('10'); await page.getByLabel('每份多少钱（元）', { exact: true }).fill('8'); await expect(page.getByText('¥180.00', { exact: true })).toBeVisible(); await expect(page.getByText('¥169.20', { exact: true })).toBeVisible(); await shot(page, '07-detail-entry', true); await done(page); const row = await f.db.document.findFirstOrThrow({ where: { storeId: f.org.storeId, type: 'SALE', status: 'POSTED' } }); assert.equal(row.total.toFixed(2), '180.00'); });
test('staff hands over sales once; authorized other reviewer sees fee and posts, shareholder stays read-only', { timeout: 60000 }, async (t) => { const f = await ui(t), staff = await f.member('STAFF'), page = await f.pageFor(staff); await begin(f, page); await page.getByLabel('今天卖了多少钱？（元）', { exact: true }).fill('1000'); await expect(page.getByText('¥940.00', { exact: true })).toBeVisible(); await shot(page, '08-staff-entry'); await page.getByRole('button', { name: '交给负责人', exact: true }).click(); await expect(page.getByText('已交给负责人', { exact: true })).toBeVisible(); await expect(page.getByRole('button', { name: '没问题，记账', exact: true })).toHaveCount(0); const row = await f.db.document.findFirstOrThrow({ where: { storeId: f.org.storeId, status: 'SUBMITTED' } }); assert.equal(await f.db.salesPosting.count({ where: { documentId: row.id } }), 0); await f.go(f.page, 'sales-edit', row.id); await expect(f.page.getByText('¥940.00', { exact: true })).toBeVisible(); await shot(f.page, '09-reviewer', true); await f.page.getByRole('button', { name: '没问题，记账', exact: true }).click(); await expect(f.page.getByText('已记好了', { exact: true })).toBeVisible(); const shareholder = await f.member('SHAREHOLDER'), reader = await f.pageFor(shareholder); await f.go(reader, 'sales'); await expect(reader.getByRole('button', { name: '记营业额', exact: true })).toHaveCount(0); await expect(reader.getByText('净营业额 ¥1000.00', { exact: true })).toBeVisible(); });
test('uncertain response retains input and retries same command once; 320/390/1280 layouts keep final action visible', { timeout: 60000 }, async (t) => {
    const f = await ui(t), page = f.page;
    await begin(f);
    await page.getByLabel('今天卖了多少钱？（元）', { exact: true }).fill('1000');
    await expect(page.getByText('¥940.00', { exact: true })).toBeVisible();
    for (const width of [320, 390, 1280]) {
        await page.setViewportSize({ width, height: 844 });
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
        const r = await page.getByRole('button', { name: '确认记账', exact: true }).boundingBox();
        assert.ok(r && r.height >= 48 && r.y + r.height <= 844);
    }
    await page.setViewportSize({ width: 320, height: 844 });
    await shot(page, '10-small-screen');
    let attempts = 0;
    const requests: unknown[] = [];
    await page.route('**/documents/*/finish', async (route) => { requests.push(route.request().postDataJSON()); const u = new URL(route.request().url()); const response = await route.fetch({ url: f.base + u.pathname + u.search }); if (++attempts === 1) {
        assert.equal(response.status(), 200);
        await route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ error: { code: 'DEPENDENCY_UNAVAILABLE', message: '暂时没收到结果，请重试', retryable: true }, meta: { requestId: randomUUID() } }) });
    }
    else
        await route.fulfill({ response }); });
    await page.getByRole('button', { name: '确认记账', exact: true }).click();
    await expect(page.getByText('暂时没收到结果，请重试', { exact: true })).toBeVisible();
    await expect(page.getByLabel('今天卖了多少钱？（元）', { exact: true })).toHaveValue('1000');
    await done(page);
    assert.deepEqual(requests[0], requests[1]);
    assert.equal(await f.db.salesPosting.count({ where: { storeId: f.org.storeId } }), 1);
    assert.equal(await f.db.salesReceivable.count({ where: { storeId: f.org.storeId } }), 1);
});


test('sales receipt automatically saves input and keeps failed file retry visible without requiring a note',{timeout:60000},async t=>{
 const f=await ui(t),page=f.page;await begin(f);await f.go(page,'sales');await expect(page.getByText('超市 · 金额还没确认',{exact:true})).toBeVisible();await page.getByRole('button',{name:/^当天总额 · 没填完/}).click();await page.getByLabel('今天卖了多少钱？（元）',{exact:true}).fill('1000');await page.getByRole('button',{name:'票据和补充内容（选填）',exact:true}).click();
 let attempts=0;await page.route('**/documents/*/files',async route=>{if(route.request().method()==='POST'&&++attempts===1){await route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({error:{code:'DEPENDENCY_UNAVAILABLE',message:'票据暂时没有传上来，请重试',retryable:true},meta:{requestId:randomUUID()}})});return;}const u=new URL(route.request().url());const response=await route.fetch({url:f.base+u.pathname+u.search});await route.fulfill({response});});
 const bytes=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Y9Zl1sAAAAASUVORK5CYII=','base64');await page.getByLabel('选择票据文件',{exact:true}).setInputFiles({name:'前台营业报表.png',mimeType:'image/png',buffer:bytes});await expect(page.getByRole('button',{name:'重试上传这张票据',exact:true})).toBeVisible();await expect(page.getByLabel('今天卖了多少钱？（元）',{exact:true})).toHaveValue('1000');await expect(page.getByLabel('补充说明（选填）',{exact:true})).toHaveValue('');await page.getByRole('button',{name:'重试上传这张票据',exact:true}).click();await expect(page.getByRole('button',{name:'前台营业报表.png · 查看票据',exact:true})).toBeVisible();await done(page);assert.equal(await f.db.privateAttachment.count({where:{storeId:f.org.storeId}}),1);assert.equal(await f.db.salesPosting.count({where:{storeId:f.org.storeId}}),1);
});
