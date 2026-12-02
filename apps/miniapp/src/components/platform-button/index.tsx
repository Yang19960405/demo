import type { PlatformButtonProps } from './types';
import './index.h5.scss';

export default function PlatformButton({ children, className, disabled = false, loading = false, onClick, expanded, selected, accessibleName }: PlatformButtonProps) {
  return <button type='button' className={`platform-button ${className ?? ''}`} disabled={disabled} aria-busy={loading} aria-expanded={expanded} aria-pressed={selected} aria-label={accessibleName} onClick={onClick}>
    {children}
  </button>;
}
