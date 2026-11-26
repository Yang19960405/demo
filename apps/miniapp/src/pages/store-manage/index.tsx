import { Text } from '@tarojs/components';
import { useRouter } from '@tarojs/taro';
import type { PageResult, StoreProfile } from '@store-ledger/contracts';
import { accessApi } from '../../services/access';
import { Button, navigate, Page, useAccessPage, useOperation } from '../../features/stores/shared';
export default function StoreManagePage() {
  const { orgId } = useRouter().params;
  const page = useAccessPage<PageResult<StoreProfile>>(orgId, true, async (_context, org) => accessApi.stores(org!.orgId, undefined, true));
  const state = page.state, operation = useOperation(page.report, page.revision, page.clearError);
  async function more() {
    if (!state?.data.nextCursor) return;
    const result = await operation.run(() => accessApi.stores(state.org!.orgId, state.data.nextCursor!, true));
    if (result) page.updateData({ items: [...state.data.items, ...result.items], nextCursor: result.nextCursor });
  }
  return <Page title='门店管理' loading={page.loading} error={page.error} reload={page.reload}>{state && <>
    <Text className='auth-page__hint'>{state.org?.organizationName} · 停用门店会保留历史账目和授权。</Text>
    {state.data.items.map(store => <Button key={store.id} className='access-page__card' onClick={() => navigate('store-edit', state.org!.orgId, store.id)}><Text className='auth-page__heading'>{store.name}</Text><Text>{store.status === 'ACTIVE' ? '营业中' : '已停用'} · {store.memberCount}位有效成员</Text><Text className='auth-page__hint'>编辑门店资料</Text></Button>)}
    {!state.data.items.length && <Text>还没有门店，请新增第一家店。</Text>}
    {state.data.nextCursor && <Button className='auth-page__link' disabled={operation.busy} onClick={() => void more()}>查看更多门店</Button>}
    <Button className='auth-page__action' onClick={() => navigate('store-edit', state.org!.orgId)}>新增门店</Button>
    <Button className='auth-page__link' onClick={() => navigate('members', state.org!.orgId)}>成员与邀请</Button>
  </>}</Page>;
}
