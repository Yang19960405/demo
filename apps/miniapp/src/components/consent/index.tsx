import { Checkbox, CheckboxGroup, Label } from '@tarojs/components';
import { defaultTheme } from '@store-ledger/theme';
import type { ConsentProps } from './types';
export default function Consent({ checked, disabled = false, onChange, children }: ConsentProps) {
  return <CheckboxGroup onChange={event => onChange(event.detail.value.includes('agree'))}>
    <Label className='auth-consent'><Checkbox value='agree' checked={checked} disabled={disabled} color={defaultTheme.color.action} />{children}</Label>
  </CheckboxGroup>;
}
