import { closeBrowser } from './support/ui-cleanup.js';
import test from 'node:test';
import type { TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { chromium, expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import type { DocumentRecord, DocumentSave, LoginResult } from '@store-ledger/contracts';
import { documentFixture } from './support/document-fixture.js';
const evidence = (process.env.UI_EVIDENCE_ROOT?process.env.UI_EVIDENCE_ROOT+'/iter06':'../../docs/architecture/validation/iter06');
const origin = process.env.H5_PREVIEW_URL ?? 'http://127.0.0.1:5173';
async function ui(t:TestContext){
  const f=await documentFixture(t),browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH??'/usr/bin/chromium',headless:true});t.after(()=>closeBrowser(browser));await mkdir(evidence,{recursive:true});
  async function pageFor(user:LoginResult=f.owner){const context=await browser.newContext({viewport:{width:390,height:844}});await context.addInitScript(({tokens,userId,orgId,storeId})=>{localStorage.setItem('store-ledger:auth:v1',JSON.stringify({data:tokens}));localStorage.setItem('store-ledger:selection:v1:'+userId,JSON.stringify({data:{orgId,storeId}}));},{tokens:user.tokens,userId:user.context.user.id,orgId:f.org.orgId,storeId:f.org.storeId});const page=await context.newPage();await page.route('**/api/v1/**',async route=>{const u=new URL(route.request().url());const response=await route.fetch({url:f.base+u.pathname+u.search});await route.fulfill({response});});return page;}
  const page=await pageFor();
  async function go(route:string){await page.goto(origin+'/#/pages/'+route+'/index?orgId='+f.org.orgId);if(route==='documents'){await expect(page.getByRole('button',{name:/^(新增记录|收起新增入口)$/})).toBeVisible();const add=page.getByRole('button',{name:'新增记录',exact:true});if(await add.isVisible())await add.click();}}
  return {...f,page,pageFor,go};
}
async function select(page:Page,button:RegExp,option:RegExp){await page.getByRole('button',{name:button}).click();await page.getByRole('button',{name:option}).click();const confirm=page.getByRole('button',{name:'确定选择',exact:true});if(await confirm.isVisible())await confirm.click();}
async function confirm(page:Page,source:string,title:string,label:string){await page.getByRole('button',{name:source,exact:true}).click();await expect(page.getByText(title,{exact:true})).toBeVisible();await page.getByText(label,{exact:true}).last().click();}
async function saveSubmitPost(page:Page){await page.getByRole('button',{name:'确认入账',exact:true}).click();await expect(page.locator('.auth-page__hero-title').filter({hasText:/^已入账$/,visible:true})).toBeVisible();}
async function shot(page:Page,name:string){await page.waitForLoadState('networkidle');await expect(page.locator('.access-page > .ui-skeleton')).toHaveCount(0);const original=page.viewportSize()!;const height=await page.locator('.access-page').last().evaluate(e=>Math.ceil(e.getBoundingClientRect().height)+24);await page.setViewportSize({width:original.width,height:Math.max(original.height,height)});await page.screenshot({path:evidence+'/'+name+'.png',fullPage:true});await page.setViewportSize(original);}
test('real mobile UI: opening → purchase with private receipt → consume → inventory → actual partial payment',async t=>{
  const f=await ui(t),page=f.page;
  try{
    await f.go('documents');await page.getByRole('button',{name:/^登记期初库存/}).click();await expect(page).toHaveURL(/document-edit/);
    await select(page,/^(选择货品|添加货品)$/, /^测试原料/);await page.getByLabel(/^数量（公斤）$/).fill('20');await page.getByLabel('单价（元/公斤）',{exact:true}).fill('10');await expect(page.getByText('¥200.00',{exact:true})).toBeVisible();await saveSubmitPost(page);
    await f.go('documents');await page.getByRole('button',{name:/^采购登记/}).click();await expect(page).toHaveURL(/document-edit/);
    await select(page,/^供应商/,/^测试供货商$/);await select(page,/^(选择货品|添加货品)$/, /^测试原料/);await page.getByLabel(/^数量（公斤）$/).fill('30');await page.getByLabel('单价（元/公斤）',{exact:true}).fill('12');await expect(page.getByText('¥360.00',{exact:true})).toBeVisible();
    await shot(page,'purchase-entry-mobile');
    await page.getByRole('button',{name:'票据与备注（选填）',exact:true}).click();
    const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Y9Zl1sAAAAASUVORK5CYII=','base64');
    await page.getByLabel('选择票据文件',{exact:true}).setInputFiles({name:'浏览器测试票据.png',mimeType:'image/png',buffer:png});await expect(page.getByRole('button',{name:'浏览器测试票据.png · 查看票据',exact:true})).toBeVisible();
    await saveSubmitPost(page);await shot(page,'purchase-review-mobile');
    const purchase=await f.db.document.findFirstOrThrow({where:{orgId:f.org.orgId,type:'PURCHASE',status:'POSTED'}});assert.equal(purchase.total.toFixed(2),'360.00');assert.equal(await f.db.privateAttachment.count({where:{documentId:purchase.id}}),1);
    const popup=page.waitForEvent('popup');await page.getByRole('button',{name:'浏览器测试票据.png · 查看票据',exact:true}).click();const receipt=await popup;await expect.poll(()=>receipt.url()).toMatch(/^blob:/);await expect(receipt.locator('img')).toBeVisible();await receipt.close();
    await f.go('documents');await page.getByRole('button',{name:/^原料领用/}).click();await select(page,/^(选择货品|添加货品)$/, /^测试原料/);await page.getByLabel('领用数量（公斤）',{exact:true}).fill('25');await saveSubmitPost(page);
    await f.go('inventory');await expect(page.getByRole('button',{name:/^测试原料 库存/})).toContainText('25 公斤');await expect(page.getByRole('button',{name:/^测试原料 库存/}).getByText('¥280.00',{exact:true})).toBeVisible();await shot(page,'inventory-mobile');
    await f.go('payables');await page.getByRole('button',{name:'管理付款账户',exact:true}).click();await page.getByLabel('新账户名称',{exact:true}).fill('门店现金');await page.getByRole('button',{name:'添加付款账户',exact:true}).click();await expect(page.getByRole('button',{name:'门店现金 · 启用中，点击停用',exact:true})).toBeVisible();
    await page.getByRole('button',{name:'登记付款',exact:true}).click();await page.getByLabel('实际付款金额（元）',{exact:true}).fill('100');await select(page,/^付款账户：/,/^门店现金(?: · 已选)?$/);await page.getByRole('button',{name:'确认登记付款',exact:true}).click();
    await expect(page.getByText('还需付 ¥260.00',{exact:true})).toBeVisible();await page.getByRole('button',{name:'查看付款记录',exact:true}).click();await expect(page.getByText(/门店现金 · ¥100.00/)).toBeVisible();if(await page.getByRole('button',{name:'收起账户设置',exact:true}).isVisible())await page.getByRole('button',{name:'收起账户设置',exact:true}).click();await shot(page,'payables-mobile');
    const balance=await f.db.stockBalance.findUniqueOrThrow({where:{storeId_itemId:{storeId:f.org.storeId,itemId:f.item.id}}});assert.equal(balance.quantity.toString(),'25');assert.equal(balance.value.toFixed(2),'280.00');assert.equal(await f.db.payment.count({where:{storeId:f.org.storeId}}),1);
  }catch(error){await page.screenshot({path:evidence+'/flow-failure.png',fullPage:true});throw error;}
});
test('real UI preserves draft on version conflict, reloads current record, and fits small screens',async t=>{
  const f=await ui(t),row=await f.draft(),page=f.page;
  await page.goto(origin+'/#/pages/document-edit/index?orgId='+f.org.orgId+'&id='+row.id);
  await page.getByRole('button',{name:'票据与备注（选填）',exact:true}).click();
  await page.getByLabel('备注（选填）',{exact:true}).fill('本机还没保存的说明');
  const {fields:_f,supplierName:_s,...data}=row.data;
  const body:DocumentSave={...data,lines:data.lines.map(({snapshot:_v,...line})=>line),businessDate:row.businessDate,version:row.version,requestId:randomUUID(),note:'另一台设备已更新'};
  assert.equal((await f.doc('/'+row.id,body,f.token,'PATCH')).status,200);
  await page.getByRole('button',{name:'保存草稿',exact:true}).click();await expect(page.getByText('内容已被其他人修改，请重新载入后再保存',{exact:true})).toBeVisible();await expect(page.getByLabel('备注（选填）',{exact:true})).toHaveValue('本机还没保存的说明');
  await page.getByRole('button',{name:'重新载入',exact:true}).click();await expect(page.getByLabel('备注（选填）',{exact:true})).toHaveValue('另一台设备已更新');
  for(const width of [320,390,1280]){await page.setViewportSize({width,height:900});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);assert.ok((await page.getByRole('button',{name:'保存草稿',exact:true}).boundingBox())!.height>=48);}
});
test('real return UI chooses original receipt lines and posts supplier credit with traceable stock movement',async t=>{
  const f=await ui(t);const original=await f.posted(await f.draft('PURCHASE','10','10'));const page=f.page;
  await f.go('documents');await page.getByRole('button',{name:/^退货/}).click();await select(page,/^原采购：/,new RegExp('^'+f.today+' 测试供货商'));
  await select(page,/^(选择货品|添加货品)$/,/^测试原料/);await page.getByLabel('退货数量（公斤）',{exact:true}).fill('2');await saveSubmitPost(page);
  const returned=await f.db.document.findFirstOrThrow({where:{orgId:f.org.orgId,type:'PURCHASE_RETURN',status:'POSTED'}});assert.equal(returned.total.toFixed(2),'20.00');assert.equal((await f.db.payable.findUniqueOrThrow({where:{documentId:original.id}})).balance.toFixed(2),'80.00');await shot(page,'return-posted-mobile');
});
