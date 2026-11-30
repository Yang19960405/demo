import type { ReactNode } from 'react';
export interface SheetProps { open: boolean; title: string; onClose: () => void; children: ReactNode }
export interface SelectionProps { open: boolean; title: string; options: { id: string; label: string; description?: string }[]; value: string | null; onConfirm: (id: string) => void; onClose: () => void; immediate?: boolean; loading?: boolean; error?: string; onRetry?: () => void; createLabel?: string; onCreate?: () => void }
