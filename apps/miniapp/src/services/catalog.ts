import type { CatalogBase, CatalogQuery, FeePreviewInput, FeePreviewResult, FeeRecord, ItemRecord, PageResult } from '@store-ledger/contracts';
import { authorizedRequest } from './api';
export type CatalogKind = 'units' | 'suppliers' | 'categories' | 'fields' | 'MATERIAL' | 'PRODUCT';
export const catalogLabels: Record<CatalogKind, string> = { units: '单位', suppliers: '供应商', categories: '花销分类', fields: '补充字段', MATERIAL: '原料', PRODUCT: '商品' };
export const isCatalogKind = (value: string | undefined): value is CatalogKind => Boolean(value && Object.hasOwn(catalogLabels, value));
export const catalogPath = (org: string, store: string) => `/orgs/${encodeURIComponent(org)}/stores/${encodeURIComponent(store)}/catalog`;
const resource = (kind: CatalogKind) => kind === 'MATERIAL' || kind === 'PRODUCT' ? 'items' : kind;
export const catalogApi = {
  list<T extends CatalogBase>(org: string, store: string, kind: CatalogKind, query: Partial<CatalogQuery> = {}): Promise<PageResult<T>> {
    const q = { limit: 50, ...query, ...(kind === 'MATERIAL' || kind === 'PRODUCT' ? { kind } : {}) };
    const search = Object.entries(q).filter(([, v]) => v !== undefined && v !== '').map(([k, v]) => encodeURIComponent(k) + '=' + encodeURIComponent(String(v))).join('&');
    return authorizedRequest(catalogPath(org, store) + '/' + resource(kind) + '?' + search, 'GET');
  },
  get<T extends CatalogBase>(org: string, store: string, kind: CatalogKind, id: string): Promise<T> { return authorizedRequest(catalogPath(org, store) + '/' + resource(kind) + '/' + encodeURIComponent(id), 'GET'); },
  save<T extends CatalogBase>(org: string, store: string, kind: CatalogKind, input: object, id?: string): Promise<T> { return authorizedRequest(catalogPath(org, store) + '/' + resource(kind) + (id ? '/' + encodeURIComponent(id) : ''), id ? 'PATCH' : 'POST', input); },
  fees: (org: string, store: string, cursor?: string) => authorizedRequest<PageResult<FeeRecord>>(catalogPath(org, store) + '/fee-rules?limit=50' + (cursor ? '&cursor=' + encodeURIComponent(cursor) : ''), 'GET'),
  feePreview: (org: string, store: string, input: FeePreviewInput) => authorizedRequest<FeePreviewResult>(catalogPath(org, store) + '/fee-rules/preview', 'POST', input),
  saveFee: (org: string, store: string, input: object, replace?: string) => authorizedRequest<FeeRecord>(catalogPath(org, store) + '/fee-rules' + (replace ? '/' + encodeURIComponent(replace) + '/replace' : ''), 'POST', input),
};
export async function allCatalog<T extends CatalogBase>(org: string, store: string, kind: CatalogKind): Promise<T[]> {
  const items: T[] = []; let cursor: string | undefined;
  do { const page = await catalogApi.list<T>(org, store, kind, cursor ? { cursor } : {}); items.push(...page.items); cursor = page.nextCursor ?? undefined; } while (cursor);
  return items;
}
