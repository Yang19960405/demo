import { Inject, Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { AccountLedger, AccountOpeningInput, CashEntry, FinanceAccount, FinanceOverview, MarketCashInput, MarketSettlementRecord, ReconciliationInput, ReconciliationPreviewInput, ReconciliationQuote, ReconciliationSource, SupplierRefundInput } from '@store-ledger/contracts';
import type { MarketSettlement } from '../../generated/prisma/client.js';
import { AccessService } from '../access/service.js';
import type { AuthorizedStore } from '../access/service.js';
import { DocumentService, json, periodGate, storeWriteLock } from '../documents/service.js';
import type { Tx } from '../documents/service.js';
import { AuthError } from '../auth/error.js';
import { digest } from '../auth/crypto.js';
import { dec, moneyInput, moneyResult, shanghaiToday } from '../../common/decimal.js';
import { assertAccountDate } from './account-date.js';
const invalid = (message: string) => new AuthError('INPUT_VALIDATION_FAILED', 422, message);
const conflict = (message = '金额或来源已经变化，请重新载入后核对') => new AuthError('VERSION_CONFLICT', 409, message);
const missing = () => new AuthError('RESOURCE_NOT_FOUND', 404, '没有找到这笔记录');
const iso = (date: Date) => date.toISOString().slice(0, 10);
const sum = (values: string[]) => values.reduce((total, value) => total.add(value), dec('0'));
const pageRows = <T extends { id: string }>(rows: T[]) => ({ items: rows.slice(0, 50), nextCursor: rows.length > 50 ? rows[49]!.id : null });
@Injectable()
export class FinanceService {
  constructor(@Inject(AccessService) private readonly access: AccessService, @Inject(DocumentService) private readonly documents: DocumentService) {}

  private async date(tx: Tx, scope: AuthorizedStore, date: string, readOnly = false) {
    if (date < '2000-01-01' || date > shanghaiToday()) throw invalid('请选择今天或以前的实际日期');
    await periodGate(tx,scope,[date],readOnly);
  }
  private replay(old: { storeId: string; requestDigest: string }, scope: AuthorizedStore, hash: string) {
    if (old.storeId !== scope.store.id || old.requestDigest !== hash) throw new AuthError('IDEMPOTENCY_CONFLICT', 409, '这次操作的内容已经变化，请重新核对');
  }
  private async audit(tx: Tx, scope: AuthorizedStore, action: string, id: string, after: unknown) {
    await tx.accessAudit.create({ data: { id: randomUUID(), orgId: scope.orgId, actorUserId: scope.userId, actorMembershipId: scope.membershipId, action, targetType: 'FINANCE', targetId: id, after: json(after) } });
  }
  private async account(tx: Tx, scope: AuthorizedStore, id: string, date: string) {
    const account = await tx.fundsAccount.findFirst({ where: { ...scope.filter, id, status: 'ACTIVE' } });
    if (!account) throw invalid('请选择本店启用的实际收付款账户');
    await assertAccountDate(tx, scope, id, date);
    return account;
  }
  private async remaining(tx: Tx, scope: AuthorizedStore, cursor?: string): Promise<ReconciliationSource[]> {
    const rows = await tx.salesReceivable.findMany({ where: { ...scope.filter, ...(cursor ? { id: { gt: cursor } } : {}) }, include: { group: true, settlementLines: {where:{settlement:{cancelled:false}}} }, orderBy: { id: 'asc' }, take: 51 });
    return rows.map(row => ({ id: row.id, version: row.version, channel: row.group.channel, periodKey: row.group.periodKey, bookingMonth: row.bookingMonth,
      gross: moneyResult(dec(row.gross).sub(sum(row.settlementLines.map(line => line.gross.toString())))),
      refunds: moneyResult(dec(row.refunds).sub(sum(row.settlementLines.map(line => line.refunds.toString())))),
      fee: moneyResult(dec(row.fee).sub(sum(row.settlementLines.map(line => line.fee.toString())))),
      expected: moneyResult(dec(row.expected).sub(sum(row.settlementLines.map(line => line.expected.toString())))),
      rule: row.group.snapshot as unknown as ReconciliationSource['rule'] }));
  }
  sources(token: string, org: string, store: string, cursor?: string) {
    return this.access.withStoreAccess(token, org, store, 'view', async (tx, scope) => {
      const scanned = await this.remaining(tx, scope, cursor), page = pageRows(scanned);
      return { ...page, items: page.items.filter(row => [row.gross, row.refunds, row.fee, row.expected].some(value => !dec(value).isZero())) };
    });
  }
  private async quote(tx: Tx, scope: AuthorizedStore, input: ReconciliationPreviewInput): Promise<ReconciliationQuote> {
    await this.date(tx, scope, input.businessDate, true);
    if (new Set(input.sources.map(row => row.id)).size !== input.sources.length) throw invalid('同一个来源只能选一次');
    const sources: ReconciliationSource[] = [];
    for (const selection of input.sources) {
      const row = await tx.salesReceivable.findFirst({ where: { ...scope.filter, id: selection.id }, include: { group: true, settlementLines: {where:{settlement:{cancelled:false}}}, postings: { orderBy: { businessDate: 'desc' }, take: 1 } } });
      if (!row) throw missing();
      if (row.version !== selection.version) throw conflict();
      if (row.postings[0] && input.businessDate < iso(row.postings[0].businessDate)) throw invalid('结算日期不能早于选中来源最后记账日期');
      if (row.settlementLines.some(line => line.sourceVersion === selection.version)) throw conflict('这些来源已经核对，请查看已核对结算');
      const amount = (key: 'gross' | 'refunds' | 'fee' | 'expected') => moneyResult(dec(row[key]).sub(sum(row.settlementLines.map(line => line[key].toString()))));
      const source = { id: row.id, version: row.version, channel: row.group.channel, periodKey: row.group.periodKey, bookingMonth: row.bookingMonth, gross: amount('gross'), refunds: amount('refunds'), fee: amount('fee'), expected: amount('expected'), rule: row.group.snapshot as unknown as ReconciliationSource['rule'] };
      if ([source.gross, source.refunds, source.fee, source.expected].every(value => dec(value).isZero())) throw invalid('这笔来源没有新的待核对金额');
      sources.push(source);
    }
    const deductions = [];
    for (const item of input.deductions) {
      const category = await tx.expenseCategory.findFirst({ where: { orgId: scope.orgId, id: item.categoryId, status: 'ACTIVE' } });
      if (!category) throw invalid('请选择启用的其他扣款分类');
      const amount = moneyInput(item.amount);
      if (!amount.gt(0)) throw invalid('其他扣款金额须大于0');
      deductions.push({ categoryId: category.id, name: category.name, amount: amount.toFixed(2) });
    }
    const expectedFee = sum(sources.map(source => source.fee)), expected = sum(sources.map(source => source.expected));
    const actualFee = moneyInput(input.actualFee).mul(input.feeDirection === 'RETURN' ? '-1' : '1');
    const difference = actualFee.sub(expectedFee), other = sum(deductions.map(item => item.amount)), adjustment = difference.add(other);
    return { businessDate: input.businessDate, sources, netSales: moneyResult(sum(sources.map(source => dec(source.gross).sub(source.refunds).toString()))), expectedFee: moneyResult(expectedFee), actualFee: moneyResult(actualFee), feeDifference: moneyResult(difference), deductions, otherTotal: moneyResult(other), adjustment: moneyResult(adjustment), expected: moneyResult(expected), finalExpected: moneyResult(expected.sub(adjustment)) };
  }
  preview(token: string, org: string, store: string, input: ReconciliationPreviewInput) {
    return this.access.withStoreAccess(token, org, store, 'settle', (tx, scope) => this.quote(tx, scope, input));
  }
  private async record(tx: Tx, scope: AuthorizedStore, row: MarketSettlement): Promise<MarketSettlementRecord> {
    const cash = await tx.marketCashAllocation.findMany({ where: { ...scope.filter, settlementId: row.id }, include: { cash: true }, orderBy: { cashId: 'asc' } });
    const reversed=new Set((await tx.correctionCase.findMany({where:{...scope.filter,kind:'MARKET_CASH',status:'APPROVED',sourceId:{in:cash.map(c=>c.cashId)}},select:{sourceId:true}})).map(c=>c.sourceId));
    return { cancelled:row.cancelled,...(row.snapshot as unknown as ReconciliationQuote), id: row.id, reason: row.reason, received: row.received.toFixed(2), balance: row.balance.toFixed(2), version: row.version,
      cash: cash.map(item => ({ id: item.cashId,reversed:reversed.has(item.cashId), amount: item.amount.toFixed(2), accountName: item.cash.accountName, businessDate: iso(item.cash.businessDate), note: item.cash.note })) };
  }
  settlements(token: string, org: string, store: string, cursor?: string) {
    return this.access.withStoreAccess(token, org, store, 'view', async (tx, scope) => {
      const rows = await tx.marketSettlement.findMany({ where: { ...scope.filter, ...(cursor ? { id: { gt: cursor } } : {}) }, orderBy: { id: 'asc' }, take: 51 });
      return { ...pageRows(rows), items: await Promise.all(rows.slice(0, 50).map(row => this.record(tx, scope, row))) };
    });
  }
  settlement(token: string, org: string, store: string, id: string) {
    return this.access.withStoreAccess(token, org, store, 'view', async (tx, scope) => {
      const row = await tx.marketSettlement.findFirst({ where: { ...scope.filter, id } });
      if (!row) throw missing();
      return this.record(tx, scope, row);
    });
  }
  reconcile(token: string, org: string, store: string, input: ReconciliationInput) {
    return this.access.withStoreAccess(token, org, store, 'settle', async (tx, scope) => {
      await storeWriteLock(tx, scope);
      const hash = digest(JSON.stringify(input)), old = await tx.marketSettlement.findUnique({ where: { orgId_requestId: { orgId: org, requestId: input.requestId } } });
      if (old) { this.replay(old, scope, hash); return this.record(tx, scope, old); }
      const quote = await this.quote(tx, scope, input);
      await this.date(tx, scope, input.businessDate);
      if ((!dec(quote.feeDifference).isZero() || quote.deductions.length > 0) && (!input.reason || !input.confirmAdjustment)) throw invalid('有差额或其他扣款，请填写原因并确认费用调整');
      const row = await tx.marketSettlement.create({ data: { id: randomUUID(), ...scope.filter, businessDate: new Date(input.businessDate), expected: quote.expected, expectedFee: quote.expectedFee, actualFee: quote.actualFee, adjustment: quote.adjustment, finalExpected: quote.finalExpected, balance: quote.finalExpected, snapshot: json(quote), reason: input.reason, requestId: input.requestId, requestDigest: hash } });
      for (const source of quote.sources) await tx.marketSettlementLine.create({ data: { id: randomUUID(), ...scope.filter, settlementId: row.id, receivableId: source.id, sourceVersion: source.version, gross: source.gross, refunds: source.refunds, fee: source.fee, expected: source.expected } });
      if (!dec(quote.adjustment).isZero()) await tx.settlementAdjustment.create({ data: { ...scope.filter, settlementId: row.id, businessDate: row.businessDate, amount: quote.adjustment, details: json({ feeDifference: quote.feeDifference, deductions: quote.deductions }), reason: input.reason } });
      if (input.cash) {
        if (dec(quote.finalExpected).isZero()) throw invalid('本次没有待收或待退，不能登记收付');
        await this.applyCash(tx, scope, { requestId: row.id, businessDate: input.businessDate, accountId: input.cash.accountId, direction: dec(quote.finalExpected).gt(0) ? 'IN' : 'OUT', note: '核对结算时登记的实际收付', allocations: [{ settlementId: row.id, version: row.version, amount: input.cash.amount }] });
      }
      await this.audit(tx, scope, 'MARKET_RECONCILED', row.id, { settlementId: row.id, adjustment: quote.adjustment, finalExpected: quote.finalExpected });
      return this.record(tx, scope, await tx.marketSettlement.findUniqueOrThrow({ where: { id: row.id } }));
    });
  }
  private async checkedCash(tx:Tx,scope:AuthorizedStore,input:MarketCashInput,readOnly=false){
    await this.date(tx, scope, input.businessDate, readOnly);
    const account = await this.account(tx, scope, input.accountId, input.businessDate);
    if (new Set(input.allocations.map(item => item.settlementId)).size !== input.allocations.length) throw invalid('同一结算单不能重复核销');
    const checked = [];
    for (const item of input.allocations) {
      const row = await tx.marketSettlement.findFirst({ where: { ...scope.filter, id: item.settlementId } });
      if (!row) throw missing();
      if(row.cancelled)throw conflict('这笔结算已经冲销');
      if (row.version !== item.version) throw conflict();
      if (input.businessDate < iso(row.businessDate)) throw invalid('实际收付日期不能早于结算日期');
      const amount = moneyInput(item.amount);
      if (!amount.gt(0) || amount.gt(dec(row.balance).abs()) || row.balance.isZero() || (row.balance.gt(0) ? 'IN' : 'OUT') !== input.direction) throw invalid('收付方向须与待收/待退一致，金额不能超过余额');
      checked.push({ row, amount: amount.mul(input.direction === 'IN' ? '1' : '-1') });
    }
    const amount = moneyResult(sum(checked.map(item => item.amount.toString())));
    return {account,checked,amount};
  }
  cashPreview(token:string,org:string,store:string,input:MarketCashInput){return this.access.withStoreAccess(token,org,store,'settle',async(tx,scope)=>{const r=await this.checkedCash(tx,scope,input,true);return{amount:r.amount,allocations:r.checked.map(({row,amount})=>({settlementId:row.id,amount:moneyResult(amount),balanceAfter:moneyResult(dec(row.balance).sub(amount))}))};});}
  private async applyCash(tx: Tx, scope: AuthorizedStore, input: MarketCashInput) {
    const hash = digest(JSON.stringify(input));
    const old = await tx.marketCash.findUnique({ where: { orgId_requestId: { orgId: scope.orgId, requestId: input.requestId } } });
    if (old) { this.replay(old, scope, hash); return { id: old.id, amount: old.amount.toFixed(2) }; }
    const {account,checked,amount}=await this.checkedCash(tx,scope,input);
    const cash = await tx.marketCash.create({ data: { id: randomUUID(), ...scope.filter, accountId: account.id, accountName: account.name, businessDate: new Date(input.businessDate), amount, note: input.note, requestId: input.requestId, requestDigest: hash } });
    for (const { row, amount } of checked) {
      await tx.marketCashAllocation.create({ data: { ...scope.filter, cashId: cash.id, settlementId: row.id, amount: amount.toString() } });
      await tx.marketSettlement.update({ where: { id: row.id }, data: { received: moneyResult(dec(row.received).add(amount)), balance: moneyResult(dec(row.balance).sub(amount)), version: { increment: 1 } } });
    }
    await this.audit(tx, scope, 'MARKET_CASH_RECORDED', cash.id, { amount, accountId: account.id, settlementIds: checked.map(item => item.row.id) });
    return { id: cash.id, amount };
  }
  cash(token: string, org: string, store: string, input: MarketCashInput) {
    return this.access.withStoreAccess(token, org, store, 'settle', async (tx, scope) => { await storeWriteLock(tx, scope); return this.applyCash(tx, scope, input); });
  }
  refund(token: string, org: string, store: string, payableId: string, input: SupplierRefundInput) {
    return this.access.withStoreAccess(token, org, store, 'settle', async (tx, scope) => {
      await storeWriteLock(tx, scope);
      const hash = digest(JSON.stringify({ payableId, input })), old = await tx.supplierRefund.findUnique({ where: { orgId_requestId: { orgId: org, requestId: input.requestId } } });
      if (old) { this.replay(old, scope, hash); return { id: old.id, amount: old.amount.toFixed(2) }; }
      const payable = await tx.payable.findFirst({ where: { ...scope.filter, id: payableId }, include: { credits: { include: { document: true } } } });
      if (!payable) throw missing();
      if (payable.version !== input.version) throw conflict();
      if (payable.credits.some(item => item.document.businessDate && iso(item.document.businessDate) > input.businessDate)) throw invalid('退款到账日期不能早于原退货日期');
      await this.date(tx, scope, input.businessDate);
      const account = await this.account(tx, scope, input.accountId, input.businessDate), amount = moneyInput(input.amount);
      if (!amount.gt(0) || !payable.balance.lt(0) || amount.gt(dec(payable.balance).negated())) throw invalid('退款金额须大于0且不超过待供应商退款');
      const row = await tx.supplierRefund.create({ data: { id: randomUUID(), ...scope.filter, payableId, accountId: account.id, accountName: account.name, amount: amount.toString(), businessDate: new Date(input.businessDate), note: input.note, requestId: input.requestId, requestDigest: hash } });
      await tx.payable.update({ where: { id: payableId }, data: { balance: moneyResult(dec(payable.balance).add(amount)), version: { increment: 1 } } });
      await this.audit(tx, scope, 'SUPPLIER_REFUND_RECEIVED', row.id, { payableId, amount: amount.toFixed(2), accountId: account.id });
      return { id: row.id, amount: row.amount.toFixed(2) };
    });
  }
  async allCash(tx: Tx, scope: AuthorizedStore, accountId: string) {
    const [purchases, expenses, market, refunds] = await Promise.all([
      tx.payment.findMany({ where: { ...scope.filter, accountId }, include: { payable: true } }),
      tx.expensePayment.findMany({ where: { ...scope.filter, accountId } }),
      tx.marketCash.findMany({ where: { ...scope.filter, accountId }, include: { allocations: true } }),
      tx.supplierRefund.findMany({ where: { ...scope.filter, accountId }, include: { payable: true } }),
    ]);
    const entries: CashEntry[] = purchases.map(row => ({ id: row.id, kind: 'PURCHASE_PAYMENT', amount: dec(row.amount).negated().toFixed(2), businessDate: iso(row.businessDate), accountName: row.accountName, note: row.note, documentId: row.payable.documentId, payableId: row.payableId, settlementIds: [] }));
    let restricted = false;
    const allowed = new Map<string, boolean>();
    for (const row of expenses) {
      if (!allowed.has(row.documentId)) {
        try { await this.documents.row(tx, scope, row.documentId); allowed.set(row.documentId, true); }
        catch (error) { if (!(error instanceof AuthError) || ![403, 404].includes(error.getStatus())) throw error; allowed.set(row.documentId, false); }
      }
      if (!allowed.get(row.documentId)) { restricted = true; continue; }
      entries.push({ id: row.id, kind: 'EXPENSE_PAYMENT', amount: dec(row.amount).negated().toFixed(2), businessDate: iso(row.businessDate), accountName: row.accountName, note: row.note, documentId: row.documentId, payableId: null, settlementIds: [] });
    }
    for (const row of market) entries.push({ id: row.id, kind: 'MARKET_CASH', amount: row.amount.toFixed(2), businessDate: iso(row.businessDate), accountName: row.accountName, note: row.note, documentId: null, payableId: null, settlementIds: row.allocations.map(item => item.settlementId) });
    for (const row of refunds) entries.push({ id: row.id, kind: 'SUPPLIER_REFUND', amount: row.amount.toFixed(2), businessDate: iso(row.businessDate), accountName: row.accountName, note: row.note, documentId: row.payable.documentId, payableId: row.payableId, settlementIds: [] });
    const corrections=await tx.correctionEntry.findMany({where:{...scope.filter,accountId},include:{correction:true}});
    for(const c of corrections){if(c.correction.sourceDocumentId){try{await this.documents.row(tx,scope,c.correction.sourceDocumentId);}catch(error){if(!(error instanceof AuthError)||error.getStatus()!==403)throw error;restricted=true;continue;}}
     entries.push({id:c.id,kind:c.correction.kind==='ACCOUNT_OPENING'?'ACCOUNT_CORRECTION':'CASH_CORRECTION',balanceOnly:c.correction.kind==='ACCOUNT_OPENING',correctionId:c.caseId,amount:moneyResult(dec(c.cashAmount).add(c.balanceAmount)),businessDate:iso(c.businessDate),accountName:c.accountName,note:c.correction.reason,documentId:c.correction.sourceDocumentId,payableId:null,settlementIds:[]});
    }
    return { entries, restricted };
  }
  accounts(token: string, org: string, store: string): Promise<FinanceAccount[]> {
    return this.access.withStoreAccess(token, org, store, 'view', async (tx, scope) => {
      const rows = await tx.fundsAccount.findMany({ where: scope.filter, include: { opening: true }, orderBy: { id: 'asc' } });
      return Promise.all(rows.map(async row => {
        const cash = await this.allCash(tx, scope, row.id), incoming = sum(cash.entries.filter(item => !item.balanceOnly&&dec(item.amount).gt(0)).map(item => item.amount)), outgoing = sum(cash.entries.filter(item => !item.balanceOnly&&dec(item.amount).lt(0)).map(item => dec(item.amount).negated().toString()));
        return { id: row.id, name: row.name, status: row.status, version: row.version, opening: row.opening && !cash.restricted ? { amount: row.opening.amount.toFixed(2), businessDate: iso(row.opening.businessDate), reason: row.opening.reason } : null,
          inflow: cash.restricted ? null : moneyResult(incoming), outflow: cash.restricted ? null : moneyResult(outgoing), balance: cash.restricted || !row.opening ? null : moneyResult(dec(row.opening.amount).add(sum(cash.entries.map(e=>e.amount)))), restricted: cash.restricted };
      }));
    });
  }
  opening(token: string, org: string, store: string, accountId: string, input: AccountOpeningInput) {
    return this.access.withStoreAccess(token, org, store, 'configure', async (tx, scope) => {
      if (!scope.actions.includes('settle')) throw new AuthError('ACCESS_DENIED', 403, '需要收付款权限');
      await storeWriteLock(tx, scope);
      const hash = digest(JSON.stringify({ accountId, input })), replay = await tx.accountOpening.findUnique({ where: { orgId_requestId: { orgId: org, requestId: input.requestId } } });
      if (replay) { this.replay(replay, scope, hash); return { accountId }; }
      if (await tx.accountOpening.findUnique({ where: { accountId } })) throw conflict('账户已有起点余额，不能普通覆盖');
      await this.date(tx, scope, input.businessDate); await this.account(tx, scope, accountId, input.businessDate);
      const cash = await this.allCash(tx, scope, accountId);
      if (cash.restricted) throw new AuthError('ACCESS_DENIED', 403, '账户含未获授权的费用或工资收付，请有完整权限的人登记起点');
      if (cash.entries.some(item => item.businessDate < input.businessDate)) throw invalid('起点日期不能晚于已经记录的首笔收付款');
      const amount = moneyInput(input.amount).mul(input.direction === 'OVERDRAFT' ? '-1' : '1');
      await tx.accountOpening.create({ data: { ...scope.filter, accountId, amount: amount.toString(), businessDate: new Date(input.businessDate), reason: input.reason, requestId: input.requestId, requestDigest: hash } });
      await this.audit(tx, scope, 'ACCOUNT_OPENING_RECORDED', accountId, { businessDate: input.businessDate });
      return { accountId };
    });
  }
  ledger(token: string, org: string, store: string, accountId: string, cursor?: string): Promise<AccountLedger> {
    return this.access.withStoreAccess(token, org, store, 'view', async (tx, scope) => {
      if (!await tx.fundsAccount.findFirst({ where: { ...scope.filter, id: accountId } })) throw missing();
      const cash = await this.allCash(tx, scope, accountId);
      const key = (row: CashEntry) => row.id + ':' + row.kind;
      const rows = cash.entries.filter(row => !cursor || key(row) > cursor).sort((a, b) => key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0);
      return { items: rows.slice(0, 50), nextCursor: rows.length > 50 ? key(rows[49]!) : null, restricted: cash.restricted };
    });
  }
  overview(token: string, org: string, store: string): Promise<FinanceOverview> {
    return this.access.withStoreAccess(token, org, store, 'view', async (tx, scope) => {
      const [sources, reconciled, markets, payables, adjustments] = await Promise.all([
        tx.salesReceivable.aggregate({ where: scope.filter, _sum: { expected: true } }),
        tx.marketSettlementLine.aggregate({ where: {...scope.filter,settlement:{cancelled:false}}, _sum: { expected: true } }),
        tx.marketSettlement.findMany({ where: {...scope.filter,cancelled:false}, select: { balance: true } }),
        tx.payable.findMany({ where: scope.filter, select: { balance: true } }),
        tx.settlementAdjustment.aggregate({ where: scope.filter, _sum: { amount: true } }),
      ]);
      const pending = await tx.salesReceivable.findMany({ where: scope.filter, include: { settlementLines: {where:{settlement:{cancelled:false}}} } });
      const unreconciledCount = pending.filter(row => ['gross', 'refunds', 'fee', 'expected'].some(key => { const k = key as 'gross' | 'refunds' | 'fee' | 'expected'; return !dec(row[k]).sub(sum(row.settlementLines.map(line => line[k].toString()))).isZero(); })).length;
      return { unreconciled: moneyResult(dec(sources._sum.expected ?? '0').sub(reconciled._sum.expected ?? '0')), unreconciledCount, marketDue: moneyResult(sum(markets.filter(row => row.balance.gt(0)).map(row => row.balance.toString()))), marketRefundDue: moneyResult(sum(markets.filter(row => row.balance.lt(0)).map(row => dec(row.balance).negated().toString()))), purchaseDue: moneyResult(sum(payables.filter(row => row.balance.gt(0)).map(row => row.balance.toString()))), supplierRefundDue: moneyResult(sum(payables.filter(row => row.balance.lt(0)).map(row => dec(row.balance).negated().toString()))), adjustment: moneyResult(dec(adjustments._sum.amount ?? '0').add((await tx.correctionEntry.aggregate({where:scope.filter,_sum:{costAmount:true}}))._sum.costAmount??'0')) };
    });
  }
}
