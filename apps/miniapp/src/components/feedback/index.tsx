import { Text, View } from '../../platform/elements';
import Button from '../platform-button';
import '../ui.scss';
export default function Feedback({ kind, title, detail, action, onAction }: { kind: 'loading' | 'empty' | 'error' | 'offline' | 'forbidden' | 'conflict' | 'success'; title: string; detail?: string; action?: string; onAction?: () => void }) {
  return <View className={`ui-feedback ui-feedback--${kind}`} aria-live='polite'><Text className='ui-card__title'>{title}</Text>{detail && <Text>{detail}</Text>}{action && onAction && <Button className='auth-page__link' onClick={onAction}>{action}</Button>}</View>;
}
