import type { ConsentProps } from './types';
import './index.h5.scss';
export default function Consent({ checked, disabled = false, onChange, children }: ConsentProps) {
  return <label className='auth-consent'><input className='auth-consent__control' type='checkbox' checked={checked} disabled={disabled} onChange={event => onChange(event.target.checked)} />{children}</label>;
}
