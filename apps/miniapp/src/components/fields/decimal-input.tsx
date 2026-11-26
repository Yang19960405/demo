import { useState } from 'react';
import TextField from './text-field';
import type { TextFieldProps } from './types';
export default function DecimalInput({ scale = 2, unit, ...props }: Omit<TextFieldProps, 'decimal'> & { scale?: number; unit?: string }) {
  const [error, setError] = useState('');
  return <TextField {...props} decimal label={unit ? `${props.label}（${unit}）` : props.label} error={error || props.error || ''} max={20} onChange={value => {
    const normalized = value.replace(/[０-９]/g, char => String.fromCharCode(char.charCodeAt(0) - 65248)).replace(/。/g, '.').replace(/^\./, '0.');
    if (!new RegExp(`^\\d{0,12}(?:\\.\\d{0,${scale}})?$`).test(normalized)) { setError(`只填数字，最多${scale}位小数`); return; }
    setError(''); props.onChange(normalized);
  }} />;
}
