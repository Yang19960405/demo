import { confirmAction } from '../../services/confirmation';
import { useEffect, useState } from 'react';
import { Text, View } from '@tarojs/components';
import Taro, { useRouter } from '@tarojs/taro';
import { createStoreSchema, updateStoreSchema } from '@store-ledger/contracts';
import type { StoreProfile } from '@store-ledger/contracts';
import { accessApi, operationId, workspace } from '../../services/access';
import { ApiError } from '../../services/api';
import { Button, Field, Page, StatusChoices, useAccessPage, useOperation } from '../../features/stores/shared';
type Form = { requestId: string; name: string; location: string; managerName: string; businessDayStart: string; status: 'ACTIVE' | 'DISABLED'; version: number };
export default function StoreEditPage() {
  const { orgId, id } = useRouter().params;
  const page = useAccessPage<StoreProfile | null>(orgId, true, async (_context, org) => id ? accessApi.store(org!.orgId, id) : null);
  const [form, setForm] = useState<Form | null>(null), [saved, setSaved] = useState('');
  const state = page.state, operation = useOperation(page.report, page.revision, page.clearError);
  const scope = state ? { userId: state.context.user.id, orgId: state.org!.orgId, storeId: id ?? '__new-store__' } : null;
  useEffect(() => {
    if (!state || !scope) return;
    const store = state.data, draft = workspace.draft<Form>(scope, 'store-profile');
    const value: Form = { requestId: operationId(), name: store?.name ?? '', location: store?.location ?? '', managerName: store?.managerName ?? '',
      businessDayStart: (store?.pendingRule ?? store?.currentRule)?.businessDayStart ?? '00:00', status: store?.status ?? 'ACTIVE', version: store?.version ?? 1 };
    if (draft && draft.version === value.version && typeof draft.requestId === 'string' && typeof draft.name === 'string' && typeof draft.location === 'string' && typeof draft.managerName === 'string' && typeof draft.businessDayStart === 'string' && ['ACTIVE', 'DISABLED'].includes(draft.status)) setForm(draft);
    else setForm(value);
  }, [state]);
  function change(changes: Partial<Form>) { if (!form || !scope || operation.busy) return; const next = { ...form, ...changes }; setForm(next); setSaved(''); workspace.saveDraft(scope, 'store-profile', next); }
  async function save() {
    if (!form || !state || !scope) return;
    const { requestId, version, status, ...fields } = form;
    const parsed = id ? updateStoreSchema.safeParse({ ...fields, version, status }) : createStoreSchema.safeParse({ ...fields, requestId });
    if (!parsed.success) { page.report(new ApiError('INPUT_VALIDATION_FAILED', '请填写门店名称，并将日期分界写成00:00这样的时间')); return; }
    if (state.data?.status === 'ACTIVE' && status === 'DISABLED') {
      const answer = await confirmAction({ title: '停用这家店？', content: '历史账目保留，成员将只能查看，不能继续记账。', confirmText: '确认停用', cancelText: '继续编辑' }); if (!answer) return;
    }
    const result = await operation.run(() => id ? accessApi.updateStore(state.org!.orgId, id, updateStoreSchema.parse(parsed.data)) : accessApi.createStore(state.org!.orgId, createStoreSchema.parse(parsed.data)));
    if (!result) return; workspace.clearDraft(scope, 'store-profile'); setSaved('门店资料已保存');
    if (!id) { void Taro.redirectTo({ url: `/pages/store-edit/index?orgId=${state.org!.orgId}&id=${result.id}` }); return; }
    page.updateData(result); setForm({ ...form, version: result.version });
  }
  function reload() { if (scope) workspace.clearDraft(scope, 'store-profile'); setForm(null); setSaved(''); void page.reload(); }
  return <Page title={id ? '门店资料' : '新增门店'} error={page.error} loading={page.loading} reload={reload}>{state && form && <>
    <Field label='门店名称（必填）' value={form.name} placeholder='例如：中山路店' onChange={name => change({ name })} disabled={operation.busy} />
    <Field label='所在超市或位置（选填）' value={form.location} placeholder='方便大家辨认这家店' max={200} onChange={location => change({ location })} disabled={operation.busy} />
    <Field label='负责人称呼（选填）' value={form.managerName} placeholder='例如：陈店长' max={80} onChange={managerName => change({ managerName })} disabled={operation.busy} />
    <Field label='每天从几点算新的一天？' value={form.businessDayStart} placeholder='00:00' max={5} onChange={businessDayStart => change({ businessDayStart })} disabled={operation.busy} />
    <Text className='auth-page__hint'>时区：中国标准时间（Asia/Shanghai）。修改日期分界从明天起生效，历史日期保持原样。</Text>
    {state.data?.pendingRule && <View className='auth-page__card'><Text>当前分界：{state.data.currentRule.businessDayStart}</Text><Text>待生效分界：{state.data.pendingRule.businessDayStart}</Text></View>}
    {id && <StatusChoices value={form.status} onChange={status => change({ status })} disabled={operation.busy} />}
    {saved && <Text className='access-page__success' aria-live='polite'>{saved}</Text>}
    <Button className={`auth-page__action${operation.busy ? ' auth-page__action--disabled' : ''}`} disabled={operation.busy} loading={operation.busy} onClick={() => void save()}>{operation.busy ? '正在保存…' : '保存门店资料'}</Button>
    <Text className='auth-page__hint'>未保存的内容按账号和门店分别保留24小时。</Text>
  </>}</Page>;
}
