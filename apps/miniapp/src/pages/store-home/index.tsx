import { Home, BookOpen, Package, BarChart3, Settings, ArrowDownLeft, Receipt, ShoppingBasket, ArrowUpRight, Users, ChevronRight } from 'lucide-react';
import Overview from './overview';
import { useEffect, useRef, useState } from 'react';
import { Text, View } from '../../platform/elements';
import Browser, { useRouter } from '../../platform/browser';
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
  }, { keepContentOnRefresh: true });
  const state = page.state, [selection,setSelection] = useState<{ scope: string; section: Section } | null>(null), keys=useRef<Record<string,string>>({});
  const scopeKey=state ? [state.data.userId,state.data.orgId,state.data.store.id,state.data.role,state.data.store.actions.join(','),state.org?.canManage].join(':') : '';
  const sectionKey='ledger:web-section:'+scopeKey;
  const savedSection=scopeKey?sessionStorage.getItem(sectionKey):null;
  const section:Section=selection?.scope===scopeKey ? selection.section : savedSection&&['home','ledger','goods','reports','manage'].includes(savedSection)?savedSection as Section:'home';
  const [visitedHome, setVisitedHome] = useState('');
  const actions=state?.data.store.actions ?? [];
  const canRecord=actions.includes('record'),canReview=actions.includes('review'),canManage=Boolean(state?.org?.canManage),canConfigure=canManage&&actions.includes('configure');
  const sections: { id: Section; label: string; icon?: string }[]=[{id:'home',label:'首页'},{id:'ledger',label:canRecord?'记账':'账目'},{id:'goods',label:'货品'},{id:'reports',label:'报表'},{id:'manage',label:canManage?'管理':'我的',icon:canManage?'manage':'account'}];
  function select(next: Section){if(next===section)return;if(section==='home')setVisitedHome(scopeKey);sessionStorage.setItem(sectionKey,next);setSelection({scope:scopeKey,section:next});}
  useEffect(()=>{if(scopeKey)Browser.nextTick(()=>{void Browser.pageScrollTo({scrollTop:0,duration:0}).catch(()=>{});});},[scopeKey,section]);
  const operation=useOperation(page.report,page.revision,page.clearError);
  async function create(type:DocumentType){if(!state)return;const s=state.data,key=s.userId+s.store.id+type;const requestId=keys.current[key]??operationId();keys.current[key]=requestId;const row=await operation.run(async()=>{if(type==='SALE'){const c=await salesApi.context(s.orgId,s.store.id,new Date(Date.now()+28800000).toISOString().slice(0,10));if(c.channels.length===1&&c.sources.length===1&&c.sources[0]!.mode==='SUMMARY')return documentApi.get(s.orgId,s.store.id,c.sources[0]!.documentId);}return documentApi.create(s.orgId,s.store.id,{type,requestId});});if(row){delete keys.current[key];businessNavigate(['EXPENSE','PAYROLL'].includes(type)?'expense-edit':type==='SALE'?'sales-edit':'document-edit',s.orgId,row.id);}}
  const navIcons = { home: Home, ledger: BookOpen, goods: Package, reports: BarChart3, manage: Settings };
  const registration = (extended = false) => <View className='workspace-actions'>
    {([{type:'SALE',label:'营业额登记',Icon:ArrowDownLeft,tone:'sales'},{type:'EXPENSE',label:'费用登记',Icon:Receipt,tone:'expense'},{type:'PURCHASE',label:'采购登记',Icon:ShoppingBasket,tone:'purchase'},{type:'CONSUMPTION',label:'原料领用',Icon:Package,tone:'usage'}] as const).map(({type,label,Icon,tone})=><Button key={type} className={'workspace-action workspace-action--'+tone} disabled={operation.busy} onClick={()=>void create(type)}><span className='workspace-action__icon'><Icon aria-hidden='true'/></span><span>{label}</span></Button>)}
    {extended&&<Button className='workspace-action' disabled={operation.busy} onClick={()=>void create('PURCHASE_RETURN')}><span className='workspace-action__icon'><ArrowUpRight aria-hidden='true'/></span><span>登记退货</span></Button>}
    {extended&&actions.includes('payrollDetails')&&<Button className='workspace-action' disabled={operation.busy} onClick={()=>void create('PAYROLL')}><span className='workspace-action__icon'><Users aria-hidden='true'/></span><span>工资登记</span></Button>}
  </View>;
  const link = (label: string, path: string) => <Button className='workspace-link' onClick={()=>navigate(path,state!.data.orgId)}><Text>{label}</Text><ChevronRight className='workspace-link__chevron' aria-hidden='true'/></Button>;
  const tabs = state && <nav className='workspace-tabs' aria-label='功能分类'>{sections.map(item=><Button key={item.id} className={'workspace-tabs__item'+(section===item.id?' workspace-tabs__item--selected':'')} accessibleName={item.label} selected={section===item.id} disabled={operation.busy} onClick={()=>select(item.id)}>{(() => { const Icon=navIcons[item.id]; return <Icon aria-hidden='true'/>; })()}<Text>{item.label}</Text></Button>)}</nav>;
  return <Page showBack={false} title={section==='home'?'多店账本':sections.find(item=>item.id===section)!.label} error={page.error} loading={page.loading} refreshing={page.refreshing} footer={tabs} reload={page.reload}>{state && <View className='workspace'>
    <View className='ledger-home-title'><View><Text className='auth-page__hero-title'>{state.data.store.name}</Text><Text className='auth-page__hint'>{roleLabels[state.data.role]}</Text></View><Button className='ledger-quiet-button' onClick={() => navigate('stores',state.data.orgId)}>切换门店</Button></View>
    {state.data.store.status==='DISABLED'&&<Text className='auth-page__hint'>门店已停用，仅可查看历史记录。</Text>}
    <View className='workspace-panel'>
      {(section==='home'||visitedHome===scopeKey)&&<div hidden={section!=='home'} key={scopeKey} className='workspace-home'>
        <Overview scope={state.data}>{canRecord&&<section className='workspace-registration'><h2 className='auth-page__heading'>常用登记</h2>{registration()}</section>}{canReview&&<Button className='workspace-link' onClick={()=>businessNavigate('documents',state.data.orgId,undefined,{status:'SUBMITTED'})}><Text>待审核单据</Text><ChevronRight className='workspace-link__chevron' aria-hidden='true'/></Button>}</Overview>
      </div>}
      {section==='ledger'&&<>
        {canRecord&&registration(true)}
        {canReview&&<Button className='workspace-link' onClick={()=>businessNavigate('documents',state.data.orgId,undefined,{status:'SUBMITTED'})}><Text>待审核单据</Text><ChevronRight className='workspace-link__chevron' aria-hidden='true'/></Button>}
        <View className='workspace-links'>{link('单据记录','documents')}{link('营业额与退款','sales')}{link('费用与工资','expenses')}
          {actions.includes('settle')&&<>{link('收付款与超市结算','finance')}{link('供应商账目','payables')}{link('收付款账户','funds')}</>}
          {actions.includes('close')&&link('结账核对','closing')}
        </View>
      </>}
      {section==='goods'&&<>
        {canManage&&<View className='workspace-goods-list'>
          <View className='workspace-goods-kind'><View><Text className='auth-page__heading'>原料</Text><Text className='auth-page__hint'>采购和领用的食材、耗材</Text></View>{canConfigure&&<Button className='workspace-add' onClick={()=>catalogNavigate('catalog-edit',state.data.orgId,'MATERIAL')}>添加原料</Button>}</View>
          <Button className='workspace-link' onClick={()=>catalogNavigate('catalog-list',state.data.orgId,'MATERIAL')}><Text>原料档案</Text><ChevronRight className='workspace-link__chevron' aria-hidden='true'/></Button>
          <View className='workspace-goods-kind'><View><Text className='auth-page__heading'>商品</Text><Text className='auth-page__hint'>对外售卖的熟食等货品</Text></View>{canConfigure&&<Button className='workspace-add' onClick={()=>catalogNavigate('catalog-edit',state.data.orgId,'PRODUCT')}>添加商品</Button>}</View>
          <Button className='workspace-link' onClick={()=>catalogNavigate('catalog-list',state.data.orgId,'PRODUCT')}><Text>商品档案</Text><ChevronRight className='workspace-link__chevron' aria-hidden='true'/></Button>
        </View>}
        <View className='workspace-links'>{link('库存查询','inventory')}
          {canConfigure&&<Button className='workspace-link' onClick={()=>catalogNavigate('catalog-list',state.data.orgId,'units')}><Text>计量单位</Text><ChevronRight className='workspace-link__chevron' aria-hidden='true'/></Button>}
          {canRecord&&state.data.role==='OWNER'&&<Button className='workspace-link' disabled={operation.busy} onClick={()=>void create('STOCK_OPENING')}><Text>登记期初库存</Text><ChevronRight className='workspace-link__chevron' aria-hidden='true'/></Button>}
        </View>
      </>}
      {section==='reports'&&<>
        <View className='workspace-links'>{link('经营概览','reports')}{link('营业额与退款','sales')}{link('费用与工资','expenses')}{link('库存查询','inventory')}
          {actions.includes('export')&&link('导出账目','exports')}
        </View>
      </>}
      {section==='manage'&&<>
        {canManage&&<View className='workspace-links'>
          {canConfigure&&<>{link('售卖渠道与扣点','fee-rules')}<Button className='workspace-link' onClick={()=>catalogNavigate('catalog-list',state.data.orgId,'suppliers')}><Text>供应商资料</Text><ChevronRight className='workspace-link__chevron' aria-hidden='true'/></Button></>}
          {link('管理门店资料','store-manage')}{link('成员与邀请','members')}
          {canConfigure&&<>{link('员工资料','employees')}{link('基础资料与扣费','catalog')}{link('复核设置','workflow-settings')}</>}
        </View>}
        <View className='workspace-links'>{link('操作记录','activity')}<Button className='workspace-link' onClick={()=>navigate('account')}><Text>我的账号</Text><ChevronRight className='workspace-link__chevron' aria-hidden='true'/></Button></View>
      </>}
    </View>
  </View>}{!state&&!page.loading&&<Button className='auth-page__action' onClick={()=>navigate('stores')}>重新选店</Button>}</Page>;
}
