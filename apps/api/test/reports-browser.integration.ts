import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { expect } from '@playwright/test';
import type { DocumentRecord, StoreProfile } from '@store-ledger/contracts';
import { reportsFixture } from './support/reports-fixture.js';
import { reportUi } from './support/ui-fixture.js';
const evidence=process.env.REPORTS_EVIDENCE_DIR??(process.env.UI_EVIDENCE_ROOT?process.env.UI_EVIDENCE_ROOT+'/iter12':'../../docs/architecture/validation/iter12');
test('real report overview shows reference profit and one-tap signed sales source with original receipt access',async t=>{const f=await reportUi(t,reportsFixture,evidence);await f.sample();await f.go(f.page);await expect(f.page.locator('.reports-profit-value')).toHaveText('¥386.00');const calculation=f.page.getByRole('button',{name:/^利润怎么算/});await expect(calculation).toHaveAttribute('aria-expanded','false');await expect(f.page.locator('.reports-calculation')).toHaveCount(0);await f.shot(f.page,'01-overview-profit');await calculation.click();await expect(calculation).toHaveAttribute('aria-expanded','true');await expect(f.page.locator('.reports-calculation__total').filter({hasText:'经营毛利'})).toContainText('¥620.00');await f.shot(f.page,'10-profit-calculation');await f.page.getByRole('button',{name:'营业额',exact:true}).click();await expect(f.page.getByText('¥-100.00',{exact:true})).toBeVisible();await f.shot(f.page,'02-sales-drilldown');await f.page.getByRole('button',{name:/^营业额 ¥1000/}).click();await expect(f.page.getByText('已入账',{exact:true})).toBeVisible();});
test('daily, categories, product unknown quantities and cutoff inventory use clear mobile cards',async t=>{const f=await reportUi(t,reportsFixture,evidence);await f.sample();await f.go(f.page);await f.page.getByRole('button',{name:'每天的账',exact:true}).click();await expect(f.page.getByText(/费用按月分到每天/)).toBeVisible();await f.shot(f.page,'03-daily-ledger');await f.page.getByRole('button',{name:'费用分类',exact:true}).click();await expect(f.page.getByText('员工工资',{exact:true})).toBeVisible();await f.shot(f.page,'04-expense-categories');await f.page.getByRole('button',{name:'截止库存',exact:true}).click();await expect(f.page.getByText('25 kg · 价值 ¥280.00',{exact:true})).toBeVisible();await f.shot(f.page,'05-cutoff-stock');await f.page.getByRole('button',{name:'商品销量',exact:true}).click();await expect(f.page.getByText('还没有记录到具体商品',{exact:true})).toBeVisible();await expect(f.page.getByText('未分到商品的营业额 ¥1000.00',{exact:true})).toBeVisible();});
test('all-store comparison can filter one store without switching the entry workspace',async t=>{const f=await reportUi(t,reportsFixture,evidence);await f.sample();const r=await f.request<StoreProfile>('/orgs/'+f.org.orgId+'/stores',{requestId:randomUUID(),name:'第二测试店',location:'',managerName:'',businessDayStart:'00:00'},f.token);assert.equal(r.status,200);await f.go(f.page);await expect(f.page.getByText('所选 2 家店',{exact:true})).toBeVisible();await f.shot(f.page,'06-store-comparison');await f.page.getByRole('button',{name:/^第二测试店/}).click();await expect(f.page.getByText('第二测试店',{exact:true}).first()).toBeVisible();await expect(f.page.locator('.reports-profit-value')).toHaveText('暂未算出');assert.equal(await f.page.evaluate(user=>JSON.parse(localStorage.getItem('store-ledger:selection:v1:'+user)!).data.storeId,f.owner.context.user.id),f.org.storeId);});
test('shareholder sees wage total but no personal source or restricted cash details in real drilldown',async t=>{const f=await reportUi(t,reportsFixture,evidence);await f.sample();const wage=await f.expense('3000','PAYROLL',{serviceMonth:f.end.slice(0,7)},f.end),account=await f.account();const payment=await f.request(f.root+'/expenses/documents/'+wage.id+'/payments',{requestId:randomUUID(),version:1,amount:'100',accountId:account.id,businessDate:f.end,note:'隔离测试工资付款'},f.token);assert.equal(payment.status,200);const viewer=await f.member('SHAREHOLDER'),page=await f.pageFor(viewer);assert.equal((await f.report({},viewer.tokens.accessToken)).metrics.cashRestricted,true);await f.go(page);await page.getByRole('button',{name:/^资金概况/}).click();await expect(page.locator('.reports-expanded').getByText('无查看权限',{exact:true})).toHaveCount(2);await page.getByRole('button',{name:'费用工资',exact:true}).click();await expect(page.getByText('员工工资 · 汇总',{exact:true})).toBeVisible();await expect(page.getByText('来源详情需授权',{exact:true})).toBeVisible();await f.shot(page,'07-shareholder-summary');await expect(page.getByRole('button',{name:/^员工工资 · 汇总/})).toHaveCount(0);});
test('missing values differ from zero and mobile filters retain input on failed validation without overflow',async t=>{const f=await reportUi(t,reportsFixture,evidence);await f.go(f.page);await expect(f.page.locator('.reports-profit-value')).toHaveText('暂未算出');await expect(f.page.locator('.reports-metric').filter({hasText:'净营业额'})).toContainText('未登记');await expect(f.page.locator('.reports-metric').filter({hasText:'原料成本'})).toContainText('¥0.00');await f.shot(f.page,'08-missing-data');await f.rule();await f.posted('0',{businessDate:f.end});await f.go(f.page);await expect(f.page.locator('.reports-profit-value')).toHaveText('¥0.00');for(const width of [320,390,1280]){await f.page.setViewportSize({width,height:844});assert.equal(await f.page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),true);for(const name of ['今天','近7天','本月']){const box=await f.page.getByRole('button',{name,exact:true}).boundingBox();assert.ok(box&&box.height>=36); // The supplied v2 reference uses 36px date chips.
}}await f.page.setViewportSize({width:320,height:844});await f.shot(f.page,'09-small-screen',false);await f.page.getByRole('button',{name:'筛选门店与日期',exact:true}).click();await f.page.getByRole('checkbox',{name:'业务隔离测试店',exact:true}).uncheck();await f.page.getByRole('button',{name:'查看这些账目',exact:true}).click();await expect(f.page.getByText('请选择正确日期、至少一家门店，最多366天',{exact:true})).toBeVisible();await expect(f.page.getByRole('checkbox',{name:'业务隔离测试店',exact:true})).not.toBeChecked();});

// Synthetic records only: reproduce the user's crowded two-store / incomplete-month scenario.
test('incomplete month keeps core figures and pending counts visible, with a direct review action', async t => {
  const f = await reportUi(t, reportsFixture, evidence);
  const store = await f.request<StoreProfile>('/orgs/' + f.org.orgId + '/stores', {
    requestId: randomUUID(), name: '第二测试店', location: '', managerName: '', businessDayStart: '00:00',
  }, f.token);
  assert.equal(store.status, 200);
  for (let i = 0; i < 8; i++) {
    const draft = await f.doc<DocumentRecord>('', { requestId: randomUUID(), type: 'SALE', businessDate: f.today });
    assert.equal(draft.status, 200);
  }
  const start = f.today.slice(0, 7) + '-01';
  const report = await f.report({ start, end: f.today });
  assert.equal(report.quality.pendingDocuments, 8);
  await f.page.goto('http://127.0.0.1:5173/#/pages/reports/index?orgId=' + f.org.orgId + '&start=' + start + '&end=' + f.today + '&period=month');
  await expect(f.page.getByText('所选 2 家店', { exact: true })).toBeVisible();
  const notice = f.page.locator('.reports-notice');
  await expect(notice).toContainText('营业额待补 ' + report.quality.missingSalesDays + ' 天');
  await expect(notice).toContainText('单据待处理 8 笔');
  await expect(notice.getByRole('button', { name: '去核对', exact: true })).toBeVisible();
  await expect(f.page.getByRole('button', { name: '本月', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(f.page.getByText('先看已登记的经营数', { exact: true })).toHaveCount(0);
  await expect(f.page.getByText('这些地方还要核对', { exact: true })).toHaveCount(0);
  for (const width of [390, 320, 1280]) {
    await f.page.setViewportSize({ width, height: 844 });
    assert.equal(await f.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    await f.page.evaluate(()=>window.scrollTo(0,0));
    const profit = await f.page.locator('.reports-profit-value').boundingBox();
    const pending = await notice.boundingBox();
    assert.ok(profit && profit.y + profit.height < 844, 'profit is readable in the first viewport');
    assert.ok(pending && pending.height > 0, 'pending counts retain a visible review section below the v2 metric grid');
    await notice.scrollIntoViewIfNeeded();await expect(notice.getByRole('button',{name:'去核对',exact:true})).toBeInViewport();
    await f.shot(f.page, '11-incomplete-month-' + width, false);
  }
  await f.page.setViewportSize({ width: 390, height: 844 });
  const details = notice.getByRole('button', { name: /^账目待核对/ });
  await expect(details).toHaveAttribute('aria-expanded', 'false');
  await details.focus();
  await f.page.keyboard.press('Enter');
  await expect(details).toHaveAttribute('aria-expanded', 'true');
  await expect(notice.locator('.reports-value-row').filter({ hasText: '结账要求' })).toContainText('未设置');
  await expect(notice.getByText('用量待核对', { exact: true })).toHaveCount(0);
  await f.shot(f.page, '12-pending-details');
  await notice.getByRole('button', { name: '去核对', exact: true }).click();
  await expect(f.page).toHaveURL(/pages\/closing\/index/);
  assert.equal(await f.page.evaluate(user => JSON.parse(localStorage.getItem('store-ledger:selection:v1:' + user)!).data.storeId, f.owner.context.user.id), f.org.storeId);
});


test('date shortcuts select one explicit identity when today, week and month share a range', {timeout:60000}, async t => {
 const f=await reportUi(t,reportsFixture,evidence),page=f.page,first=f.start,seventh=first.slice(0,8)+'07';
 // Use the previous month so the server always accepts these historical dates.
 await page.clock.setFixedTime(new Date(first+'T04:00:00Z'));
 const requests:URL[]=[];page.on('request',r=>{const url=new URL(r.url());if(url.pathname.endsWith('/reports')&&url.pathname.startsWith('/api/v1/'))requests.push(url);});
 const origin='http://127.0.0.1:5173/#/pages/reports/index?orgId='+f.org.orgId;
 async function selected(label:string|null){
  await expect(page.locator('.reports-summary')).toBeVisible();
  await expect(page.locator('.reports-shortcuts [aria-pressed="true"]')).toHaveCount(label?1:0);
  await expect(page.locator('.reports-period--selected')).toHaveCount(label?1:0);
  for(const name of ['今天','近7天','本月'])await expect(page.getByRole('button',{name,exact:true})).toHaveAttribute('aria-pressed',String(name===label));
 }
 await page.goto(origin);await selected('本月');
 await page.getByRole('button',{name:'今天',exact:true}).click();await expect(page).toHaveURL(/period=today/);await selected('今天');
 await page.reload();await selected('今天');
 const summary=await page.locator('.reports-summary').innerText();
 await page.getByRole('button',{name:'本月',exact:true}).click();await expect(page).toHaveURL(/period=month/);await selected('本月');assert.equal(await page.locator('.reports-summary').innerText(),summary);
 await page.reload();await selected('本月');
 await page.screenshot({path:evidence+'/13-month-start-single-choice.png',animations:'disabled'});
 await page.goto(origin+'&start='+first+'&end='+first);await selected('今天');
 await page.goto(origin+'&start='+first+'&end='+first+'&period=week');await selected('今天');
 await page.getByRole('button',{name:'筛选门店与日期',exact:true}).click();
 await page.getByRole('button',{name:'查看这些账目',exact:true}).click();await expect(page).toHaveURL(/period=custom/);await selected(null);
 await page.clock.setFixedTime(new Date(seventh+'T04:00:00Z'));
 await page.goto(origin+'&start='+first+'&end='+seventh+'&period=month');await selected('本月');
 await page.getByRole('button',{name:'近7天',exact:true}).click();await expect(page).toHaveURL(/period=week/);await selected('近7天');
 await page.reload();await selected('近7天');
 assert.ok(requests.length>0);assert.ok(requests.every(url=>!url.searchParams.has('period')),'UI selection metadata must not change the report API contract');
});
