import type { ReactNode } from 'react';

export interface PlatformButtonProps {
  children: ReactNode;
  className?: string;
  hoverClass?: string;
  loading?: boolean;
  disabled?: boolean;
  onClick: () => void;
}
