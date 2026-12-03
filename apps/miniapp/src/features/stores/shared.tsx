import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { clearNavigation, lockNavigation, navigationSnapshot, subscribeNavigation } from '../../platform/navigation-state';
import type { ReactNode } from 'react';
import { ChevronLeft } from 'lucide-react';
import { Text, View } from '../../platform/elements';
import Browser, { routeSnapshot, useDidShow } from '../../platform/browser';
import LoadingSkeleton from '../../components/loading-skeleton';
import type { AccessContext, AccessMembership, StoreGrant, StoreProfile } from '@store-ledger/contracts';
import { roleLabels } from '@store-ledger/contracts';
import Button from '../../components/platform-button';
import Consent from '../../components/consent';
import TextField from '../../components/fields/text-field';
import Feedback from '../../components/feedback';
import { ApiError, credentials, errorMessage, sessionGeneration } from '../../services/api';
import { accessApi, workspace } from '../../services/access';
import '../auth/auth.scss';
import './stores.scss';
export { Button, Consent, roleLabels };
export const navigate = (path: string, orgId?: string, id?: string) => void Browser.navigateTo({ url: `/pages/${path}/index${orgId ? '?orgId=' + encodeURIComponent(orgId) : ''}${id ? '&id=' + encodeURIComponent(id) : ''}` });
export type PageLoadOptions = { keepContentOnRefresh?: boolean; loadKey?: string };
export function useAccessPage<T>(orgId: string | undefined, ownerOnly: boolean, load: (context: AccessContext, org: AccessMembership | null) => Promise<T>, options: PageLoadOptions = {}) {
  const [state, setState] = useState<{ context: AccessContext; org: AccessMembership | null; data: T } | null>(null);
  const [error, setError] = useState(''); const [loading, setLoading] = useState(true), [refreshing, setRefreshing] = useState(false);
  const loaded = useRef<{ orgId: string | undefined; generation: number } | null>(null);
  const identity = useRef<string | null>(null), sequence = useRef(0), loader = useRef(load); loader.current = load;
  const params = useRef({ orgId, ownerOnly, ...options }); params.current = { orgId, ownerOnly, ...options };
  useEffect(() => () => { sequence.current++; }, []);
  function report(failure: unknown) {
    setError(errorMessage(failure));
    if (failure instanceof ApiError && ['ACCESS_DENIED', 'AUTH_FORBIDDEN', 'AUTH_SESSION_REVOKED', 'AUTH_UNAUTHENTICATED'].includes(failure.code)) {
      if (identity.current) workspace.clearSelection(identity.current); clearNavigation(); loaded.current = null; setState(null);
      if (!credentials()) void Browser.redirectTo({ url: '/pages/login/index' });
    }
  }
  async function reload() {
    const current = ++sequence.current, generation = sessionGeneration();
    const keepContent = Boolean(params.current.keepContentOnRefresh && loaded.current?.orgId === params.current.orgId && loaded.current?.generation === generation);
    setLoading(!keepContent); setRefreshing(keepContent); setError('');
    if (!keepContent) { loaded.current = null; setState(null); }
    if (!credentials()) { loaded.current = null; setState(null); setLoading(false); setRefreshing(false); void Browser.redirectTo({ url: '/pages/login/index' }); return; }
    try {
      const context = await accessApi.context();
      if (current !== sequence.current || generation !== sessionGeneration()) return;
      identity.current = context.user.id;
      const org = context.memberships.find(m => m.orgId === params.current.orgId) ?? (params.current.orgId ? null : context.memberships[0] ?? null);
      if (params.current.orgId && !org) throw new ApiError('ACCESS_DENIED', '门店权限已变化，请重新选店');
      if (params.current.ownerOnly && !org?.canManage) throw new ApiError('ACCESS_DENIED', '当前没有管理权限，请联系负责人');
      const data = await loader.current(context, org);
      if (current !== sequence.current || generation !== sessionGeneration()) return;
      identity.current = context.user.id; loaded.current = { orgId: params.current.orgId, generation }; setState({ context, org, data });
    } catch (failure) { if (current === sequence.current && generation === sessionGeneration()) report(failure); }
    finally { if (current === sequence.current && generation === sessionGeneration()) { setLoading(false); setRefreshing(false); } }
  }
  useDidShow(() => { void reload(); }, options.loadKey);
  function updateData(data: T) { setState(value => value ? { ...value, data } : value); }
  return { state, loading, refreshing, error, report, reload, updateData, revision: () => sequence.current, clearError: () => setError('') };
}
export function useOperation(report: (failure: unknown) => void, revision?: () => number, clearError?: () => void) {
  const [busy, setBusy] = useState(false), working = useRef(false), mounted = useRef(true);
  useEffect(() => () => { mounted.current = false; }, []);
  async function run<T>(operation: () => Promise<T>): Promise<T | undefined> {
    if (working.current) return; const generation = sessionGeneration(), resource = revision?.(); working.current = true; clearError?.(); setBusy(true);
    const unlock = lockNavigation();
    try { const value = await operation(); return generation === sessionGeneration() && resource === revision?.() && mounted.current ? value : undefined; }
    catch (failure) { if (generation === sessionGeneration() && resource === revision?.() && mounted.current) report(failure); }
    finally { unlock(); working.current = false; if (mounted.current) setBusy(false); }
  }
  return { busy, run };
}
export function Page({ title, children, error, loading, refreshing = false, blockWhileRefreshing = true, footer, headerAction, reload, showBack = true }: { title: string; children?: ReactNode; error?: string; loading?: boolean; refreshing?: boolean; blockWhileRefreshing?: boolean; footer?: ReactNode; headerAction?: ReactNode; reload?: () => void; showBack?: boolean }) {
  const path = routeSnapshot().split('?')[0]!;
  const navigation = useSyncExternalStore(subscribeNavigation, navigationSnapshot);
  return <View className='auth-page access-page' data-page={path.split('/')[2]}>
    <header className='access-page__top'>{showBack && <Button className='access-page__back' accessibleName='返回' disabled={navigation.busy > 0} onClick={() => void Browser.navigateBack().catch(() => Browser.redirectTo({ url: '/pages/account/index' }))}><ChevronLeft aria-hidden='true' /><span>返回</span></Button>}<h1 className='auth-page__title'>{title}</h1>{headerAction&&<div className='access-page__tools'>{headerAction}</div>}</header>
    {loading && <LoadingSkeleton variant={path.includes('-edit/') ? 'form' : path.includes('/reports/') ? 'report' : 'list'} />}
    {refreshing && <div className='page-refresh' role='status' aria-label='正在更新' />}
    {error && <Feedback kind='error' title={error} {...(reload ? { action: '重新载入', onAction: reload } : {})} />}
    <div className='access-page__content' aria-busy={Boolean(loading || refreshing)} ref={node => { if (node) node.inert = refreshing && blockWhileRefreshing; }}>{!loading && children}</div>
    {footer}
  </View>;
}
export function Field({ label, value, placeholder, max = 100, onChange, disabled = false }: { label: string; value: string; placeholder: string; max?: number; onChange: (value: string) => void; disabled?: boolean }) {
  return <TextField label={label} value={value} placeholder={placeholder} max={max} disabled={disabled} onChange={onChange} />;
}
export function RoleChoices({ value, onChange, disabled = false }: { value: 'MANAGER' | 'STAFF' | 'SHAREHOLDER'; onChange: (role: 'MANAGER' | 'STAFF' | 'SHAREHOLDER') => void; disabled?: boolean }) {
  return <View className='access-page__group warm-role-group'><Text className='warm-section-label'>选择身份</Text><div className='warm-role-chips'>{(['MANAGER','STAFF','SHAREHOLDER'] as const).map(role=><Button key={role} className={'access-page__choice'+(role===value?' access-page__card--selected':'')} selected={role===value} disabled={disabled} onClick={()=>onChange(role)}>{roleLabels[role]}</Button>)}</div><Text className='auth-page__hint'>{value==='SHAREHOLDER'?'仅查看账目':value==='STAFF'?'查看与录入':'查看、录入与审核'}</Text></View>;
}
export function GrantChoices({ stores, value, onChange, disabled = false }: { stores: StoreProfile[]; value: StoreGrant[]; onChange: (value: StoreGrant[]) => void; disabled?: boolean }) {
  function edit(storeId: string, changes: Partial<StoreGrant>) { if (!disabled) onChange(value.map(g => g.storeId === storeId ? { ...g, ...changes } : g)); }
  return <View className='access-page__group'><Text className='auth-page__heading'>授权门店</Text><Text className='auth-page__hint'>勾选可用门店；工资、导出单独授权。</Text>{!stores.length && <Text>暂无可授权门店，请先新增或启用门店。</Text>}{stores.map(store => {
    const selected = value.find(g => g.storeId === store.id);
    return <View key={store.id} className={`access-page__grant${selected ? ' access-page__card--selected' : ''}`}>
      <Consent disabled={disabled} checked={Boolean(selected)} onChange={checked => { if (!disabled) onChange(checked ? [...value, { storeId: store.id, canViewPayrollDetails: false, canExport: false }] : value.filter(g => g.storeId !== store.id)); }}><Text>{store.name}{store.status === 'DISABLED' ? ' · 已停用，只读' : ''}</Text></Consent>
      {selected && <View className='access-page__grant-options'><Consent disabled={disabled} checked={selected.canViewPayrollDetails} onChange={checked => edit(store.id, { canViewPayrollDetails: checked })}><Text>允许查看个人工资</Text></Consent><Consent disabled={disabled} checked={selected.canExport} onChange={checked => edit(store.id, { canExport: checked })}><Text>允许导出账目</Text></Consent></View>}
    </View>;
  })}</View>;
}
export function StatusChoices({ value, onChange, disabled = false }: { value: 'ACTIVE' | 'DISABLED'; onChange: (value: 'ACTIVE' | 'DISABLED') => void; disabled?: boolean }) {
  return <View className='access-page__group'><Text className='auth-page__heading'>使用状态</Text><View className='access-page__row'>{(['ACTIVE', 'DISABLED'] as const).map(status => <Button key={status} className={`access-page__choice${value === status ? ' access-page__card--selected' : ''}`} disabled={disabled} onClick={() => onChange(status)}>{status === 'ACTIVE' ? '启用' : '停用'}{value === status ? ' · 已选' : ''}</Button>)}</View></View>;
}
