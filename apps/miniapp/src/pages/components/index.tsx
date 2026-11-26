import { useState } from 'react';
import { Text, View } from '@tarojs/components';
import DecimalInput from '../../components/fields/decimal-input';
import TextField from '../../components/fields/text-field';
import Card from '../../components/card';
import Feedback from '../../components/feedback';
import SelectionPanel from '../../components/selection-panel';
import Button from '../../components/platform-button';
import '../../features/auth/auth.scss';
export default function ComponentsPage() {
  const [name, setName] = useState(''), [money, setMoney] = useState(''), [quantity, setQuantity] = useState(''), [open, setOpen] = useState(false), [selection, setSelection] = useState<string | null>(null);
  return <View className='auth-page'><Text className='auth-page__title'>组件预览</Text><Text className='auth-page__hint'>这是组件展示，不保存门店账目。</Text>
    <TextField label='名称' value={name} onChange={setName} placeholder='填写名称' />
    <DecimalInput label='金额' unit='元' value={money} onChange={setMoney} placeholder='0.00' />
    <DecimalInput label='数量' unit='千克' value={quantity} onChange={setQuantity} scale={6} placeholder='填数量' />
    <Card title='选择一项' description={selection ?? '尚未选择'} onClick={() => setOpen(true)} tone='purchase' />
    <Card title='只读卡片' description='正常字色，少量浅彩底色' tone='sales' />
    <Feedback kind='empty' title='还没有记录' detail='录入后，记录会显示在这里。' />
    <Button className='auth-page__action' disabled onClick={() => {}}>暂不能提交</Button><Text className='auth-page__hint'>请先填写完整内容。</Text>
    <SelectionPanel open={open} title='选择名称' value={selection} options={[{ id: '原料一', label: '原料一' }, { id: '原料二', label: '原料二' }]} onClose={() => setOpen(false)} onConfirm={id => { setSelection(id); setOpen(false); }} />
  </View>;
}
