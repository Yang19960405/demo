import WarmRow from '../../components/warm/row';
import {inventoryApi} from '../../services/documents';
import {unitLabel,compactDecimal} from '../../features/ledger/shared';
import { useState } from 'react';
import { Search } from 'lucide-react';
import { Text } from '../../platform/elements';
import { useRouter } from '../../platform/browser';
import type { CatalogBase, PageResult, StoreAccess, StockRecord } from '@store-ledger/contracts';
import { Page, useAccessPage, useOperation, Button } from '../../features/stores/shared';
import { selectedCatalogStore, catalogNavigate } from '../../features/catalog/shared';
import { catalogApi, catalogLabels, isCatalogKind } from '../../services/catalog';
import { ApiError } from '../../services/api';
import TextField from '../../components/fields/text-field';
export default function CatalogListPage() {
  const { orgId, kind } = useRouter().params; const [search, setSearch] = useState('');
  const page = useAccessPage<{ scope: StoreAccess; records: PageResult<CatalogBase>; stocks:StockRecord[]|null }>(orgId, true, async (context, org) => {
    if (!isCatalogKind(kind)) throw new ApiError('INPUT_VALIDATION_FAILED', '请从基础资料入口选择类型');
    const scope = await selectedCatalogStore(context, org);const [records,stocks]=await Promise.all([catalogApi.list(scope.orgId,scope.store.id,kind,search?{search}:{}),kind==='MATERIAL'?inventoryApi.stocks(scope.orgId,scope.store.id).catch(()=>null):null]);return{scope,records,stocks:stocks?.items??null};
  });
  const state = page.state, operation = useOperation(page.report, page.revision, page.clearError);
  async function more() { if (!state || !state.data.records.nextCursor || !isCatalogKind(kind)) return; const result = await operation.run(() => catalogApi.list(state.data.scope.orgId, state.data.scope.store.id, kind, { cursor: state.data.records.nextCursor!, ...(search ? { search } : {}) })); if (result) page.updateData({ ...state.data, records: { items: [...state.data.records.items, ...result.items], nextCursor: result.nextCursor } }); }
  return <Page title={isCatalogKind(kind) ? catalogLabels[kind]+'列表' : '基础资料'} loading={page.loading} error={page.error} reload={page.reload} headerAction={state&&state.data.scope.store.actions.includes('configure')&&<Button className='warm-header-button' accessibleName={'新增'+(isCatalogKind(kind)?catalogLabels[kind]:'资料')} onClick={()=>catalogNavigate('catalog-edit',state.data.scope.orgId,kind)}>新增</Button>}>{state && <>
    <div className='web-search warm-search'><TextField label='查找名称' value={search} onChange={setSearch} onConfirm={() => void page.reload()} placeholder={'搜索'+(isCatalogKind(kind)?catalogLabels[kind]:'资料')+'名称'} /><Button accessibleName='查找' onClick={() => void page.reload()}><Search size={20} aria-hidden='true' /></Button></div>
    <div className='warm-list'>{state.data.records.items.map(record=>{const stock=state.data.stocks?.find(row=>row.itemId===record.id);return <WarmRow key={record.id} icon={kind==='MATERIAL'||kind==='PRODUCT'?'goods':kind==='suppliers'?'store':'tag'} title={record.name} accessibleName={record.name} {...(stock?{description:'库存 '+stock.quantity+' '+unitLabel(stock.baseUnitName)+' · 平均成本 '+(stock.averageCost===null?'—':'¥'+compactDecimal(stock.averageCost)),value:'¥'+stock.value}:kind==='MATERIAL'?{description:state.data.stocks===null?'库存暂不可用':'库存详见查询'}:{})} {...(record.status==='DISABLED'?{badge:'已停用'}:{})} {...(state.data.scope.store.actions.includes('configure')?{onClick:()=>catalogNavigate('catalog-edit',state.data.scope.orgId,kind,record.id)}:{})}/>;})}</div>
    {!state.data.records.items.length && <Text>还没有这类资料，可以新增一项。</Text>}
    {state.data.records.nextCursor && <Button className='auth-page__link' disabled={operation.busy} onClick={() => void more()}>查看更多</Button>}
  </>}</Page>;
}
