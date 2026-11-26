import { useRef, useState } from 'react';
import { Text, View } from '@tarojs/components';
import { useRouter } from '@tarojs/taro';
import { documentTypeSchema } from '@store-ledger/contracts';
import type { DocumentRecord, DocumentStatus, DocumentType, PageResult } from '@store-ledger/contracts';
import { documentApi } from '../../services/documents';
import { operationId } from '../../services/access';
import { businessNavigate, recordLabel, Button, Feedback, Page, useOperation, useStorePage } from '../../features/ledger/shared';
export default function DocumentsPage(){
  const {orgId,status,type}=useRouter().params;
  const filterStatus=(['DRAFT','SUBMITTED','RETURNED','POSTED'] as string[]).includes(status??'')?status as DocumentStatus:undefined;
  const filterType=documentTypeSchema.safeParse(type);
  const page=useStorePage<PageResult<DocumentRecord>>(orgId,s=>documentApi.list(s.orgId,s.store.id,{...(filterStatus?{status:filterStatus}:{}),...(filterType.success?{type:filterType.data}:{})}));
  const state=page.state, operation=useOperation(page.report,page.revision,page.clearError),keys=useRef<Record<string,string>>({});
  async function create(type:DocumentType){if(!state)return;const scope=state.data.scope,key=scope.userId+scope.store.id+type;const requestId=keys.current[key]??operationId();keys.current[key]=requestId;
    const row=await operation.run(()=>documentApi.create(scope.orgId,scope.store.id,{type,requestId}));if(row){delete keys.current[key];businessNavigate(['EXPENSE','PAYROLL'].includes(row.type)?'expense-edit':['SALE','SALE_REFUND'].includes(row.type)?'sales-edit':'document-edit',scope.orgId,row.id);}}
  async function more(){if(!state?.data.value.nextCursor)return;const scope=state.data.scope;const result=await operation.run(()=>documentApi.list(scope.orgId,scope.store.id,{...(filterStatus?{status:filterStatus}:{}),...(filterType.success?{type:filterType.data}:{}),cursor:state.data.value.nextCursor!}));if(result)page.updateData({...state.data,value:{items:[...state.data.value.items,...result.items],nextCursor:result.nextCursor}});}
  const [showCreate,setShowCreate]=useState(false);
  const scope=state?.data.scope;
  return <Page title='看记录' loading={page.loading} error={page.error} reload={page.reload}>{state&&scope&&<>
    <Text className='auth-page__heading'>{scope.store.name}</Text>
    {scope.store.actions.includes('record')&&<Button className='access-page__card' onClick={()=>setShowCreate(!showCreate)}>{showCreate?'收起新增入口':'新增一笔记录'}</Button>}
    {showCreate&&scope.store.actions.includes('record')&&<View className='ledger-section'><Text className='auth-page__heading'>要记哪一笔？</Text>{(['PURCHASE','CONSUMPTION','PURCHASE_RETURN',...(scope.role==='OWNER'?['STOCK_OPENING' as const]:[])] as DocumentType[]).map(type=><Button key={type} className='access-page__card' disabled={operation.busy} onClick={()=>void create(type)}><Text className='auth-page__heading'>{recordLabel(type)}</Text><Text className='auth-page__hint'>{type==='PURCHASE'?'只填写实际收到的货，付款另行记录':type==='CONSUMPTION'?'填写今天实际用掉的原料数量':type==='PURCHASE_RETURN'?'选择原采购，再填实际退回数量':'第一次记账前，填写已有原料和成本'}</Text></Button>)}</View>}
    <View className='ledger-row'><Button className='auth-page__link' onClick={()=>businessNavigate('inventory',scope.orgId)}>看库存</Button><Button className='auth-page__link' onClick={()=>businessNavigate('payables',scope.orgId)}>供应商往来</Button></View>
    {scope.store.actions.includes('configure')&&<Button className='auth-page__link' onClick={()=>businessNavigate('workflow-settings',scope.orgId)}>复核设置</Button>}
    <View className='ledger-row'>{[{id:'',name:'全部记录'},{id:'DRAFT',name:'没填完的'},{id:'SUBMITTED',name:'等确认的'},{id:'POSTED',name:'已记好的'}].map(tab=><Button key={tab.id} className={`access-page__choice${(filterStatus??'')===tab.id?' access-page__card--selected':''}`} disabled={operation.busy} onClick={()=>businessNavigate('documents',scope.orgId,undefined,tab.id?{status:tab.id}:{})}>{tab.name}</Button>)}</View>
    {!state.data.value.items.length&&<Feedback kind='empty' title='这里还没有记录' detail={scope.store.actions.includes('record')?'点“新增一笔记录”开始填写。':'仅能查看已入账记录，尚未入账的内容不会显示。'}/>}
    {state.data.value.items.map(row=><Button className='access-page__card' key={row.id} onClick={()=>businessNavigate(['EXPENSE','PAYROLL'].includes(row.type)?'expense-edit':['SALE','SALE_REFUND'].includes(row.type)?'sales-edit':'document-edit',scope.orgId,row.id)}><Text className='auth-page__heading'>{recordLabel(row.type)} · {({DRAFT:'没填完',RETURNED:'需要修改',SUBMITTED:'等负责人确认',CANCELLED:'已取消',POSTED:'已记好'})[row.status]}</Text><Text>{row.businessDate??'日期待填'}{row.data.supplierName?' · '+row.data.supplierName:''}</Text><Text>{row.status==='POSTED'||row.status==='SUBMITTED'&&['PURCHASE','STOCK_OPENING'].includes(row.type)?'金额 ¥'+row.total:'金额待核算'} · {row.data.expense?'费用记录':row.data.sales?row.data.sales.mode==='SUMMARY'?'日汇总':row.data.sales.lines.length+'项商品':row.data.lines.length+'项原料'}</Text>{row.returnReason&&row.status==='RETURNED'&&<Text>退回原因：{row.returnReason}</Text>}</Button>)}
    {state.data.value.nextCursor&&<Button className='auth-page__link' disabled={operation.busy} onClick={()=>void more()}>更多记录</Button>}
  </>}</Page>;
}
