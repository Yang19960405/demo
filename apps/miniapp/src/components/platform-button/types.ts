import type { ReactNode } from 'react';

export interface PlatformButtonProps {
  children: ReactNode;
  expanded?: boolean;
  selected?: boolean;
  accessibleName?: string;
  className?: string;
  hoverClass?: string;
  loading?: boolean;
  disabled?: boolean;
  onClick: () => void;
}
