import { Text } from '@tarojs/components';
import { useRouter } from '@tarojs/taro';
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
    <Text className='auth-page__heading'>{state.data.store.name}</Text><Text className='ui-field__hint'>新增商品、分类或扣点后，其他成员重新打开即可使用。</Text>
    {(Object.keys(catalogLabels) as CatalogKind[]).map(kind => <Card key={kind} title={catalogLabels[kind]} onClick={() => catalogNavigate('catalog-list', state.data.orgId, kind)} />)}
    <Card title='超市扣费规则' description='按门店、渠道与生效日期设置' tone='expense' onClick={() => catalogNavigate('fee-rules', state.data.orgId)} />
  </>}{!state && !page.loading && <Button className='auth-page__action' onClick={() => navigate('stores')}>先选择门店</Button>}</Page>;
}
