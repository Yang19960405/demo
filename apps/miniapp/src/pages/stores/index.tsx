import WarmRow from '../../components/warm/row';
import { Text, View } from '../../platform/elements';
import Browser, { useRouter } from '../../platform/browser';
import type { PageResult, StoreProfile } from '@store-ledger/contracts';
import { accessApi, workspace } from '../../services/access';
import { Button, navigate, Page, roleLabels, useAccessPage, useOperation } from '../../features/stores/shared';
export default function StoresPage() {
  const { orgId } = useRouter().params;
  const page = useAccessPage<PageResult<StoreProfile>>(orgId, false, async (_context, org) => org ? accessApi.stores(org.orgId) : { items: [], nextCursor: null });
  const operation = useOperation(page.report, page.revision, page.clearError), state = page.state;
  async function select(storeId: string) {
    if (!state?.org) return;
    const selected = await operation.run(() => accessApi.storeContext(state.org!.orgId, storeId));
    if (!selected) return; workspace.select(state.context.user.id, { orgId: selected.orgId, storeId: selected.store.id });
    void Browser.navigateTo({ url: `/pages/store-home/index?orgId=${selected.orgId}` });
  }
  async function more() {
    if (!state?.org || !state.data.nextCursor) return;
    const result = await operation.run(() => accessApi.stores(state.org!.orgId, state.data.nextCursor!));
    if (result) page.updateData({ items: [...state.data.items, ...result.items], nextCursor: result.nextCursor });
  }
  const selected = state ? workspace.selection(state.context.user.id) : null;
  return <Page title='选择门店' error={page.error} loading={page.loading} reload={page.reload}>{state && <>
    {state.context.memberships.length > 1 && <View className='access-page__group'><Text className='auth-page__heading'>经营组织</Text>{state.context.memberships.map(org => <Button key={org.id} className={`access-page__card${state.org?.id === org.id ? ' access-page__card--selected' : ''}`} onClick={() => void Browser.redirectTo({ url: `/pages/stores/index?orgId=${org.orgId}` })}>{org.organizationName}{org.id === state.org?.id ? ' · 当前' : ''}</Button>)}</View>}
    {state.org && <Text className='warm-section-label'>{state.org.organizationName} · {roleLabels[state.org.role]}</Text>}
    <div className='warm-list'>{state.data.items.map(store => <WarmRow key={store.id} icon='store' title={store.name} badge={selected?.storeId===store.id&&selected.orgId===store.orgId?'当前':undefined} description={(store.status==='DISABLED'?'已停用 · 历史只读':store.actions.includes('record')?'可记账':'只读查看')+(store.location?' · '+store.location:'')} disabled={operation.busy} onClick={()=>void select(store.id)}/>)}</div>
    {!state.data.items.length && <View className='auth-page__card'><Text>暂时没有获准的门店</Text><Text className='auth-page__hint'>请联系负责人分配门店，或在“我的”填写邀请码。</Text></View>}
    {state.data.nextCursor && <Button className='auth-page__link' disabled={operation.busy} onClick={() => void more()}>查看更多门店</Button>}
    {state.org?.canManage && <><h2 className='warm-section-label'>管理门店</h2><div className='warm-list'><WarmRow icon='store' title='管理门店' onClick={()=>navigate('store-manage',state.org!.orgId)}/></div><h2 className='warm-section-label'>成员与邀请</h2><div className='warm-list'><WarmRow icon='people' title='成员与邀请' onClick={()=>navigate('members',state.org!.orgId)}/></div></>}
    <h2 className='warm-section-label'>我的账号</h2><div className='warm-list'><WarmRow icon='people' title={state.context.user.displayName||'我的账号'} accessibleName='我的账号' onClick={()=>navigate('account')}/></div>
  </>}</Page>;
}
