import WarmContext from '../../components/warm/context';
import {roleLabels} from '../../features/stores/shared';
import WarmIcon from '../../components/warm/icon';
import Details from '../../components/details';
import { useRef, useState } from 'react';
import { FileText, ChevronRight, Plus } from 'lucide-react';
import { Text, View } from '../../platform/elements';
import { useRouter } from '../../platform/browser';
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
  return <Page title='单据记录' loading={page.loading} error={page.error} reload={page.reload} headerAction={scope&&scope.store.actions.includes('record')&&<Button className='warm-header-button' onClick={()=>setShowCreate(!showCreate)}>{showCreate?'收起新增入口':'新增记录'}</Button>}>{state&&scope&&<>
    <WarmContext name={scope.store.name} detail={roleLabels[scope.role]} action='切换门店' onClick={()=>businessNavigate('stores',scope.orgId)}/>
    {showCreate&&scope.store.actions.includes('record')&&<View className='ledger-section'><Text className='auth-page__heading'>单据类型</Text>{(['PURCHASE','CONSUMPTION','PURCHASE_RETURN',...(scope.role==='OWNER'?['STOCK_OPENING' as const]:[])] as DocumentType[]).map(type=><Button key={type} className='access-page__card' disabled={operation.busy} onClick={()=>void create(type)}><Text className='auth-page__heading'>{recordLabel(type)}</Text></Button>)}</View>}
    <View className='ledger-row warm-chips'>{[{id:'',name:'全部记录'},{id:'DRAFT',name:'草稿'},{id:'SUBMITTED',name:'待审核'},{id:'POSTED',name:'已入账'}].map(tab=><Button key={tab.id} className={`access-page__choice${(filterStatus??'')===tab.id?' access-page__card--selected':''}`} disabled={operation.busy} onClick={()=>businessNavigate('documents',scope.orgId,undefined,tab.id?{status:tab.id}:{})}>{tab.name}</Button>)}</View>
    {!state.data.value.items.length&&<Feedback kind='empty' title='这里还没有记录' detail={scope.store.actions.includes('record')?'选择“新增记录”开始填写。':'仅能查看已入账记录，尚未入账的内容不会显示。'}/>}
    <div className='warm-list'>{state.data.value.items.map(row=><Button className='web-list-row' key={row.id} onClick={()=>businessNavigate(['EXPENSE','PAYROLL'].includes(row.type)?'expense-edit':['SALE','SALE_REFUND'].includes(row.type)?'sales-edit':'document-edit',scope.orgId,row.id)}><span className='web-list-row__icon'><WarmIcon name={row.type==='PAYROLL'?'people':row.type==='CONSUMPTION'||row.type==='PURCHASE_RETURN'?'swap':'doc'}/></span><span className='web-list-row__body'><span className='web-list-row__name'>{row.data.expense?.snapshot.categoryName||row.data.expense?.snapshot.employeeName||recordLabel(row.type)} <span className='web-badge'>{({DRAFT:'草稿',RETURNED:'待修改',SUBMITTED:'待审核',CANCELLED:'已取消',POSTED:'已入账'})[row.status]}</span></span><span className='web-list-row__meta'>{recordLabel(row.type)} · {row.businessDate??'日期待填'}{row.data.supplierName?' · '+row.data.supplierName:''}</span>{row.returnReason&&row.status==='RETURNED'&&<span className='ui-field__error'>退回原因：{row.returnReason}</span>}</span><span className='web-list-row__value'>{row.status==='POSTED'||row.status==='SUBMITTED'&&['PURCHASE','STOCK_OPENING'].includes(row.type)?'¥'+row.total:'待核算'}</span><ChevronRight className='ui-card__chevron' aria-hidden='true'/></Button>)}</div>
    <Details title='更多操作'><View className='ledger-row'><Button className='auth-page__link' onClick={()=>businessNavigate('inventory',scope.orgId)}>库存查询</Button><Button className='auth-page__link' onClick={()=>businessNavigate('payables',scope.orgId)}>供应商往来</Button></View>
    {scope.store.actions.includes('configure')&&<Button className='auth-page__link' onClick={()=>businessNavigate('workflow-settings',scope.orgId)}>复核设置</Button>}</Details>
    {state.data.value.nextCursor&&<Button className='auth-page__link' disabled={operation.busy} onClick={()=>void more()}>更多记录</Button>}
  </>}</Page>;
}
