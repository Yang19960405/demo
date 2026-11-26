import type { ReactNode } from 'react';
export interface ConsentProps { checked: boolean; disabled?: boolean; onChange: (value: boolean) => void; children: ReactNode }
