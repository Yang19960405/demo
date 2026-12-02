import { useEffect, useState } from 'react';
import { Text, View } from '../../platform/elements';
import Browser, { useRouter } from '../../platform/browser';
import { createPasswordAccountSchema, resetPasswordSchema } from '@store-ledger/contracts';
import type { CreatePasswordAccount, StoreProfile } from '@store-ledger/contracts';
import { passwordApi } from '../../services/password';
import { accessApi, managementStores } from '../../services/access';
import { ApiError } from '../../services/api';
import PasswordField from '../../components/fields/password-field';
import { Button, Field, GrantChoices, Page, RoleChoices, useAccessPage, useOperation } from '../../features/stores/shared';
type Data = { stores: StoreProfile[]; username: string | null; memberName: string; canReset: boolean };
export default function PasswordAccountPage() {
  const { orgId, id } = useRouter().params;
  const page = useAccessPage<Data>(orgId, true, async (_context, org) => {
    if (id) { const [member, login] = await Promise.all([accessApi.member(org!.orgId, id), passwordApi.member(org!.orgId, id)]); return { stores: [], memberName: member.displayName, ...login }; }
    return { stores: (await managementStores(org!.orgId)).filter(s => s.status === 'ACTIVE'), username: null, memberName: '', canReset: true };
  });
  const state = page.state, operation = useOperation(page.report, page.revision, page.clearError);
  const [form, setForm] = useState<CreatePasswordAccount>({ username: '', password: '', memberName: '', role: 'STAFF', grants: [] });
  const [done, setDone] = useState(false);
  useEffect(() => { if (state) { setForm({ username: state.data.username ?? '', password: '', memberName: state.data.memberName, role: 'STAFF', grants: state.data.stores.length === 1 ? [{ storeId: state.data.stores[0]!.id, canExport: false, canViewPayrollDetails: false }] : [] }); setDone(false); } }, [state]);
  function change(patch: Partial<CreatePasswordAccount>) { if (!operation.busy) setForm(v => ({ ...v, ...patch })); }
  async function save() {
    if (!state || !state.data.canReset) return;
    const parsed = id ? resetPasswordSchema.safeParse({ newPassword: form.password, ...(state.data.username ? {} : { username: form.username }) }) : createPasswordAccountSchema.safeParse(form);
    if (!parsed.success) { page.report(new ApiError('INPUT_VALIDATION_FAILED', '请检查账号、称呼和门店；密码需要8—128位')); return; }
    const result = await operation.run(() => id ? passwordApi.reset(state.org!.orgId, id, form.password, state.data.username ? undefined : form.username) : passwordApi.create(state.org!.orgId, form));
    if (result) { setForm(v => ({ ...v, password: '' })); setDone(true); }
  }
  return <Page title={id ? '设置登录密码' : '添加登录账号'} loading={page.loading} error={page.error} reload={page.reload}>{state && <>{done ? <>
    <View className='auth-page__hero'><Text className='auth-page__heading'>{id ? '密码已设置，旧登录已失效' : '账号已添加，可以登录了'}</Text><Text>登录账号：{form.username}</Text><Text className='auth-page__hint'>请把账号和刚设置的密码私下交给本人。</Text></View>
    <Button className='auth-page__action' onClick={() => void Browser.redirectTo({ url: `/pages/members/index?orgId=${state.org!.orgId}` })}>返回成员列表</Button>
  </> : !state.data.canReset ? <Text>不能在这里重置负责人或自己的密码；本人请到“我的”修改。</Text> : <>
    <Text className='auth-page__hint'>{id ? `为${state.data.memberName}设置密码；对方需重新登录，门店权限保留。` : '设置账号、身份和可用门店。'}</Text>
    {!id && <Field label='成员称呼' value={form.memberName} placeholder='例如：陈店长、李股东' max={80} disabled={operation.busy} onChange={memberName => change({ memberName })} />}
    <Field label='登录账号' value={form.username} placeholder='中文、字母、数字均可' max={32} disabled={operation.busy || Boolean(state.data.username)} onChange={username => change({ username })} />
    <PasswordField label={id ? '新密码' : '登录密码'} value={form.password} placeholder='至少8位，最多128位' disabled={operation.busy} onChange={password => change({ password })} />
    {!id && <><RoleChoices value={form.role} disabled={operation.busy} onChange={role => change({ role })} /><GrantChoices stores={state.data.stores} value={form.grants} disabled={operation.busy} onChange={grants => change({ grants })} /></>}
    <Button className='auth-page__action' disabled={operation.busy} loading={operation.busy} onClick={() => void save()}>{operation.busy ? '正在保存…' : id ? '保存新密码' : '添加账号'}</Button>
  </>}</>}</Page>;
}
