import { Inject, Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { Prisma } from '../../generated/prisma/client.js';
import type { Prisma as P, CatalogItem, CatalogUnit, Supplier, ExpenseCategory, FieldDefinition, FeeRule } from '../../generated/prisma/client.js';
import type { CatalogQuery, CatalogBase, UnitInput, UnitUpdate, ItemInput, ItemUpdate, ItemRecord, SupplierInput, SupplierUpdate, CategoryInput, CategoryUpdate, FieldInput, FieldUpdate, FieldRecord, FeeInput, FeeReplace, FeePreviewInput, FeeRecord, FeePreviewResult } from '@store-ledger/contracts';
import { AccessService } from '../access/service.js';
import type { AuthorizedStore } from '../access/service.js';
import { AuthError } from '../auth/error.js';
import { digest } from '../auth/crypto.js';
import { dec, decimalInput, moneyInput, moneyResult, shanghaiToday } from '../../common/decimal.js';
type Tx = P.TransactionClient;
export type SimpleKind = 'units' | 'suppliers' | 'categories' | 'fields';
const conflict = (message = '配置已变化，请重新载入后保存') => new AuthError('CONFIGURATION_CONFLICT', 409, message);
const notFound = () => new AuthError('RESOURCE_NOT_FOUND', 404, '没有找到这项配置');
const date = (value: string) => new Date(value + 'T00:00:00.000Z');
const day = (value: Date) => value.toISOString().slice(0, 10);
@Injectable()
export class CatalogService {
  constructor(@Inject(AccessService) private readonly access: AccessService) {}
  private async write<T>(token: string, org: string, store: string, run: (tx: Tx, scope: AuthorizedStore) => Promise<T>): Promise<T> {
    try { return await this.access.withStoreAccess(token, org, store, 'configure', run, true); }
    catch (error) { if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') throw conflict('这个名称或请求已存在，请重新载入检查'); throw error; }
  }
  private page<T extends { id: string }>(rows: T[], limit: number) { return { items: rows.slice(0, limit), nextCursor: rows.length > limit ? rows[limit - 1]!.id : null }; }
  private where(org: string, query: CatalogQuery) { return { orgId: org, ...(query.cursor ? { id: { gt: query.cursor } } : {}), ...(query.search ? { name: { contains: query.search } } : {}), ...(query.status ? { status: query.status } : {}) }; }
  private base(row: CatalogUnit | Supplier | ExpenseCategory | FieldDefinition): CatalogBase { return { id: row.id, name: row.name, status: row.status, version: row.version }; }
  private supplier(row: Supplier, scope: AuthorizedStore) { return { ...this.base(row), note: row.note, contact: scope.actions.some(action => ['record', 'settle', 'configure'].includes(action)) ? { name: row.contactName, phone: row.phone } : null }; }
  private field(row: FieldDefinition): FieldRecord { return { ...this.base(row), documentType: row.documentType, valueType: row.valueType, required: row.required, sortOrder: row.sortOrder, choices: Array.isArray(row.choices) ? row.choices.filter((v): v is string => typeof v === 'string') : [] }; }
  private async revision(tx: Tx, scope: AuthorizedStore, entityType: string, row: { id: string; version: number }, snapshot: object) {
    await tx.catalogRevision.create({ data: { id: randomUUID(), orgId: scope.orgId, actorUserId: scope.userId, entityType, entityId: row.id, version: row.version, snapshot: JSON.parse(JSON.stringify(snapshot)) } });
  }
  private replay<T extends { requestDigest: string }>(row: T | null, hash: string): T | null {
    if (row && row.requestDigest !== hash) throw new AuthError('IDEMPOTENCY_CONFLICT', 409, '本次请求内容已变化，请重新打开表单'); return row;
  }
  list(token: string, org: string, store: string, kind: SimpleKind, query: CatalogQuery) {
    return this.access.withStoreAccess(token, org, store, 'view', async (tx, scope) => {
      const args = { where: this.where(org, query), orderBy: { id: 'asc' as const }, take: query.limit + 1 };
      if (kind === 'units') { const result = this.page(await tx.catalogUnit.findMany(args), query.limit); return { ...result, items: result.items.map(row => this.base(row)) }; }
      if (kind === 'suppliers') { const result = this.page(await tx.supplier.findMany(args), query.limit); return { ...result, items: result.items.map(row => this.supplier(row, scope)) }; }
      if (kind === 'categories') { const result = this.page(await tx.expenseCategory.findMany(args), query.limit); return { ...result, items: result.items.map(row => ({ ...this.base(row), parentId: row.parentId })) }; }
      const result = this.page(await tx.fieldDefinition.findMany(args), query.limit); return { ...result, items: result.items.map(row => this.field(row)) };
    });
  }
  detail(token: string, org: string, store: string, kind: SimpleKind, id: string) {
    return this.access.withStoreAccess(token, org, store, 'view', async (tx, scope) => {
      const where = { id, orgId: org };
      if (kind === 'units') { const row = await tx.catalogUnit.findFirst({ where }); if (!row) throw notFound(); return this.base(row); }
      if (kind === 'suppliers') { const row = await tx.supplier.findFirst({ where }); if (!row) throw notFound(); return this.supplier(row, scope); }
      if (kind === 'categories') { const row = await tx.expenseCategory.findFirst({ where }); if (!row) throw notFound(); return { ...this.base(row), parentId: row.parentId }; }
      const row = await tx.fieldDefinition.findFirst({ where }); if (!row) throw notFound(); return this.field(row);
    });
  }
  async createUnit(token: string, org: string, store: string, input: UnitInput) {
    return this.write(token, org, store, async (tx, scope) => {
      const { requestId, ...data } = input, hash = digest(JSON.stringify(data));
      const old = this.replay(await tx.catalogUnit.findUnique({ where: { orgId_creationKey: { orgId: org, creationKey: requestId } } }), hash); if (old) return this.base(old);
      const row = await tx.catalogUnit.create({ data: { id: randomUUID(), orgId: org, ...data, creationKey: requestId, requestDigest: hash } });
      const result = this.base(row); await this.revision(tx, scope, 'UNIT', row, result); return result;
    });
  }
  updateUnit(token: string, org: string, store: string, id: string, input: UnitUpdate) {
    return this.write(token, org, store, async (tx, scope) => {
      const before = await tx.catalogUnit.findFirst({ where: { id, orgId: org } }); if (!before) throw notFound(); if (before.version !== input.version) throw conflict();
      if (input.status === 'DISABLED' && await tx.itemUnit.count({ where: { orgId: org, unitId: id, item: { status: 'ACTIVE' } } })) throw conflict('先停用使用这个单位的商品或原料，再停用单位');
      const row = await tx.catalogUnit.update({ where: { id }, data: { name: input.name, status: input.status, version: { increment: 1 } } }); const result = this.base(row); await this.revision(tx, scope, 'UNIT', row, result); return result;
    });
  }
  createSupplier(token: string, org: string, store: string, input: SupplierInput) {
    return this.write(token, org, store, async (tx, scope) => {
      const { requestId, ...data } = input, hash = digest(JSON.stringify(data));
      const old = this.replay(await tx.supplier.findUnique({ where: { orgId_creationKey: { orgId: org, creationKey: requestId } } }), hash); if (old) return this.supplier(old, scope);
      const row = await tx.supplier.create({ data: { id: randomUUID(), orgId: org, ...data, creationKey: requestId, requestDigest: hash } }); const result = this.supplier(row, scope); await this.revision(tx, scope, 'SUPPLIER', row, result); return result;
    });
  }
  updateSupplier(token: string, org: string, store: string, id: string, input: SupplierUpdate) {
    return this.write(token, org, store, async (tx, scope) => {
      const before = await tx.supplier.findFirst({ where: { id, orgId: org } }); if (!before) throw notFound(); if (before.version !== input.version) throw conflict();
      const { version: _, ...data } = input; const row = await tx.supplier.update({ where: { id }, data: { ...data, version: { increment: 1 } } }); const result = this.supplier(row, scope); await this.revision(tx, scope, 'SUPPLIER', row, result); return result;
    });
  }
  private async parent(tx: Tx, org: string, parentId: string | null, selfId?: string, status?: string) {
    if (!parentId) return;
    const parent = await tx.expenseCategory.findFirst({ where: { id: parentId, orgId: org, status: 'ACTIVE', parentId: null } });
    if (!parent || parentId === selfId || (selfId && await tx.expenseCategory.count({ where: { orgId: org, parentId: selfId } }))) throw conflict('分类最多两层，请选择启用中的大类');
  }
  createCategory(token: string, org: string, store: string, input: CategoryInput) {
    return this.write(token, org, store, async (tx, scope) => {
      const { requestId, ...data } = input, hash = digest(JSON.stringify(data));
      const old = this.replay(await tx.expenseCategory.findUnique({ where: { orgId_creationKey: { orgId: org, creationKey: requestId } } }), hash); if (old) return { ...this.base(old), parentId: old.parentId };
      await this.parent(tx, org, data.parentId);
      const row = await tx.expenseCategory.create({ data: { id: randomUUID(), orgId: org, ...data, creationKey: requestId, requestDigest: hash } }); const result = { ...this.base(row), parentId: row.parentId }; await this.revision(tx, scope, 'CATEGORY', row, result); return result;
    });
  }
  updateCategory(token: string, org: string, store: string, id: string, input: CategoryUpdate) {
    return this.write(token, org, store, async (tx, scope) => {
      const before = await tx.expenseCategory.findFirst({ where: { id, orgId: org } }); if (!before) throw notFound(); if (before.version !== input.version) throw conflict();
      await this.parent(tx, org, input.parentId, id);
      if (input.status === 'DISABLED' && await tx.expenseCategory.count({ where: { orgId: org, parentId: id, status: 'ACTIVE' } })) throw conflict('请先停用下面的子分类');
      const { version: _, ...data } = input; const row = await tx.expenseCategory.update({ where: { id }, data: { ...data, version: { increment: 1 } } }); const result = { ...this.base(row), parentId: row.parentId }; await this.revision(tx, scope, 'CATEGORY', row, result); return result;
    });
  }
  private validateField(input: FieldInput | FieldUpdate) {
    if (input.valueType === 'CHOICE' ? !input.choices.length || new Set(input.choices).size !== input.choices.length : input.choices.length > 0) throw new AuthError('INPUT_VALIDATION_FAILED', 422, '单选字段请填写不重复的选项，其他类型无需选项');
  }
  createField(token: string, org: string, store: string, input: FieldInput) {
    return this.write(token, org, store, async (tx, scope) => {
      const { requestId, ...data } = input, hash = digest(JSON.stringify(data));
      const old = this.replay(await tx.fieldDefinition.findUnique({ where: { orgId_creationKey: { orgId: org, creationKey: requestId } } }), hash); if (old) return this.field(old);
      this.validateField(input); const row = await tx.fieldDefinition.create({ data: { id: randomUUID(), orgId: org, ...data, creationKey: requestId, requestDigest: hash } }); const result = this.field(row); await this.revision(tx, scope, 'FIELD', row, result); return result;
    });
  }
  updateField(token: string, org: string, store: string, id: string, input: FieldUpdate) {
    return this.write(token, org, store, async (tx, scope) => {
      const before = await tx.fieldDefinition.findFirst({ where: { id, orgId: org } }); if (!before) throw notFound(); if (before.version !== input.version) throw conflict();
      if (before.documentType !== input.documentType) throw conflict('记录类型不能直接改变，请新增字段'); this.validateField(input);
      const { version: _, ...data } = input; const row = await tx.fieldDefinition.update({ where: { id }, data: { ...data, version: { increment: 1 } } }); const result = this.field(row); await this.revision(tx, scope, 'FIELD', row, result); return result;
    });
  }
  private item(row: CatalogItem & { baseUnit: CatalogUnit; units: { unitId: string; factor: Prisma.Decimal; unit: CatalogUnit }[] }): ItemRecord {
    return { id: row.id, name: row.name, status: row.status, version: row.version, kind: row.kind, baseUnitId: row.baseUnitId, baseUnitName: row.baseUnit.name,
      referencePrice: row.referencePrice?.toFixed(8) ?? null, units: row.units.map(u => ({ unitId: u.unitId, name: u.unit.name, factor: u.factor.toFixed(8) })) };
  }
  items(token: string, org: string, store: string, query: CatalogQuery) {
    return this.access.withStoreAccess(token, org, store, 'view', async tx => {
      const rows = await tx.catalogItem.findMany({ where: { ...this.where(org, query), ...(query.kind ? { kind: query.kind } : {}) }, include: { baseUnit: true, units: { include: { unit: true } } }, orderBy: { id: 'asc' }, take: query.limit + 1 });
      const result = this.page(rows, query.limit); return { ...result, items: result.items.map(row => this.item(row)) };
    });
  }
  itemDetail(token: string, org: string, store: string, id: string) {
    return this.access.withStoreAccess(token, org, store, 'view', async tx => {
      const row = await tx.catalogItem.findFirst({ where: { id, orgId: org }, include: { baseUnit: true, units: { include: { unit: true } } } });
      if (!row) throw notFound(); return this.item(row);
    });
  }
  private async units(tx: Tx, org: string, input: ItemInput | ItemUpdate) {
    if (new Set(input.units.map(u => u.unitId)).size !== input.units.length) throw conflict('单位不能重复');
    const base = input.units.find(u => u.unitId === input.baseUnitId); if (!base || !dec(base.factor).equals(1)) throw conflict('基本单位的换算必须为1');
    const count = await tx.catalogUnit.count({ where: { orgId: org, id: { in: input.units.map(u => u.unitId) }, ...(!('status' in input) || input.status === 'ACTIVE' ? { status: 'ACTIVE' } : {}) } });
    if (count !== input.units.length) throw conflict('请选择本组织可用的单位');
    for (const unit of input.units) decimalInput(unit.factor, 20, 8, true);
    if (input.referencePrice !== null) decimalInput(input.referencePrice, 24, 8);
  }
  createItem(token: string, org: string, store: string, input: ItemInput) {
    return this.write(token, org, store, async (tx, scope) => {
      const { requestId, ...data } = input, hash = digest(JSON.stringify({ ...data, units: [...data.units].sort((a, b) => a.unitId.localeCompare(b.unitId)) }));
      const old = this.replay(await tx.catalogItem.findUnique({ where: { orgId_creationKey: { orgId: org, creationKey: requestId } }, include: { baseUnit: true, units: { include: { unit: true } } } }), hash); if (old) return this.item(old);
      await this.units(tx, org, input);
      const id = randomUUID(); await tx.catalogItem.create({ data: { id, orgId: org, name: input.name, kind: input.kind, baseUnitId: input.baseUnitId, referencePrice: input.referencePrice, creationKey: requestId, requestDigest: hash } });
      await tx.itemUnit.createMany({ data: input.units.map(u => ({ orgId: org, itemId: id, unitId: u.unitId, factor: u.factor })) });
      const row = await tx.catalogItem.findUniqueOrThrow({ where: { id }, include: { baseUnit: true, units: { include: { unit: true } } } }); const result = this.item(row); await this.revision(tx, scope, 'ITEM', row, result); return result;
    });
  }
  updateItem(token: string, org: string, store: string, id: string, input: ItemUpdate) {
    return this.write(token, org, store, async (tx, scope) => {
      const before = await tx.catalogItem.findFirst({ where: { id, orgId: org } }); if (!before) throw notFound(); if (before.version !== input.version) throw conflict();
      if (before.kind !== input.kind || before.baseUnitId !== input.baseUnitId) throw conflict('类型和基本单位不能直接改变，请新增档案'); await this.units(tx, org, input);
      await tx.catalogItem.update({ where: { id }, data: { name: input.name, status: input.status, referencePrice: input.referencePrice, version: { increment: 1 } } });
      await tx.itemUnit.deleteMany({ where: { orgId: org, itemId: id } }); await tx.itemUnit.createMany({ data: input.units.map(u => ({ orgId: org, itemId: id, unitId: u.unitId, factor: u.factor })) });
      const row = await tx.catalogItem.findUniqueOrThrow({ where: { id }, include: { baseUnit: true, units: { include: { unit: true } } } }); const result = this.item(row); await this.revision(tx, scope, 'ITEM', row, result); return result;
    });
  }
  history(token: string, org: string, store: string, entityType: string, entityId: string) {
    return this.access.withStoreAccess(token, org, store, 'configure', tx => tx.catalogRevision.findMany({ where: { orgId: org, entityType, entityId }, orderBy: { version: 'asc' }, select: { version: true, snapshot: true, createdAt: true } }));
  }
  fee(row: FeeRule): FeeRecord { return { id: row.id, channel: row.channel, base: row.base, rate: row.rate.toFixed(8), percentage: dec(row.rate).times(100).toFixed(6), period: row.period, startsOn: day(row.startsOn), endsBefore: row.endsBefore ? day(row.endsBefore) : null, version: row.version }; }
  preview(input: FeePreviewInput): FeePreviewResult {
    const percentage = decimalInput(input.percentage, 9, 6); if (percentage.gt(100)) throw new AuthError('INPUT_VALIDATION_FAILED', 422, '扣点应在0到100之间');
    const gross = moneyInput(input.grossSales), refund = moneyInput(input.refunds), net = gross.minus(refund), basis = input.base === 'NET_SALES' ? net : gross, rate = percentage.div(100), charge = dec(moneyResult(basis.times(rate)));
    return { basis: moneyResult(basis), charge: moneyResult(charge), netSales: moneyResult(net), expectedSettlement: moneyResult(net.minus(charge)), rate: rate.toFixed(8), period: input.period };
  }
  feePreview(token: string, org: string, store: string, input: FeePreviewInput) { return this.access.withStoreAccess(token, org, store, 'configure', async () => this.preview(input)); }
  fees(token: string, org: string, store: string, query: CatalogQuery) {
    return this.access.withStoreAccess(token, org, store, 'view', async tx => { const result = this.page(await tx.feeRule.findMany({ where: { orgId: org, storeId: store, ...(query.cursor ? { id: { gt: query.cursor } } : {}) }, orderBy: { id: 'asc' }, take: query.limit + 1 }), query.limit); return { ...result, items: result.items.map(row => this.fee(row)) }; });
  }
  private async overlap(tx: Tx, org: string, store: string, input: FeeInput | FeeReplace, exclude?: string) {
    if (input.startsOn < '2000-01-01' || input.startsOn > '2100-12-31' || input.endsBefore && (input.endsBefore <= input.startsOn || input.endsBefore > '2100-12-31')) throw new AuthError('INPUT_VALIDATION_FAILED', 422, '请检查生效日期范围');
    const existing = await tx.feeRule.findFirst({ where: { orgId: org, storeId: store, channel: input.channel, ...(exclude ? { id: { not: exclude } } : {}), startsOn: { lt: input.endsBefore ? date(input.endsBefore) : date('9999-12-31') }, OR: [{ endsBefore: null }, { endsBefore: { gt: date(input.startsOn) } }] } });
    if (existing) throw new AuthError('RULE_OVERLAP', 409, '这个门店和渠道已有生效规则，请调整日期或替换原规则');
  }
  createFee(token: string, org: string, store: string, input: FeeInput) {
    return this.write(token, org, store, async (tx, scope) => {
      const { requestId, ...payload } = input, hash = digest(JSON.stringify(payload));
      const old = this.replay(await tx.feeRule.findUnique({ where: { orgId_creationKey: { orgId: org, creationKey: requestId } } }), hash); if (old) { if (old.storeId !== store) throw conflict(); return this.fee(old); }
      const trial = this.preview({ base: input.base, percentage: input.percentage, period: input.period, grossSales: '0', refunds: '0' }); await this.overlap(tx, org, store, input);
      const row = await tx.feeRule.create({ data: { id: randomUUID(), orgId: org, storeId: store, channel: input.channel, base: input.base, rate: trial.rate, period: input.period, startsOn: date(input.startsOn), endsBefore: input.endsBefore ? date(input.endsBefore) : null, creationKey: requestId, requestDigest: hash } }); const result = this.fee(row); await this.revision(tx, scope, 'FEE_RULE', row, result); return result;
    });
  }
  replaceFee(token: string, org: string, store: string, id: string, input: FeeReplace) {
    return this.write(token, org, store, async (tx, scope) => {
      const { requestId, ...payload } = input, hash = digest(JSON.stringify({ replacedId: id, ...payload }));
      const replay = this.replay(await tx.feeRule.findUnique({ where: { orgId_creationKey: { orgId: org, creationKey: requestId } } }), hash); if (replay) { if (replay.storeId !== store) throw conflict(); return this.fee(replay); }
      const before = await tx.feeRule.findFirst({ where: { id, orgId: org, storeId: store } }); if (!before) throw notFound(); if (before.version !== input.version) throw conflict();
      if (before.channel !== input.channel || input.startsOn <= shanghaiToday() || date(input.startsOn) <= before.startsOn || before.endsBefore && date(input.startsOn) > before.endsBefore) throw conflict('替换规则须保持原渠道，并从未来日期开始');
      const trial = this.preview({ base: input.base, percentage: input.percentage, period: input.period, grossSales: '0', refunds: '0' }); await this.overlap(tx, org, store, input, id);
      const previous = await tx.feeRule.update({ where: { id }, data: { endsBefore: date(input.startsOn), version: { increment: 1 } } }); await this.revision(tx, scope, 'FEE_RULE', previous, this.fee(previous));
      const row = await tx.feeRule.create({ data: { id: randomUUID(), orgId: org, storeId: store, channel: input.channel, base: input.base, rate: trial.rate, period: input.period, startsOn: date(input.startsOn), endsBefore: input.endsBefore ? date(input.endsBefore) : null, creationKey: requestId, requestDigest: hash } }); const result = this.fee(row); await this.revision(tx, scope, 'FEE_RULE', row, result); return result;
    });
  }
}
