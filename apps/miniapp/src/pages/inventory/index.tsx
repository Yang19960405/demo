import { Text } from '../../platform/elements';
import { Plus } from 'lucide-react';
import { catalogNavigate } from '../../features/catalog/shared';
import { useRouter } from '../../platform/browser';
import { documentTypeLabel } from '../../features/ledger/terminology';
import type { PageResult, StockMovementRecord, StockRecord } from '@store-ledger/contracts';
import { inventoryApi } from '../../services/documents';
import { businessNavigate, unitLabel, Button, Feedback, Page, useOperation, useStorePage } from '../../features/ledger/shared';
type Data={stocks:PageResult<StockRecord>;movements:PageResult<StockMovementRecord>|null};
export default function InventoryPage(){
  const {orgId,item}=useRouter().params;
  const page=useStorePage<Data>(orgId,async s=>({stocks:await inventoryApi.stocks(s.orgId,s.store.id),movements:item?await inventoryApi.movements(s.orgId,s.store.id,item):null}));
  const state=page.state,scope=state?.data.scope,operation=useOperation(page.report,page.revision,page.clearError);
  async function more(){if(!scope||!state)return;const data=state.data.value;
    if(item&&data.movements?.nextCursor){const result=await operation.run(()=>inventoryApi.movements(scope.orgId,scope.store.id,item,data.movements!.nextCursor!));if(result)page.updateData({...state.data,value:{...data,movements:{items:[...data.movements!.items,...result.items],nextCursor:result.nextCursor}}});}
    else if(!item&&data.stocks.nextCursor){const result=await operation.run(()=>inventoryApi.stocks(scope.orgId,scope.store.id,data.stocks.nextCursor!));if(result)page.updateData({...state.data,value:{...data,stocks:{items:[...data.stocks.items,...result.items],nextCursor:result.nextCursor}}});}}
  return <Page title={item?'库存变动记录':'库存查询'} loading={page.loading} error={page.error} reload={page.reload}>{scope&&state&&<>
    <div className='web-list-header'><h2>{scope.store.name}</h2>{scope.role==='OWNER'&&scope.store.actions.includes('configure')&&<Button className='web-add-button' onClick={()=>catalogNavigate('catalog-edit',scope.orgId,'MATERIAL')}><Plus size={16} aria-hidden='true'/>新增原料</Button>}</div><Text className='auth-page__hint'>已入账库存</Text>
    {item?state.data.value.movements?.items.map(m=><Button className='access-page__card' key={m.id} onClick={()=>businessNavigate('document-edit',scope.orgId,m.documentId)}><Text className='auth-page__heading'>{documentTypeLabel(m.type)} · {m.businessDate}</Text><Text>数量变动：{m.quantityDelta} {unitLabel(m.baseUnitName)}</Text><Text>库存价值变动：¥{m.valueDelta}</Text>{m.returnVariance!=='0.00'&&<Text>退货成本差额：¥{m.returnVariance}</Text>}</Button>):state.data.value.stocks.items.map(s=><Button className='access-page__card' key={s.itemId} onClick={()=>businessNavigate('inventory',scope.orgId,undefined,{item:s.itemId})}><Text className='auth-page__heading'>{s.name}</Text><Text className='ledger-amount'>{s.quantity} {unitLabel(s.baseUnitName)}</Text><Text>库存价值 ¥{s.value}</Text><Text className='auth-page__hint'>平均成本 {s.averageCost===null?'—':'¥'+s.averageCost+'/'+unitLabel(s.baseUnitName)}</Text></Button>)}
    {!(item?state.data.value.movements?.items.length:state.data.value.stocks.items.length)&&<Feedback kind='empty' title='还没有库存记录' detail='先核对已有原料，再记录期初或实际收货。'/>}
    {(item?state.data.value.movements?.nextCursor:state.data.value.stocks.nextCursor)&&<Button className='auth-page__link' disabled={operation.busy} onClick={()=>void more()}>更多记录</Button>}
    <Button className='auth-page__link' onClick={()=>businessNavigate('store-home',scope.orgId)}>返回门店</Button>
  </>}</Page>;
}
