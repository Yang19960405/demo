import { Inject, Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { LineSnapshot, PurchaseLineRecord, StockRecord } from '@store-ledger/contracts';
import type { Document } from '../../generated/prisma/client.js';
import { AccessService } from '../access/service.js';
import type { AuthorizedStore } from '../access/service.js';
import { docData, json, stateConflict } from '../documents/service.js';
import type { Tx } from '../documents/service.js';
import { AuthError } from '../auth/error.js';
import { dec, decimalInput, moneyInput, moneyResult } from '../../common/decimal.js';
import { SettlementsService } from '../settlements/service.js';
const invalid = (message: string) => new AuthError('INPUT_VALIDATION_FAILED', 422, message);
@Injectable()
export class InventoryService {
  constructor(@Inject(AccessService) private readonly access: AccessService, @Inject(SettlementsService) private readonly settlements: SettlementsService) {}
  async post(tx: Tx, scope: AuthorizedStore, row: Document): Promise<string> {
    const data = docData(row), date = row.businessDate;
    if (!date) throw invalid('请填写营业日期');
    if (row.type === 'STOCK_OPENING' && scope.role !== 'OWNER') throw new AuthError('ACCESS_DENIED', 403, '期初库存请由负责人复核入账');
    if (row.type === 'STOCK_OPENING' && new Set(data.lines.map(l => l.itemId)).size !== data.lines.length) throw invalid('期初库存每种原料只填一行');
    let total = dec('0'), sourcePurchase: string | null = null;
    for (const line of [...data.lines].sort((a, b) => a.itemId.localeCompare(b.itemId) || a.id.localeCompare(b.id))) {
      const qty = decimalInput(line.quantity, 20, 6, true), base = qty.mul(line.snapshot.factor); decimalInput(base.toString(), 20, 6, true);
      const last = await tx.stockMovement.findFirst({ where: { ...scope.filter, itemId: line.itemId,...(scope.correctionPermit?{document:{reversalOfId:null,reversedBy:null}}:{}) }, orderBy: [{ businessDate: 'desc' }, { createdAt: 'desc' }] });
      if (last && (last.businessDate > date || row.type === 'STOCK_OPENING'&&await tx.stockMovement.count({where:{...scope.filter,itemId:line.itemId,document:{reversalOfId:null,reversedBy:null}}}))) throw new AuthError('STOCK_HISTORY_CONFLICT', 409, row.type === 'STOCK_OPENING' ? '这项原料已有库存流水，不能再次记期初' : '已有更晚日期的库存流水，请按当前日期处理或联系负责人更正');
      await tx.stockBalance.upsert({ where: { storeId_itemId: { storeId: scope.store.id, itemId: line.itemId } }, create: { ...scope.filter, itemId: line.itemId }, update: {} });
      await tx.$queryRaw`SELECT item_id FROM stock_balances WHERE store_id = ${scope.store.id} AND item_id = ${line.itemId} FOR UPDATE`;
      const balance = await tx.stockBalance.findUniqueOrThrow({ where: { storeId_itemId: { storeId: scope.store.id, itemId: line.itemId } } });
      const oldQty = dec(balance.quantity), oldValue = dec(balance.value); let quantityDelta = base, valueDelta = dec('0'), variance = dec('0');
      if (row.type === 'PURCHASE' || row.type === 'STOCK_OPENING') {
        valueDelta = dec(moneyResult(qty.mul(decimalInput(line.unitPrice, 24, 8)))); total = total.add(valueDelta);
        if (row.type === 'PURCHASE') await tx.purchaseLine.create({ data: { id: randomUUID(), ...scope.filter, documentId: row.id, lineKey: line.id, itemId: line.itemId, unitId: line.unitId, snapshot: json(line.snapshot), quantity: qty.toString(), baseQuantity: base.toString(), unitPrice: line.unitPrice, amount: valueDelta.toString() } });
      } else {
        if (base.gt(oldQty)) throw new AuthError('STOCK_INSUFFICIENT', 409, '“' + line.snapshot.itemName + '”库存不足，请核对实物和入库记录');
        const outgoing = base.eq(oldQty) ? oldValue : dec(moneyResult(oldValue.mul(base).div(oldQty)));
        quantityDelta = base.negated(); valueDelta = outgoing.negated();
        if (row.type === 'CONSUMPTION') total = total.add(outgoing);
        else if (row.type === 'PURCHASE_RETURN') {
          if (!data.sourceDocumentId || !line.sourceLineId) throw invalid('退货必须选择原采购和原货品行');
          const source = await tx.purchaseLine.findFirst({ where: { ...scope.filter, id: line.sourceLineId, documentId: data.sourceDocumentId } });
          const original = source ? await tx.document.findFirst({ where: { ...scope.filter, id: source.documentId, type: 'PURCHASE', status: 'POSTED',reversalOfId:null,reversedBy:null } }) : null;
          if (!source || !original || source.itemId !== line.itemId || source.unitId !== line.unitId || JSON.stringify(source.snapshot) !== JSON.stringify(line.snapshot)) throw invalid('退货货品或单位与原采购不一致');
          const returned = dec(source.returnedBase).add(base);
          if (returned.gt(source.baseQuantity)) throw invalid('退货数量超过原单尚可退数量');
          const credit = returned.eq(source.baseQuantity) ? dec(source.amount).sub(source.returnedCredit) : dec(moneyResult(qty.mul(source.unitPrice)));
          if (credit.isNegative() || dec(source.returnedCredit).add(credit).gt(source.amount)) throw invalid('退货金额超过原采购金额');
          await tx.purchaseLine.update({ where: { id: source.id }, data: { returnedBase: returned.toString(), returnedCredit: dec(source.returnedCredit).add(credit).toString() } });
          variance = outgoing.sub(credit); total = total.add(credit); sourcePurchase = original.id;
        } else throw stateConflict('这类单据尚不支持库存入账');
      }
      const newQty = oldQty.add(quantityDelta), newValue = oldValue.add(valueDelta); decimalInput(newQty.toString(), 20, 6); moneyInput(newValue.toString());
      await tx.stockBalance.update({ where: { storeId_itemId: { storeId: scope.store.id, itemId: line.itemId } }, data: { quantity: newQty.toString(), value: newValue.toString(), version: { increment: 1 } } });
      await tx.stockMovement.create({ data: { id: randomUUID(), ...scope.filter, itemId: line.itemId, documentId: row.id, lineId: line.id, businessDate: date, type: row.type, quantityDelta: quantityDelta.toString(), valueDelta: valueDelta.toString(), returnVariance: variance.toString() } });
    }
    const amount = moneyResult(total);
    if (row.type === 'PURCHASE') await this.settlements.recordPurchase(tx, scope, row, amount);
    else if (row.type === 'PURCHASE_RETURN') {
      if (!sourcePurchase) throw invalid('请选择原采购');
      await this.settlements.recordReturn(tx, scope, row, sourcePurchase, amount);
    }
    return amount;
  }
  stocks(token: string, org: string, store: string, cursor?: string) {
    return this.access.withStoreAccess(token, org, store, 'view', async tx => {
      const rows = await tx.stockBalance.findMany({ where: { orgId: org, storeId: store, ...(cursor ? { itemId: { gt: cursor } } : {}) }, include: { item: { include: { baseUnit: true } } }, orderBy: { itemId: 'asc' }, take: 51 });
      const items: StockRecord[] = rows.slice(0, 50).map(r => ({ itemId: r.itemId, name: r.item.name, baseUnitName: r.item.baseUnit.name, quantity: r.quantity.toString(), value: r.value.toFixed(2), averageCost: r.quantity.isZero() ? null : dec(r.value).div(r.quantity).toFixed(8), version: r.version }));
      return { items, nextCursor: rows.length > 50 ? rows[49]!.itemId : null };
    });
  }
  movements(token: string, org: string, store: string, itemId: string, cursor?: string) {
    return this.access.withStoreAccess(token, org, store, 'view', async tx => {
      const rows = await tx.stockMovement.findMany({ where: { orgId: org, storeId: store, itemId, ...(cursor ? { id: { gt: cursor } } : {}) }, include: { item: { include: { baseUnit: true } } }, orderBy: { id: 'asc' }, take: 51 });
      return { items: rows.slice(0, 50).map(r => ({ id: r.id, documentId: r.documentId, itemName: r.item.name, baseUnitName: r.item.baseUnit.name, type: r.type, businessDate: r.businessDate.toISOString().slice(0, 10), quantityDelta: r.quantityDelta.toString(), valueDelta: r.valueDelta.toFixed(2), returnVariance: r.returnVariance.toFixed(2) })), nextCursor: rows.length > 50 ? rows[49]!.id : null };
    });
  }
  purchaseLines(token: string, org: string, store: string, id: string): Promise<PurchaseLineRecord[]> {
    return this.access.withStoreAccess(token, org, store, 'view', async tx => {
      const source = await tx.document.findFirst({ where: { orgId: org, storeId: store, id, type: 'PURCHASE', status: 'POSTED',reversalOfId:null,reversedBy:null } });
      if (!source) throw new AuthError('RESOURCE_NOT_FOUND', 404, '没有找到已入账的原采购');
      return (await tx.purchaseLine.findMany({ where: { orgId: org, storeId: store, documentId: id }, orderBy: { id: 'asc' } })).map(r => ({ id: r.id, itemId: r.itemId, unitId: r.unitId, quantity: r.quantity.toString(), unitPrice: r.unitPrice.toString(), amount: r.amount.toFixed(2), baseQuantity: r.baseQuantity.toString(), returnedBase: r.returnedBase.toString(), snapshot: r.snapshot as unknown as LineSnapshot }));
    });
  }
}
