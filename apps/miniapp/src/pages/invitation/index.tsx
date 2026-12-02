import { useEffect, useState } from 'react';
import { Text, View } from '../../platform/elements';
import Browser, { useRouter } from '../../platform/browser';
import { createInvitationSchema } from '@store-ledger/contracts';
import type { CreateInvitation, InvitationIssued, StoreProfile } from '@store-ledger/contracts';
import { accessApi, managementStores, operationId, workspace } from '../../services/access';
import { ApiError } from '../../services/api';
import { Button, Field, GrantChoices, Page, RoleChoices, useAccessPage, useOperation } from '../../features/stores/shared';
export default function InvitationPage() {
  const { orgId } = useRouter().params;
  const page = useAccessPage<StoreProfile[]>(orgId, true, async (_context, org) => (await managementStores(org!.orgId)).filter(s => s.status === 'ACTIVE'));
  const [form, setForm] = useState<CreateInvitation | null>(null), [issued, setIssued] = useState<InvitationIssued | null>(null), [copied, setCopied] = useState(false);
  const state = page.state, operation = useOperation(page.report, page.revision, page.clearError);
  const scope = state ? { userId: state.context.user.id, orgId: state.org!.orgId, storeId: '__invitations__' } : null;
  useEffect(() => {
    if (!state || !scope) return;
    const draft = createInvitationSchema.safeParse(workspace.draft(scope, 'invitation'));
    setForm(draft.success ? draft.data : { role: 'STAFF', grants: [], requestId: operationId(), memberName: '' });
    setIssued(null); setCopied(false);
  }, [state]);
  function change(changes: Partial<CreateInvitation>) { if (!form || !scope || operation.busy) return; const next = { ...form, ...changes }; setForm(next); workspace.saveDraft(scope, 'invitation', next); }
  async function create() {
    if (!state || !scope || !form) return;
    const parsed = createInvitationSchema.safeParse(form); if (!parsed.success) { page.report(new ApiError('INPUT_VALIDATION_FAILED', '请至少选择一家营业中的门店')); return; }
    const result = await operation.run(() => accessApi.invite(state.org!.orgId, parsed.data));
    if (!result) return; workspace.clearDraft(scope, 'invitation'); setIssued(result); setCopied(false);
  }
  async function copy() {
    if (!issued?.invitationCode) return;
    const value = await operation.run(async () => { await Browser.setClipboardData({ data: issued.invitationCode! }); return true; }); if (value) setCopied(true);
  }
  return <Page title='邀请新成员' error={page.error} loading={page.loading} reload={page.reload}>{state && form && <>{issued ? <>
    <View className='auth-page__hero'><Text className='auth-page__heading'>{issued.alreadyCreated ? '这个邀请已经创建' : '邀请已创建'}</Text>{issued.invitationCode ? <Text className='access-page__code'>{issued.invitationCode.match(/.{1,4}/g)?.join(' ')}</Text> : <Text>邀请码只显示一次。请返回邀请记录撤销，再重新创建。</Text>}<Text className='auth-page__hint'>24小时内有效，仅能使用一次。请只交给要邀请的人。</Text></View>
    {issued.invitationCode && <Button className='auth-page__action' disabled={operation.busy} onClick={() => void copy()}>{copied ? '已复制邀请码' : '复制邀请码'}</Button>}
    <Button className='auth-page__link' onClick={() => { setIssued(null); setCopied(false); setForm({ role: 'STAFF', grants: [], requestId: operationId(), memberName: '' }); }}>新增邀请</Button>
  </> : <>
    <Text className='auth-page__hint'>选好身份和门店，再把邀请码交给本人。</Text>
    <Field label='受邀成员（选填）' value={form.memberName} placeholder='例如：陈店长、李股东' max={80} onChange={memberName => change({ memberName })} disabled={operation.busy} />
    <RoleChoices value={form.role} onChange={role => change({ role })} disabled={operation.busy} />
    <GrantChoices stores={state.data} value={form.grants} onChange={grants => change({ grants })} disabled={operation.busy} />
    <Button className={`auth-page__action${operation.busy || !state.data.length ? ' auth-page__action--disabled' : ''}`} disabled={operation.busy || !state.data.length} loading={operation.busy} onClick={() => void create()}>{operation.busy ? '正在创建…' : '创建邀请码'}</Button>
  </>}</>}</Page>;
}
