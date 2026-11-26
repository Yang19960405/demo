import { Text, View } from '@tarojs/components';
import type { ReactNode } from 'react';
import Button from '../platform-button';
import '../ui.scss';
export default function Card({ title, description, children, tone = 'default', onClick, disabled = false }: { title: string; description?: string; children?: ReactNode; tone?: 'default' | 'purchase' | 'sales' | 'expense'; onClick?: (() => void) | undefined; disabled?: boolean }) {
  const content = <><Text className='ui-card__title'>{title}</Text>{description && <Text className='ui-field__hint'>{description}</Text>}{children}</>;
  return onClick ? <Button className={`ui-card ui-card--${tone}`} disabled={disabled} onClick={onClick}>{content}</Button> : <View className={`ui-card ui-card--${tone}`}>{content}</View>;
}
