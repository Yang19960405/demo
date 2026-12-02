import { useEffect, useId, useRef } from 'react';
import type { TextFieldProps } from './types';
import '../ui.scss';
export default function TextField({ label, value, placeholder = '', hint, error, max = 100, disabled = false, readOnly = false, decimal = false, prominent = false, focus = false, password = false, autoComplete, onConfirm, onChange }: TextFieldProps) {
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => { if (focus) input.current?.focus(); }, [focus]);
  const id = 'field-' + useId().replace(/[^a-zA-Z0-9]/g, '');
  return <div className={'ui-field' + (prominent ? ' ui-field--amount' : '')}><label htmlFor={id}>{label}</label><input ref={input} id={id} className={`ui-field__input${error ? ' ui-field__input--error' : ''}`} type={password ? 'password' : 'text'} autoComplete={autoComplete} autoCapitalize='none' spellCheck={false} onKeyDown={event => { if (event.key === 'Enter' && !event.nativeEvent.isComposing && onConfirm) { event.preventDefault(); onConfirm(); } }} inputMode={decimal ? 'decimal' : 'text'} value={value} maxLength={max} placeholder={placeholder} disabled={disabled} readOnly={readOnly} aria-invalid={Boolean(error)} aria-describedby={hint || error ? id + '-help' : undefined} onChange={event => onChange(event.target.value)} />{(hint || error) && <span id={id + '-help'} className={error ? 'ui-field__error' : 'ui-field__hint'} role={error ? 'alert' : undefined}>{error || hint}</span>}</div>;
}
