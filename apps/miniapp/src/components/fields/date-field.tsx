import { useId } from 'react';
export interface DateFieldProps { label: string; value: string; onChange: (value: string) => void; disabled?: boolean; min?: string; max?: string }
import '../ui.scss';
export default function DateField({ label, value, onChange, disabled = false, min = '2000-01-01', max = '2100-12-31' }: DateFieldProps) {
  const id = 'date-' + useId().replace(/[^a-zA-Z0-9]/g, '');
  return <div className='ui-field'><label htmlFor={id}>{label}</label><input className='ui-field__input' id={id} type='date' value={value} min={min} max={max} disabled={disabled} onChange={event => onChange(event.target.value)} /></div>;
}
