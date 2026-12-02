import { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import type { SheetProps } from './types';
import '../ui.scss';
export default function Sheet({ open, title, onClose, children }: SheetProps) {
  const ref = useRef<HTMLDivElement>(null), titleId = useId(), close = useRef(onClose); close.current = onClose;
  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const root = document.getElementById('app'), oldInert = root?.inert, overflow = document.body.style.overflow;
    if (root) root.inert = true; document.body.style.overflow = 'hidden';
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); close.current(); } };
    document.addEventListener('keydown', escape, true);
    const timer = window.setTimeout(() => ref.current?.querySelector<HTMLElement>('input,button')?.focus({ preventScroll: true }), 0);
    return () => { clearTimeout(timer); document.removeEventListener('keydown', escape, true); if (root) root.inert = Boolean(oldInert); document.body.style.overflow = overflow; previous?.focus({ preventScroll: true }); };
  }, [open]);
  if (!open) return null;
  return createPortal(<div className='ui-sheet__overlay' onWheel={event => { if (event.target === event.currentTarget) event.preventDefault(); }}><div ref={ref} role='dialog' aria-modal='true' aria-labelledby={titleId} className='ui-sheet' onKeyDown={event => {
    if (event.key === 'Escape') { event.preventDefault(); onClose(); }
    if (event.key === 'Tab') { const nodes = [...(ref.current?.querySelectorAll<HTMLElement>('input:not(:disabled),button:not(:disabled),[tabindex="0"]') ?? [])]; const first = nodes[0], last = nodes[nodes.length - 1]; if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); } else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); } }
  }}><div className='ui-sheet__header'><h2 id={titleId}>{title}</h2><button className='ui-sheet__cancel' type='button' onClick={onClose}>取消</button></div><div className='ui-sheet__body'>{children}</div></div></div>, document.body);
}
