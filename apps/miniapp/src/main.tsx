import { Component, lazy, Suspense, useSyncExternalStore } from 'react';
import type { ComponentType, ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import Browser, { routeSnapshot, subscribeRoute } from './platform/browser';
import { BrowserDialogs } from './platform/dialogs';
import './styles/theme';
import './features/auth/auth.scss';
import './features/stores/stores.scss';
import './features/ledger/ledger.scss';
import './styles/web.scss';

const pages = import.meta.glob<{ default: ComponentType }>('./pages/*/index.tsx');
const routes = Object.fromEntries(Object.entries(pages).map(([path, load]) => [path.replace('./', '/').replace('.tsx', ''), lazy(load)]));
class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? <main className='auth-page'><h1>页面暂时无法打开</h1><p>已保存的账目和草稿不受影响。</p><button className='auth-page__action' onClick={() => location.reload()}>重新加载</button></main> : this.props.children; }
}
function App() {
  const route = useSyncExternalStore(subscribeRoute, routeSnapshot), path = route.split('?')[0]!;
  const Screen = routes[path];
  return <><ErrorBoundary key={route}><Suspense fallback={<main className='web-loading' role='status'><div className='web-skeleton' /><div className='web-skeleton' /><span>正在载入</span></main>}>
    {Screen ? <div data-route={path}><Screen /></div> : <main className='auth-page'><h1>页面不存在</h1><button className='auth-page__action' onClick={() => void Browser.redirectTo({ url: '/pages/stores/index' })}>返回门店</button></main>}
  </Suspense></ErrorBoundary><BrowserDialogs /></>;
}
createRoot(document.getElementById('app')!).render(<App />);
