import { Text, View } from '@tarojs/components';
import Taro, { useRouter } from '@tarojs/taro';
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
    void Taro.navigateTo({ url: `/pages/store-home/index?orgId=${selected.orgId}` });
  }
  async function more() {
    if (!state?.org || !state.data.nextCursor) return;
    const result = await operation.run(() => accessApi.stores(state.org!.orgId, state.data.nextCursor!));
    if (result) page.updateData({ items: [...state.data.items, ...result.items], nextCursor: result.nextCursor });
  }
  const selected = state ? workspace.selection(state.context.user.id) : null;
  return <Page title='选择门店' error={page.error} loading={page.loading} reload={page.reload}>{state && <>
    <Text className='auth-page__hint'>只显示你有权限的店。点击整张卡片进入。</Text>
    {state.context.memberships.length > 1 && <View className='access-page__group'><Text className='auth-page__heading'>经营组织</Text>{state.context.memberships.map(org => <Button key={org.id} className={`access-page__card${state.org?.id === org.id ? ' access-page__card--selected' : ''}`} onClick={() => void Taro.redirectTo({ url: `/pages/stores/index?orgId=${org.orgId}` })}>{org.organizationName}{org.id === state.org?.id ? ' · 当前' : ''}</Button>)}</View>}
    {state.org && <Text className='auth-page__heading'>{state.org.organizationName} · {roleLabels[state.org.role]}</Text>}
    {state.data.items.map(store => <Button key={store.id} className={`access-page__card${selected?.storeId === store.id && selected.orgId === store.orgId ? ' access-page__card--selected' : ''}`} disabled={operation.busy} onClick={() => void select(store.id)}>
      <Text className='auth-page__heading'>{store.name}{selected?.storeId === store.id ? ' · 当前选择' : ''}</Text><Text>{store.status === 'DISABLED' ? '已停用 · 历史只读' : store.actions.includes('record') ? '可以查看和记账' : '只读查看'}</Text>{store.location && <Text className='auth-page__hint'>{store.location}</Text>}
    </Button>)}
    {!state.data.items.length && <View className='auth-page__card'><Text>暂时没有获准的门店</Text><Text className='auth-page__hint'>请联系负责人分配门店，或在“我的”填写邀请码。</Text></View>}
    {state.data.nextCursor && <Button className='auth-page__link' disabled={operation.busy} onClick={() => void more()}>查看更多门店</Button>}
    {state.org?.canManage && <><Button className='auth-page__action' onClick={() => navigate('store-manage', state.org!.orgId)}>管理门店</Button><Button className='auth-page__link' onClick={() => navigate('members', state.org!.orgId)}>成员与邀请</Button></>}
    <Button className='auth-page__link' onClick={() => navigate('account')}>我的账号</Button>
  </>}</Page>;
}
