import { useState } from 'react';
import { Plus, Search } from 'lucide-react';
import { Text } from '../../platform/elements';
import { useRouter } from '../../platform/browser';
import type { CatalogBase, PageResult, StoreAccess } from '@store-ledger/contracts';
import { Page, useAccessPage, useOperation, Button } from '../../features/stores/shared';
import { selectedCatalogStore, catalogNavigate } from '../../features/catalog/shared';
import { catalogApi, catalogLabels, isCatalogKind } from '../../services/catalog';
import { ApiError } from '../../services/api';
import TextField from '../../components/fields/text-field';
import Card from '../../components/card';
export default function CatalogListPage() {
  const { orgId, kind } = useRouter().params; const [search, setSearch] = useState('');
  const page = useAccessPage<{ scope: StoreAccess; records: PageResult<CatalogBase> }>(orgId, true, async (context, org) => {
    if (!isCatalogKind(kind)) throw new ApiError('INPUT_VALIDATION_FAILED', '请从基础资料入口选择类型');
    const scope = await selectedCatalogStore(context, org); return { scope, records: await catalogApi.list(scope.orgId, scope.store.id, kind, search ? { search } : {}) };
  });
  const state = page.state, operation = useOperation(page.report, page.revision, page.clearError);
  async function more() { if (!state || !state.data.records.nextCursor || !isCatalogKind(kind)) return; const result = await operation.run(() => catalogApi.list(state.data.scope.orgId, state.data.scope.store.id, kind, { cursor: state.data.records.nextCursor!, ...(search ? { search } : {}) })); if (result) page.updateData({ ...state.data, records: { items: [...state.data.records.items, ...result.items], nextCursor: result.nextCursor } }); }
  return <Page title={isCatalogKind(kind) ? catalogLabels[kind] : '基础资料'} loading={page.loading} error={page.error} reload={page.reload}>{state && <>
    <Text className='ui-field__hint'>{state.data.scope.store.name}</Text>
    <div className='web-search'><TextField label='查找名称' value={search} onChange={setSearch} onConfirm={() => void page.reload()} placeholder='输入名称查找' /><Button accessibleName='查找' onClick={() => void page.reload()}><Search size={20} aria-hidden='true' /></Button></div>
    <div className='web-list-header'><h2>{isCatalogKind(kind) ? catalogLabels[kind] + '列表' : '资料列表'}</h2>{state.data.scope.store.actions.includes('configure') && <Button className='web-add-button' onClick={() => catalogNavigate('catalog-edit', state.data.scope.orgId, kind)}><Plus size={16} aria-hidden='true' />新增{isCatalogKind(kind) ? catalogLabels[kind] : '资料'}</Button>}</div>
    <div>{state.data.records.items.map(record => <Card key={record.id} title={record.name} {...(record.status === 'DISABLED' ? { description: '已停用' } : {})} onClick={state.data.scope.store.actions.includes('configure') ? () => catalogNavigate('catalog-edit', state.data.scope.orgId, kind, record.id) : undefined} />)}</div>
    {!state.data.records.items.length && <Text>还没有这类资料，可以新增一项。</Text>}
    {state.data.records.nextCursor && <Button className='auth-page__link' disabled={operation.busy} onClick={() => void more()}>查看更多</Button>}
  </>}</Page>;
}
