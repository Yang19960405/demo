import { useRef, useState } from 'react';
import { Text, View } from '@tarojs/components';
import { useRouter } from '@tarojs/taro';
import type { DocumentType, StoreAccess } from '@store-ledger/contracts';
import { accessApi, operationId, workspace } from '../../services/access';
import { salesApi } from '../../services/sales';
import { documentApi } from '../../services/documents';
import { ApiError } from '../../services/api';
import { Button, navigate, Page, useAccessPage, useOperation } from '../../features/stores/shared';
import { businessNavigate } from '../../features/ledger/shared';
export default function StoreHomePage() {
  const { orgId } = useRouter().params;
  const page = useAccessPage<StoreAccess>(orgId, false, async (context, org) => {
    const selected = workspace.selection(context.user.id);
    if (!selected || !org || selected.orgId !== org.orgId) throw new ApiError('ACCESS_DENIED', '请重新选择门店');
    return accessApi.storeContext(selected.orgId, selected.storeId);
  });
  const state = page.state, [more,setMore] = useState(false), keys=useRef<Record<string,string>>({});
  const operation=useOperation(page.report,page.revision,page.clearError);
  async function create(type:DocumentType){if(!state)return;const s=state.data,key=s.userId+s.store.id+type;const requestId=keys.current[key]??operationId();keys.current[key]=requestId;const row=await operation.run(async()=>{if(type==='SALE'){const c=await salesApi.context(s.orgId,s.store.id,new Date(Date.now()+28800000).toISOString().slice(0,10));if(c.channels.length===1&&c.sources.length===1&&c.sources[0]!.mode==='SUMMARY')return documentApi.get(s.orgId,s.store.id,c.sources[0]!.documentId);}return documentApi.create(s.orgId,s.store.id,{type,requestId});});if(row){delete keys.current[key];businessNavigate(['EXPENSE','PAYROLL'].includes(type)?'expense-edit':type==='SALE'?'sales-edit':'document-edit',s.orgId,row.id);}}
  return <Page title='我的门店' error={page.error} loading={page.loading} reload={page.reload}>{state && <>
    <View className='ledger-home-title'><View><Text className='auth-page__hero-title'>{state.data.store.name}</Text><Text className='auth-page__hint'>{state.org?.organizationName}</Text></View><Button className='ledger-quiet-button' onClick={() => navigate('stores',state.data.orgId)}>换家店</Button></View>
    {state.data.store.status==='DISABLED'&&<Text className='auth-page__hint'>这家店已停用，可以查看以前的记录。</Text>}
    <Button className='access-page__card' onClick={()=>navigate('reports',state.data.orgId)}><Text className='auth-page__heading'>各家店赚了多少？</Text><Text className='auth-page__hint'>营业额、成本、利润和明细放在一起看</Text></Button>
    <Text className='auth-page__heading'>{state.data.store.actions.includes('record')?'今天要记什么？':'想看什么？'}</Text>
    {state.data.store.actions.includes('record')&&<View className='ledger-home-tasks'>
      <Button className='ledger-task ledger-task--sales' disabled={operation.busy} onClick={()=>void create('SALE')}><Text className='ledger-task__title'>记营业额</Text><Text>今天卖了多少，系统帮你算扣费</Text></Button>
      <Button className='ledger-task ledger-task--expense' disabled={operation.busy} onClick={()=>void create('EXPENSE')}><Text className='ledger-task__title'>记花销</Text><Text>水电、宿舍和其他费用</Text></Button>
      <Button className='ledger-task ledger-task--purchase' disabled={operation.busy} onClick={()=>void create('PURCHASE')}><Text className='ledger-task__title'>记进货</Text><Text>买了什么，花了多少钱</Text></Button>
      <Button className='ledger-task ledger-task--usage' disabled={operation.busy} onClick={()=>void create('CONSUMPTION')}><Text className='ledger-task__title'>记用量</Text><Text>今天用了多少原料</Text></Button>
    </View>}
    {state.data.store.actions.includes('review')&&<Button className='access-page__card' onClick={()=>businessNavigate('documents',state.data.orgId,undefined,{status:'SUBMITTED'})}><Text className='auth-page__heading'>等我确认的记录</Text><Text className='auth-page__hint'>店员填好了，在这里看一眼</Text></Button>}
    <Button className='access-page__card' onClick={()=>navigate('closing',state.data.orgId)}><Text className='auth-page__heading'>今天的账齐了吗？</Text><Text className='auth-page__hint'>结账前看缺哪项，查结账与更正记录</Text></Button>
    <Button className='access-page__card' onClick={()=>navigate('finance',state.data.orgId)}><Text className='auth-page__heading'>收付款与超市结算</Text><Text className='auth-page__hint'>还没到账多少，钱实际收付了多少</Text></Button>
    <Button className='access-page__card' onClick={()=>navigate('expenses',state.data.orgId)}>看费用与工资</Button>
    <Button className='access-page__card' onClick={()=>navigate('sales',state.data.orgId)}>看营业额与退款</Button>
    <View className='ledger-home-links'><Button className='access-page__card' onClick={()=>navigate('documents',state.data.orgId)}>看记录</Button><Button className='access-page__card' onClick={()=>navigate('inventory',state.data.orgId)}>看库存</Button></View>
    <Button className='access-page__card' onClick={()=>navigate('payables',state.data.orgId)}><Text className='auth-page__heading'>供货商账目</Text><Text className='auth-page__hint'>还欠多少钱，已经付了多少</Text></Button>
    <Button className='access-page__card' onClick={()=>navigate('activity',state.data.orgId)}>谁记过、谁确认过</Button>
    <Button className='auth-page__link' onClick={()=>setMore(!more)}>{more?'收起其他功能':'其他功能与设置'}</Button>
    {more&&<View className='ledger-section'>
      {state.data.store.actions.includes('record')&&<Button className='access-page__card' disabled={operation.busy} onClick={()=>void create('PURCHASE_RETURN')}>登记退货</Button>}
      {state.data.role==='OWNER'&&state.data.store.actions.includes('record')&&<Button className='access-page__card' disabled={operation.busy} onClick={()=>void create('STOCK_OPENING')}>登记原有库存</Button>}
      {state.org?.canManage&&<><Button className='access-page__card' onClick={()=>navigate('store-manage',state.data.orgId)}>管理门店资料</Button><Button className='access-page__card' onClick={()=>navigate('members',state.data.orgId)}>成员与邀请</Button><Button className='access-page__card' onClick={()=>navigate('catalog',state.data.orgId)}>基础资料与扣费</Button><Button className='access-page__card' onClick={()=>navigate('workflow-settings',state.data.orgId)}>谁来确认记录</Button></>}
      <Text className='auth-page__hint'>个人工资明细：{state.data.store.actions.includes('payrollDetails')?'已授权':'未授权'} · 导出账目：{state.data.store.actions.includes('export')?'已授权':'未授权'}</Text>
      <Button className='auth-page__link' onClick={()=>navigate('account')}>我的账号</Button>
    </View>}
  </>}{!state&&!page.loading&&<Button className='auth-page__action' onClick={()=>navigate('stores')}>重新选店</Button>}</Page>;
}
