import type { HTMLAttributes, ImgHTMLAttributes, InputHTMLAttributes } from 'react';

// Native HTML elements keep the existing domain screens independent of a UI library.
export function View(props: HTMLAttributes<HTMLDivElement>) { return <div {...props} />; }
export function Text(props: HTMLAttributes<HTMLSpanElement>) { return <span {...props} />; }
export function Image({ mode, alt = '', style, ...props }: ImgHTMLAttributes<HTMLImageElement> & { mode?: string }) {
  return <img {...props} alt={alt} style={{ objectFit: mode === 'aspectFill' ? 'cover' : 'contain', ...style }} />;
}
export function Input({ maxlength, onInput, ...props }: Omit<InputHTMLAttributes<HTMLInputElement>, 'onInput'> & {
  maxlength?: number; onInput?: (event: { detail: { value: string } }) => void;
}) {
  return <input {...props} maxLength={maxlength} onChange={event => onInput?.({ detail: { value: event.currentTarget.value } })} />;
}
