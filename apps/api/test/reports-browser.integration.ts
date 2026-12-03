import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { expect } from '@playwright/test';
import type { DocumentRecord, StoreProfile } from '@store-ledger/contracts';
import { reportsFixture } from './support/reports-fixture.js';
import { reportUi } from './support/ui-fixture.js';
const evidence=process.env.REPORTS_EVIDENCE_DIR??(process.env.UI_EVIDENCE_ROOT?process.env.UI_EVIDENCE_ROOT+'/iter12':'../../docs/architecture/validation/iter12');
test('real report overview shows reference profit and one-tap signed sales source with original receipt access',async t=>{const f=await reportUi(t,reportsFixture,evidence);await f.sample();await f.go(f.page);await expect(f.page.locator('.reports-profit-value')).toHaveText('¥386.00');const calculation=f.page.getByRole('button',{name:/^利润怎么算/});await expect(calculation).toHaveAttribute('aria-expanded','false');await expect(f.page.locator('.reports-calculation')).toHaveCount(0);await f.shot(f.page,'01-overview-profit');await calculation.click();await expect(calculation).toHaveAttribute('aria-expanded','true');await expect(f.page.locator('.reports-calculation__total').filter({hasText:'经营毛利'})).toContainText('¥620.00');await f.shot(f.page,'10-profit-calculation');await f.page.getByRole('button',{name:'营业额',exact:true}).click();await expect(f.page.getByText('¥-100.00',{exact:true})).toBeVisible();await f.shot(f.page,'02-sales-drilldown');await f.page.getByRole('button',{name:/^营业额 ¥1000/}).click();await expect(f.page.getByText('已入账',{exact:true})).toBeVisible();});
test('monthly categories, product unknown quantities and cutoff inventory use clear mobile cards',async t=>{const f=await reportUi(t,reportsFixture,evidence);await f.sample();await f.go(f.page);await expect(f.page.getByRole('button',{name:'每天的账',exact:true})).toHaveCount(0);await f.page.getByRole('button',{name:'费用分类',exact:true}).click();await expect(f.page.getByText('员工工资',{exact:true})).toBeVisible();await f.shot(f.page,'04-expense-categories');await f.page.getByRole('button',{name:'截止库存',exact:true}).click();await expect(f.page.getByText('25 kg · 价值 ¥280.00',{exact:true})).toBeVisible();await f.shot(f.page,'05-cutoff-stock');await f.page.getByRole('button',{name:'商品销量',exact:true}).click();await expect(f.page.locator('.reports-summary')).toHaveCount(0);await expect(f.page.getByText('还没有记录到具体商品',{exact:true})).toBeVisible();await expect(f.page.getByText('未分到商品的营业额 ¥1000.00',{exact:true})).toBeVisible();});
test('overview defaults to the selected store; all stores require a deliberate selection and do not change the workspace',async t=>{
 const f=await reportUi(t,reportsFixture,evidence);await f.sample();const second=(await f.request<StoreProfile>('/orgs/'+f.org.orgId+'/stores',{requestId:randomUUID(),name:'第二测试店',location:'',managerName:'',businessDayStart:'00:00'},f.token)).data!;
 const reads:URL[]=[];f.page.on('request',request=>{const url=new URL(request.url());if(url.pathname.endsWith('/reports'))reads.push(url);});
 await f.go(f.page);await expect(f.page.locator('.reports-filter__identity')).toContainText('业务隔离测试店');
 assert.ok(reads.length>0);assert.ok(reads.every(url=>url.searchParams.get('storeIds')===f.org.storeId));
 await f.page.getByRole('button',{name:'筛选门店',exact:true}).click();await expect(f.page.getByRole('checkbox',{name:'全部已授权门店',exact:true})).not.toBeChecked();
 await expect(f.page.getByRole('checkbox',{name:'业务隔离测试店',exact:true})).toBeChecked();await expect(f.page.getByRole('checkbox',{name:'第二测试店',exact:true})).not.toBeChecked();
 await f.page.getByRole('checkbox',{name:'全部已授权门店',exact:true}).check();await f.page.getByRole('button',{name:'查看门店汇总',exact:true}).click();
 await expect(f.page.getByText('所选 2 家店',{exact:true})).toBeVisible();await expect.poll(()=>reads.at(-1)?.searchParams.get('storeIds')?.split(',').sort()).toEqual([f.org.storeId,second.id].sort());
 await expect(f.page.locator('.reports-profit-value')).toHaveText('¥386.00');
 await f.shot(f.page,'06-store-comparison');await f.page.getByRole('button',{name:/^第二测试店/}).click();
 await expect(f.page.locator('.reports-filter__identity')).toContainText('第二测试店');await expect(f.page.locator('.reports-profit-value')).toHaveText('¥0.00');
 await f.page.reload();await expect(f.page.locator('.reports-filter__identity')).toContainText('第二测试店');
 assert.equal(await f.page.evaluate(user=>JSON.parse(localStorage.getItem('store-ledger:selection:v1:'+user)!).data.storeId,f.owner.context.user.id),f.org.storeId);
 await f.go(f.page);await expect(f.page.locator('.reports-filter__identity')).toContainText('业务隔离测试店');
});
test('changing the selected workspace changes the implicit report scope without reading all authorized stores',async t=>{
 const f=await reportUi(t,reportsFixture,evidence);const second=(await f.request<StoreProfile>('/orgs/'+f.org.orgId+'/stores',{requestId:randomUUID(),name:'当前第二门店',location:'',managerName:'',businessDayStart:'00:00'},f.token)).data!;
 await f.expense('1726','EXPENSE',{serviceMonth:f.end.slice(0,7)},f.end);await f.go(f.page);await expect(f.page.locator('.reports-profit-value')).toHaveText('¥-1726.00');
 const reads:URL[]=[];f.page.on('request',request=>{const url=new URL(request.url());if(url.pathname.endsWith('/reports'))reads.push(url);});
 await f.page.evaluate(({user,org,store,month})=>{localStorage.setItem('store-ledger:selection:v1:'+user,JSON.stringify({data:{orgId:org,storeId:store}}));location.hash='/pages/reports/index?orgId='+org+'&month='+month;},{user:f.owner.context.user.id,org:f.org.orgId,store:second.id,month:f.end.slice(0,7)});
 await expect(f.page.locator('.reports-filter__identity')).toContainText('当前第二门店');await expect(f.page.locator('.reports-profit-value')).toHaveText('¥0.00');
 assert.ok(reads.length>0);assert.ok(reads.every(url=>url.searchParams.get('storeIds')===second.id));
 await f.page.getByRole('button',{name:'筛选门店',exact:true}).click();await expect(f.page.getByRole('checkbox',{name:'当前第二门店',exact:true})).toBeChecked();await expect(f.page.getByRole('checkbox',{name:'业务隔离测试店',exact:true})).not.toBeChecked();
});

test('shareholder sees wage total but no personal source or restricted cash details in real drilldown',async t=>{const f=await reportUi(t,reportsFixture,evidence);await f.sample();const wage=await f.expense('3000','PAYROLL',{serviceMonth:f.end.slice(0,7)},f.end),account=await f.account();const payment=await f.request(f.root+'/expenses/documents/'+wage.id+'/payments',{requestId:randomUUID(),version:1,amount:'100',accountId:account.id,businessDate:f.end,note:'隔离测试工资付款'},f.token);assert.equal(payment.status,200);const viewer=await f.member('SHAREHOLDER'),page=await f.pageFor(viewer);assert.equal((await f.report({},viewer.tokens.accessToken)).metrics.cashRestricted,true);await f.go(page);await page.getByRole('button',{name:/^资金概况/}).click();await expect(page.locator('.reports-expanded').getByText('无查看权限',{exact:true})).toHaveCount(2);await page.getByRole('button',{name:'费用工资',exact:true}).click();await expect(page.getByText('员工工资 · 汇总',{exact:true})).toBeVisible();await expect(page.getByText('来源详情需授权',{exact:true})).toBeVisible();await f.shot(page,'07-shareholder-summary');await expect(page.getByRole('button',{name:/^员工工资 · 汇总/})).toHaveCount(0);});
test('missing sales use a zero reference while monthly store filters retain invalid selection without overflow',async t=>{
 const f=await reportUi(t,reportsFixture,evidence);await f.go(f.page);await expect(f.page.locator('.reports-profit-value')).toHaveText('¥0.00');
 await expect(f.page.locator('.reports-metric').filter({hasText:'净营业额'})).toContainText('¥0.00');await expect(f.page.locator('.reports-summary')).toContainText('营业额未登记，暂按0计');await expect(f.page.locator('.reports-metric').filter({hasText:'原料成本'})).toContainText('¥0.00');await f.shot(f.page,'08-missing-data');
 await f.rule();await f.posted('0',{businessDate:f.end});await f.go(f.page);await expect(f.page.locator('.reports-profit-value')).toHaveText('¥0.00');
 for(const width of [320,390,1280]){await f.page.setViewportSize({width,height:844});assert.equal(await f.page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),true);await expect(f.page.getByLabel('统计月份')).toHaveValue(f.end.slice(0,7));}
 await f.page.setViewportSize({width:320,height:844});await f.shot(f.page,'09-small-screen',false);await f.page.getByRole('button',{name:'筛选门店',exact:true}).click();
 await f.page.getByRole('checkbox',{name:'业务隔离测试店',exact:true}).uncheck();await f.page.getByRole('button',{name:'查看门店汇总',exact:true}).click();
 await expect(f.page.getByText('请选择本月或以前的月份、至少一家门店',{exact:true})).toBeVisible();await expect(f.page.getByRole('checkbox',{name:'业务隔离测试店',exact:true})).not.toBeChecked();
});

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
  await f.page.goto('http://127.0.0.1:5173/#/pages/reports/index?orgId=' + f.org.orgId + '&start=' + start + '&end=' + f.today + '&period=month&storeIds='+f.org.storeId+','+store.data!.id);
  await expect(f.page.getByText('所选 2 家店', { exact: true })).toBeVisible();
  const notice = f.page.locator('.reports-notice');
  await expect(notice).toContainText('营业额待补 ' + report.quality.missingSalesDays + ' 天');
  await expect(notice).toContainText('单据待处理 8 笔');
  await expect(notice.getByRole('button', { name: '去核对', exact: true })).toBeVisible();
  await expect(f.page.getByLabel('统计月份')).toHaveValue(f.today.slice(0,7));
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


test('old day and week URLs open a complete monthly summary without daily controls', {timeout:60000}, async t => {
 const f=await reportUi(t,reportsFixture,evidence),page=f.page;await f.sample();const requests:URL[]=[];
 page.on('request',r=>{const url=new URL(r.url());if(url.pathname.endsWith('/reports')&&url.pathname.startsWith('/api/v1/'))requests.push(url);});
 const origin='http://127.0.0.1:5173/#/pages/reports/index?orgId='+f.org.orgId;
 for(const end of [f.start,f.start.slice(0,8)+'07',f.end]){
  await page.goto(origin+'&start='+f.start+'&end='+end+'&period=custom');
  await expect(page.locator('.reports-profit-value')).toHaveText('¥386.00');await expect(page.getByLabel('统计月份')).toHaveValue(f.end.slice(0,7));
  await expect(page.getByRole('button',{name:'每天的账',exact:true})).toHaveCount(0);await expect(page.locator('.reports-period')).toHaveCount(0);
 }
 assert.ok(requests.length>0);assert.ok(requests.every(url=>url.searchParams.get('start')===f.start&&url.searchParams.get('end')===f.end&&!url.searchParams.has('period')));
 await f.shot(page,'13-monthly-summary');
});
test('current-month salary and costs are visible in full in the UI and category drilldown',async t=>{
 const f=await reportUi(t,reportsFixture,evidence);await f.rule({percentage:'0'});await f.posted('10000',{businessDate:f.today});
 await f.expense('3100','PAYROLL',{serviceMonth:f.today.slice(0,7)},f.today);await f.expense('310','EXPENSE',{serviceMonth:f.today.slice(0,7)},f.today);
 await f.page.goto('http://127.0.0.1:5173/#/pages/reports/index?orgId='+f.org.orgId+'&month='+f.today.slice(0,7));
 await expect(f.page.locator('.reports-profit-value')).toHaveText('¥6590.00');await expect(f.page.locator('.reports-metric').filter({hasText:'费用工资'})).toContainText('¥3410.00');
 await f.page.getByRole('button',{name:'费用分类',exact:true}).click();await expect(f.page.getByText('¥3100.00',{exact:true})).toBeVisible();
 await f.shot(f.page,'14-monthly-full-wages');
});
