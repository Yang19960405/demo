import WarmIcon from '../warm/icon';
import type {WarmIconName} from '../warm/icon';
import { Text, View } from '../../platform/elements';
import type { ReactNode } from 'react';
import { ChevronRight } from 'lucide-react';
import Button from '../platform-button';
import '../ui.scss';
export default function Card({ title, description, children, tone = 'default', variant = 'row', icon, onClick, disabled = false }: { title: string; description?: string; children?: ReactNode; tone?: 'default' | 'purchase' | 'sales' | 'expense'; variant?: 'row' | 'surface'; icon?: WarmIconName; onClick?: (() => void) | undefined; disabled?: boolean }) {
  const content = <><Text className='ui-card__title'>{title}</Text>{description && <Text className='ui-field__hint'>{description}</Text>}{children}</>;
  return onClick ? <Button className={`ui-card ui-card--${tone} ui-card--${variant} ui-card--link`} disabled={disabled} onClick={onClick}>{icon&&<WarmIcon name={icon} className='ui-card__icon'/>}<div className='ui-card__body'>{content}</div><ChevronRight className='ui-card__chevron' aria-hidden='true' /></Button> : <View className={`ui-card ui-card--${tone} ui-card--${variant}`}>{content}</View>;
}
