import { useState } from 'react';
import type { ReactNode } from 'react';
import { Text, View } from '@tarojs/components';
import Button from '../platform-button';
import './style.scss';
/** Only optional information belongs here. Required fields and blocking warnings stay visible. */
export default function Details({ title, children, defaultOpen = false }: { title: string; children: ReactNode; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  return <View className='ui-details'>
    <Button className='ui-details__toggle' expanded={open} accessibleName={title} onClick={() => setOpen(!open)}>
      <Text>{title}</Text><Text className='ui-details__state'>{open ? '收起' : '展开'}</Text>
    </Button>
    {open && <View className='ui-details__body'>{children}</View>}
  </View>;
}
