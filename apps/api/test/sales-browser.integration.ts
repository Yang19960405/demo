import { closeBrowser } from './support/ui-cleanup.js';
import test from 'node:test';
import type { TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdir } from 'node:fs/promises';
import { chromium, expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import type { DocumentRecord, LoginResult, StoreProfile } from '@store-ledger/contracts';
import { salesFixture } from './support/sales-fixture.js';
const evidence = process.env.SALES_EVIDENCE_DIR ?? (process.env.UI_EVIDENCE_ROOT?process.env.UI_EVIDENCE_ROOT+'/iter07':'../../docs/architecture/validation/iter07');
async function ui(t: TestContext, configured = true) {
    const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ?? '/usr/bin/chromium', headless: true });
    t.after(() => closeBrowser(browser));
    const f = await salesFixture(t);
    if (configured) await f.rule();
    await mkdir(evidence, { recursive: true });
    async function pageFor(user: LoginResult = f.owner) { const context = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'zh-CN' }); await context.addInitScript(({ tokens, userId, orgId, storeId }) => { localStorage.setItem('store-ledger:auth:v1', JSON.stringify({ data: tokens })); localStorage.setItem('store-ledger:selection:v1:' + userId, JSON.stringify({ data: { orgId, storeId } })); }, { tokens: user.tokens, userId: user.context.user.id, orgId: f.org.orgId, storeId: f.org.storeId }); const page = await context.newPage(); await page.route('**/api/v1/**', async (route) => { const u = new URL(route.request().url()); const response = await route.fetch({ url: f.base + u.pathname + u.search }); await route.fulfill({ response }); }); return page; }
    const page = await pageFor();
    const go = (page: Page, route: string, id?: string) => page.goto('http://127.0.0.1:5173/#/pages/' + route + '/index?orgId=' + f.org.orgId + (id ? '&id=' + id : ''));
    return { ...f, page, pageFor, go };
}
async function shot(page: Page, name: string, full = false) { await page.waitForLoadState('networkidle'); await page.evaluate(() => { (document.activeElement as HTMLElement)?.blur(); window.scrollTo(0, 0); }); if (full) {
    const height = await page.locator('.access-page').last().evaluate(e => Math.ceil(e.getBoundingClientRect().height) + 24);
    await page.setViewportSize({ width: 390, height: Math.max(height, 844) });
} await page.screenshot({ path: evidence + '/' + name + '.png', fullPage: full }); if (full)
    await page.setViewportSize({ width: 390, height: 844 }); }
async function begin(f: Awaited<ReturnType<typeof ui>>, page = f.page) { await f.go(page, 'store-home'); await page.getByRole('button', { name: /^营业额登记/ }).click(); await expect(page.getByLabel('营业额（元）', { exact: true })).toBeVisible(); }
async function done(page: Page) { await page.getByRole('button', { name: '确认入账', exact: true }).click(); await expect(page.getByText('已入账', { exact: true })).toBeVisible(); }
test('real H5 owner: one amount → inline fee → post → original refund → 900/54/846 summary and receivable', { timeout: 60000 }, async (t) => {
    const f = await ui(t), page = f.page;
    await f.go(page, 'store-home');
    await expect(page.getByRole('button', { name: /^营业额登记/ })).toBeVisible();
    await shot(page, '01-home');
    await page.getByRole('button', { name: /^营业额登记/ }).click();
    await page.getByLabel('营业额（元）', { exact: true }).fill('1000');
    await expect(page.getByText('¥60.00', { exact: true })).toBeVisible();
    await expect(page.getByText('¥940.00', { exact: true })).toBeVisible();
    await shot(page, '02-summary-entry');
    await done(page);
    await shot(page, '03-sale-posted', true);
    await page.getByRole('button', { name: '登记退款', exact: true }).click();
    await page.getByLabel('退款金额（元）', { exact: true }).fill('100');
    await page.getByLabel('退款原因（必填）', { exact: true }).fill('顾客退回一部分');
    await expect(page.getByText('¥6.00', { exact: true })).toBeVisible();
    await expect(page.getByText('¥94.00', { exact: true })).toBeVisible();
    await shot(page, '04-refund-entry');
    await page.getByRole('button', { name: '确认记录退款', exact: true }).click();
    await expect(page.getByText('已入账', { exact: true })).toBeVisible();
    await shot(page, '05-refund-posted', true);
    await f.go(page, 'sales');
    await expect(page.getByText('¥900.00', { exact: true })).toBeVisible();
    await expect(page.locator('.warm-metric').filter({hasText:'渠道扣费'})).toContainText('¥54.00');
    await expect(page.getByText('预计应结 ¥846.00 · 尚未实际到账', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: '各期应结金额', exact: true }).click();
    await expect(page.getByText('预计应结 ¥846.00', { exact: true })).toBeVisible();
    await shot(page, '06-sales-list', true);
    await f.go(page, 'store-home');
    await page.getByRole('button', { name: /^营业额登记/ }).click();
    await expect(page.getByText('已入账', { exact: true })).toBeVisible();
    assert.equal(await f.db.document.count({ where: { storeId: f.org.storeId, type: 'SALE' } }), 1);
    assert.equal(await f.db.salesPosting.count({ where: { storeId: f.org.storeId } }), 2);
    assert.equal(await f.db.stockMovement.count({ where: { storeId: f.org.storeId } }), 0);
});
test('real detail UI supports amount-only plus optional quantity pricing and a single final action', { timeout: 60000 }, async (t) => { const f = await ui(t), page = f.page; await begin(f); await page.getByRole('button', { name: '切换为商品明细登记', exact: true }).click(); await page.getByRole('button', { name: '选择卖了哪些商品', exact: true }).click(); await page.getByRole('button', { name: /^卤鸭翅/ }).click(); await page.getByLabel('销售金额（元）', { exact: true }).fill('100'); await page.getByRole('button', { name: '切换为总额登记', exact: true }).click(); await page.getByRole('button', { name: '切换为商品明细登记', exact: true }).click(); await expect(page.getByLabel('销售金额（元）', { exact: true })).toHaveValue('100'); await page.getByRole('button', { name: '添加商品', exact: true }).click(); await page.getByRole('button', { name: /^卤鸭翅/ }).click(); await page.getByRole('button', { name: '数量与单价（选填）', exact: true }).last().click(); await page.getByLabel('销售数量（份）', { exact: true }).fill('10'); await page.getByLabel('单价（元/份）', { exact: true }).fill('8'); await expect(page.getByText('¥180.00', { exact: true })).toBeVisible(); await expect(page.getByText('¥169.20', { exact: true })).toBeVisible(); await shot(page, '07-detail-entry', true); await done(page); const row = await f.db.document.findFirstOrThrow({ where: { storeId: f.org.storeId, type: 'SALE', status: 'POSTED' } }); assert.equal(row.total.toFixed(2), '180.00'); });
test('staff hands over sales once; authorized other reviewer sees fee and posts, shareholder stays read-only', { timeout: 60000 }, async (t) => { const f = await ui(t), staff = await f.member('STAFF'), page = await f.pageFor(staff); await begin(f, page); await page.getByLabel('营业额（元）', { exact: true }).fill('1000'); await expect(page.getByText('¥940.00', { exact: true })).toBeVisible(); await shot(page, '08-staff-entry'); await page.getByRole('button', { name: '提交审核', exact: true }).click(); await expect(page.getByText('已提交审核', { exact: true })).toBeVisible(); await expect(page.getByRole('button', { name: '确认入账', exact: true })).toHaveCount(0); const row = await f.db.document.findFirstOrThrow({ where: { storeId: f.org.storeId, status: 'SUBMITTED' } }); assert.equal(await f.db.salesPosting.count({ where: { documentId: row.id } }), 0); await f.go(f.page, 'sales-edit', row.id); await expect(f.page.getByText('¥940.00', { exact: true })).toBeVisible(); await shot(f.page, '09-reviewer', true); await f.page.getByRole('button', { name: '确认入账', exact: true }).click(); await expect(f.page.getByText('已入账', { exact: true })).toBeVisible(); const shareholder = await f.member('SHAREHOLDER'), reader = await f.pageFor(shareholder); await f.go(reader, 'sales'); await expect(reader.getByRole('button', { name: '营业额登记', exact: true })).toHaveCount(0); await expect(reader.locator('.warm-metric').filter({hasText:'净营业额'}).getByText('¥1000.00', { exact: true })).toBeVisible(); });
test('uncertain response retains input and retries same command once; 320/390/1280 layouts keep final action visible', { timeout: 60000 }, async (t) => {
    const f = await ui(t), page = f.page;
    await begin(f);
    await page.getByLabel('营业额（元）', { exact: true }).fill('1000');
    await expect(page.getByText('¥940.00', { exact: true })).toBeVisible();
    const initialAction = await page.getByRole('button', { name: '确认入账', exact: true }).boundingBox();
    assert.ok(initialAction && initialAction.y + initialAction.height <= 844, 'completion is visible at the initial mobile size without resizing');
    for (const width of [320, 390, 1280]) {
        await page.setViewportSize({ width, height: 844 });
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
        const r = await page.getByRole('button', { name: '确认入账', exact: true }).boundingBox();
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
    await page.getByRole('button', { name: '确认入账', exact: true }).click();
    await expect(page.getByText('暂时没收到结果，请重试', { exact: true })).toBeVisible();
    await expect(page.getByLabel('营业额（元）', { exact: true })).toHaveValue('1000');
    await done(page);
    assert.deepEqual(requests[0], requests[1]);
    assert.equal(await f.db.salesPosting.count({ where: { storeId: f.org.storeId } }), 1);
    assert.equal(await f.db.salesReceivable.count({ where: { storeId: f.org.storeId } }), 1);
});


test('sales receipt automatically saves input and keeps failed file retry visible without requiring a note',{timeout:60000},async t=>{
 const f=await ui(t),page=f.page;await begin(f);await f.go(page,'sales');await expect(page.getByRole('button',{name:/超市 草稿 当天总额 金额待确认/})).toBeVisible();await page.getByRole('button',{name:/超市 草稿 当天总额 金额待确认/}).click();await page.getByLabel('营业额（元）',{exact:true}).fill('1000');await page.getByRole('button',{name:'票据与备注（选填）',exact:true}).click();
 let attempts=0;await page.route('**/documents/*/files',async route=>{if(route.request().method()==='POST'&&++attempts===1){await route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({error:{code:'DEPENDENCY_UNAVAILABLE',message:'票据暂时没有传上来，请重试',retryable:true},meta:{requestId:randomUUID()}})});return;}const u=new URL(route.request().url());const response=await route.fetch({url:f.base+u.pathname+u.search});await route.fulfill({response});});
 const bytes=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Y9Zl1sAAAAASUVORK5CYII=','base64');await page.getByLabel('选择票据文件',{exact:true}).setInputFiles({name:'前台营业报表.png',mimeType:'image/png',buffer:bytes});await expect(page.getByRole('button',{name:'重新上传票据',exact:true})).toBeVisible();await expect(page.getByLabel('营业额（元）',{exact:true})).toHaveValue('1000');await expect(page.getByLabel('备注（选填）',{exact:true})).toHaveValue('');await page.getByRole('button',{name:'重新上传票据',exact:true}).click();await expect(page.getByRole('button',{name:'前台营业报表.png · 查看票据',exact:true})).toBeVisible();await done(page);assert.equal(await f.db.privateAttachment.count({where:{storeId:f.org.storeId}}),1);assert.equal(await f.db.salesPosting.count({where:{storeId:f.org.storeId}}),1);
});


test('empty channels offer direct setup; explicit zero preserves amount and posts once', { timeout: 60000 }, async t => {
    const f = await ui(t, false), page = f.page;
    await begin(f);
    await expect(page.getByText('先添加售卖渠道', { exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: '确认入账', exact: true })).toBeDisabled();
    await expect(page.getByRole('button', { name: '查看账目来源', exact: true })).toHaveCount(0);
    await expect(page.getByRole('button', { name: '取消草稿', exact: true })).toHaveCount(0);
    await shot(page, '11-empty-channel');
    await page.getByLabel('营业额（元）', { exact: true }).fill('1000');
    await page.getByRole('button', { name: '添加渠道', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: '添加售卖渠道', exact: true });
    await dialog.getByLabel('渠道名称', { exact: true }).fill('超市收银');
    await dialog.getByRole('button', { name: '保存并选用', exact: true }).click();
    await expect(dialog.getByText('请选择“不扣点”或“按比例扣”', { exact: true })).toBeVisible();
    assert.equal(await f.db.feeRule.count({ where: { storeId: f.org.storeId } }), 0);
    await dialog.getByRole('button', { name: '不扣点', exact: true }).click();
    await shot(page, '12-add-channel');
    await dialog.getByRole('button', { name: '保存并选用', exact: true }).click();
    await expect(dialog).toHaveCount(0);
    await expect(page.locator('.sales-channel__select')).toContainText('超市收银');
    await expect(page.getByLabel('营业额（元）', { exact: true })).toHaveValue('1000');
    await expect(page.locator('.sales-settlement').getByText('¥0.00', { exact: true })).toBeVisible();
    await expect(page.locator('.sales-settlement').getByText('¥1000.00', { exact: true })).toBeVisible();
    for (const width of [320, 390, 1280]) {
        await page.setViewportSize({ width, height: 844 });
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
        const input = await page.getByLabel('营业额（元）', { exact: true }).boundingBox();
        const footer = await page.locator('.sales-complete').boundingBox();
        const action = await page.getByRole('button', { name: '确认入账', exact: true }).boundingBox();
        assert.ok(input && footer && input.y + input.height <= footer.y, 'amount remains above the fixed completion bar');
        assert.ok(action && action.height >= 48 && action.y + action.height <= 844);
        await shot(page, '13-configured-' + width);
    }
    await done(page);
    const rule = await f.db.feeRule.findFirstOrThrow({ where: { storeId: f.org.storeId } });
    assert.equal(rule.rate.toFixed(8), '0.00000000');
    assert.equal(await f.db.salesPosting.count({ where: { storeId: f.org.storeId } }), 1);
});

test('channel percentage, base and period are explicit; uncertain creation retries the same request', { timeout: 60000 }, async t => {
    const f = await ui(t), page = f.page;
    await begin(f);
    await page.getByLabel('营业额（元）', { exact: true }).fill('1000');
    await expect(page.getByText('¥940.00', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: '添加渠道', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: '添加售卖渠道', exact: true });
    await dialog.getByLabel('渠道名称', { exact: true }).fill('外卖');
    await dialog.getByRole('button', { name: '按比例扣', exact: true }).click();
    await dialog.getByLabel('扣点比例（%）', { exact: true }).fill('10');
    await dialog.getByRole('button', { name: '修改', exact: true }).click();
    await dialog.getByRole('button', { name: '退款前金额', exact: true }).click();
    await dialog.getByRole('button', { name: '按月合计', exact: true }).click();
    await expect(dialog.getByLabel('生效日期', { exact: true })).toHaveValue(f.today);
    const requests: unknown[] = [];
    await page.route('**/catalog/fee-rules', async route => {
        requests.push(route.request().postDataJSON());
        const url = new URL(route.request().url()), response = await route.fetch({ url: f.base + url.pathname + url.search });
        assert.equal(response.status(), 200);
        if (requests.length === 1) await route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ error: { code: 'DEPENDENCY_UNAVAILABLE', message: '暂未收到渠道保存结果，请重试', retryable: true }, meta: { requestId: randomUUID() } }) });
        else await route.fulfill({ response });
    });
    await dialog.getByRole('button', { name: '保存并选用', exact: true }).click();
    await expect(dialog.getByText('暂未收到渠道保存结果，请重试', { exact: true })).toBeVisible();
    await expect(dialog.getByLabel('渠道名称', { exact: true })).toHaveValue('外卖');
    await dialog.getByRole('button', { name: '保存并选用', exact: true }).click();
    await expect(dialog).toHaveCount(0);
    assert.equal(requests.length, 2); assert.deepEqual(requests[0], requests[1]);
    await expect(page.getByLabel('营业额（元）', { exact: true })).toHaveValue('1000');
    await expect(page.getByText('¥900.00', { exact: true })).toBeVisible();
    await expect(page.locator('.sales-complete')).toContainText('10%');
    await shot(page, '14-percentage-channel');
    const rule = await f.db.feeRule.findFirstOrThrow({ where: { storeId: f.org.storeId, channel: '外卖' } });
    assert.equal(rule.rate.toFixed(8), '0.10000000'); assert.equal(rule.base, 'GROSS_SALES'); assert.equal(rule.period, 'MONTHLY');
    assert.equal(await f.db.feeRule.count({ where: { storeId: f.org.storeId } }), 2);
    await done(page);
});

test('staff without configured channels gets clear guidance and cannot create a fee rule', { timeout: 60000 }, async t => {
    const f = await ui(t, false), staff = await f.member('STAFF'), page = await f.pageFor(staff);
    await begin(f, page);
    await expect(page.getByText('请负责人设置渠道，已填金额会保留。', { exact: true })).toBeVisible();
    await page.getByLabel('营业额（元）', { exact: true }).fill('500');
    await expect(page.getByRole('button', { name: '提交审核', exact: true })).toBeDisabled();
    await expect(page.getByRole('button', { name: '添加渠道', exact: true })).toHaveCount(0);
    const response = await f.request(f.catalog + '/fee-rules', { requestId: randomUUID(), channel: '越权测试', base: 'NET_SALES', percentage: '0', period: 'DAILY', startsOn: f.today, endsBefore: null }, staff.tokens.accessToken);
    assert.equal(response.status, 403); assert.equal(await f.db.feeRule.count({ where: { storeId: f.org.storeId } }), 0);
    await shot(page, '15-staff-needs-channel');
});

test('channel picker exposes creation and existing daily total leads directly to the original record', { timeout: 60000 }, async t => {
    const f = await ui(t), page = f.page;
    await f.rule({ channel: '外卖', percentage: '0' });
    const sale = await f.posted('1000'), draft = await f.create();
    await f.go(page, 'sales-edit', draft.id);
    await page.locator('.sales-channel__select').click();
    await page.getByRole('dialog', { name: '选择售卖渠道', exact: true }).getByRole('button', { name: '添加售卖渠道', exact: true }).click();
    await expect(page.getByRole('dialog', { name: '添加售卖渠道', exact: true })).toBeVisible();
    await page.getByRole('dialog', { name: '添加售卖渠道', exact: true }).getByRole('button', { name: '取消', exact: true }).click();
    await page.locator('.sales-channel__select').click();
    await page.getByRole('dialog', { name: '选择售卖渠道', exact: true }).getByRole('button', { name: '超市', exact: true }).click();
    await expect(page.getByText('这个渠道当天已有总额，请查看原记录。', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: '查看已登记营业额', exact: true }).click();
    await expect(page.getByText('已入账', { exact: true })).toBeVisible();
    await expect(page).toHaveURL(new RegExp(sale.id));
    assert.equal(await f.db.salesPosting.count({ where: { storeId: f.org.storeId } }), 1);
});

test('source-store channel setup and management retain the original entry workspace', { timeout: 60000 }, async t => {
    const f = await ui(t), page = f.page;
    const response = await f.request<StoreProfile>('/orgs/' + f.org.orgId + '/stores', { requestId: randomUUID(), name: '另一测试店', location: '', managerName: '', businessDayStart: '00:00' }, f.token);
    assert.equal(response.status, 200); const store = response.data!;
    const created = await f.request<DocumentRecord>('/orgs/' + f.org.orgId + '/stores/' + store.id + '/workflow/documents', { requestId: randomUUID(), type: 'SALE', businessDate: f.today }, f.token);
    assert.equal(created.status, 200);
    await page.goto('http://127.0.0.1:5173/#/pages/sales-edit/index?orgId=' + f.org.orgId + '&id=' + created.data!.id + '&sourceStoreId=' + store.id);
    await page.getByLabel('营业额（元）', { exact: true }).fill('250');
    await page.getByRole('button', { name: '添加渠道', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: '添加售卖渠道', exact: true });
    await dialog.getByLabel('渠道名称', { exact: true }).fill('本店收银');
    await dialog.getByRole('button', { name: '不扣点', exact: true }).click();
    await dialog.getByRole('button', { name: '保存并选用', exact: true }).click();
    await expect(dialog).toHaveCount(0);
    assert.equal(await f.db.feeRule.count({ where: { storeId: store.id, channel: '本店收银' } }), 1);
    assert.equal(await f.db.feeRule.count({ where: { storeId: f.org.storeId, channel: '本店收银' } }), 0);
    await page.getByRole('button', { name: '更多操作', exact: true }).click();
    await page.getByRole('button', { name: '管理渠道与扣点', exact: true }).click();
    await expect(page.getByText('售卖渠道与扣点', { exact: true })).toBeVisible();
    await expect(page.getByText('另一测试店', { exact: true }).last()).toBeVisible();
    await expect(page.locator('.access-page').last().getByText('本店收银', { exact: true })).toBeVisible();
    assert.equal(await page.evaluate(user => JSON.parse(localStorage.getItem('store-ledger:selection:v1:' + user)!).data.storeId, f.owner.context.user.id), f.org.storeId);
});
