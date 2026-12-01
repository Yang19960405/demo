import { useEffect, useRef, useState } from 'react';
import { Text, View } from '@tarojs/components';
import Taro, { useRouter } from '@tarojs/taro';
import type { DocumentType, StoreAccess } from '@store-ledger/contracts';
import { accessApi, operationId, workspace } from '../../services/access';
import { salesApi } from '../../services/sales';
import { documentApi } from '../../services/documents';
import { ApiError } from '../../services/api';
import { Button, navigate, Page, roleLabels, useAccessPage, useOperation } from '../../features/stores/shared';
import { businessNavigate } from '../../features/ledger/shared';
import { catalogNavigate } from '../../features/catalog/shared';
import './navigation.scss';
type Section = 'home' | 'ledger' | 'goods' | 'reports' | 'manage';
export default function StoreHomePage() {
  const { orgId } = useRouter().params;
  const page = useAccessPage<StoreAccess>(orgId, false, async (context, org) => {
    const selected = workspace.selection(context.user.id);
    if (!selected || !org || selected.orgId !== org.orgId) throw new ApiError('ACCESS_DENIED', '请重新选择门店');
    return accessApi.storeContext(selected.orgId, selected.storeId);
  });
  const state = page.state, [selection,setSelection] = useState<{ scope: string; section: Section } | null>(null), keys=useRef<Record<string,string>>({});
  const scopeKey=state ? [state.data.userId,state.data.orgId,state.data.store.id,state.data.role,state.data.store.actions.join(','),state.org?.canManage].join(':') : '';
  const section=selection?.scope===scopeKey ? selection.section : 'home';
  const actions=state?.data.store.actions ?? [];
  const canRecord=actions.includes('record'),canReview=actions.includes('review'),canManage=Boolean(state?.org?.canManage),canConfigure=canManage&&actions.includes('configure');
  const sections: { id: Section; label: string; icon?: string }[]=[{id:'home',label:'首页'},{id:'ledger',label:canRecord?'记账':'账目'},{id:'goods',label:'货品'},{id:'reports',label:'报表'},{id:'manage',label:canManage?'管理':'我的',icon:canManage?'manage':'account'}];
  function select(next: Section){setSelection({scope:scopeKey,section:next});}
  useEffect(()=>{if(scopeKey)Taro.nextTick(()=>{void Taro.pageScrollTo({scrollTop:0,duration:0}).catch(()=>{});});},[scopeKey,section]);
  const operation=useOperation(page.report,page.revision,page.clearError);
  async function create(type:DocumentType){if(!state)return;const s=state.data,key=s.userId+s.store.id+type;const requestId=keys.current[key]??operationId();keys.current[key]=requestId;const row=await operation.run(async()=>{if(type==='SALE'){const c=await salesApi.context(s.orgId,s.store.id,new Date(Date.now()+28800000).toISOString().slice(0,10));if(c.channels.length===1&&c.sources.length===1&&c.sources[0]!.mode==='SUMMARY')return documentApi.get(s.orgId,s.store.id,c.sources[0]!.documentId);}return documentApi.create(s.orgId,s.store.id,{type,requestId});});if(row){delete keys.current[key];businessNavigate(['EXPENSE','PAYROLL'].includes(type)?'expense-edit':type==='SALE'?'sales-edit':'document-edit',s.orgId,row.id);}}
  const registration = (extended = false) => <View className='ledger-home-tasks'>
    <Button className='ledger-task ledger-task--sales' disabled={operation.busy} onClick={()=>void create('SALE')}><Text className='ledger-task__title'>营业额登记</Text></Button>
    <Button className='ledger-task ledger-task--expense' disabled={operation.busy} onClick={()=>void create('EXPENSE')}><Text className='ledger-task__title'>费用登记</Text></Button>
    <Button className='ledger-task ledger-task--purchase' disabled={operation.busy} onClick={()=>void create('PURCHASE')}><Text className='ledger-task__title'>采购登记</Text></Button>
    <Button className='ledger-task ledger-task--usage' disabled={operation.busy} onClick={()=>void create('CONSUMPTION')}><Text className='ledger-task__title'>原料领用</Text></Button>
    {extended&&<Button className='ledger-task ledger-task--purchase' disabled={operation.busy} onClick={()=>void create('PURCHASE_RETURN')}><Text className='ledger-task__title'>登记退货</Text></Button>}
    {extended&&actions.includes('payrollDetails')&&<Button className='ledger-task ledger-task--expense' disabled={operation.busy} onClick={()=>void create('PAYROLL')}><Text className='ledger-task__title'>工资登记</Text></Button>}
  </View>;
  const link = (label: string, path: string) => <Button className='workspace-link' onClick={()=>navigate(path,state!.data.orgId)}><Text>{label}</Text><View className='workspace-link__arrow' aria-hidden='true'/></Button>;
  return <Page title='门店工作台' error={page.error} loading={page.loading} reload={page.reload}>{state && <View className='workspace'>
    <View className='ledger-home-title'><View><Text className='auth-page__hero-title'>{state.data.store.name}</Text><Text className='auth-page__hint'>{roleLabels[state.data.role]}</Text></View><Button className='ledger-quiet-button' onClick={() => navigate('stores',state.data.orgId)}>切换门店</Button></View>
    {state.data.store.status==='DISABLED'&&<Text className='auth-page__hint'>门店已停用，仅可查看历史记录。</Text>}
    <View className='workspace-panel'>
      {section==='home'&&<>
        <Button className='workspace-overview' onClick={()=>navigate('reports',state.data.orgId)}><Text className='auth-page__heading'>经营概览</Text><Text className='auth-page__hint'>营业额 · 成本 · 利润</Text><View className='workspace-link__arrow' aria-hidden='true'/></Button>
        {canRecord&&<><Text className='auth-page__heading'>常用登记</Text>{registration()}</>}
        {canReview&&<Button className='workspace-link' onClick={()=>businessNavigate('documents',state.data.orgId,undefined,{status:'SUBMITTED'})}><Text>待审核单据</Text><View className='workspace-link__arrow' aria-hidden='true'/></Button>}
        {canConfigure?<Button className='workspace-goods' onClick={()=>select('goods')}><Text className='auth-page__heading'>货品与库存</Text><Text className='auth-page__hint'>添加原料 · 添加商品 · 查询库存</Text><View className='workspace-link__arrow' aria-hidden='true'/></Button>:<View className='workspace-links'>{link('单据记录','documents')}{link('库存查询','inventory')}</View>}
      </>}
      {section==='ledger'&&<>
        <Text className='workspace-heading'>{canRecord?'记账':'账目'}</Text>
        {canRecord&&registration(true)}
        {canReview&&<Button className='workspace-link' onClick={()=>businessNavigate('documents',state.data.orgId,undefined,{status:'SUBMITTED'})}><Text>待审核单据</Text><View className='workspace-link__arrow' aria-hidden='true'/></Button>}
        <View className='workspace-links'>{link('单据记录','documents')}{link('营业额与退款','sales')}{link('费用与工资','expenses')}
          {actions.includes('settle')&&<>{link('收付款与超市结算','finance')}{link('供应商账目','payables')}{link('收付款账户','funds')}</>}
          {actions.includes('close')&&link('结账核对','closing')}
        </View>
      </>}
      {section==='goods'&&<>
        <Text className='workspace-heading'>货品</Text>
        {canManage&&<View className='workspace-goods-list'>
          <View className='workspace-goods-kind'><View><Text className='auth-page__heading'>原料</Text><Text className='auth-page__hint'>采购和领用的食材、耗材</Text></View>{canConfigure&&<Button className='workspace-add' onClick={()=>catalogNavigate('catalog-edit',state.data.orgId,'MATERIAL')}>添加原料</Button>}</View>
          <Button className='workspace-link' onClick={()=>catalogNavigate('catalog-list',state.data.orgId,'MATERIAL')}><Text>原料档案</Text><View className='workspace-link__arrow' aria-hidden='true'/></Button>
          <View className='workspace-goods-kind'><View><Text className='auth-page__heading'>商品</Text><Text className='auth-page__hint'>对外售卖的熟食等货品</Text></View>{canConfigure&&<Button className='workspace-add' onClick={()=>catalogNavigate('catalog-edit',state.data.orgId,'PRODUCT')}>添加商品</Button>}</View>
          <Button className='workspace-link' onClick={()=>catalogNavigate('catalog-list',state.data.orgId,'PRODUCT')}><Text>商品档案</Text><View className='workspace-link__arrow' aria-hidden='true'/></Button>
        </View>}
        <View className='workspace-links'>{link('库存查询','inventory')}
          {canConfigure&&<Button className='workspace-link' onClick={()=>catalogNavigate('catalog-list',state.data.orgId,'units')}><Text>计量单位</Text><View className='workspace-link__arrow' aria-hidden='true'/></Button>}
          {canRecord&&state.data.role==='OWNER'&&<Button className='workspace-link' disabled={operation.busy} onClick={()=>void create('STOCK_OPENING')}><Text>登记期初库存</Text><View className='workspace-link__arrow' aria-hidden='true'/></Button>}
        </View>
      </>}
      {section==='reports'&&<>
        <Text className='workspace-heading'>报表</Text>
        <View className='workspace-links'>{link('经营概览','reports')}{link('营业额与退款','sales')}{link('费用与工资','expenses')}{link('库存查询','inventory')}
          {actions.includes('export')&&link('导出账目','exports')}
        </View>
      </>}
      {section==='manage'&&<>
        <Text className='workspace-heading'>{canManage?'管理':'我的'}</Text>
        {canManage&&<View className='workspace-links'>
          {canConfigure&&<>{link('售卖渠道与扣点','fee-rules')}<Button className='workspace-link' onClick={()=>catalogNavigate('catalog-list',state.data.orgId,'suppliers')}><Text>供应商资料</Text><View className='workspace-link__arrow' aria-hidden='true'/></Button></>}
          {link('管理门店资料','store-manage')}{link('成员与邀请','members')}
          {canConfigure&&<>{link('员工资料','employees')}{link('基础资料与扣费','catalog')}{link('复核设置','workflow-settings')}</>}
        </View>}
        <View className='workspace-links'>{link('操作记录','activity')}<Button className='workspace-link' onClick={()=>navigate('account')}><Text>我的账号</Text><View className='workspace-link__arrow' aria-hidden='true'/></Button></View>
      </>}
    </View>
    <View className='workspace-tabs' aria-label='功能分类'>{sections.map(item=><Button key={item.id} className={'workspace-tabs__item'+(section===item.id?' workspace-tabs__item--selected':'')} accessibleName={item.label} selected={section===item.id} disabled={operation.busy} onClick={()=>select(item.id)}><View className={'workspace-tabs__icon workspace-tabs__icon--'+(item.icon??item.id)} aria-hidden='true'/><Text>{item.label}</Text></Button>)}</View>
  </View>}{!state&&!page.loading&&<Button className='auth-page__action' onClick={()=>navigate('stores')}>重新选店</Button>}</Page>;
}
