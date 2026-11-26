import type { FieldSnapshot } from '@store-ledger/contracts';
import {Button,DateField,DecimalInput,Field} from './shared';
export function CustomFields({ fields, values, extras, disabled, onChange, onChoice }: {
    fields: FieldSnapshot[];
    values: Record<string, string>;
    extras: boolean;
    disabled: boolean;
    onChange: (id: string, value: string) => void;
    onChoice: (id: string) => void;
}) { return <>{fields.filter(f => f.required || extras).map(f => { const label = f.name + (f.required ? '（必填）' : '（选填）'); return f.valueType === 'CHOICE' ? <Button key={f.id} className='access-page__card' disabled={disabled} onClick={() => onChoice(f.id)}>{label}：{values[f.id] || '点这里选择'}</Button> : f.valueType === 'DATE' ? <DateField key={f.id} label={label} value={values[f.id] ?? ''} disabled={disabled} onChange={value => onChange(f.id, value)}/> : f.valueType === 'NUMBER' ? <DecimalInput key={f.id} label={label} value={values[f.id] ?? ''} scale={8} disabled={disabled} onChange={value => onChange(f.id, value)}/> : <Field key={f.id} label={label} value={values[f.id] ?? ''} placeholder='填写说明' disabled={disabled} max={500} onChange={value => onChange(f.id, value)}/>; })}</>; }
