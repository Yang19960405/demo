import { createElement } from 'react';
import type { PlatformButtonProps } from './types';

export default function PlatformButton(props: PlatformButtonProps) {
  const { children, className, disabled, loading, onClick, expanded, selected, accessibleName } = props;
  const action = className?.split(' ').includes('auth-page__action');
  // Vant Weapp exposes ariaLabel, rather than forwarding arbitrary ARIA states.
  const label = accessibleName ?? (typeof children === 'string' ? children : undefined);
  const state = expanded !== undefined ? (expanded ? '，已展开' : '，已收起') : selected ? '，已选中' : '';
  return createElement('van-button', { block: true, 'aria-label': label ? label + state : undefined, disabled: disabled || loading, loading, 'custom-class': className,
    'custom-style': `font-size:var(--font-body);min-height:var(--button-height);width:100%;${action ? disabled || loading ? 'background:var(--color-muted);color:var(--color-secondary);border-color:var(--color-muted);' : 'background:var(--color-action);color:var(--color-onAction);border-color:var(--color-action);' : ''}`, onClick }, children);
}
