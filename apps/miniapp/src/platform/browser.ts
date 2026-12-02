import { useEffect, useRef, useSyncExternalStore } from 'react';
import { askConfirmation } from './dialogs';
import { parentRoute, rootRoute, routeInfo, sectionForRoute } from './navigation-policy';
import type { Section } from './navigation-policy';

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
export function useDidShow(callback: () => void, watchKey?: string) {
  const route = useSyncExternalStore(subscribeRoute, routeSnapshot);
  const latest = useRef(callback); latest.current = callback;
  useEffect(() => {
    latest.current();
    let frame = 0;
    let lastRoute = routeSnapshot();
    // Re-entering the same hash URL still needs fresh permissions and data.
    // Route changes run this effect; coalesce native same-route reentry events.
    const reentered = (event: Event) => {
      const next = routeSnapshot(), same = next === lastRoute; lastRoute = next;
      if ((event instanceof CustomEvent && event.detail?.navigation === 'tab') || !same) return;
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
  }, [watchKey ?? route]);
}
type TrailEntry = { url: string; tab: Section };
function navigationState() {
  const current = routeSnapshot(), saved = history.state;
  const valid = saved?.ledgerRoute === current;
  const tab: Section = valid ? saved.ledgerTab : sectionForRoute(current);
  const trail: TrailEntry[] = valid && Array.isArray(saved.ledgerTrail) ? saved.ledgerTrail : [];
  return { current, tab, trail };
}
function navigate(url: string, replace = false, reset = false, tabSwitch = false) {
  if (!/^\/pages\/[a-z-]+\/index(?:\?.*)?$/.test(url)) return Promise.reject(new Error('无效的页面地址'));
  const { current, tab: oldTab, trail } = navigationState();
  const destination = routeInfo(url), returningRoot = destination.pathname === '/pages/store-home/index';
  let tab = oldTab;
  if (returningRoot) {
    tab = destination.searchParams.has('section') ? sectionForRoute(url) : routeInfo(current).pathname === '/pages/stores/index' ? 'home' : oldTab;
    const org = destination.searchParams.get('orgId'); if (org) url = rootRoute(org, tab);
    replace = true; reset = true;
  } else if (routeInfo(current).pathname === '/pages/store-home/index' && oldTab === 'home') tab = sectionForRoute(url);
  if (url === current && !tabSwitch && !reset) return Promise.resolve();
  const nextTrail = reset ? [] : replace ? trail : [...trail, { url: current, tab: oldTab }];
  const state = { ...history.state, ledgerRoute: url, ledgerTab: tab, ledgerTrail: nextTrail };
  history[replace ? 'replaceState' : 'pushState'](state, '', '#' + url);
  window.dispatchEvent(new CustomEvent('hashchange', { detail: { navigation: tabSwitch ? 'tab' : 'page' } }));
  window.scrollTo({ top: 0, behavior: 'instant' });
  return Promise.resolve();
}
const browser = {
  navigateTo: ({ url }: { url: string }) => navigate(url),
  redirectTo: ({ url }: { url: string }) => navigate(url, true),
  reLaunch: ({ url }: { url: string }) => navigate(url, true, true),
  switchTab: (section: Section, orgId: string) => navigate(rootRoute(orgId, section), true, true, true),
  navigateBack: () => {
    const { current, tab, trail } = navigationState();
    if (trail.length) { history.back(); return Promise.resolve(); }
    const parent = parentRoute(current, tab);
    return parent && parent !== current ? navigate(parent, true) : Promise.reject(new Error('没有上一页'));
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
  setStorageSync(key: string, value: unknown) { localStorage.setItem(key, JSON.stringify({ data: value })); window.dispatchEvent(new CustomEvent('ledger:storage', { detail: { key } })); },
  removeStorageSync(key: string) { localStorage.removeItem(key); window.dispatchEvent(new CustomEvent('ledger:storage', { detail: { key } })); },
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
