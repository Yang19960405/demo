import { useId } from 'react';
import { Input, Label, Text, View } from '@tarojs/components';
import type { TextFieldProps } from './types';
import '../ui.scss';
export default function TextField({ label, value, placeholder = '', hint, error, max = 100, disabled = false, readOnly = false, decimal = false, focus = false, password = false, onConfirm, onChange }: TextFieldProps) {
  const id = 'field-' + useId().replace(/[^a-zA-Z0-9]/g, '');
  return <View className='ui-field'><Label for={id}>{label}</Label><Input id={id} className={`ui-field__input${error ? ' ui-field__input--error' : ''}`} password={password} {...(onConfirm ? { onConfirm } : {})} type={decimal ? 'digit' : 'text'} value={value} maxlength={max} placeholder={placeholder} disabled={disabled || readOnly} focus={focus} adjustPosition cursorSpacing={32} onInput={event => onChange(event.detail.value)} />{(hint || error) && <Text className={error ? 'ui-field__error' : 'ui-field__hint'}>{error || hint}</Text>}</View>;
}
