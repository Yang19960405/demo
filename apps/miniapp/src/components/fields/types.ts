export interface TextFieldProps {
  label: string; value: string; placeholder?: string; hint?: string; error?: string;
  autoComplete?: 'username' | 'current-password' | 'new-password' | 'off';
  password?: boolean; onConfirm?: () => void;
  max?: number; disabled?: boolean; readOnly?: boolean; decimal?: boolean; prominent?: boolean; focus?: boolean; onChange: (value: string) => void;
}
