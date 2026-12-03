import { useEffect, useId, useRef } from 'react';
import type { TextFieldProps } from './types';
import '../ui.scss';
export default function TextField({ label, value, placeholder = '', hint, error, max = 100, disabled = false, readOnly = false, decimal = false, prominent = false, focus = false, password = false, autoComplete, onConfirm, onChange }: TextFieldProps) {
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => { if (focus) input.current?.focus(); }, [focus]);
  function revealEditingField() {
    requestAnimationFrame(() => {
      const node=input.current;
      if(!node||document.activeElement!==node||node.closest('.ui-sheet'))return;
      const page=node.closest('.access-page'),footer=page?.querySelector('.ledger-complete');
      if(!footer||!footer.getClientRects().length)return;
      const field=node.closest('.ui-field')!,rect=field.getBoundingClientRect(),limit=footer.getBoundingClientRect().top;
      const gap=parseFloat(getComputedStyle(document.documentElement).fontSize)*.75;
      if(rect.bottom>limit-gap)window.scrollBy({top:rect.bottom-limit+gap,behavior:'auto'});
    });
  }
  useEffect(()=>{const viewport=window.visualViewport;viewport?.addEventListener('resize',revealEditingField);return()=>viewport?.removeEventListener('resize',revealEditingField);},[]);
  const id = 'field-' + useId().replace(/[^a-zA-Z0-9]/g, '');
  return <div className={'ui-field' + (prominent ? ' ui-field--amount' : '')}><label htmlFor={id}>{label}</label><input ref={input} id={id} className={`ui-field__input${error ? ' ui-field__input--error' : ''}`} type={password ? 'password' : 'text'} onFocus={revealEditingField} autoComplete={autoComplete} autoCapitalize='none' spellCheck={false} onKeyDown={event => { if (event.key === 'Enter' && !event.nativeEvent.isComposing && onConfirm) { event.preventDefault(); onConfirm(); } }} inputMode={decimal ? 'decimal' : 'text'} value={value} maxLength={max} placeholder={placeholder} disabled={disabled} readOnly={readOnly} aria-invalid={Boolean(error)} aria-describedby={hint || error ? id + '-help' : undefined} onChange={event => {onChange(event.target.value);revealEditingField();}} />{(hint || error) && <span id={id + '-help'} className={error ? 'ui-field__error' : 'ui-field__hint'} role={error ? 'alert' : undefined}>{error || hint}</span>}</div>;
}
