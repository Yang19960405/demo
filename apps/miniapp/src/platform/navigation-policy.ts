export const sections = ['home', 'ledger', 'goods', 'reports', 'manage'] as const;
export type Section = typeof sections[number];
export function routeInfo(route: string) { return new URL(route, 'http://ledger.local'); }
export function sectionForRoute(route: string): Section {
  const url = routeInfo(route), page = url.pathname.split('/')[2];
  if (page === 'store-home') return sections.find(item => item === url.searchParams.get('section')) ?? 'home';
  if (['reports', 'report-entries', 'exports'].includes(page ?? '')) return 'reports';
  if (['inventory', 'catalog-list', 'catalog-edit'].includes(page ?? '')) return 'goods';
  if (['catalog', 'fee-rules', 'employees', 'account', 'password-change', 'help', 'store-manage', 'store-edit', 'members', 'member-edit', 'invitation', 'password-account', 'workflow-settings', 'activity'].includes(page ?? '')) return 'manage';
  return 'ledger';
}
export function rootRoute(orgId: string, section: Section) { return '/pages/store-home/index?orgId=' + encodeURIComponent(orgId) + '&section=' + section; }
export function parentRoute(route: string, tab = sectionForRoute(route)): string | null {
  const url = routeInfo(route), org = url.searchParams.get('orgId');
  if (!org) return null;
  const page = url.pathname.split('/')[2];
  const parents: Record<string, string> = { 'document-edit': 'documents', 'expense-edit': 'expenses', 'sales-edit': 'sales', 'catalog-edit': 'catalog-list', 'store-edit': 'store-manage', 'member-edit': 'members', invitation: 'members', 'password-account': 'members', 'settlement-edit': 'finance', correction: 'closing', 'report-entries': 'reports' };
  const parent = page ? parents[page] : undefined;
  if (!parent) return rootRoute(org, tab);
  const params = new URLSearchParams({ orgId: org });
  for (const key of ['kind', 'start', 'end', 'storeIds', 'month']) { const value = url.searchParams.get(key); if (value) params.set(key, value); }
  return '/pages/' + parent + '/index?' + params;
}
export function isWorkspaceRoute(route: string) { return !['login', 'stores', 'foundation', 'components'].includes(routeInfo(route).pathname.split('/')[2] ?? 'login'); }
