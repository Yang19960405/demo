import { createElement } from 'react';
import { ScrollView, Text, View } from '@tarojs/components';
import Button from '../platform-button';
import type { SheetProps } from './types';
import '../ui.scss';
export default function Sheet({ open, title, onClose, children }: SheetProps) {
  return createElement('van-popup', { show: open, position: 'bottom', round: true, catchMove: true, duration: 100, closeOnClickOverlay: false, safeAreaInsetBottom: true, onClose,
    'custom-style': 'max-height:85vh;background:var(--sheet-surface);border-radius:var(--sheet-radius) var(--sheet-radius) 0 0;' },
    <View className='ui-sheet__header'><Text className='ui-card__title'>{title}</Text><Button className='auth-page__link' onClick={onClose}>取消</Button></View>,
    <ScrollView scrollY className='ui-sheet__body' style={{ height: '65vh' }}>{children}</ScrollView>);
}
