import WarmIcon from '../warm/icon';
import type {WarmIconName} from '../warm/icon';
import { useState } from 'react';
import type { ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import { Text, View } from '../../platform/elements';
import Button from '../platform-button';
import './style.scss';
/** Only optional information belongs here. Required fields and blocking warnings stay visible. */
export default function Details({ title, children, defaultOpen = false, icon }: { title: string; children: ReactNode; defaultOpen?: boolean; icon?:WarmIconName }) {
  const [open, setOpen] = useState(defaultOpen);
  return <View className='ui-details'>
    <Button className='ui-details__toggle' expanded={open} accessibleName={title} onClick={() => setOpen(!open)}>
      {icon&&<WarmIcon name={icon} className='warm-row__icon'/>}<Text>{title}</Text><ChevronDown className={'ui-details__chevron' + (open ? ' ui-details__chevron--open' : '')} aria-hidden='true' />
    </Button>
    {open && <View className='ui-details__body'>{children}</View>}
  </View>;
}
