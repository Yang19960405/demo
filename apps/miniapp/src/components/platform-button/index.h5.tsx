import type { PlatformButtonProps } from './types';
import './index.h5.scss';

export default function PlatformButton({ children, className, disabled = false, loading = false, onClick }: PlatformButtonProps) {
  return <button type='button' className={`platform-button ${className ?? ''}`} disabled={disabled} aria-busy={loading} onClick={onClick}>
    {children}
  </button>;
}
