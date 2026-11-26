import { Inject, Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import type { DocumentAction, DocumentCreate, DocumentData, DocumentFinish, DocumentQuery, DocumentRecord, DocumentSave, FieldSnapshot, PageResult, SavedLine, StoreAction, WorkflowPolicy } from '@store-ledger/contracts';
import type { Document, Prisma } from '../../generated/prisma/client.js';
import { AccessService } from '../access/service.js';
import type { AuthorizedStore } from '../access/service.js';
import { AuthError } from '../auth/error.js';
import { digest } from '../auth/crypto.js';
import { dec, decimalInput, moneyInput, moneyResult, shanghaiToday } from '../../common/decimal.js';
import { DOCUMENT_CONTENT, isExpense, hasContent, isSales, DOCUMENT_POSTER } from './posting.js';
import type { DocumentContent, DocumentPoster } from './posting.js';
export type Tx = Prisma.TransactionClient;
export const json = (value: unknown): Prisma.InputJsonValue => JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;
export const docData = (row: Document) => row.payload as unknown as DocumentData;
const invalid = (message: string) => new AuthError('INPUT_VALIDATION_FAILED', 422, message);
export const stateConflict = (message = '单据状态已变化，请重新载入') => new AuthError('DOCUMENT_STATE_CONFLICT', 409, message);
export const versionCheck = (row: Document, version: number) => { if (row.version !== version) throw new AuthError('VERSION_CONFLICT', 409, '内容已被其他人修改，请重新载入后再保存'); };
export async function storeWriteLock(tx: Tx, scope: AuthorizedStore) { await tx.$queryRaw`SELECT id FROM stores WHERE org_id = ${scope.orgId} AND id = ${scope.store.id} FOR UPDATE`; }
export async function monthGate(tx:Tx,scope:AuthorizedStore,months:(string|null)[],readOnly=false){
 for(const month of [...new Set(months.filter((m):m is string=>Boolean(m)).map(m=>m.slice(0,7)))].sort()){
  const where={storeId_month:{storeId:scope.store.id,month}};
  const period=readOnly?await tx.storePeriod.findUnique({where}):await tx.storePeriod.upsert({where,create:{...scope.filter,month},update:{}});
  if(period&&(period.closed||period.correctionOnly&&!scope.correctionPermit))throw new AuthError('PERIOD_CLOSED',409,period.correctionOnly?'这个月份只允许授权更正，不能普通记账':'这个月份已结账，不能普通修改，请联系负责人');
 }
}
export async function periodGate(tx:Tx,scope:AuthorizedStore,dates:(string|null)[],readOnly=false){
 await monthGate(tx,scope,dates,readOnly);
 for(const date of [...new Set(dates.filter((d):d is string=>Boolean(d)))].sort()){
  const day=await tx.closingDay.findUnique({where:{storeId_businessDate:{storeId:scope.store.id,businessDate:new Date(date)}}});
  if(day&&(day.closed||day.correctionOnly&&!scope.correctionPermit))throw new AuthError('PERIOD_CLOSED',409,day.correctionOnly?'这一天只允许授权更正，不能普通记账':'这一天已结账，不能普通修改，请联系负责人');
 }
}
@Injectable()
export class DocumentService {
  constructor(@Inject(AccessService) readonly access: AccessService, @Inject(DOCUMENT_POSTER) private readonly poster: DocumentPoster, @Inject(DOCUMENT_CONTENT) private readonly content:DocumentContent) {}
  lockStore = storeWriteLock;
  period = periodGate;
  assertVisible(row: Document, scope: AuthorizedStore) {
    if(row.type==='PAYROLL'&&!scope.actions.includes('payrollDetails'))throw new AuthError('ACCESS_DENIED',403,'没有查看个人工资的权限');
    if (row.status === 'POSTED' || (scope.actions.includes('record') && (row.authorUserId === scope.userId || row.status === 'SUBMITTED'))) return;
    throw new AuthError('ACCESS_DENIED', 403, '没有查看这张单据的权限');
  }
  async row(tx: Tx, scope: AuthorizedStore, id: string) {
    const row = await tx.document.findFirst({ where: { ...scope.filter, id } });
    if (!row) throw new AuthError('RESOURCE_NOT_FOUND', 404, '没有找到这张单据');
    this.assertVisible(row, scope); await this.content.visible?.(tx,scope,row); return row;
  }
  async record(tx: Tx, row: Document,prepared?:{files:DocumentRecord['files'];reversal:{id:string;correctionCaseId:string|null}|undefined}): Promise<DocumentRecord> {
    const files = prepared?prepared.files:await tx.privateAttachment.findMany({ where: { orgId: row.orgId, storeId: row.storeId, documentId: row.id }, select: { id: true, name: true, mime: true, bytes: true }, orderBy: { createdAt: 'asc' } });
    const reversal=prepared?prepared.reversal:await tx.document.findUnique({where:{reversalOfId:row.id},select:{id:true,correctionCaseId:true}});
    return { reversalOfId:row.reversalOfId,reversedById:reversal?.id??null,correctionCaseId:row.correctionCaseId??reversal?.correctionCaseId??null,id: row.id, orgId: row.orgId, storeId: row.storeId, authorUserId: row.authorUserId, type: row.type, status: row.status, version: row.version, businessDate: row.businessDate?.toISOString().slice(0, 10) ?? null, total: row.total.toFixed(2), data: docData(row), returnReason: row.returnReason, createdAt: row.createdAt.toISOString(), postedAt: row.postedAt?.toISOString() ?? null, files };
  }
  private async records(tx:Tx,rows:Document[]):Promise<DocumentRecord[]>{
    if(!rows.length)return[];const ids=rows.map(r=>r.id),scope={orgId:rows[0]!.orgId,storeId:rows[0]!.storeId};
    const [files,reversals]=await Promise.all([tx.privateAttachment.findMany({where:{...scope,documentId:{in:ids}},select:{documentId:true,id:true,name:true,mime:true,bytes:true},orderBy:{createdAt:'asc'}}),tx.document.findMany({where:{...scope,reversalOfId:{in:ids}},select:{reversalOfId:true,id:true,correctionCaseId:true}})]);
    return Promise.all(rows.map(row=>this.record(tx,row,{files:files.filter(f=>f.documentId===row.id).map(({documentId:_id,...f})=>f),reversal:reversals.find(r=>r.reversalOfId===row.id)})));
  }
  async replay(tx: Tx, scope: AuthorizedStore, requestId: string, action: string, input: unknown, documentId?: string) {
    const hash = digest(JSON.stringify({ action, documentId, input }));
    const command = await tx.documentCommand.findUnique({ where: { orgId_requestId: { orgId: scope.orgId, requestId } } });
    if (command && (command.digest !== hash || command.storeId !== scope.store.id)) throw new AuthError('IDEMPOTENCY_CONFLICT', 409, '本次操作内容已变化，请重新打开后再保存');
    return { hash, row: command ? await this.row(tx, scope, command.documentId) : null };
  }
  async command(tx: Tx, scope: AuthorizedStore, row: Document, requestId: string, action: string, hash: string) {
    await tx.documentCommand.create({ data: { id: randomUUID(), ...scope.filter, documentId: row.id, requestId, action, digest: hash } });
  }
  async audit(tx: Tx, scope: AuthorizedStore, before: Document, after: Document, action: string, reason = '') {
    const actor = await tx.membership.findUniqueOrThrow({ where: { id: scope.membershipId }, include: { user: { select: { displayName: true } } } });
    await tx.documentAudit.create({ data: { id: randomUUID(), ...scope.filter, documentId: before.id, actorUserId: scope.userId, actorName: actor.memberName || actor.user.displayName || '微信成员', action, fromStatus: before.status, toStatus: after.status, version: after.version, reason } });
  }
  assertEditable(row: Document, scope: AuthorizedStore) {
    if (row.authorUserId !== scope.userId) throw new AuthError('ACCESS_DENIED', 403, '只能修改自己尚未提交的单据');
    if (!['DRAFT', 'RETURNED'].includes(row.status)) throw stateConflict('单据已提交或入账，不能直接修改');
  }
  private async definitions(tx: Tx, scope: AuthorizedStore, type: DocumentCreate['type']): Promise<FieldSnapshot[]> {
    if (type !== 'PURCHASE'&&!hasContent(type)) return [];
    const definitionType=isExpense(type)?'EXPENSE':isSales(type)?'SALES':'PURCHASE';
    const fields = await tx.fieldDefinition.findMany({ where: { orgId: scope.orgId, documentType: definitionType, status: 'ACTIVE' }, orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }] });
    return fields.map(f => ({ id: f.id, name: f.name, version: f.version, valueType: f.valueType, required: f.required, choices: f.choices as string[] }));
  }
  create(token: string, org: string, store: string, input: DocumentCreate) {
    return this.access.withStoreAccess(token, org, store, 'record', async (tx, scope) => {
      await this.lockStore(tx, scope); const replay = await this.replay(tx, scope, input.requestId, 'CREATE', input);
      if (replay.row) return this.record(tx, replay.row);
      const businessDate = input.businessDate??shanghaiToday(); if(businessDate<'2000-01-01'||businessDate>shanghaiToday())throw invalid('请选择今天或以前的记账日期'); await this.period(tx, scope, [businessDate]);
      const payload: DocumentData = { supplierId: null, supplierName: '', sourceDocumentId: null, accountId: null, paidAmount: '', note: '', lines: [], customValues: {}, fields: await this.definitions(tx, scope, input.type), ...await this.content.create(tx,scope,input) };
      const row = await tx.document.create({ data: { id: randomUUID(), ...scope.filter, authorUserId: scope.userId, type: input.type, businessDate: new Date(businessDate), payload: json(payload) } });
      await this.command(tx, scope, row, input.requestId, 'CREATE', replay.hash); await this.audit(tx, scope, row, row, 'CREATE'); return this.record(tx, row);
    },isExpense(input.type));
  }
  discard(token:string,org:string,store:string,id:string,input:DocumentAction){return this.documentWrite(token,org,store,id,'record',async(tx,scope)=>{
   await this.lockStore(tx,scope);const replay=await this.replay(tx,scope,input.requestId,'CANCEL',input,id);if(replay.row)return this.record(tx,replay.row);
   const before=await this.row(tx,scope,id);this.assertEditable(before,scope);versionCheck(before,input.version);if(!input.reason.trim())throw invalid('请写明取消原因');await this.period(tx,{...scope,correctionPermit:true},[before.businessDate?.toISOString().slice(0,10)??null]);
   const after=await tx.document.update({where:{id},data:{status:'CANCELLED',version:{increment:1}}});await this.command(tx,scope,after,input.requestId,'CANCEL',replay.hash);await this.audit(tx,scope,before,after,'CANCEL',input.reason);return this.record(tx,after);
  });}
  async postCorrected(tx:Tx,scope:AuthorizedStore,original:Document,payload:DocumentData,date:Date,caseId:string,authorId:string,reason:string){
   if(!scope.correctionPermit||!scope.actions.includes('correct')||!scope.actions.includes('review'))throw new AuthError('ACCESS_DENIED',403,'只有授权更正事务可以重记');
   await this.period(tx,scope,[date.toISOString().slice(0,10)]);const row=await tx.document.create({data:{id:randomUUID(),...scope.filter,authorUserId:authorId,type:original.type,status:'SUBMITTED',businessDate:date,payload:json(payload),correctionCaseId:caseId}});this.validate(row);const total=await this.poster(tx,scope,row);const posted=await tx.document.update({where:{id:row.id},data:{status:'POSTED',total,postedAt:new Date(),version:{increment:1}}});await this.audit(tx,scope,row,posted,'CORRECTED',reason);return posted;
  }
  list(token: string, org: string, store: string, query: DocumentQuery): Promise<PageResult<DocumentRecord>> {
    return this.access.withStoreAccess(token, org, store, 'view', async (tx, scope) => {
      const visible: Prisma.DocumentWhereInput = { OR: [{ status: 'POSTED' }, ...(scope.actions.includes('record') ? [{ status: 'SUBMITTED' as const }, { authorUserId: scope.userId }] : [])] };
      const rows = await tx.document.findMany({ where: { ...scope.filter, ...visible, ...(!scope.actions.includes('payrollDetails')?{NOT:{type:'PAYROLL' as const}}:{}), ...(query.status ? { status: query.status } : {}), ...(query.type ? { type: query.type } : query.group ? {type:{in:query.group==='sales'?['SALE','SALE_REFUND']:query.group==='expenses'?['EXPENSE','PAYROLL']:['PURCHASE','PURCHASE_RETURN','STOCK_OPENING','CONSUMPTION']}}:{}), ...(query.businessDate?{businessDate:new Date(query.businessDate)}:{}), ...(query.cursor ? { id: { gt: query.cursor } } : {}) }, orderBy: { id: 'asc' }, take: query.limit + 1 });
      const permitted:Document[]=[];for(const row of rows.slice(0,query.limit)){try{this.assertVisible(row,scope);await this.content.visible?.(tx,scope,row);permitted.push(row);}catch(error){if(!(error instanceof AuthError)||error.code!=='ACCESS_DENIED')throw error;}}
      return { items: await this.records(tx,permitted), nextCursor: rows.length > query.limit ? rows[query.limit - 1]!.id : null };
    });
  }
  get(token: string, org: string, store: string, id: string) { return this.access.withStoreAccess(token, org, store, 'view', async (tx, scope) => this.record(tx, await this.row(tx, scope, id))); }
  private async prepare(tx: Tx, scope: AuthorizedStore, before: Document, input: DocumentSave): Promise<DocumentData> {
    if(hasContent(before.type))return this.content.prepare(tx,scope,before,input);
    if(input.sales||input.expense)throw invalid('采购不能填写销售内容');
    const old = docData(before); const ids = input.lines.map(l => l.id);
    if (new Set(ids).size !== ids.length) throw invalid('货品行重复，请重新载入');
    let supplierId = input.supplierId, supplierName = input.supplierId === old.supplierId ? old.supplierName : '';
    if (before.type !== 'PURCHASE_RETURN' && input.supplierId && input.supplierId !== old.supplierId) {
      const supplier = await tx.supplier.findFirst({ where: { id: input.supplierId, orgId: scope.orgId, status: 'ACTIVE' } });
      if (!supplier) throw invalid('请选择本组织启用的供应商'); supplierName = supplier.name;
    }
    const lines: SavedLine[] = [];
    for (const line of input.lines) {
      if (before.type === 'PURCHASE_RETURN' && line.sourceLineId && input.sourceDocumentId) {
        const source = await tx.purchaseLine.findFirst({ where: { ...scope.filter, id: line.sourceLineId, documentId: input.sourceDocumentId }, include: { document: true } });
        if (!source || source.document.status !== 'POSTED' || source.document.type !== 'PURCHASE' || Boolean(await tx.document.count({where:{reversalOfId:source.document.id}})) || source.itemId !== line.itemId || source.unitId !== line.unitId) throw invalid('请从同店已入账采购选择退货原行');
        const original = docData(source.document);
        if (input.supplierId && input.supplierId !== original.supplierId) throw invalid('退货供应商须与原采购一致');
        supplierId = original.supplierId; supplierName = original.supplierName;
        lines.push({ ...line, unitPrice: source.unitPrice.toString(), snapshot: source.snapshot as unknown as SavedLine['snapshot'] }); continue;
      }
      const existing = old.lines.find(l => l.id === line.id && l.itemId === line.itemId && l.unitId === line.unitId && l.sourceLineId === line.sourceLineId);
      if (existing) { lines.push({ ...line, snapshot: existing.snapshot }); continue; }
      const item = await tx.catalogItem.findFirst({ where: { id: line.itemId, orgId: scope.orgId, kind: 'MATERIAL', status: 'ACTIVE' }, include: { baseUnit: true, units: { where: { unitId: line.unitId }, include: { unit: true } } } });
      const unit = item?.units[0];
      if (!item || !unit || unit.unit.status !== 'ACTIVE') throw invalid('请选择本组织启用的原料和已配置的单位');
      lines.push({ ...line, snapshot: { itemName: item.name, itemVersion: item.version, baseUnitId: item.baseUnitId, baseUnitName: item.baseUnit.name, unitName: unit.unit.name, factor: unit.factor.toString() } });
    }
    for (const key of Object.keys(input.customValues)) if (!old.fields.some(f => f.id === key)) throw invalid('补充字段不属于这张单据');
    return { supplierId, supplierName, sourceDocumentId: input.sourceDocumentId, accountId: input.accountId, paidAmount: input.paidAmount, note: input.note, lines, fields: old.fields, customValues: input.customValues };
  }
  private async documentWrite<T>(token:string,org:string,store:string,id:string,action:StoreAction,run:(tx:Tx,scope:AuthorizedStore)=>Promise<T>):Promise<T>{
    const exclusive=await this.access.withStoreAccess(token,org,store,action,async(tx,scope)=>isExpense((await this.row(tx,scope,id)).type));
    return this.access.withStoreAccess(token,org,store,action,run,exclusive);
  }
  save(token: string, org: string, store: string, id: string, input: DocumentSave) {
    return this.documentWrite(token, org, store, id, 'record', async (tx, scope) => {
      await this.lockStore(tx, scope); const replay = await this.replay(tx, scope, input.requestId, 'SAVE', input, id);
      if (replay.row) return this.record(tx, replay.row);
      const before = await this.row(tx, scope, id); this.assertEditable(before, scope); versionCheck(before, input.version);
      if (input.businessDate && (input.businessDate < '2000-01-01' || input.businessDate > '2100-12-31')) throw invalid('营业日期超出支持范围');
      await this.period(tx, scope, [before.businessDate?.toISOString().slice(0, 10) ?? null, input.businessDate]);
      const data = await this.prepare(tx, scope, before, input);
      const row = await tx.document.update({ where: { id }, data: { businessDate: input.businessDate ? new Date(input.businessDate) : null, payload: json(data), status: 'DRAFT', version: { increment: 1 } } });
      await this.command(tx, scope, row, input.requestId, 'SAVE', replay.hash); await this.audit(tx, scope, before, row, 'SAVE'); return this.record(tx, row);
    });
  }
  finish(token: string, org: string, store: string, id: string, input: DocumentFinish) {
    return this.documentWrite(token, org, store, id, 'record', async (tx, scope) => {
      await this.lockStore(tx, scope);
      if (input.completion === 'POST') {
        const policy = await tx.workflowPolicy.findUnique({ where: { orgId: org } });
        if (scope.role !== 'OWNER' || !scope.actions.includes('review') || policy?.allowOwnerSelfReview === false) throw new AuthError('ACCESS_DENIED', 403, '这笔需要交给其他负责人确认');
      }
      const replay = await this.replay(tx, scope, input.requestId, 'FINISH', input, id);
      if (replay.row) return this.record(tx, replay.row);
      const before = await this.row(tx, scope, id); this.assertEditable(before, scope); versionCheck(before, input.version);
      if (input.businessDate && (input.businessDate < '2000-01-01' || input.businessDate > '2100-12-31')) throw invalid('请选择正确的记账日期');
      await this.period(tx, scope, [before.businessDate?.toISOString().slice(0, 10) ?? null, input.businessDate]);
      const payload = await this.prepare(tx, scope, before, input);
      const date = input.businessDate ? new Date(input.businessDate) : null;
      const candidate = { ...before, businessDate: date, payload: json(payload) as Prisma.JsonValue };
      const total = this.validate(candidate);
      const saved = await tx.document.update({ where: { id }, data: { businessDate: date, payload: json(payload), status: 'DRAFT', version: { increment: 1 } } });
      await this.audit(tx, scope, before, saved, 'SAVE');
      const calendar = await this.access.calendarAt(tx, org, store, new Date(date!.getTime() - 28800000));
      let result = await tx.document.update({ where: { id }, data: { status: 'SUBMITTED', total, calendarSnapshot: json(calendar), version: { increment: 1 } } });
      await this.audit(tx, scope, saved, result, 'submit');
      if (input.completion === 'POST') {
        const postedTotal = await this.poster(tx, scope, result);
        const posted = await tx.document.update({ where: { id }, data: { status: 'POSTED', total: postedTotal, postedAt: new Date(), version: { increment: 1 } } });
        await this.audit(tx, scope, result, posted, 'post'); result = posted;
      }
      await this.command(tx, scope, result, input.requestId, 'FINISH', replay.hash);
      return this.record(tx, result);
    });
  }
  preview(token: string, org: string, store: string, id: string, input: DocumentSave) {
    return this.access.withStoreAccess(token, org, store, 'record', async (tx, scope) => {
      const row = await this.row(tx, scope, id); this.assertEditable(row, scope); versionCheck(row, input.version);
      const data = await this.prepare(tx, scope, row, input);
      if(hasContent(row.type))return this.content.preview(tx,scope,{...row,businessDate:input.businessDate?new Date(input.businessDate):null,payload:json(data) as Prisma.JsonValue});
      if (!['PURCHASE', 'STOCK_OPENING'].includes(row.type) || !data.lines.length || data.lines.some(l => !l.quantity || !l.unitPrice)) return { total: null, lines: [] };
      const lines = data.lines.map(line => ({ id: line.id, amount: moneyResult(decimalInput(line.quantity, 20, 6, true).mul(decimalInput(line.unitPrice, 24, 8))) }));
      return { total: moneyResult(lines.reduce((sum, line) => sum.add(line.amount), dec('0'))), lines };
    });
  }
  validate(row: Document): string {
    const data = docData(row), date = row.businessDate?.toISOString().slice(0, 10);
    if (!date || date > shanghaiToday()) throw invalid('请填写今天或以前的营业日期');
    this.validateFields(data);
    if(hasContent(row.type))return this.content.validate(row);
    if (!data.lines.length) throw invalid('请至少填写一行原料');
    if (row.type === 'PURCHASE' && !data.supplierId) throw invalid('请选择供应商');
    if (row.type === 'PURCHASE_RETURN' && (!data.sourceDocumentId || data.lines.some(l => !l.sourceLineId))) throw invalid('退货请选择原采购和原货品行');
    let total = dec('0');
    for (const line of data.lines) {
      if (!line.quantity) throw invalid('请填写每行数量');
      const qty = decimalInput(line.quantity, 20, 6, true), base = qty.mul(line.snapshot.factor);
      decimalInput(base.toString(), 20, 6, true);
      if (row.type === 'PURCHASE' || row.type === 'STOCK_OPENING') {
        if (line.unitPrice === '') throw invalid('请填写每行的实际单价');
        const price = decimalInput(line.unitPrice, 24, 8); total = total.add(moneyResult(qty.mul(price)));
      }
    }
    const paid = moneyInput(data.paidAmount || '0');
    if (row.type !== 'PURCHASE' && !paid.isZero()) throw invalid('这类单据不记录采购付款');
    if (paid.gt(total)) throw invalid('已付金额不能超过采购合计');
    if (!paid.isZero() && !data.accountId) throw invalid('请明确从哪个账户支付');
    return moneyResult(total);
  }
  private validateFields(data:DocumentData) {
    for (const field of data.fields) {
      const value = data.customValues[field.id] ?? '';
      if (!value && field.required) throw invalid('请填写“' + field.name + '”');
      if (!value) continue;
      if (field.valueType === 'CHOICE' && !field.choices.includes(value)) throw invalid('“' + field.name + '”的选项无效');
      if (field.valueType === 'DATE' && !z.iso.date().safeParse(value).success) throw invalid('“' + field.name + '”请填写有效日期');
      if (field.valueType === 'NUMBER') { if (!/^\d{1,16}(\.\d{1,8})?$/.test(value)) throw invalid('“' + field.name + '”请填写数字'); decimalInput(value, 24, 8); }
    }
  }
  action(token: string, org: string, store: string, id: string, action: 'submit' | 'return' | 'post', input: DocumentAction) {
    return this.documentWrite(token, org, store, id, action === 'submit' ? 'record' : 'review', async (tx, scope) => {
      await this.lockStore(tx, scope); const replay = await this.replay(tx, scope, input.requestId, action, input, id);
      if (replay.row) return this.record(tx, replay.row);
      const before = await this.row(tx, scope, id); versionCheck(before, input.version);
      await this.period(tx, scope, [before.businessDate?.toISOString().slice(0, 10) ?? null]);
      let total = before.total.toFixed(2), status: Document['status'];
      if (action === 'submit') { this.assertEditable(before, scope); total = this.validate(before); status = 'SUBMITTED'; }
      else {
        if (before.status !== 'SUBMITTED') throw stateConflict();
        const policy = await tx.workflowPolicy.findUnique({ where: { orgId: org } });
        if (before.authorUserId === scope.userId && (scope.role !== 'OWNER' || policy?.allowOwnerSelfReview === false)) throw new AuthError('ACCESS_DENIED', 403, '请由其他有复核权限的人处理这张单据');
        if (action === 'return') { if (!input.reason) throw invalid('请写明退回原因'); status = 'RETURNED'; }
        else { this.validate(before); total = await this.poster(tx, scope, before); status = 'POSTED'; }
      }
      const calendar = before.businessDate ? await this.access.calendarAt(tx, org, store, new Date(before.businessDate.getTime() - 28800000)) : null;
      const after = await tx.document.update({ where: { id }, data: { status, total, version: { increment: 1 }, ...(action === 'submit' && calendar ? { calendarSnapshot: json(calendar) } : {}), ...(action === 'return' ? { returnReason: input.reason } : {}), ...(action === 'post' ? { postedAt: new Date() } : {}) } });
      await this.command(tx, scope, after, input.requestId, action, replay.hash); await this.audit(tx, scope, before, after, action, input.reason); return this.record(tx, after);
    });
  }
  audits(token: string, org: string, store: string, id: string) {
    return this.access.withStoreAccess(token, org, store, 'view', async (tx, scope) => {
      await this.row(tx, scope, id); return (await tx.documentAudit.findMany({ where: { ...scope.filter, documentId: id }, orderBy: [{ version: 'asc' }, { createdAt: 'asc' }] })).map(({ id, action, actorName, fromStatus, toStatus, version, reason, createdAt }) => ({ id, action, actorName, fromStatus, toStatus, version, reason, createdAt: createdAt.toISOString() }));
    });
  }
  quote(token:string,org:string,store:string,id:string){return this.access.withStoreAccess(token,org,store,'view',async(tx,scope)=>{const row=await this.row(tx,scope,id);if(row.reversalOfId||await tx.document.count({where:{reversalOfId:row.id}}))throw stateConflict('这张已有冲销，请查看更正记录');if(!hasContent(row.type)||row.status==='POSTED'&&!isExpense(row.type))throw stateConflict('请查看已经记好的销售结果');return this.content.preview(tx,scope,row);});}
  policy(token: string, org: string, store: string): Promise<WorkflowPolicy> { return this.access.withStoreAccess(token, org, store, 'view', async tx => { const row = await tx.workflowPolicy.findUnique({ where: { orgId: org } }); return { version: row?.version ?? 0, allowOwnerSelfReview: row?.allowOwnerSelfReview ?? true }; }); }
  setPolicy(token: string, org: string, store: string, input: WorkflowPolicy) {
    return this.access.withStoreAccess(token, org, store, 'configure', async (tx, scope) => {
      const old = await tx.workflowPolicy.findUnique({ where: { orgId: org } });
      if ((old?.version ?? 0) !== input.version) throw new AuthError('VERSION_CONFLICT', 409, '设置已变化，请重新载入');
      const row = await tx.workflowPolicy.upsert({ where: { orgId: org }, create: { orgId: org, allowOwnerSelfReview: input.allowOwnerSelfReview }, update: { allowOwnerSelfReview: input.allowOwnerSelfReview, version: { increment: 1 } } });
      await tx.accessAudit.create({ data: { id: randomUUID(), orgId: org, actorUserId: scope.userId, actorMembershipId: scope.membershipId, action: 'WORKFLOW_POLICY', targetType: 'ORGANIZATION', targetId: org, after: json(row), ...(old ? { before: json(old) } : {}) } }); return { version: row.version, allowOwnerSelfReview: row.allowOwnerSelfReview };
    }, true);
  }
}
