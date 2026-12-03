import WarmRow from '../../components/warm/row';
import { confirmAction } from '../../services/confirmation';
import { useState } from 'react';
import { Text, View } from '../../platform/elements';
import Browser, { useRouter } from '../../platform/browser';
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
    const answer = await confirmAction({ title: '确认撤销邀请', content: '撤销后，这个邀请码将无法再用于加入门店。', confirmText: '撤销邀请', cancelText: '保留邀请' }); if (!answer) return;
    const result = await operation.run(() => accessApi.revoke(state.org!.orgId, invitation.id, invitation.version));
    if (result) page.updateData({ ...state.data, invitations: { ...state.data.invitations, items: state.data.invitations.items.map(i => i.id === result.id ? result : i) } });
  }
  return <Page title='成员管理' loading={page.loading} error={page.error} reload={page.reload} headerAction={state&&<Button className='warm-header-button' onClick={()=>navigate('invitation',state.org!.orgId)}>邀请成员</Button>}>{state && <>
    <div className='ledger-context'><div className='ledger-context__main'><span className='ledger-context__store'>共 {state.data.members.items.length} 位成员</span><span className='ledger-context__range'>{state.org?.organizationName}</span></div><Button className='warm-context-edit' onClick={()=>navigate('password-account',state.org!.orgId)}>添加账号</Button></div>
    <View className='access-page__row'><Button className={`access-page__choice${tab === 'members' ? ' access-page__card--selected' : ''}`} onClick={() => setTab('members')}>成员</Button><Button className={`access-page__choice${tab === 'invitations' ? ' access-page__card--selected' : ''}`} onClick={() => setTab('invitations')}>邀请记录</Button></View>
    {tab === 'members' ? <div className='warm-list'>{state.data.members.items.map(member => <WarmRow key={member.id} icon='people' title={member.displayName} badge={roleLabels[member.role]} description={roleLabels[member.role]+' · '+(member.status==='ACTIVE'?'已启用':'已停用')+' · '+(member.grants.map(g=>g.storeName).join('、')||'未分配门店')} >{member.role !== 'OWNER' && member.userId !== state.context.user.id && <><Button className='warm-inline-link' onClick={()=>navigate('member-edit',state.org!.orgId,member.id)}>设置{member.displayName}的权限</Button><Button className='warm-inline-link' onClick={()=>navigate('password-account',state.org!.orgId,member.id)}>设置{member.displayName}的登录密码</Button></>}</WarmRow>)}{!state.data.members.items.length && <Text>暂无成员。</Text>}</div> : <div className='warm-list'>{state.data.invitations.items.map(invite => <WarmRow key={invite.id} icon='people' title={(invite.memberName||'受邀成员')+' · '+roleLabels[invite.role]} badge={invitationStates[invite.status]} description={invite.storeNames.join('、')+' · 有效期至 '+shanghaiTime(invite.expiresAt)+'（北京时间）'}>{invite.status === 'AVAILABLE' && <Button className='auth-page__link' disabled={operation.busy} onClick={() => void revoke(invite)}>撤销这个邀请</Button>}</WarmRow>)}{!state.data.invitations.items.length && <Text>暂无邀请记录。</Text>}</div>}
    {state.data[tab].nextCursor && <Button className='auth-page__link' disabled={operation.busy} onClick={() => void more()}>查看更多</Button>}
    <Button className='auth-page__action' onClick={() => navigate('password-account', state.org!.orgId)}>添加登录账号</Button>
    <Button className='auth-page__link' onClick={() => navigate('invitation', state.org!.orgId)}>创建微信邀请</Button>
  </>}</Page>;
}
