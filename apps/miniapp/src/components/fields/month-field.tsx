import { useId } from 'react';
export interface MonthFieldProps { label: string; value: string; onChange: (value: string) => void; disabled?: boolean; max?:string }
import '../ui.scss';
export default function MonthField({label,value,onChange,disabled=false,max='2100-12'}:MonthFieldProps){const id='month-'+useId().replace(/[^a-zA-Z0-9]/g,'');return <div className='ui-field'><label htmlFor={id}>{label}</label><input className='ui-field__input' id={id} type='month' min='2000-01' max={max} value={value} disabled={disabled} onChange={e=>onChange(e.target.value)}/></div>;}
