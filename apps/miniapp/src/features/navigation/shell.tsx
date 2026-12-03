import { useEffect, useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import WarmIcon from '../../components/warm/icon';
import type {WarmIconName} from '../../components/warm/icon';
import Browser, { routeSnapshot, subscribeRoute } from '../../platform/browser';
import { navigationSnapshot, subscribeNavigation, clearNavigation } from '../../platform/navigation-state';
import { isWorkspaceRoute, routeInfo, sectionForRoute, sections } from '../../platform/navigation-policy';
import type { Section } from '../../platform/navigation-policy';
import { accessApi, workspace } from '../../services/access';
import { credentials, sessionGeneration } from '../../services/api';
import Button from '../../components/platform-button';
import './shell.scss';

export default function WorkspaceShell({ children }: { children: ReactNode }) {
  const route = useSyncExternalStore(subscribeRoute, routeSnapshot), navigation = useSyncExternalStore(subscribeNavigation, navigationSnapshot);
  const url = routeInfo(route), orgId = url.searchParams.get('orgId'), path = url.pathname;
  const eligible = isWorkspaceRoute(route);
  useEffect(() => {
    let active = true;
    async function refresh() {
      if (!eligible || !credentials()) { if (!credentials()) clearNavigation(); return; }
      const generation = sessionGeneration();
      try {
        const context = await accessApi.context();
        if (!active || generation !== sessionGeneration()) return;
        const selected = workspace.selection(context.user.id);
        if (!selected || (orgId && selected.orgId !== orgId) || !context.memberships.some(m => m.orgId === selected.orgId)) { clearNavigation(); return; }
        await accessApi.storeContext(selected.orgId, selected.storeId);
      } catch { /* Page loaders retain the actual error and retry controls. */ }
    }
    const changed = (event: Event) => {
      const key = (event as CustomEvent).detail?.key as string | undefined;
      if (key === 'store-ledger:auth:v1' && navigationSnapshot().entry?.generation !== sessionGeneration()) clearNavigation();
      if (key?.startsWith('store-ledger:selection:')) { clearNavigation(); void refresh(); }
    };
    const visible = () => { if (document.visibilityState === 'visible') void refresh(); };
    void refresh(); window.addEventListener('ledger:storage', changed); window.addEventListener('storage', changed); document.addEventListener('visibilitychange', visible);
    return () => { active = false; window.removeEventListener('ledger:storage', changed); window.removeEventListener('storage', changed); document.removeEventListener('visibilitychange', visible); };
  }, [path, orgId, eligible]);
  const entry = navigation.entry, scope = entry?.scope;
  const selected = scope ? workspace.selection(scope.userId) : null;
  const visible = Boolean(eligible && credentials() && entry?.generation === sessionGeneration() && scope && selected?.orgId === scope.orgId && selected.storeId === scope.store.id && (!orgId || orgId === scope.orgId));
  const owner = scope?.role === 'OWNER', canRecord = scope?.store.actions.includes('record');
  const active: Section = path === '/pages/store-home/index' ? sectionForRoute(route) : history.state?.ledgerRoute === route ? history.state.ledgerTab : sectionForRoute(route);
  const labels = { home: '首页', ledger: canRecord ? '记账' : '账目', goods: '货品', reports: '报表', manage: owner ? '管理' : '我的' };
  const icons: Record<Section,WarmIconName> = { home:'home',ledger:'ledger',goods:'goods',reports:'report',manage:'manage' };
  return <div className={visible ? 'app-workspace' : 'app-public'}>{children}{visible && scope && <nav className='workspace-tabs' aria-label='功能分类'>
    {sections.map(section => { const icon = icons[section]; return <Button key={section} className={'workspace-tabs__item' + (active === section ? ' workspace-tabs__item--selected' : '')} accessibleName={labels[section]} selected={active === section} disabled={navigation.busy > 0} onClick={() => void Browser.switchTab(section, scope.orgId)}><WarmIcon name={icon} /><span>{labels[section]}</span></Button>; })}
  </nav>}</div>;
}
