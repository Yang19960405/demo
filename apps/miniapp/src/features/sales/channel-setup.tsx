import { useState } from 'react';
import { Text, View } from '@tarojs/components';
import type { FeeInput, FeeRecord, StoreAccess } from '@store-ledger/contracts';
import { feeInputSchema } from '@store-ledger/contracts';
import Sheet from '../../components/selection-panel/sheet';
import { catalogApi } from '../../services/catalog';
import { operationId } from '../../services/access';
import { errorMessage } from '../../services/api';
import { Button, DateField, DecimalInput, Feedback, Field, useOperation } from '../ledger/shared';
import './sales.scss';

export default function ChannelSetup({ scope, date, channel = '', onClose, onSaved }: {
  scope: StoreAccess; date: string; channel?: string;
  onClose: () => void; onSaved: (record: FeeRecord) => Promise<void>;
}) {
  const [form, setForm] = useState<FeeInput>(() => ({ requestId: operationId(), channel, percentage: '', base: 'NET_SALES', period: 'DAILY', startsOn: date, endsBefore: null }));
  const [deduction, setDeduction] = useState<'NONE' | 'RATE' | null>(null), [details, setDetails] = useState(false), [error, setError] = useState('');
  const operation = useOperation(failure => setError(errorMessage(failure)));
  function change(values: Partial<FeeInput>) { setError(''); setForm(value => ({ ...value, ...values, requestId: operationId() })); }
  async function save() {
    if (!deduction) { setError('请选择“不扣点”或“按比例扣”'); return; }
    const parsed = feeInputSchema.safeParse(form);
    if (!parsed.success) { setError('请填写渠道名称、扣点和生效日期'); return; }
    if (form.startsOn > date) { setError('生效日期不能晚于这笔营业额的日期'); return; }
    // Keep the same request ID for an unchanged retry, including a lost success response.
    const record = await operation.run(() => catalogApi.saveFee(scope.orgId, scope.store.id, parsed.data));
    if (record) await operation.run(() => onSaved(record));
  }
  return <Sheet open title='添加售卖渠道' onClose={() => { if (!operation.busy) onClose(); }}>
    <View className='ui-sheet__content sales-channel-setup'>
      <Text className='sales-caption'>{scope.store.name} · 保存后直接选用</Text>
      <Field label='渠道名称' value={form.channel} placeholder='例如：超市收银、外卖、自营' max={60} disabled={operation.busy} onChange={channel => change({ channel })} />
      <View className='sales-field-group'><Text className='sales-section-title'>这个渠道扣点吗？</Text><View className='sales-choices'>
        <Button selected={deduction === 'NONE'} className={'sales-choice' + (deduction === 'NONE' ? ' sales-choice--selected' : '')} disabled={operation.busy} onClick={() => { setDeduction('NONE'); change({ percentage: '0' }); }}>不扣点</Button>
        <Button selected={deduction === 'RATE'} className={'sales-choice' + (deduction === 'RATE' ? ' sales-choice--selected' : '')} disabled={operation.busy} onClick={() => { setDeduction('RATE'); change({ percentage: deduction === 'RATE' ? form.percentage : '' }); }}>按比例扣</Button>
      </View></View>
      {deduction === 'RATE' && <DecimalInput label='扣几个点' unit='%' scale={6} value={form.percentage} placeholder='按合同填写，例如6表示6%' disabled={operation.busy} onChange={percentage => change({ percentage })} />}
      <View className='sales-rule-summary'><Text className='sales-caption'>{form.base === 'NET_SALES' ? '退款后金额' : '退款前金额'} · {form.period === 'DAILY' ? '按日合计' : '按月合计'}{'\n'}{form.startsOn}起长期有效</Text><Button className='sales-quiet' expanded={details} disabled={operation.busy} onClick={() => setDetails(!details)}>{details ? '收起' : '修改'}</Button></View>
      {details && <View className='sales-field-group'>
        <Text className='sales-section-title'>按哪个金额扣？</Text><View className='sales-choices'>{(['NET_SALES', 'GROSS_SALES'] as const).map(base => <Button key={base} className={'sales-choice' + (form.base === base ? ' sales-choice--selected' : '')} selected={form.base === base} disabled={operation.busy} onClick={() => change({ base })}>{base === 'NET_SALES' ? '退款后金额' : '退款前金额'}</Button>)}</View>
        <Text className='sales-section-title'>按什么周期合计？</Text><View className='sales-choices'>{(['DAILY', 'MONTHLY'] as const).map(period => <Button key={period} className={'sales-choice' + (form.period === period ? ' sales-choice--selected' : '')} selected={form.period === period} disabled={operation.busy} onClick={() => change({ period })}>{period === 'DAILY' ? '按日合计' : '按月合计'}</Button>)}</View>
        <DateField label='从哪天生效' value={form.startsOn} max={date} disabled={operation.busy} onChange={startsOn => change({ startsOn })} />
      </View>}
      {error && <Feedback kind='error' title={error} />}
      <Button className='auth-page__action' disabled={operation.busy} loading={operation.busy} onClick={() => void save()}>保存并选用</Button>
      <Text className='sales-caption'>从生效日起使用，已记好的旧账不变。</Text>
    </View>
  </Sheet>;
}
