import { confirmAction } from '../../services/confirmation';
import { useState } from 'react';
import { Text, View } from '@tarojs/components';
import Taro, { useRouter } from '@tarojs/taro';
import type { InvitationProfile, MemberProfile, PageResult } from '@store-ledger/contracts';
import { accessApi } from '../../services/access';
import { Button, navigate, Page, roleLabels, useAccessPage, useOperation } from '../../features/stores/shared';
const invitationStates = { AVAILABLE: '待使用', USED: '已使用', EXPIRED: '已过期', REVOKED: '已撤销' };
const shanghaiTime = (value: string) => new Date(new Date(value).getTime() + 28800000).toISOString().slice(0, 16).replace('T', ' ');
type Data = { members: PageResult<MemberProfile>; invitations: PageResult<InvitationProfile> };
export default function MembersPage() {
  const { orgId } = useRouter().params;
  const [tab, setTab] = useState<'members' | 'invitations'>('members');
  const page = useAccessPage<Data>(orgId, true, async (_context, org) => { const [members, invitations] = await Promise.all([accessApi.members(org!.orgId), accessApi.invitations(org!.orgId)]); return { members, invitations }; });
  const state = page.state, operation = useOperation(page.report, page.revision, page.clearError);
  async function more() {
    if (!state) return;
    const cursor = state.data[tab].nextCursor; if (!cursor) return;
    if (tab === 'members') { const result = await operation.run(() => accessApi.members(state.org!.orgId, cursor)); if (result) page.updateData({ ...state.data, members: { items: [...state.data.members.items, ...result.items], nextCursor: result.nextCursor } }); }
    else { const result = await operation.run(() => accessApi.invitations(state.org!.orgId, cursor)); if (result) page.updateData({ ...state.data, invitations: { items: [...state.data.invitations.items, ...result.items], nextCursor: result.nextCursor } }); }
  }
  async function revoke(invitation: InvitationProfile) {
    if (!state) return;
    const answer = await confirmAction({ title: '撤销这个邀请？', content: '撤销后，这个邀请码将无法再用于加入门店。', confirmText: '撤销邀请', cancelText: '保留邀请' }); if (!answer) return;
    const result = await operation.run(() => accessApi.revoke(state.org!.orgId, invitation.id, invitation.version));
    if (result) page.updateData({ ...state.data, invitations: { ...state.data.invitations, items: state.data.invitations.items.map(i => i.id === result.id ? result : i) } });
  }
  return <Page title='成员与邀请' loading={page.loading} error={page.error} reload={page.reload}>{state && <>
    <Text className='auth-page__hint'>{state.org?.organizationName} · 权限变更保存后立即生效。</Text>
    <View className='access-page__row'><Button className={`access-page__choice${tab === 'members' ? ' access-page__card--selected' : ''}`} onClick={() => setTab('members')}>成员</Button><Button className={`access-page__choice${tab === 'invitations' ? ' access-page__card--selected' : ''}`} onClick={() => setTab('invitations')}>邀请记录</Button></View>
    {tab === 'members' ? <>{state.data.members.items.map(member => <View className='auth-page__card' key={member.id}><Text className='auth-page__heading'>{member.displayName}</Text><Text>{roleLabels[member.role]} · {member.status === 'ACTIVE' ? '已启用' : '已停用'}</Text><Text className='auth-page__hint'>{member.grants.map(g => g.storeName).join('、') || '未分配门店'}</Text>{member.role !== 'OWNER' && member.userId !== state.context.user.id ? <><Button className='auth-page__link' onClick={() => navigate('member-edit', state.org!.orgId, member.id)}>设置{member.displayName}的权限</Button><Button className='auth-page__link' onClick={() => navigate('password-account', state.org!.orgId, member.id)}>设置{member.displayName}的登录密码</Button></> : <Text className='auth-page__hint'>负责人身份由受控流程管理</Text>}</View>)}{!state.data.members.items.length && <Text>暂无成员。</Text>}</> : <>{state.data.invitations.items.map(invite => <View className='auth-page__card' key={invite.id}><Text className='auth-page__heading'>{invite.memberName || '受邀成员'} · {roleLabels[invite.role]}</Text><Text>{invitationStates[invite.status]}</Text><Text className='auth-page__hint'>{invite.storeNames.join('、')}</Text><Text className='auth-page__hint'>有效期至 {shanghaiTime(invite.expiresAt)}（北京时间）</Text>{invite.status === 'AVAILABLE' && <Button className='auth-page__link' disabled={operation.busy} onClick={() => void revoke(invite)}>撤销这个邀请</Button>}</View>)}{!state.data.invitations.items.length && <Text>暂无邀请记录。</Text>}</>}
    {state.data[tab].nextCursor && <Button className='auth-page__link' disabled={operation.busy} onClick={() => void more()}>查看更多</Button>}
    <Button className='auth-page__action' onClick={() => navigate('password-account', state.org!.orgId)}>添加登录账号</Button>
    <Button className='auth-page__link' onClick={() => navigate('invitation', state.org!.orgId)}>创建微信邀请</Button>
  </>}</Page>;
}
