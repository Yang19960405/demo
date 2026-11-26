export interface TextFieldProps {
  label: string; value: string; placeholder?: string; hint?: string; error?: string;
  max?: number; disabled?: boolean; readOnly?: boolean; decimal?: boolean; focus?: boolean; onChange: (value: string) => void;
}
