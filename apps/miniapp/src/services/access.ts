import Browser from '../platform/browser';
import type { AccessContext, CreateInvitation, CreateStore, InvitationIssued, InvitationProfile, MemberProfile, PageResult, StoreAccess, StoreProfile, UpdateMember, UpdateStore } from '@store-ledger/contracts';
import { authorizedRequest, sessionGeneration } from './api';
import { publishNavigation } from '../platform/navigation-state';
import { createWorkspaceStorage } from './workspace-storage';
const orgPath = (orgId: string) => '/orgs/' + encodeURIComponent(orgId);
const query = (cursor?: string, management = false) => `?limit=50${cursor ? '&cursor=' + encodeURIComponent(cursor) : ''}${management ? '&management=true' : ''}`;
const pending = new Map<string, Promise<unknown>>();
function sharedRead<T>(key: string, load: () => Promise<T>): Promise<T> {
  const scopedKey = sessionGeneration() + ':' + key;
  if (pending.has(scopedKey)) return pending.get(scopedKey) as Promise<T>;
  const promise = load().finally(() => { if (pending.get(scopedKey) === promise) pending.delete(scopedKey); });
  pending.set(scopedKey, promise); return promise;
}
export const workspace = createWorkspaceStorage({ read: key => Browser.getStorageSync(key), write: (key, value) => Browser.setStorageSync(key, value), remove: key => Browser.removeStorageSync(key) });
export const accessApi = {
  context: () => sharedRead('access', () => authorizedRequest<AccessContext>('/access', 'GET')),
  stores: (org: string, cursor?: string, management = false) => authorizedRequest<PageResult<StoreProfile>>(orgPath(org) + '/stores' + query(cursor, management), 'GET'),
  store: (org: string, store: string) => authorizedRequest<StoreProfile>(orgPath(org) + '/stores/' + store, 'GET'),
  storeContext: (org: string, store: string) => sharedRead('scope:' + org + ':' + store, async () => {
    const generation = sessionGeneration(), result = await authorizedRequest<StoreAccess>(orgPath(org) + '/stores/' + store + '/context', 'GET');
    const selected = workspace.selection(result.userId);
    if (generation === sessionGeneration() && selected?.orgId === result.orgId && selected.storeId === result.store.id) publishNavigation(result, generation);
    return result;
  }),
  createStore: (org: string, input: CreateStore) => authorizedRequest<StoreProfile>(orgPath(org) + '/stores', 'POST', input),
  updateStore: (org: string, store: string, input: UpdateStore) => authorizedRequest<StoreProfile>(orgPath(org) + '/stores/' + store, 'PATCH', input),
  members: (org: string, cursor?: string) => authorizedRequest<PageResult<MemberProfile>>(orgPath(org) + '/members' + query(cursor), 'GET'),
  member: (org: string, member: string) => authorizedRequest<MemberProfile>(orgPath(org) + '/members/' + member, 'GET'),
  updateMember: (org: string, member: string, input: UpdateMember) => authorizedRequest<MemberProfile>(orgPath(org) + '/members/' + member, 'PATCH', input),
  invitations: (org: string, cursor?: string) => authorizedRequest<PageResult<InvitationProfile>>(orgPath(org) + '/invitations' + query(cursor), 'GET'),
  invite: (org: string, input: CreateInvitation) => authorizedRequest<InvitationIssued>(orgPath(org) + '/invitations', 'POST', input),
  revoke: (org: string, invitation: string, version: number) => authorizedRequest<InvitationProfile>(orgPath(org) + '/invitations/' + invitation + '/revoke', 'POST', { version }),
};
export async function managementStores(orgId: string): Promise<StoreProfile[]> {
  let cursor: string | undefined; const items: StoreProfile[] = [];
  do { const page = await accessApi.stores(orgId, cursor, true); items.push(...page.items); cursor = page.nextCursor ?? undefined; } while (cursor);
  return items;
}
// Client operation key is not a credential. All identity/role decisions remain server-side.
export function operationId(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, char => { const n = Math.floor(Math.random() * 16); return (char === 'x' ? n : (n & 3) | 8).toString(16); });
}
