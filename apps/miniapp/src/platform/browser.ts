import { useEffect, useRef, useSyncExternalStore } from 'react';
import { askConfirmation } from './dialogs';

export function routeSnapshot() { return window.location.hash.slice(1) || '/pages/login/index'; }
export function subscribeRoute(listener: () => void) {
  window.addEventListener('hashchange', listener); window.addEventListener('popstate', listener);
  return () => { window.removeEventListener('hashchange', listener); window.removeEventListener('popstate', listener); };
}
export function useRouter() {
  const route = useSyncExternalStore(subscribeRoute, routeSnapshot);
  const url = new URL(route, window.location.origin);
  return { path: url.pathname, params: Object.fromEntries(url.searchParams) as Record<string, string | undefined> };
}
export function useDidShow(callback: () => void) {
  const route = useSyncExternalStore(subscribeRoute, routeSnapshot);
  const latest = useRef(callback); latest.current = callback;
  useEffect(() => {
    latest.current();
    let frame = 0;
    // Re-entering the same hash URL still needs fresh permissions and data.
    // Route changes run this effect; coalesce native same-route reentry events.
    const reentered = () => {
      if (routeSnapshot() !== route) return;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => latest.current());
    };
    const visible = () => { if (document.visibilityState === 'visible') latest.current(); };
    document.addEventListener('visibilitychange', visible);
    window.addEventListener('popstate', reentered);
    window.addEventListener('hashchange', reentered);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener('visibilitychange', visible);
      window.removeEventListener('popstate', reentered);
      window.removeEventListener('hashchange', reentered);
    };
  }, [route]);
}
function navigate(url: string, replace = false, reset = false) {
  if (!/^\/pages\/[a-z-]+\/index(?:\?.*)?$/.test(url)) return Promise.reject(new Error('无效的页面地址'));
  const depth = typeof history.state?.ledgerDepth === 'number' ? history.state.ledgerDepth : 0;
  const state = { ...history.state, ledgerDepth: reset ? 0 : depth + (replace ? 0 : 1) };
  history[replace ? 'replaceState' : 'pushState'](state, '', '#' + url);
  window.dispatchEvent(new HashChangeEvent('hashchange'));
  window.scrollTo({ top: 0, behavior: 'instant' });
  return Promise.resolve();
}
const browser = {
  navigateTo: ({ url }: { url: string }) => navigate(url),
  redirectTo: ({ url }: { url: string }) => navigate(url, true),
  reLaunch: ({ url }: { url: string }) => navigate(url, true, true),
  navigateBack: () => {
    if (!history.state?.ledgerDepth) return Promise.reject(new Error('没有上一页'));
    history.back(); return Promise.resolve();
  },
  getStorageSync(key: string): unknown {
    const raw = localStorage.getItem(key); if (raw === null) return '';
    try {
      const value: unknown = JSON.parse(raw);
      // Accept the previous Taro H5 storage envelope as well as native JSON.
      if (typeof value === 'object' && value !== null && 'data' in value && (Object.keys(value).length === 1 || 'dataType' in value || 'type' in value)) return value.data;
      return value;
    } catch { return raw; }
  },
  setStorageSync(key: string, value: unknown) { localStorage.setItem(key, JSON.stringify({ data: value })); },
  removeStorageSync(key: string) { localStorage.removeItem(key); },
  async request<T>({ url, method, data, header, timeout = 8000 }: {
    url: string; method: string; data?: object; header?: Record<string, string>; timeout?: number;
  }) {
    const controller = new AbortController(), timer = setTimeout(() => controller.abort(), timeout);
    try {
      const response = await fetch(url, { method, ...(data ? { body: JSON.stringify(data) } : {}),
        ...(header ? { headers: header } : {}), signal: controller.signal, cache: 'no-store' });
      const text = await response.text(); let payload: unknown;
      try { payload = JSON.parse(text); } catch { payload = text; }
      return { data: payload as T, statusCode: response.status };
    } finally { clearTimeout(timer); }
  },
  nextTick(callback: () => void) { queueMicrotask(callback); },
  pageScrollTo: ({ scrollTop, duration, selector }: { scrollTop?: number; duration?: number; selector?: string }) => {
    if (selector) document.querySelector(selector)?.scrollIntoView({ behavior: duration ? 'smooth' : 'instant', block: 'start' });
    else window.scrollTo({ top: scrollTop ?? 0, behavior: duration ? 'smooth' : 'instant' });
    return Promise.resolve();
  },
  async setClipboardData({ data }: { data: string }) {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(data);
    const input = document.createElement('textarea'), previous = document.activeElement;
    input.value = data; input.style.position = 'fixed'; input.style.opacity = '0';
    document.body.appendChild(input); input.select(); const copied = document.execCommand('copy'); input.remove();
    if (previous instanceof HTMLElement) previous.focus();
    if (!copied) throw new Error('复制未成功，请手动复制');
  },
  showModal: async ({ title, content, confirmText, cancelText }: { title: string; content: string; confirmText?: string; cancelText?: string; confirmColor?: string; cancelColor?: string }) => {
    return { confirm: await askConfirmation({ title, content, ...(confirmText ? { confirmText } : {}), ...(cancelText ? { cancelText } : {}) }) };
  },
  async showToast({ title }: { title: string; icon?: string }) {
    window.dispatchEvent(new CustomEvent('ledger:toast', { detail: title }));
  },
};
export default browser;
