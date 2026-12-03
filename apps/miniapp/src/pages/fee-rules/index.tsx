import WarmRow from '../../components/warm/row';
import WarmContext from '../../components/warm/context';
import Details from '../../components/details';
import { useEffect, useState } from 'react';
import { Text, View } from '../../platform/elements';
import Browser, { useRouter } from '../../platform/browser';
import type { FeePreviewResult, FeeRecord, PageResult, StoreAccess } from '@store-ledger/contracts';
import { feeInputSchema, feeReplaceSchema, feePreviewSchema } from '@store-ledger/contracts';
import { Page, Button, Consent, useAccessPage, useOperation } from '../../features/stores/shared';
import { selectedCatalogStore } from '../../features/catalog/shared';
import { catalogApi } from '../../services/catalog';
import { accessApi, operationId, workspace } from '../../services/access';
import { ApiError } from '../../services/api';
import DecimalInput from '../../components/fields/decimal-input';
import TextField from '../../components/fields/text-field';
import DateField from '../../components/fields/date-field';
import SelectionPanel from '../../components/selection-panel';
import Card from '../../components/card';
type Data = { scope: StoreAccess; records: PageResult<FeeRecord> };
type Form = { userId: string; storeId: string; requestId: string; replaceId: string | null; version: number; channel: string; base: 'NET_SALES' | 'GROSS_SALES'; percentage: string; period: 'DAILY' | 'MONTHLY'; startsOn: string; endsBefore: string; finite: boolean; grossSales: string; refunds: string };
const baseLabels = { NET_SALES: '退款后的净营业额', GROSS_SALES: '退款前的销售额' }, periodLabels = { DAILY: '按日合计计提', MONTHLY: '按月合计计提' };
export default function FeeRulesPage() {
  const { orgId, sourceStoreId } = useRouter().params;
  const page = useAccessPage<Data>(orgId, true, async (context, org) => { const scope = sourceStoreId && org ? await accessApi.storeContext(org.orgId, sourceStoreId) : await selectedCatalogStore(context, org); return { scope, records: await catalogApi.fees(scope.orgId, scope.store.id) }; });
  const state = page.state, operation = useOperation(page.report, page.revision, page.clearError), [form, setForm] = useState<Form | null>(null), [trial, setTrial] = useState<FeePreviewResult | null>(null), [picker, setPicker] = useState<'base' | 'period' | null>(null);
  const scope = state ? { userId: state.context.user.id, orgId: state.data.scope.orgId, storeId: state.data.scope.store.id } : null;
  useEffect(() => {
    if (!state || !scope) return;
    const draft = workspace.draft<Form>(scope, 'fee-rule');
    if (draft && draft.userId === scope.userId && draft.storeId === scope.storeId && typeof draft.requestId === 'string' && typeof draft.channel === 'string' && typeof draft.percentage === 'string' && typeof draft.startsOn === 'string' && typeof draft.endsBefore === 'string' && typeof draft.grossSales === 'string' && typeof draft.refunds === 'string' && ['NET_SALES','GROSS_SALES'].includes(draft.base) && ['DAILY','MONTHLY'].includes(draft.period)) setForm(draft);
    else setForm(null); setTrial(null);
  }, [state?.context.user.id, state?.data.scope.store.id]);
  function open(rule?: FeeRecord) {
    if (!state || !scope) return;
    const value: Form = { userId: scope.userId, storeId: scope.storeId, requestId: operationId(), replaceId: rule?.id ?? null, version: rule?.version ?? 1, channel: rule?.channel ?? '', base: rule?.base ?? 'NET_SALES', percentage: rule?.percentage ?? '', period: rule?.period ?? 'DAILY', startsOn: '', endsBefore: rule?.endsBefore ?? '', finite: Boolean(rule?.endsBefore), grossSales: '', refunds: '0' };
    setForm(value); setTrial(null); workspace.saveDraft(scope, 'fee-rule', value);
  }
  function change(changes: Partial<Form>) { if (!form || !scope || operation.busy) return; const next = { ...form, ...changes }; setForm(next); setTrial(null); workspace.saveDraft(scope, 'fee-rule', next); }
  async function preview() {
    if (!form || !state) return;
    const parsed = feePreviewSchema.safeParse({ base: form.base, percentage: form.percentage, period: form.period, grossSales: form.grossSales, refunds: form.refunds });
    if (!parsed.success) { page.report(new ApiError('INPUT_VALIDATION_FAILED', '请填写扣点、营业额和退款金额')); return; }
    const result = await operation.run(() => catalogApi.feePreview(state.data.scope.orgId, state.data.scope.store.id, parsed.data)); if (result) setTrial(result);
  }
  async function save() {
    if (!form || !state || !scope) return;
    const body = { channel: form.channel, base: form.base, percentage: form.percentage, period: form.period, startsOn: form.startsOn, endsBefore: form.finite ? form.endsBefore : null, requestId: form.requestId, ...(form.replaceId ? { version: form.version } : {}) };
    const parsed = (form.replaceId ? feeReplaceSchema : feeInputSchema).safeParse(body);
    if (!parsed.success) { page.report(new ApiError('INPUT_VALIDATION_FAILED', '请检查渠道、扣点和生效日期；停止日期要晚于开始日期')); return; }
    const result = await operation.run(() => catalogApi.saveFee(state.data.scope.orgId, state.data.scope.store.id, parsed.data, form.replaceId ?? undefined));
    if (!result) return; workspace.clearDraft(scope, 'fee-rule'); setForm(null); setTrial(null); void page.reload();
  }
  async function more() { if (!state?.data.records.nextCursor) return; const result = await operation.run(() => catalogApi.fees(state.data.scope.orgId, state.data.scope.store.id, state.data.records.nextCursor!)); if (result) page.updateData({ ...state.data, records: { items: [...state.data.records.items, ...result.items], nextCursor: result.nextCursor } }); }
  function reload() { if (scope) workspace.clearDraft(scope, 'fee-rule'); setForm(null); setTrial(null); void page.reload(); }
  return <Page title={form && form.storeId === scope?.storeId ? form.replaceId ? '调整后续扣费' : '添加售卖渠道' : '售卖渠道与扣点'} loading={page.loading} error={page.error} reload={reload}>{state && <>
    <WarmContext name={state.data.scope.store.name} action='切换门店' onClick={()=>void Browser.navigateTo({url:'/pages/stores/index?orgId='+state.data.scope.orgId})}/>
    {form && form.userId === scope?.userId && form.storeId === scope?.storeId ? <>
      {form.replaceId && <Text className='ui-field__hint'>原费率保留到新规则开始前；新日期须为未来日期，已记账的旧单据保持原快照。</Text>}
      <TextField label='适用渠道' value={form.channel} onChange={channel => change({ channel })} placeholder='例如：超市前台、线上' max={60} disabled={operation.busy || Boolean(form.replaceId)} />
      <Card title='计费基数' description={baseLabels[form.base]} disabled={operation.busy} onClick={() => setPicker('base')} />
      <DecimalInput label='扣点比例' unit='%' value={form.percentage} onChange={percentage => change({ percentage })} scale={6} placeholder='按合同填写，0表示不扣点' disabled={operation.busy} />
      <Card title='计提方式' description={periodLabels[form.period]} disabled={operation.busy} onClick={() => setPicker('period')} />
      <DateField label='生效日期' value={form.startsOn} onChange={startsOn => change({ startsOn })} disabled={operation.busy} />
      <Consent checked={form.finite} disabled={operation.busy} onChange={finite => change({ finite })}><Text>设置停止生效日期</Text></Consent>
      {form.finite && <DateField label='失效日期' value={form.endsBefore} onChange={endsBefore => change({ endsBefore })} disabled={operation.busy} />}
      <Details title='扣费试算'><Text className='ui-field__hint'>填写同一周期的销售与退款，金额自动四舍五入到分。</Text>
        <DecimalInput label='退款前销售额' unit='元' value={form.grossSales} onChange={grossSales => change({ grossSales })} placeholder='填本期销售额' disabled={operation.busy} />
        <DecimalInput label='退款金额' unit='元' value={form.refunds} onChange={refunds => change({ refunds })} disabled={operation.busy} />
        <Button className='auth-page__link' disabled={operation.busy} onClick={() => void preview()}>查看试算结果</Button>
        {trial && <><Text>计费基数：{trial.basis}元</Text><Text>应扣：{trial.charge}元</Text><Text>应结算：{trial.expectedSettlement}元</Text></>}
      </Details>
      <Button className='auth-page__action' disabled={operation.busy} loading={operation.busy} onClick={() => void save()}>保存新规则</Button>
      <Button className='auth-page__link' disabled={operation.busy} onClick={() => { if (scope) workspace.clearDraft(scope, 'fee-rule'); setForm(null); setTrial(null); }}>取消编辑</Button>
    </> : <>
      <div className='warm-list'>{state.data.records.items.map(rule=><WarmRow key={rule.id} icon='cart' title={rule.channel} description={baseLabels[rule.base]+' × '+rule.percentage+'% · '+periodLabels[rule.period]}><span className='warm-row__description'>{rule.startsOn}起{rule.endsBefore?'，至'+rule.endsBefore+'前':'，长期有效'}</span>{state.data.scope.store.actions.includes('configure')&&<Button className='warm-inline-link' onClick={()=>open(rule)}>从新日期调整</Button>}</WarmRow>)}</div>
      {!state.data.records.items.length && <Text>还没有售卖渠道，请先添加。</Text>}
      {state.data.records.nextCursor && <Button className='auth-page__link' disabled={operation.busy} onClick={() => void more()}>查看更多规则</Button>}
      {state.data.scope.store.actions.includes('configure') && <Button className='auth-page__action' onClick={() => open()}>添加售卖渠道</Button>}
    </>}
    <SelectionPanel open={Boolean(picker)} title={picker === 'base' ? '选择计费金额' : '选择计提方式'} options={Object.entries(picker === 'base' ? baseLabels : periodLabels).map(([id, label]) => ({ id, label }))} value={form ? picker === 'base' ? form.base : form.period : null} onClose={() => setPicker(null)} onConfirm={value => { if (picker === 'base') change({ base: value as Form['base'] }); else change({ period: value as Form['period'] }); setPicker(null); }} />
  </>}</Page>;
}
