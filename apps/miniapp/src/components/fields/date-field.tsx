import { Picker, Text, View } from '@tarojs/components';
import '../ui.scss';
export interface DateFieldProps { label: string; value: string; onChange: (value: string) => void; disabled?: boolean; min?: string; max?: string }
export default function DateField({ label, value, onChange, disabled = false, min = '2000-01-01', max = '2100-12-31' }: DateFieldProps) {
  return <View className='ui-field'><Text>{label}</Text><Picker mode='date' value={value} start={min} end={max} disabled={disabled} onChange={event => onChange(event.detail.value)}><View className='ui-field__input'>{value || '点击选择日期'}</View></Picker></View>;
}
