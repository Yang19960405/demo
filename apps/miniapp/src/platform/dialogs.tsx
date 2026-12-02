import { useEffect, useState } from 'react';
import Sheet from '../components/selection-panel/sheet';
import Button from '../components/platform-button';

type Confirmation = { title: string; content: string; confirmText?: string; cancelText?: string };
let request: (Confirmation & { resolve: (answer: boolean) => void }) | null = null;
const listeners = new Set<() => void>();
export function askConfirmation(options: Confirmation): Promise<boolean> {
  if (request) return Promise.resolve(false);
  return new Promise(resolve => { request = { ...options, resolve }; listeners.forEach(fn => fn()); });
}
export function BrowserDialogs() {
  const [, update] = useState(0);
  const [toast, setToast] = useState('');
  useEffect(() => {
    const change = () => update(value => value + 1); listeners.add(change);
    let timer: ReturnType<typeof setTimeout>;
    const onToast = (event: Event) => { setToast(String((event as CustomEvent).detail)); clearTimeout(timer); timer = setTimeout(() => setToast(''), 3000); };
    const onRouteChange = () => { const pending = request; request = null; pending?.resolve(false); if (pending) listeners.forEach(fn => fn()); };
    window.addEventListener('ledger:toast', onToast);
    window.addEventListener('hashchange', onRouteChange); window.addEventListener('popstate', onRouteChange);
    return () => { listeners.delete(change); window.removeEventListener('ledger:toast', onToast); window.removeEventListener('hashchange', onRouteChange); window.removeEventListener('popstate', onRouteChange); clearTimeout(timer); };
  }, []);
  const finish = (answer: boolean) => { const pending = request; request = null; pending?.resolve(answer); listeners.forEach(fn => fn()); };
  return <>{toast && <div className='web-toast' role='status'>{toast}</div>}<Sheet open={Boolean(request)} title={request?.title ?? ''} onClose={() => finish(false)}><div className='ui-sheet__content'><p>{request?.content}</p><Button className='auth-page__action' onClick={() => finish(true)}>{request?.confirmText ?? '确认'}</Button><Button className='auth-page__link' onClick={() => finish(false)}>{request?.cancelText ?? '取消'}</Button></div></Sheet></>;
}
