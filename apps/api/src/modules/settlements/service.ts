import { Inject, Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { z } from 'zod';
import type { accountCreateSchema, accountUpdateSchema, paymentSchema, expensePaymentSchema, ExpenseBalanceRecord, PayableRecord, FundsAccountRecord } from '@store-ledger/contracts';
import type { Document, Payable } from '../../generated/prisma/client.js';
import { assertAccountDate } from '../finance/account-date.js';
import { AccessService } from '../access/service.js';
import type { AuthorizedStore } from '../access/service.js';
import { docData, json, periodGate, monthGate, stateConflict, storeWriteLock } from '../documents/service.js';
import type { Tx } from '../documents/service.js';
import { AuthError } from '../auth/error.js';
import { digest } from '../auth/crypto.js';
import { dec, moneyInput, moneyResult, shanghaiToday } from '../../common/decimal.js';
const invalid = (message: string) => new AuthError('INPUT_VALIDATION_FAILED', 422, message);
type AccountCreate = z.infer<typeof accountCreateSchema>;
type AccountUpdate = z.infer<typeof accountUpdateSchema>;
type PaymentInput = z.infer<typeof paymentSchema>;
@Injectable()
export class SettlementsService {
  constructor(@Inject(AccessService) private readonly access: AccessService) {}
  async recordExpense(tx:Tx,scope:AuthorizedStore,row:Document,amount:string,estimateId:string|null){
    if(estimateId){const old=await tx.expenseBalance.findFirst({where:{...scope.filter,documentId:estimateId}});if(!old||old.superseded||!old.paid.isZero())throw stateConflict('原暂估往来已变化，不能重复转实际');await tx.expenseBalance.update({where:{documentId:estimateId},data:{balance:'0',superseded:true,version:{increment:1}}});}
    await tx.expenseBalance.create({data:{...scope.filter,documentId:row.id,amount,balance:amount}});
    const data=docData(row);if(!moneyInput(data.paidAmount||'0').isZero()){if(!scope.actions.includes('settle'))throw new AuthError('ACCESS_DENIED',403,'含实际付款的费用请交给有收付款权限的人确认');await this.applyExpensePayment(tx,scope,row,{requestId:row.id,version:1,amount:data.paidAmount,accountId:data.accountId!,businessDate:row.businessDate!.toISOString().slice(0,10),note:'确认费用时记录的实际付款'});}
  }
  async applyExpensePayment(tx:Tx,scope:AuthorizedStore,row:Document,input:z.infer<typeof expensePaymentSchema>){
    const hash=digest(JSON.stringify({documentId:row.id,input})),replay=await tx.expensePayment.findUnique({where:{orgId_requestId:{orgId:scope.orgId,requestId:input.requestId}}});if(replay){if(replay.storeId!==scope.store.id||replay.requestDigest!==hash)throw new AuthError('IDEMPOTENCY_CONFLICT',409,'付款内容已经变化');return;}
    const balance=await tx.expenseBalance.findFirst({where:{...scope.filter,documentId:row.id}});if(!balance)throw invalid('没有找到这笔费用的应付');if(balance.version!==input.version)throw new AuthError('VERSION_CONFLICT',409,'待付金额已经变化，请重新载入');
    if(docData(row).expense!.stage!=='ACTUAL'||balance.superseded)throw invalid('暂估请先转实际，再登记实际付款');
    if(input.businessDate<'2000-01-01'||input.businessDate>shanghaiToday())throw invalid('请选择今天或以前的实际付款日期');await periodGate(tx,scope,[input.businessDate]);const amount=moneyInput(input.amount);if(!amount.gt(0)||amount.gt(balance.balance))throw invalid('付款必须大于0，不能超过还没付的金额');
    const account=await tx.fundsAccount.findFirst({where:{...scope.filter,id:input.accountId,status:'ACTIVE'}});if(!account)throw invalid('请选择本店启用的实际付款账户');await assertAccountDate(tx,scope,account.id,input.businessDate);if(row.businessDate&&input.businessDate<row.businessDate.toISOString().slice(0,10))throw invalid('实际付款日期不能早于费用记账日期');
    await tx.expensePayment.create({data:{id:randomUUID(),...scope.filter,documentId:row.id,accountId:account.id,accountName:account.name,amount:amount.toString(),businessDate:new Date(input.businessDate),requestId:input.requestId,requestDigest:hash,note:input.note}});await tx.expenseBalance.update({where:{documentId:row.id},data:{paid:moneyResult(dec(balance.paid).add(amount)),balance:moneyResult(dec(balance.balance).sub(amount)),version:{increment:1}}});
    await tx.accessAudit.create({data:{id:randomUUID(),orgId:scope.orgId,actorUserId:scope.userId,actorMembershipId:scope.membershipId,action:'EXPENSE_PAYMENT',targetType:'FINANCE',targetId:row.id,after:json({documentId:row.id,version:balance.version+1})}});
  }
  async expenseBalance(tx:Tx,scope:AuthorizedStore,row:Document):Promise<ExpenseBalanceRecord>{
    const b=await tx.expenseBalance.findFirst({where:{...scope.filter,documentId:row.id}});if(!b)throw invalid('这笔费用还没有待付记录');const replacement=await tx.expenseCharge.findFirst({where:{cancelled:false,estimateId:row.id}}),payments=await tx.expensePayment.findMany({where:{...scope.filter,documentId:row.id},include:{account:true},orderBy:{id:'asc'}});const reversedIds=new Set((await tx.correctionCase.findMany({where:{...scope.filter,kind:'EXPENSE_PAYMENT',sourceDocumentId:row.id,status:'APPROVED'},select:{sourceId:true}})).map(c=>c.sourceId));return{documentId:row.id,amount:b.amount.toFixed(2),paid:b.paid.toFixed(2),balance:b.balance.toFixed(2),version:b.version,stage:docData(row).expense!.stage,superseded:b.superseded,replacementDocumentId:replacement?.documentId??null,payments:payments.map(p=>({id:p.id,amount:p.amount.toFixed(2),accountName:p.accountName,businessDate:p.businessDate.toISOString().slice(0,10),note:p.note,reversed:reversedIds.has(p.id)}))};
  }
  async recordSales(tx:Tx,scope:AuthorizedStore,groupId:string,month:string,gross:string,refunds:string,fee:string,expected:string){
    await monthGate(tx,scope,[month]);
    const old=await tx.salesReceivable.findUnique({where:{groupId_bookingMonth:{groupId,bookingMonth:month}}});
    const data={gross:moneyResult(dec(old?.gross??'0').add(gross)),refunds:moneyResult(dec(old?.refunds??'0').add(refunds)),fee:moneyResult(dec(old?.fee??'0').add(fee)),expected:moneyResult(dec(old?.expected??'0').add(expected))};
    return tx.salesReceivable.upsert({where:{groupId_bookingMonth:{groupId,bookingMonth:month}},create:{id:randomUUID(),...scope.filter,groupId,bookingMonth:month,...data},update:{...data,version:{increment:1}}});
  }
  receivables(token:string,org:string,store:string,cursor?:string){return this.access.withStoreAccess(token,org,store,'view',async(tx,scope)=>{const rows=await tx.salesReceivable.findMany({where:{...scope.filter,...(cursor?{id:{gt:cursor}}:{})},include:{group:true},orderBy:{id:'asc'},take:51});return{items:rows.slice(0,50).map(r=>({id:r.id,bookingMonth:r.bookingMonth,channel:r.group.channel,periodKey:r.group.periodKey,gross:r.gross.toFixed(2),refunds:r.refunds.toFixed(2),fee:r.fee.toFixed(2),expected:r.expected.toFixed(2),version:r.version,rule:r.group.snapshot as unknown as import('@store-ledger/contracts').SaleRuleSnapshot})),nextCursor:rows.length>50?rows[49]!.id:null};});}
  async recordPurchase(tx: Tx, scope: AuthorizedStore, row: Document, amount: string) {
    const data = docData(row);
    if (!data.supplierId || !row.businessDate) throw invalid('采购须有供应商和营业日期');
    const payable = await tx.payable.create({ data: { id: randomUUID(), ...scope.filter, documentId: row.id, supplierId: data.supplierId, originalAmount: amount, balance: amount } });
    if (!moneyInput(data.paidAmount || '0').isZero()) {
      if (!scope.actions.includes('settle')) throw new AuthError('ACCESS_DENIED', 403, '含实际付款的采购请由有收付款权限的人复核');
      if (!data.accountId) throw invalid('请选择实际付款账户');
      await this.applyPayment(tx, scope, payable, { requestId: row.id, version: payable.version, amount: data.paidAmount, accountId: data.accountId, businessDate: row.businessDate.toISOString().slice(0,10), note: '采购收货时记录的实际付款' });
    }
  }
  async recordReturn(tx: Tx, scope: AuthorizedStore, row: Document, sourcePurchase: string, amount: string) {
    const payable = await tx.payable.findFirst({ where: { ...scope.filter, documentId: sourcePurchase } });
    if (!payable) throw stateConflict('原采购应付记录缺失，请联系负责人');
    await tx.payable.update({ where: { id: payable.id }, data: { balance: dec(payable.balance).sub(amount).toString(), version: { increment: 1 } } });
    await tx.payableCredit.create({ data: { id: randomUUID(), ...scope.filter, payableId: payable.id, documentId: row.id, amount } });
  }
  private async payableRecord(tx: Tx, row: Payable): Promise<PayableRecord> {
    const source = await tx.document.findUniqueOrThrow({ where: { id: row.documentId } });
    const paid = await tx.payment.aggregate({ where: { payableId: row.id }, _sum: { amount: true } }), credited = await tx.payableCredit.aggregate({ where: { payableId: row.id }, _sum: { amount: true } });
    const reversed=await tx.correctionEntry.aggregate({where:{orgId:row.orgId,storeId:row.storeId,correction:{kind:'PURCHASE_PAYMENT',sourceDocumentId:row.documentId,status:'APPROVED'}},_sum:{cashAmount:true}});
    const balance = dec(row.balance);
    return { id: row.id, documentId: row.documentId, supplierName: docData(source).supplierName, originalAmount: row.originalAmount.toFixed(2), balance: balance.toFixed(2), amountDue: balance.gt(0) ? balance.toFixed(2) : '0.00', refundReceivable: balance.lt(0) ? balance.negated().toFixed(2) : '0.00', version: row.version, paid: moneyResult(dec(paid._sum.amount??'0').sub(reversed._sum.cashAmount??'0')), credited: credited._sum.amount?.toFixed(2) ?? '0.00' };
  }
  payables(token: string, org: string, store: string, cursor?: string) {
    return this.access.withStoreAccess(token, org, store, 'view', async tx => {
      const rows = await tx.payable.findMany({ where: { orgId: org, storeId: store, ...(cursor ? { id: { gt: cursor } } : {}) }, orderBy: { id: 'asc' }, take: 51 });
      return { items: await Promise.all(rows.slice(0, 50).map(r => this.payableRecord(tx, r))), nextCursor: rows.length > 50 ? rows[49]!.id : null };
    });
  }
  accounts(token: string, org: string, store: string): Promise<FundsAccountRecord[]> { return this.access.withStoreAccess(token, org, store, 'view', tx => tx.fundsAccount.findMany({ where: { orgId: org, storeId: store }, select: { id: true, name: true, status: true, version: true }, orderBy: { id: 'asc' } })); }
  createAccount(token: string, org: string, store: string, input: AccountCreate) {
    return this.access.withStoreAccess(token, org, store, 'configure', async (tx, scope) => {
      await storeWriteLock(tx, scope); const hash = digest(input.name), old = await tx.fundsAccount.findUnique({ where: { orgId_requestId: { orgId: org, requestId: input.requestId } } });
      if (old) { if (old.storeId !== store || old.requestDigest !== hash) throw new AuthError('IDEMPOTENCY_CONFLICT', 409, '账户保存内容已变化'); return { id: old.id, name: old.name, version: old.version, status: old.status }; }
      if (await tx.fundsAccount.count({ where: { storeId: store, name: input.name } })) throw invalid('已有同名账户');
      const account = await tx.fundsAccount.create({ data: { id: randomUUID(), ...scope.filter, name: input.name, requestId: input.requestId, requestDigest: hash } });
      await this.audit(tx, scope, 'ACCOUNT_CREATED', account.id, account); return { id: account.id, name: account.name, version: account.version, status: account.status };
    });
  }
  updateAccount(token: string, org: string, store: string, id: string, input: AccountUpdate) {
    return this.access.withStoreAccess(token, org, store, 'configure', async (tx, scope) => {
      await storeWriteLock(tx, scope); const old = await tx.fundsAccount.findFirst({ where: { ...scope.filter, id } });
      if (!old) throw invalid('账户不存在'); if (old.version !== input.version) throw new AuthError('VERSION_CONFLICT', 409, '账户已被修改，请重新载入');
      if (await tx.fundsAccount.count({ where: { storeId: store, name: input.name, id: { not: id } } })) throw invalid('已有同名账户');
      const account = await tx.fundsAccount.update({ where: { id }, data: { name: input.name, status: input.status, version: { increment: 1 } } });
      await this.audit(tx, scope, 'ACCOUNT_UPDATED', id, account); return { id, name: account.name, status: account.status, version: account.version };
    });
  }
  private async audit(tx: Tx, scope: AuthorizedStore, action: string, target: string, after: unknown) {
    await tx.accessAudit.create({ data: { id: randomUUID(), orgId: scope.orgId, actorUserId: scope.userId, actorMembershipId: scope.membershipId, action, targetType: 'FINANCE', targetId: target, after: json(after) } });
  }
  private async applyPayment(tx: Tx, scope: AuthorizedStore, payable: Payable, input: PaymentInput) {
    const hash = digest(JSON.stringify({ payableId: payable.id, input })); const old = await tx.payment.findUnique({ where: { orgId_requestId: { orgId: scope.orgId, requestId: input.requestId } } });
    if (old) { if (old.storeId !== scope.store.id || old.requestDigest !== hash) throw new AuthError('IDEMPOTENCY_CONFLICT', 409, '付款记录内容已变化'); return; }
    if (payable.version !== input.version) throw new AuthError('VERSION_CONFLICT', 409, '应付余额已变化，请重新载入');
    if (input.businessDate > shanghaiToday() || input.businessDate < '2000-01-01') throw invalid('请选择今天或以前的实际付款日期');
    await periodGate(tx, scope, [input.businessDate]);
    const amount = moneyInput(input.amount); if (!amount.gt(0) || amount.gt(payable.balance)) throw invalid('付款金额须大于0且不超过当前待付金额');
    const account = await tx.fundsAccount.findFirst({ where: { ...scope.filter, id: input.accountId, status: 'ACTIVE' } });
    if (!account) throw invalid('请选择本店启用的付款账户');
    await assertAccountDate(tx,scope,account.id,input.businessDate);
    const source=await tx.document.findUniqueOrThrow({where:{id:payable.documentId}});if(source.businessDate&&input.businessDate<source.businessDate.toISOString().slice(0,10))throw invalid('实际付款日期不能早于采购记账日期');
    const payment = await tx.payment.create({ data: { id: randomUUID(), ...scope.filter, payableId: payable.id, accountId: account.id, accountName:account.name, amount: amount.toString(), businessDate: new Date(input.businessDate), requestId: input.requestId, requestDigest: hash, note: input.note } });
    await tx.payable.update({ where: { id: payable.id }, data: { balance: dec(payable.balance).sub(amount).toString(), version: { increment: 1 } } });
    await this.audit(tx, scope, 'PAYMENT_RECORDED', payment.id, { payableId: payable.id, amount: amount.toFixed(2), accountId: account.id });
  }
  pay(token: string, org: string, store: string, id: string, input: PaymentInput) {
    return this.access.withStoreAccess(token, org, store, 'settle', async (tx, scope) => {
      await storeWriteLock(tx, scope); const payable = await tx.payable.findFirst({ where: { ...scope.filter, id } });
      if (!payable) throw new AuthError('RESOURCE_NOT_FOUND', 404, '没有找到这笔应付');
      await this.applyPayment(tx, scope, payable, input); return this.payableRecord(tx, await tx.payable.findUniqueOrThrow({ where: { id } }));
    });
  }
  payments(token:string,org:string,store:string,id:string){return this.access.withStoreAccess(token,org,store,'view',async tx=>{
   const rows=await tx.payment.findMany({where:{orgId:org,storeId:store,payableId:id},orderBy:{createdAt:'asc'}});const reversed=new Set((await tx.correctionCase.findMany({where:{orgId:org,storeId:store,kind:'PURCHASE_PAYMENT',status:'APPROVED',sourceId:{in:rows.map(p=>p.id)}},select:{sourceId:true}})).map(c=>c.sourceId));return rows.map(p=>({id:p.id,accountName:p.accountName,amount:p.amount.toFixed(2),businessDate:p.businessDate.toISOString().slice(0,10),note:p.note,createdAt:p.createdAt.toISOString(),reversed:reversed.has(p.id)}));
  });}
}
