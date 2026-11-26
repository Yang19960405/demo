import { Picker,Text,View } from '@tarojs/components';
import '../ui.scss';
export interface MonthFieldProps{label:string;value:string;onChange:(value:string)=>void;disabled?:boolean}
export default function MonthField({label,value,onChange,disabled=false}:MonthFieldProps){return <View className='ui-field'><Text>{label}</Text><Picker mode='date' fields='month' value={value} start='2000-01' end='2100-12' disabled={disabled} onChange={e=>onChange(e.detail.value.slice(0,7))}><View className='ui-field__input'>{value||'点这里选月份'}</View></Picker></View>;}
