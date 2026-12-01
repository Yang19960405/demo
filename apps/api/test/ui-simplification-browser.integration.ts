import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { expect } from '@playwright/test';
import type { DocumentRecord } from '@store-ledger/contracts';
import { reportsFixture } from './support/reports-fixture.js';
import { reportUi } from './support/ui-fixture.js';
const evidence=process.env.UI_EVIDENCE_ROOT?process.env.UI_EVIDENCE_ROOT+'/all-pages':'../../.cache/dec1/ui/all-pages';
test('all configured routes render synthetic records at phone and desktop widths, with working disclosures and no horizontal overflow',{timeout:180000},async t=>{
 const f=await reportUi(t,reportsFixture,evidence),page=f.page;
 const sample=await f.sample();
 const expense=(await f.request<DocumentRecord>(f.root+'/workflow/documents',{requestId:crypto.randomUUID(),type:'EXPENSE'},f.token)).data!;
 const purchaseDraft=(await f.doc<DocumentRecord>('',{requestId:crypto.randomUUID(),type:'PURCHASE'})).data!;
 const sale=(await f.doc<DocumentRecord>('',{requestId:crypto.randomUUID(),type:'SALE'})).data!;
 const staff=await f.member('STAFF');
 const membership={id:staff.memberId};
 const cases:Record<string,Record<string,string>>={
  login:{},account:{},'password-change':{},'password-account':{},help:{},stores:{},'store-home':{},'store-manage':{},'store-edit':{id:f.org.storeId},members:{},'member-edit':{id:membership.id},invitation:{},exports:{},activity:{},trace:{id:sample.purchase.id,kind:'DOCUMENT'},reports:{},'report-entries':{kind:'SALES'},closing:{},correction:{kind:'DOCUMENT',sourceId:sample.sale.id},finance:{},'settlement-edit':{},funds:{},expenses:{month:f.end.slice(0,7)},'expense-edit':{id:expense.id},employees:{},sales:{date:f.end},'sales-edit':{id:sale.id},documents:{},'document-edit':{id:purchaseDraft.id},inventory:{},payables:{},'workflow-settings':{},catalog:{},'catalog-list':{kind:'MATERIAL'},'catalog-edit':{kind:'MATERIAL',id:sample.item.id},'fee-rules':{},components:{},foundation:{}
 };
 const config=await readFile(new URL('../../miniapp/src/app.config.ts',import.meta.url),'utf8');
 assert.deepEqual([...config.matchAll(/'pages\/([^']+)\/index'/g)].map(m=>m[1]).sort(),Object.keys(cases).sort(),'Every configured route must be reviewed');
 const ready:Record<string,(page:typeof f.page)=>ReturnType<typeof page.locator>>={
'account':page=>page.getByRole('button',{name:'选择门店',exact:true}),
'activity':page=>page.getByText('业务隔离测试店',{exact:true}),
'catalog-edit':page=>page.getByLabel('名称（必填）',{exact:true}),
'catalog-list':page=>page.getByRole('button',{name:/^原料鸡肉/}),
'catalog':page=>page.getByRole('button',{name:/^售卖渠道与扣点/}),
'closing':page=>page.getByRole('button',{name:'确认日结',exact:true}),
'components':page=>page.getByLabel('名称',{exact:true}),
'correction':page=>page.getByLabel('更正金额（元）',{exact:true}),
'document-edit':page=>page.getByText('采购明细',{exact:true}),
'documents':page=>page.getByRole('button',{name:'全部记录',exact:true}),
'employees':page=>page.getByRole('button',{name:'添加员工',exact:true}),
'expense-edit':page=>page.getByLabel('费用金额（元）',{exact:true}),
'expenses':page=>page.getByText('本月费用',{exact:true}),
'exports':page=>page.getByText('导出范围',{exact:true}),
'fee-rules':page=>page.getByRole('button',{name:'添加售卖渠道',exact:true}),
'finance':page=>page.getByRole('button',{name:'核对新的超市结算',exact:true}),
'foundation':page=>page.getByRole('button',{name:'检查服务连接',exact:true}),
'funds':page=>page.getByRole('button',{name:'添加收付款账户',exact:true}),
'help':page=>page.getByText('登录帮助',{exact:true}),
'inventory':page=>page.getByRole('button',{name:/^原料鸡肉/}),
'invitation':page=>page.getByLabel('受邀成员（选填）',{exact:true}),
'login':page=>page.getByPlaceholder('填写登录账号'),
'member-edit':page=>page.getByLabel('成员称呼（选填）',{exact:true}),
'members':page=>page.getByRole('button',{name:'添加登录账号',exact:true}),
'password-account':page=>page.getByLabel('成员称呼',{exact:true}),
'password-change':page=>page.getByLabel('原密码',{exact:true}),
'payables':page=>page.getByRole('button',{name:'登记付款',exact:true}),
'report-entries':page=>page.getByText('¥-100.00',{exact:true}),
'reports':page=>page.locator('.reports-profit-value'),
'sales':page=>page.getByText('净营业额',{exact:true}),
'sales-edit':page=>page.getByLabel('营业额（元）',{exact:true}),
'settlement-edit':page=>page.getByLabel('实际扣点金额（元）',{exact:true}),
'store-edit':page=>page.getByLabel('门店名称（必填）',{exact:true}),
'store-home':page=>page.getByRole('button',{name:'营业额登记',exact:true}),
'store-manage':page=>page.getByRole('button',{name:'新增门店',exact:true}),
'stores':page=>page.getByRole('button',{name:/^业务隔离测试店/}),
'trace':page=>page.getByRole('button',{name:/^关联记录/}),
'workflow-settings':page=>page.getByRole('checkbox',{name:'允许负责人复核自己录入的单据',exact:true})
 };
 const results=[];
 const login=await(await page.context().browser()!.newContext({viewport:{width:390,height:844}})).newPage();
 await login.route('**/api/v1/**',async route=>{const u=new URL(route.request().url()),response=await route.fetch({url:f.base+u.pathname+u.search});await route.fulfill({response});});
 for(const [route,extra] of Object.entries(cases)){
  // A separate context keeps login unauthenticated; the password suite also verifies successful login.
  const page=route==='login'?login:f.page;
  await f.go(page,route,extra);await page.reload();await expect(ready[route]!(page)).toBeVisible();
  await expect(page.getByText('正在读取，请稍候…',{exact:true})).toHaveCount(0);await page.waitForLoadState('networkidle');
  await expect(page.locator('.ui-feedback--error')).toHaveCount(0);
  await page.evaluate(()=>{(document.activeElement as HTMLElement)?.blur();window.scrollTo(0,0);});
  for(const width of [320,390,1280]){
   await page.setViewportSize({width,height:844});
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,route+' at '+width);
   const actions=page.locator('.ledger-complete .auth-page__action');
   if(await actions.count()){
    const box=await actions.last().boundingBox();assert.ok(box&&box.height>=48&&box.y>=0&&box.y+box.height<=844,route+' final action at '+width);
   }
   if(width===390){
    await page.evaluate(()=>{(document.activeElement as HTMLElement)?.blur();document.querySelectorAll('*').forEach(e=>{if(e instanceof HTMLElement&&e.scrollTop)e.scrollTop=0;});window.scrollTo(0,0);});
    await page.screenshot({path:evidence+'/'+route+'.png',fullPage:false});
   }
  }
  await page.setViewportSize({width:390,height:844});
  results.push({route,widths:[320,390,1280],screenshot:route+'.png'});
 }
 await f.go(page,'expense-edit',{id:expense.id});
 const more=page.getByRole('button',{name:'更多操作',exact:true});await expect(more).toHaveAttribute('aria-expanded','false');
 await expect(page.getByRole('button',{name:'取消草稿',exact:true})).toHaveCount(0);
 await more.click();await expect(more).toHaveAttribute('aria-expanded','true');await expect(page.getByRole('button',{name:'取消草稿',exact:true})).toBeVisible();
 await f.go(page,'store-home');await page.getByRole('button',{name:'售卖渠道与扣点',exact:true}).click();await expect(page.getByRole('button',{name:'添加售卖渠道',exact:true})).toBeVisible();
 await mkdir(evidence,{recursive:true});await writeFile(evidence+'/coverage.json',JSON.stringify({synthetic:true,routes:results},null,2));
});
