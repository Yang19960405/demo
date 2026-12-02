import { useEffect, useState } from 'react';
import { Text, View } from '../../platform/elements';
import Button from '../platform-button';
import TextField from '../fields/text-field';
import Feedback from '../feedback';
import Sheet from './sheet';
import type { SelectionProps } from './types';
export default function SelectionPanel({ open, title, options, value, onConfirm, onClose, loading, error, onRetry, onCreate, createLabel = '新增一项', immediate = false }: SelectionProps) {
  const [draft, setDraft] = useState(value), [search, setSearch] = useState('');
  useEffect(() => { if (open) { setDraft(value); setSearch(''); } }, [open, value]);
  const filtered = options.filter(option => option.label.includes(search.trim()));
  return <Sheet open={open} title={title} onClose={onClose}><View className='ui-sheet__content'><TextField label='搜索名称' placeholder='输入名称查找' value={search} onChange={setSearch} />
    {loading ? <Feedback kind='loading' title='正在读取…' /> : error ? <Feedback kind='error' title={error} action='重新读取' {...(onRetry ? { onAction: onRetry } : {})} /> : filtered.length ? <View className='ui-sheet__options' role='group' aria-label={title}>
      {filtered.map(option => <Button className='ui-sheet__option' selected={draft === option.id} key={option.id} onClick={() => { if (immediate) onConfirm(option.id); else setDraft(option.id); }}><Text>{option.label}{draft === option.id ? ' · 已选' : ''}</Text>{option.description && <Text className='ui-field__hint'>{option.description}</Text>}</Button>)}
    </View> : <Feedback kind='empty' title='没有找到这个名称' detail='可以换个词试试。' />}
    {onCreate && <Button className='auth-page__link' onClick={onCreate}>{createLabel}</Button>}
    {!immediate && !loading && !error && <Text className='ui-field__hint'>{draft ? '已选：' + (options.find(option => option.id === draft)?.label ?? '请重新选择') : '请先选一项，再点确定'}</Text>}
    {!immediate && <Button className='auth-page__action' disabled={!draft || loading || Boolean(error) || !options.some(option => option.id === draft)} onClick={() => { if (draft) onConfirm(draft); }}>确定选择</Button>}
  </View></Sheet>;
}
