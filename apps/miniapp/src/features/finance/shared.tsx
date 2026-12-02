import { Text, View } from '../../platform/elements';
import type { FundsAccountRecord, ReconciliationQuote } from '@store-ledger/contracts';
import { Button, SelectionPanel } from '../ledger/shared';
import { useState } from 'react';
export const today = () => new Date(Date.now()+28800000).toISOString().slice(0,10);
export const negative = (value: string) => value.startsWith('-') && !/^[-]?0(?:\.0+)?$/.test(value);
export const magnitude = (value: string) => value.replace(/^-/, '');
export function AccountChoice({ accounts, value, onChange, disabled = false }: { accounts: FundsAccountRecord[]; value: string; onChange: (value: string) => void; disabled?: boolean }) {
 const [open,setOpen]=useState(false);
 return <><Button className='access-page__card' disabled={disabled} onClick={()=>setOpen(true)}>收付款账户：{accounts.find(a=>a.id===value)?.name??'请选择收付款账户'}</Button><SelectionPanel immediate open={open} title='选择收付款账户' options={accounts.filter(a=>a.status==='ACTIVE').map(a=>({id:a.id,label:a.name}))} value={value||null} onConfirm={id=>{onChange(id);setOpen(false);}} onClose={()=>setOpen(false)}/></>;
}
export function ReconciliationAmounts({ quote, filled = true }: { quote: ReconciliationQuote; filled?: boolean }) {
 return <View className='ledger-detail'><View className='ledger-context'><Text>本次净营业额</Text><Text>¥{quote.netSales}</Text></View><View className='ledger-context'><Text>按原规则应扣</Text><Text>¥{quote.expectedFee}</Text></View>{filled&&<><View className='ledger-context'><Text>超市实际扣点</Text><Text>¥{quote.actualFee}</Text></View><View className='ledger-context'><Text>扣点差额</Text><Text>¥{quote.feeDifference}</Text></View><View className='ledger-context'><Text>其他扣款</Text><Text>¥{quote.otherTotal}</Text></View><View className='ledger-context'><Text>本次费用调整</Text><Text>¥{quote.adjustment}</Text></View><View className='ledger-context'><Text className='auth-page__heading'>{negative(quote.finalExpected)?'本次应退':'本次应收'}</Text><Text className='ledger-amount'>¥{magnitude(quote.finalExpected)}</Text></View></>}</View>;
}
