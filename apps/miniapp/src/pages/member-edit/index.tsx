import { confirmAction } from '../../services/confirmation';
import { useEffect, useState } from 'react';
import { Text } from '../../platform/elements';
import Browser, { useRouter } from '../../platform/browser';
import { updateMemberSchema } from '@store-ledger/contracts';
import type { MemberProfile, StoreProfile, UpdateMember } from '@store-ledger/contracts';
import { accessApi, managementStores, workspace } from '../../services/access';
import { ApiError } from '../../services/api';
import { Button, Field, GrantChoices, Page, RoleChoices, StatusChoices, useAccessPage, useOperation } from '../../features/stores/shared';
type Data = { member: MemberProfile; stores: StoreProfile[] };
export default function MemberEditPage() {
  const { orgId, id } = useRouter().params;
  const page = useAccessPage<Data>(orgId, true, async (context, org) => {
    if (!id) throw new ApiError('INPUT_VALIDATION_FAILED', '请从成员列表打开需要修改的人');
    const [member, stores] = await Promise.all([accessApi.member(org!.orgId, id), managementStores(org!.orgId)]);
    if (member.role === 'OWNER' || member.userId === context.user.id) throw new ApiError('MEMBERSHIP_PROTECTED', '不能在这里更改负责人或自己的权限');
    return { member, stores };
  });
  const [form, setForm] = useState<UpdateMember | null>(null), [saved, setSaved] = useState('');
  const state = page.state, operation = useOperation(page.report, page.revision, page.clearError);
  const scope = state ? { userId: state.context.user.id, orgId: state.org!.orgId, storeId: '__members__' } : null;
  const kind = 'member:' + id;
  useEffect(() => {
    if (!state || !scope) return;
    const member = state.data.member, draft = updateMemberSchema.safeParse(workspace.draft(scope, kind));
    if (draft.success && draft.data.version === member.version) setForm(draft.data);
    else setForm({ role: member.role as UpdateMember['role'], status: member.status, version: member.version, memberName: member.memberName,
      grants: member.grants.map(({ storeId, canViewPayrollDetails, canExport }) => ({ storeId, canViewPayrollDetails, canExport })) });
  }, [state]);
  function change(changes: Partial<UpdateMember>) { if (!form || !scope || operation.busy) return; const next = { ...form, ...changes }; setForm(next); setSaved(''); workspace.saveDraft(scope, kind, next); }
  async function save() {
    if (!form || !state || !scope || !id) return;
    const parsed = updateMemberSchema.safeParse(form); if (!parsed.success) { page.report(new ApiError('INPUT_VALIDATION_FAILED', '请至少选择一家门店，并检查成员设置')); return; }
    if (state.data.member.status === 'ACTIVE' && form.status === 'DISABLED') {
      const result = await confirmAction({ title: '确认停用成员', content: '保存后，对方将不能查看或操作本组织的门店。历史记录保留。', confirmText: '确认停用', cancelText: '继续编辑' }); if (!result) return;
    }
    const result = await operation.run(() => accessApi.updateMember(state.org!.orgId, id, parsed.data));
    if (!result) return; workspace.clearDraft(scope, kind); setSaved('权限已保存'); page.updateData({ ...state.data, member: result });
  }
  function reload() { if (scope) workspace.clearDraft(scope, kind); setForm(null); setSaved(''); void page.reload(); }
  return <Page title='设置成员权限' error={page.error} loading={page.loading} reload={reload}>{state && form && <>
    <Text className='auth-page__heading'>{state.data.member.displayName}</Text>
    <Field label='成员称呼（选填）' value={form.memberName} placeholder='例如：陈店长、李股东' max={80} onChange={memberName => change({ memberName })} disabled={operation.busy} />
    <RoleChoices value={form.role} onChange={role => change({ role })} disabled={operation.busy} />
    <GrantChoices stores={state.data.stores} value={form.grants} onChange={grants => change({ grants })} disabled={operation.busy} />
    <StatusChoices value={form.status} onChange={status => change({ status })} disabled={operation.busy} />
    {saved && <Text className='access-page__success' aria-live='polite'>{saved}</Text>}
    <Button className={`auth-page__action${operation.busy ? ' auth-page__action--disabled' : ''}`} disabled={operation.busy} loading={operation.busy} onClick={() => void save()}>{operation.busy ? '正在保存…' : '保存权限'}</Button>
  </>}</Page>;
}
