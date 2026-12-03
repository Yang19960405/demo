import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, readdir, writeFile } from 'node:fs/promises';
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
 const routes=await readdir(new URL('../../miniapp/src/pages/',import.meta.url),{withFileTypes:true});
 assert.deepEqual(routes.filter(entry=>entry.isDirectory()).map(entry=>entry.name).sort(),Object.keys(cases).sort(),'Every Vite page route must be reviewed');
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
  await expect(page.locator('.access-page > .ui-skeleton')).toHaveCount(0);await page.waitForLoadState('networkidle');
  await expect(page.locator('.ui-feedback--error')).toHaveCount(0);
  await page.evaluate(()=>{(document.activeElement as HTMLElement)?.blur();window.scrollTo(0,0);});
  for(const width of [320,375,390,430,1280]){
   const viewportHeight=width===375?772:844;await page.setViewportSize({width,height:viewportHeight});
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,route+' at '+width);
   const actions=page.locator('.ledger-complete .auth-page__action');
   if(await actions.count()){
    const box=await actions.last().boundingBox();assert.ok(box&&box.height>=48&&box.y>=0&&box.y+box.height<=viewportHeight,route+' final action at '+width);
   }
   if(width===390||width===375){
    await page.evaluate(()=>{(document.activeElement as HTMLElement)?.blur();document.querySelectorAll('*').forEach(e=>{if(e instanceof HTMLElement&&e.scrollTop)e.scrollTop=0;});window.scrollTo(0,0);});
    await page.screenshot({path:evidence+'/'+route+(width===375?'-375':'')+'.png',fullPage:false});
   }
  }
  await page.setViewportSize({width:390,height:844});
  results.push({route,widths:[320,375,390,430,1280],screenshot:route+'.png'});
 }
 await f.go(page,'expense-edit',{id:expense.id});
 const more=page.getByRole('button',{name:'更多操作',exact:true});await expect(more).toHaveAttribute('aria-expanded','false');
 await expect(page.getByRole('button',{name:'取消草稿',exact:true})).toHaveCount(0);
 await more.click();await expect(more).toHaveAttribute('aria-expanded','true');await expect(page.getByRole('button',{name:'取消草稿',exact:true})).toBeVisible();
 await f.go(page,'store-home');await page.getByRole('button',{name:'管理',exact:true}).click();await page.getByRole('button',{name:'扣点规则',exact:true}).click();await expect(page.getByRole('button',{name:'添加售卖渠道',exact:true})).toBeVisible();
 await mkdir(evidence,{recursive:true});await writeFile(evidence+'/coverage.json',JSON.stringify({synthetic:true,routes:results},null,2));
});


test('workspace categories stay reachable at mobile widths and add real material and product records in two steps', {timeout:120000}, async t => {
 const f=await reportUi(t,reportsFixture,evidence),page=f.page;
 assert.equal((await f.req('/units',{name:'公斤',requestId:crypto.randomUUID()})).status,200);await f.go(page,'store-home');
 const nav=page.locator('.workspace-tabs');
 await expect(nav.getByRole('button')).toHaveCount(5);
 await expect(page.getByRole('button',{name:'添加原料',exact:true})).toHaveCount(0);
 for(const width of [320,390,1280]){
  await page.setViewportSize({width,height:844});
  for(const name of ['首页','记账','货品','报表','管理']){
   const button=nav.getByRole('button',{name,exact:true});await button.click();
   await expect(button).toHaveAttribute('aria-pressed','true');
   const box=await button.boundingBox();assert.ok(box&&box.width>=44&&box.height>=48&&box.y>=0&&box.y+box.height<=845);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth));
   await expect(page.locator('.ledger-home-title')).toBeInViewport();
  }
 }
 assert.equal(await f.db.document.count({where:{orgId:f.org.orgId}}),0,'Switching categories must never create drafts');
 await page.setViewportSize({width:390,height:844});
 for(const [tab,file] of [['首页','navigation-home'],['记账','navigation-ledger'],['货品','navigation-goods'],['报表','navigation-reports'],['管理','navigation-manage']] as const){
  await nav.getByRole('button',{name:tab,exact:true}).click();await expect(nav.getByRole('button',{name:tab,exact:true})).toHaveAttribute('aria-pressed','true');await expect(page.locator('.ledger-home-title')).toBeInViewport();await expect.poll(()=>page.locator('.workspace').evaluate(e=>Math.max(e.closest('.taro_page')?.scrollTop??0,window.scrollY))).toBe(0);await expect(nav.getByRole('button',{name:tab,exact:true})).toHaveCSS('color','rgb(194, 65, 12)');await page.screenshot({path:evidence+'/'+file+'.png',animations:'disabled'});
 }
 await nav.getByRole('button',{name:'货品',exact:true}).click();
 for(const [kind,label,name] of [['MATERIAL','添加原料','导航原料'],['PRODUCT','添加商品','导航商品']] as const){
  await page.getByRole('button',{name:label,exact:true}).click();
  await expect(page).toHaveURL(new RegExp('kind='+kind));
  await page.getByLabel('名称（必填）',{exact:true}).fill(name!);
  await page.getByRole('button',{name:/^基本单位/}).click();await page.getByRole('button',{name:'公斤',exact:true}).click();await page.getByRole('button',{name:'确定选择',exact:true}).click();
  await page.getByRole('button',{name:'保存资料',exact:true}).click();await expect(page).toHaveURL(/&id=/);
  assert.equal((await f.db.catalogItem.findFirstOrThrow({where:{orgId:f.org.orgId,name:name!}})).kind,kind);
  await page.getByRole('button',{name:'返回',exact:true}).click();await expect(nav.getByRole('button',{name:'货品',exact:true})).toHaveAttribute('aria-pressed','true');
 }
 await page.getByRole('button',{name:'原料档案',exact:true}).click();await expect(page.getByRole('button',{name:/^导航原料/})).toBeVisible();
 await page.getByRole('button',{name:'返回',exact:true}).click();
 await page.getByRole('button',{name:'商品档案',exact:true}).click();await expect(page.getByRole('button',{name:/^导航商品/})).toBeVisible();
});

test('workspace navigation follows server roles, independent grants, revocation and disabled-store permissions', {timeout:120000}, async t => {
 const f=await reportUi(t,reportsFixture,evidence);
 for(const role of ['MANAGER','STAFF','SHAREHOLDER'] as const){
  const user=await f.member(role);let page=await f.pageFor(user);await f.go(page,'store-home');let nav=page.locator('.workspace-tabs');
  await expect(nav.getByRole('button',{name:'管理',exact:true})).toHaveCount(0);
  await expect(nav.getByRole('button',{name:'我的',exact:true})).toBeVisible();
  await expect(page.getByRole('button',{name:'待审核单据',exact:true})).toHaveCount(role==='MANAGER'?1:0);
  await expect(page.getByRole('button',{name:'采购登记',exact:true})).toHaveCount(role==='SHAREHOLDER'?0:1);
  await nav.getByRole('button',{name:'货品',exact:true}).click();
  for(const name of ['添加原料','添加商品','原料档案','商品档案','计量单位','登记期初库存'])await expect(page.getByRole('button',{name,exact:true})).toHaveCount(0);
  await expect(page.getByRole('button',{name:'库存查询',exact:true})).toBeVisible();
  await nav.getByRole('button',{name:role==='SHAREHOLDER'?'账目':'记账',exact:true}).click();
  for(const name of ['收付款与超市结算','供应商账目','收付款账户','结账核对','工资登记'])await expect(page.getByRole('button',{name,exact:true})).toHaveCount(0);
  await nav.getByRole('button',{name:'报表',exact:true}).click();await expect(page.getByRole('button',{name:'导出账目',exact:true})).toHaveCount(0);
  await nav.getByRole('button',{name:'我的',exact:true}).click();
  for(const name of ['成员管理','成员权限','门店管理','扣点规则','审核设置','基础资料'])await expect(page.getByRole('button',{name,exact:true})).toHaveCount(0);
  await page.screenshot({path:evidence+'/navigation-'+role.toLowerCase()+'.png',animations:'disabled'});
  if(role==='MANAGER'){
   const path='/orgs/'+f.org.orgId+'/members/'+user.memberId;
   const changes={memberName:'测试店长',role:'MANAGER',status:'ACTIVE',version:1,grants:[{storeId:f.org.storeId,canViewPayrollDetails:true,canExport:true}]};
   assert.equal((await f.request(path,changes,f.token,'PATCH')).status,200);
   await page.reload();await nav.getByRole('button',{name:'报表',exact:true}).click();await expect(page.getByRole('button',{name:'导出账目',exact:true})).toBeVisible();
   await nav.getByRole('button',{name:'记账',exact:true}).click();await expect(page.getByRole('button',{name:'工资登记',exact:true})).toBeVisible();
   assert.equal((await f.request(path,{...changes,version:2,role:'SHAREHOLDER',grants:[{storeId:f.org.storeId,canViewPayrollDetails:false,canExport:false}]},f.token,'PATCH')).status,200);
   await page.reload();await expect(nav.getByRole('button',{name:'账目',exact:true})).toBeVisible();await expect(page.getByRole('button',{name:'采购登记',exact:true})).toHaveCount(0);await expect(page.getByRole('button',{name:'待审核单据',exact:true})).toHaveCount(0);
   await nav.getByRole('button',{name:'报表',exact:true}).click();await expect(page.getByRole('button',{name:'导出账目',exact:true})).toHaveCount(0);
  }
  await f.go(page,'catalog-edit',{kind:'MATERIAL'});await expect(page.getByText('当前没有管理权限，请联系负责人',{exact:true})).toBeVisible();await expect(page.getByRole('button',{name:'保存资料',exact:true})).toHaveCount(0);
  const denied=await f.request(f.catalog+'/items',{requestId:crypto.randomUUID(),kind:'MATERIAL',name:'越权货品',baseUnitId:f.unit.id,referencePrice:null,units:[{unitId:f.unit.id,factor:'1'}]},user.tokens.accessToken);assert.equal(denied.status,403);
  await page.context().close();
 }
 const result=await f.request('/orgs/'+f.org.orgId+'/stores/'+f.org.storeId,{name:'已停用测试店',location:'',managerName:'',businessDayStart:'00:00',status:'DISABLED',version:1},f.token,'PATCH');assert.equal(result.status,200);
 await f.go(f.page,'store-home');await expect(f.page.getByText('门店已停用，仅可查看历史记录。',{exact:true})).toBeVisible();await f.page.getByRole('button',{name:'货品',exact:true}).click();
 for(const name of ['添加原料','添加商品','登记期初库存','计量单位'])await expect(f.page.getByRole('button',{name,exact:true})).toHaveCount(0);
 await expect(f.page.getByRole('button',{name:'原料档案',exact:true})).toBeVisible();
 await f.page.screenshot({path:evidence+'/navigation-disabled.png',animations:'disabled'});
});
