import type { Page } from '@playwright/test';
import type { DocumentRecord, DocumentSave, ItemInput, ItemRecord, MembershipRole, ReportResult, StoreAction, StoreProfile } from '@store-ledger/contracts';

export const ids = { org: '10000000-0000-4000-8000-000000000001', store: '20000000-0000-4000-8000-000000000001', user: '30000000-0000-4000-8000-000000000001', member: '40000000-0000-4000-8000-000000000001', doc: '50000000-0000-4000-8000-000000000001', category: '60000000-0000-4000-8000-000000000001', unit: '70000000-0000-4000-8000-000000000001', item: '80000000-0000-4000-8000-000000000001' };
export async function webFixture(page: Page, role: MembershipRole = 'OWNER') {
  const today = new Date(Date.now() + 28800000).toISOString().slice(0, 10), month = today.slice(0, 7);
  const owner = role === 'OWNER';
  const actions: StoreAction[] = owner ? ['view', 'record', 'review', 'configure', 'settle', 'close', 'payrollDetails', 'export'] : role === 'SHAREHOLDER' ? ['view'] : ['view', 'record'];
  const store: StoreProfile = { id: ids.store, orgId: ids.org, name: '示例·老君堂店', location: '', managerName: '', status: 'ACTIVE', version: 1, memberCount: 3, currentRule: { businessDayStart: '00:00', timezone: 'Asia/Shanghai', effectiveAt: '1970-01-01T00:00:00.000Z', version: 1 }, pendingRule: null, actions };
  const category = { id: ids.category, name: '水电费', parentId: null, status: 'ACTIVE', version: 1 };
  const scope = { userId: ids.user, membershipId: ids.member, orgId: ids.org, role, store };
  const emptyData = { supplierId: null, sourceDocumentId: null, accountId: null, paidAmount: '', note: '', lines: [], customValues: {}, fields: [], supplierName: '', expense: { stage: 'ACTUAL' as const, serviceMonth: month, categoryId: null, employeeId: null, amount: '', payee: '', allocations: [{ storeId: ids.store, weight: '1' }], snapshot: { categoryName: '', categoryVersion: null, employeeName: null, employeeVersion: null, stores: [{ id: ids.store, name: store.name }] } } };
  let doc: DocumentRecord = { id: ids.doc, orgId: ids.org, storeId: ids.store, authorUserId: ids.user, type: 'EXPENSE', status: 'DRAFT', version: 1, businessDate: today, total: '0.00', data: emptyData, returnReason: '', createdAt: today + 'T01:00:00Z', postedAt: null, files: [] };
  const metrics = { gross: '3860.00', refunds: '40.00', netSales: '3820.00', consumption: '1240.00', inventoryVariance: '0.00', contractFees: '229.20', expenses: '420.00', wages: '0.00', settlementAdjustments: '0.00', grossProfit: '2580.00', profit: '1930.80', expectedSettlement: '3590.80', cashIn: '0.00', cashOut: '0.00', cashRestricted: !owner, stockValue: '890.00', hasStock: true, hasSales: true, hasConsumption: true, hasExpenses: true };
  const quality = { missingSalesDays: 1, missingUsageDays: 0, pendingDocuments: 1, pendingCorrections: 0, estimateCount: 0, closedDays: 0, expectedDays: 2, verified: false, policyMissing: false, messages: [] };
  const report: ReportResult = { filter: { start: month + '-01', end: today, storeIds: [ids.store] }, generatedAt: new Date().toISOString(), token: 'a'.repeat(64), metrics, quality, stores: [{ id: ids.store, name: store.name, metrics, quality, versions: [] }], availableStores: [{ id: ids.store, name: store.name, canExport: owner }], asOf: today, products: [], categories: [{ name: '水电费', amount: '420.00' }], stocks: [], unassignedSales: '0.00', unassignedRefunds: '0.00', canExport: owner, basis: '测试接口数据，仅用于界面验证' };
  const recent: DocumentRecord[] = ['水电费', '房租', '员工宿舍'].map((name, index) => ({ ...doc, id: `50000000-0000-4000-8000-00000000000${index + 2}`, status: 'POSTED', postedAt: today + 'T02:00:00Z', total: ['120.00', '200.00', '100.00'][index]!, data: { ...emptyData, expense: { ...emptyData.expense, amount: ['120.00', '200.00', '100.00'][index]!, snapshot: { ...emptyData.expense.snapshot, categoryName: name } } } }));
  const writes: DocumentSave[] = [], unknown: string[] = [];
  const itemWrites: ItemInput[] = [], createdItems: ItemRecord[] = [];
  let failNextFinish = false, missingSales = false;
  await page.addInitScript(({ ids }) => {
    if (!localStorage.getItem('store-ledger:auth:v1')) localStorage.setItem('store-ledger:auth:v1', JSON.stringify({ data: { accessToken: 'a'.repeat(43), refreshToken: 'b'.repeat(43), accessExpiresAt: '2099-01-01', sessionExpiresAt: '2099-02-01' } }));
    localStorage.setItem('store-ledger:selection:v1:' + ids.user, JSON.stringify({ data: { orgId: ids.org, storeId: ids.store } }));
  }, { ids });
  const quote = (input: DocumentSave) => ({ total: input.expense?.amount || null, lines: [], expense: { amount: input.expense?.amount || '0.00', net: input.expense?.amount || '0.00', reversal: '0.00', stage: input.expense?.stage ?? 'ACTUAL', serviceMonth: month, recognizedMonth: month, allocations: [{ storeId: ids.store, storeName: store.name, amount: input.expense?.amount || '0.00', reversed: '0.00', net: input.expense?.amount || '0.00' }] } });
  await page.route('**/api/v1/**', async route => {
    const req = route.request(), url = new URL(req.url()), path = url.pathname, method = req.method();
    const ok = (data: unknown) => route.fulfill({ json: { data, meta: { requestId: 'web-fixture' } } });
    if (path.endsWith('/access')) return ok({ user: { id: ids.user, displayName: '界面验证账号' }, memberships: [{ id: ids.member, orgId: ids.org, organizationName: '示例经营组织', role, canManage: owner }] });
    if (path.endsWith('/context')) return ok(scope);
    if (path.endsWith('/auth/config')) return ok({ passwordLoginEnabled: true, wechatConfigured: false, legalReady: false, terms: null, privacy: null });
    if (path.endsWith('/stores')) return ok({ items: [store], nextCursor: null });
    if (path.endsWith('/reports')) return ok({ ...report, filter: { ...report.filter, start: url.searchParams.get('start') ?? report.filter.start, end: url.searchParams.get('end') ?? report.filter.end }, ...(missingSales ? { metrics: { ...metrics, netSales: '0.00', profit: '-1726.00', gross: '0.00', refunds: '0.00', grossProfit: '0.00', consumption: '0.00', contractFees: '0.00', expenses: '1726.00', expectedSettlement: '0.00', hasSales: false, hasConsumption: false } } : {}) });
    if (path.endsWith('/inventory/accounts')) return ok([]);
    if (path.endsWith('/inventory/stocks')) return ok({ items: [{ itemId: ids.item, name: '鸡腿', quantity: '12.50', value: '187.50', averageCost: '15.00', baseUnitName: 'kg' }], nextCursor: null });
    if (path.endsWith('/workflow/policy')) return ok({ version: 1, allowOwnerSelfReview: true });
    if (path.endsWith('/audit')) return ok([]);
    if (path.endsWith('/catalog/categories')) return ok({ items: [category, { ...category, id: '60000000-0000-4000-8000-000000000002', name: '房租' }, { ...category, id: '60000000-0000-4000-8000-000000000003', name: '员工宿舍' }], nextCursor: null });
    if (path.endsWith('/catalog/units')) return ok({ items: [{ id: ids.unit, name: '公斤', status: 'ACTIVE', version: 1 }], nextCursor: null });
    if (path.endsWith('/catalog/items') && method === 'POST') {
      const input = req.postDataJSON() as ItemInput; itemWrites.push(input);
      const saved: ItemRecord = { id: crypto.randomUUID(), name: input.name, kind: input.kind, baseUnitId: input.baseUnitId, baseUnitName: '公斤', referencePrice: input.referencePrice, units: input.units.map(unit => ({ ...unit, name: '公斤' })), version: 1, status: 'ACTIVE' };
      createdItems.push(saved); return ok(saved);
    }
    if (path.endsWith('/catalog/items')) return ok({ items: [{ id: ids.item, name: url.searchParams.get('kind') === 'PRODUCT' ? '卤鸡腿' : '鸡腿', status: 'ACTIVE', version: 1 }, ...createdItems], nextCursor: null });
    if (path.includes('/catalog/items/')) { const item = createdItems.find(item => path.endsWith('/' + item.id)); if (item) return ok(item); }
    if (path.endsWith('/catalog/items/' + ids.item)) return ok({ id: ids.item, kind: 'MATERIAL', name: '鸡腿', status: 'ACTIVE', version: 1, baseUnitId: ids.unit, baseUnitName: '公斤', referencePrice: null, units: [{ unitId: ids.unit, name: '公斤', factor: '1' }] });
    if (path.endsWith('/workflow/documents') && method === 'GET') return ok({ items: recent, nextCursor: null });
    if (path.endsWith('/workflow/documents') && method === 'POST') return ok(doc);
    if (path.endsWith('/documents/' + ids.doc) && method === 'GET') return ok(doc);
    const existing = recent.find(record => path.endsWith('/documents/' + record.id));
    if (existing && method === 'GET') return ok(existing);
    if (path.endsWith('/preview')) return ok(quote(req.postDataJSON()));
    if (path.endsWith('/finish')) {
      const input = req.postDataJSON() as DocumentSave; writes.push(input);
      if (failNextFinish) { failNextFinish = false; return route.fulfill({ status: 503, json: { error: { code: 'DEPENDENCY_UNAVAILABLE', message: '暂时未能保存，请重试' }, meta: { requestId: 'web-fixture' } } }); }
      const { requestId: _request, version: _version, businessDate, sales: _sales, ...data } = input;
      doc = { ...doc, status: 'POSTED', version: doc.version + 1, businessDate, total: input.expense!.amount, data: { ...doc.data, ...data, lines: [], expense: { ...input.expense!, snapshot: { ...emptyData.expense.snapshot, categoryName: category.name } } } };
      return ok(doc);
    }
    if (path.endsWith('/quote')) return ok(quote({ ...doc.data, businessDate: doc.businessDate, requestId: ids.doc, version: doc.version }));
    if (path.endsWith('/balance')) return ok({ documentId: ids.doc, amount: doc.total, paid: '0.00', balance: doc.total, version: 1, stage: 'ACTUAL', superseded: false, replacementDocumentId: null, payments: [] });
    unknown.push(method + ' ' + path);
    return route.fulfill({ status: 404, json: { error: { code: 'NOT_FOUND', message: '此接口未包含在当前界面测试中' }, meta: { requestId: 'web-fixture' } } });
  });
  return { store, report, writes, itemWrites, unknown, failNextFinish: () => { failNextFinish = true; }, noSales: () => { missingSales = true; } };
}
