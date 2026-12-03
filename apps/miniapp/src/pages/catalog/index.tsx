import WarmContext from '../../components/warm/context';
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
  return <Page title='业务资料' loading={page.loading} error={page.error} reload={page.reload}>{state && <>
    <WarmContext name={state.data.store.name} detail='负责人' action='切换门店' onClick={()=>navigate('stores',state.data.orgId)}/>
    <h2 className='warm-section-label'>货品</h2><div className='warm-list'>{(['MATERIAL','PRODUCT','categories'] as CatalogKind[]).map(kind=><Card key={kind} icon={kind==='MATERIAL'?'goods':'tag'} title={catalogLabels[kind]} onClick={()=>catalogNavigate('catalog-list',state.data.orgId,kind)}/>)}</div>
    <h2 className='warm-section-label'>其他</h2><div className='warm-list'><Card icon='coin' title='售卖渠道与扣点' onClick={()=>catalogNavigate('fee-rules',state.data.orgId)}/>{(Object.keys(catalogLabels) as CatalogKind[]).filter(kind=>!['MATERIAL','PRODUCT','categories'].includes(kind)).map(kind=><Card key={kind} icon={kind==='suppliers'?'store':'tag'} title={catalogLabels[kind]} onClick={()=>catalogNavigate('catalog-list',state.data.orgId,kind)}/>)}</div>
  </>}{!state && !page.loading && <Button className='auth-page__action' onClick={() => navigate('stores')}>先选择门店</Button>}</Page>;
}
