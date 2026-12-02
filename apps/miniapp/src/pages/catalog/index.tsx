import { Text } from '../../platform/elements';
import { useRouter } from '../../platform/browser';
import { Page, useAccessPage, Button, navigate } from '../../features/stores/shared';
import { catalogNavigate, selectedCatalogStore } from '../../features/catalog/shared';
import { catalogLabels } from '../../services/catalog';
import type { CatalogKind } from '../../services/catalog';
import Card from '../../components/card';
export default function CatalogPage() {
  const { orgId } = useRouter().params;
  const page = useAccessPage(orgId, true, (context, org) => selectedCatalogStore(context, org));
  const state = page.state;
  return <Page title='基础资料与扣费' loading={page.loading} error={page.error} reload={page.reload}>{state && <>
    <Text className='auth-page__heading'>{state.data.store.name}</Text>
    <Card title='售卖渠道与扣点' description='添加渠道、设置扣几个点' tone='expense' onClick={() => catalogNavigate('fee-rules', state.data.orgId)} />
    {(Object.keys(catalogLabels) as CatalogKind[]).map(kind => <Card key={kind} title={catalogLabels[kind]} onClick={() => catalogNavigate('catalog-list', state.data.orgId, kind)} />)}
  </>}{!state && !page.loading && <Button className='auth-page__action' onClick={() => navigate('stores')}>先选择门店</Button>}</Page>;
}
