import { Inject, Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { CorrectionInput, CorrectionPreview, CorrectionPreviewInput, CorrectionRecord, StoreAction } from '@store-ledger/contracts';
import type { z } from 'zod';
import type { correctionDecisionSchema } from '@store-ledger/contracts';
import type { CorrectionCase, Document } from '../../generated/prisma/client.js';
import { AccessService } from '../access/service.js';
import type { AuthorizedStore } from '../access/service.js';
import { DocumentService, docData, json, periodGate, storeWriteLock } from '../documents/service.js';
import type { Tx } from '../documents/service.js';
import { FinanceService } from '../finance/service.js';
import { SettlementsService } from '../settlements/service.js';
import { AuthError } from '../auth/error.js';
import { dec, decimalInput, moneyInput, moneyResult, shanghaiToday } from '../../common/decimal.js';
import { isExpense, isSales } from '../documents/posting.js';
import { command, replay } from './commands.js';
import { conflict, fingerprint, invalid, iso, missing, sum } from './support.js';
type Decision=z.infer<typeof correctionDecisionSchema>;
@Injectable()
export class CorrectionsService{
 constructor(@Inject(AccessService)readonly access:AccessService,@Inject(DocumentService)readonly documents:DocumentService,@Inject(FinanceService)readonly finance:FinanceService,@Inject(SettlementsService)readonly settlements:SettlementsService){}
 private async permissions(tx:Tx,scope:AuthorizedStore,row:Document,action:StoreAction){
  const data=docData(row),ids=isExpense(row.type)?data.expense!.allocations.map(a=>a.storeId):[scope.store.id];
  if(data.sourceDocumentId&&isExpense(row.type)){const original=await tx.document.findUniqueOrThrow({where:{id:data.sourceDocumentId}});ids.push(...docData(original).expense!.allocations.map(a=>a.storeId));}
  const targets=[];for(const id of [...new Set([scope.store.id,...ids])].sort()){const target=await this.access.scopeFor(tx,scope,id,action);if(row.type==='PAYROLL'&&!target.actions.includes('payrollDetails'))throw new AuthError('ACCESS_DENIED',403,'需要相关门店的个人工资权限');targets.push(target);}return targets;
 }
 async visible(tx:Tx,scope:AuthorizedStore,row:CorrectionCase){if(row.sourceDocumentId)await this.documents.row(tx,scope,row.sourceDocumentId);if(row.kind==='ACCOUNT_OPENING'&&(await this.finance.allCash(tx,scope,row.sourceId)).restricted)throw new AuthError('ACCESS_DENIED',403,'这个账户含未授权的工资或费用');}
 async record(tx:Tx,scope:AuthorizedStore,row:CorrectionCase):Promise<CorrectionRecord>{await this.visible(tx,scope,row);return{id:row.id,kind:row.kind as CorrectionInput['kind'],sourceId:row.sourceId,sourceDocumentId:row.sourceDocumentId,status:row.status as CorrectionRecord['status'],version:row.version,reason:row.reason,decisionReason:row.decisionReason,businessDate:iso(row.businessDate),createdAt:row.createdAt.toISOString(),createdBy:row.createdBy,preview:row.preview as unknown as CorrectionPreview,reversalDocumentId:row.reversalDocumentId,replacementDocumentId:row.replacementDocumentId};}
 private async checkDocument(tx:Tx,scope:AuthorizedStore,row:Document,date:string,action:StoreAction){
  if(row.status!=='POSTED'||row.reversalOfId||await tx.document.count({where:{reversalOfId:row.id}}))throw conflict('只能更正尚未冲销的已入账原记录');
  if(row.businessDate&&date<iso(row.businessDate))throw invalid('冲销日期不能早于原记录');
  const targets=await this.permissions(tx,scope,row,action);for(const target of targets)await periodGate(tx,{...target,correctionPermit:true},[date],true);
  const dependencies:unknown[]=[];
  if(isSales(row.type)){
   const posting=await tx.salesPosting.findUniqueOrThrow({where:{documentId:row.id}});
   const lines=await tx.marketSettlementLine.findMany({where:{receivableId:posting.receivableId,settlement:{cancelled:false}}});if(lines.length)throw conflict('这笔销售已经核对结算，请先处理对应结算，再更正销售');
   const refunds=await tx.salesPosting.aggregate({where:{sourceDocumentId:row.type==='SALE'?row.id:posting.sourceDocumentId!},_sum:{refunds:true}});
   if(row.type==='SALE'&&!dec(refunds._sum.refunds??'0').isZero())throw conflict('原销售还有有效退款，请先处理退款记录');
   const group=await tx.salesFeeGroup.findUniqueOrThrow({where:{id:(await tx.salesSource.findUniqueOrThrow({where:{id:posting.sourceId}})).groupId}});dependencies.push(posting,group,refunds);
  }else if(isExpense(row.type)){
   const balance=await tx.expenseBalance.findUniqueOrThrow({where:{documentId:row.id}});if(!balance.paid.isZero())throw conflict('这笔费用已有实际付款，请先核对并处理付款记录，不能把钱假装退回');
   if(await tx.expenseCharge.count({where:{estimateId:row.id,cancelled:false}}))throw conflict('暂估已经转实际，请先处理实际记录');
   dependencies.push(balance,await tx.expenseAllocation.findMany({where:{documentId:row.id},orderBy:{id:'asc'}}),await tx.expenseCharge.findUniqueOrThrow({where:{documentId:row.id}}));
  }else{
   const moves=await tx.stockMovement.findMany({where:{documentId:row.id},orderBy:{id:'asc'}});if(!moves.length)throw invalid('没有找到原库存事实');
   for(const item of [...new Set(moves.map(m=>m.itemId))].sort()){
    const last=await tx.stockMovement.findFirst({where:{...scope.filter,itemId:item,document:{reversalOfId:null,reversedBy:null}},orderBy:[{businessDate:'desc'},{createdAt:'desc'}]});
    if(last?.documentId!==row.id)throw conflict('这些原料已有后续有效出入库，不能直接更改历史加权成本；请先处理后续来源');
    dependencies.push(await tx.stockBalance.findUniqueOrThrow({where:{storeId_itemId:{storeId:scope.store.id,itemId:item}}}));
   }
   if(row.type==='PURCHASE'&&await tx.payableCredit.count({where:{payable:{documentId:row.id},document:{reversalOfId:null,reversedBy:null}}}))throw conflict('原采购还有有效退货，请先处理退货');
   if(row.type==='PURCHASE'){const payable=await tx.payable.findUniqueOrThrow({where:{documentId:row.id}});if(!dec(payable.originalAmount).sub(payable.balance).isZero())throw conflict('原采购有有效收付款，请先核对并处理相关资金记录，不能把已付货款当作自动退回');}
   dependencies.push(moves,await tx.payable.findFirst({where:{documentId:row.type==='PURCHASE_RETURN'?docData(row).sourceDocumentId!:row.id}}));
  }
  return{targets,dependencies};
 }
 async prepare(tx:Tx,scope:AuthorizedStore,input:CorrectionPreviewInput,action:StoreAction='record'):Promise<CorrectionPreview>{
  if(input.businessDate<'2000-01-01'||input.businessDate>shanghaiToday())throw invalid('请选择今天或以前的更正日期');
  await periodGate(tx,{...scope,correctionPermit:true},[input.businessDate],true);
  if(input.kind!=='ACCOUNT_OPENING'&&await tx.correctionCase.count({where:{...scope.filter,kind:input.kind,sourceId:input.sourceId,status:'APPROVED'}}))throw conflict('这个来源已经冲销，请查看更正记录');
  let title='',sourceDocumentId:string|null=null,accountId:string|null=null,cashDelta='0.00',balanceDelta='0.00',costDelta='0.00';let stores=[scope.store.name];const state:unknown[]=[];const effects:string[]=[];
  if(input.kind==='DOCUMENT'){
   const row=await this.documents.row(tx,scope,input.sourceId),checked=await this.checkDocument(tx,scope,row,input.businessDate,action);sourceDocumentId=row.id;title=({PURCHASE:'进货',PURCHASE_RETURN:'采购退货',CONSUMPTION:'原料用量',STOCK_OPENING:'原有库存',SALE:'营业额',SALE_REFUND:'销售退款',EXPENSE:'费用',PAYROLL:'工资'} as const)[row.type];stores=checked.targets.map(t=>t.store.name);state.push(row,...checked.dependencies);
   if(isExpense(row.type)){const allocations=await tx.expenseAllocation.findMany({where:{documentId:row.id}});costDelta=moneyResult(sum(allocations.map(a=>a.amount)).negated());effects.push('新增反向费用分摊，原费用和历史名称保留。');}
   else if(isSales(row.type))effects.push('沿用原扣费规则，新增反向营业额/退款与应收，原记录不删除。');
   else effects.push('新增反向库存流水并调整当前库存；原加权成本事实保留。');
   if(input.replacementAmount!==undefined){if(!isSales(row.type)&&!isExpense(row.type))throw invalid('原料记录请修改各行数量/单价');moneyInput(input.replacementAmount);if(row.type==='SALE'&&docData(row).sales?.mode!=='SUMMARY')throw invalid('按商品销售请修改原商品行或先冲销后重新录入');effects.push('同一事务按正确金额 ¥'+input.replacementAmount+' 重记，任何失败全部回滚。');if(isSales(row.type)){const p=await tx.salesPosting.findUniqueOrThrow({where:{documentId:row.id}}),source=await tx.salesSource.findUniqueOrThrow({where:{id:p.sourceId}}),g=await tx.salesFeeGroup.findUniqueOrThrow({where:{id:source.groupId}}),rule=g.snapshot as unknown as {base:string;rate:string};const gross=dec(g.gross).sub(p.gross).add(row.type==='SALE'?input.replacementAmount:'0'),refunds=dec(g.refunds).sub(p.refunds).add(row.type==='SALE_REFUND'?input.replacementAmount:'0'),fee=dec(moneyResult((rule.base==='NET_SALES'?gross.sub(refunds):gross).mul(rule.rate))).sub(g.charge),delta=gross.sub(g.gross).sub(refunds.sub(g.refunds)).sub(fee);effects.push('按原规则：扣费净变化 ¥'+moneyResult(fee)+'，应收净变化 ¥'+moneyResult(delta)+'。');}if(isExpense(row.type)){const oldEstimate=docData(row).sourceDocumentId?await tx.expenseCharge.findUniqueOrThrow({where:{documentId:docData(row).sourceDocumentId!}}):null;costDelta=moneyResult(dec(costDelta).add(input.replacementAmount).sub(oldEstimate?.amount??'0'));}}
   if(input.replacementLines){if(isSales(row.type)||isExpense(row.type))throw invalid('此类更正请填写正确金额');const ids=docData(row).lines.map(l=>l.id);if(input.replacementLines.length!==ids.length||new Set(input.replacementLines.map(l=>l.lineId)).size!==ids.length||input.replacementLines.some(l=>!ids.includes(l.lineId)))throw invalid('请逐行更正原单货品，不新增或混入其他原料');for(const line of input.replacementLines){decimalInput(line.quantity,20,6,true);if(['PURCHASE','STOCK_OPENING'].includes(row.type))decimalInput(line.unitPrice,24,8);}
   if(['PURCHASE','STOCK_OPENING'].includes(row.type)){const total=input.replacementLines.reduce((s,l)=>s.add(moneyResult(dec(l.quantity).mul(l.unitPrice))),dec('0'));effects.push('原合计 ¥'+row.total.toFixed(2)+' → 更正后合计 ¥'+moneyResult(total)+'。');}effects.push('同一事务按更正后的各行数量/单价重记库存和往来，失败时原账也不会被冲销。');}
   effects.push('相关已发生资金不会自动退回。');
  }else if(input.kind==='SETTLEMENT'){
   const row=await tx.marketSettlement.findFirst({where:{...scope.filter,id:input.sourceId}});if(!row)throw missing();if(row.cancelled||!row.received.isZero())throw conflict('仍有有效实际收付或已经冲销，先处理相应收付记录');if(input.businessDate<iso(row.businessDate))throw invalid('更正日期不能早于结算日期');title='超市结算';costDelta=moneyResult(dec(row.adjustment).negated());effects.push('原核对保留，来源重新回到待核对；冲回原差额及其他扣款费用。');state.push(row);
  }else if(input.kind==='ACCOUNT_OPENING'){
   const row=await tx.accountOpening.findFirst({where:{...scope.filter,accountId:input.sourceId}});if(!row)throw missing();const cash=await this.finance.allCash(tx,scope,row.accountId);if(cash.restricted)throw new AuthError('ACCESS_DENIED',403,'请有完整相关费用/工资权限的人更正账户起点');
   if(!input.openingAmount||!input.openingDirection)throw invalid('请明确正确起点金额及正余额/透支方向');if(input.businessDate<iso(row.businessDate))throw invalid('更正日期不能早于起点');
   const previous=await tx.correctionEntry.aggregate({where:{...scope.filter,accountId:row.accountId,correction:{kind:'ACCOUNT_OPENING'}},_sum:{balanceAmount:true}}),old=dec(row.amount).add(previous._sum.balanceAmount??'0'),amount=moneyInput(input.openingAmount).mul(input.openingDirection==='OVERDRAFT'?'-1':'1');balanceDelta=moneyResult(amount.sub(old));if(dec(balanceDelta).isZero())throw invalid('正确起点与已记金额一致，无需更正');
   accountId=row.accountId;title='账户起点余额';effects.push('原起点（含已批准更正）¥'+moneyResult(old)+' → 核对后 ¥'+moneyResult(amount)+'。');effects.push('新增余额更正差额，不修改原起点，不作为经营收入或支出。');state.push(row,previous);
  }else{
   let date:Date,amount:string;
   if(input.kind==='PURCHASE_PAYMENT'){const row=await tx.payment.findFirst({where:{...scope.filter,id:input.sourceId},include:{payable:true}});if(!row)throw missing();sourceDocumentId=row.payable.documentId;accountId=row.accountId;date=row.businessDate;amount=row.amount.toString();cashDelta=moneyResult(dec(amount));state.push(row);title='采购付款';}
   else if(input.kind==='EXPENSE_PAYMENT'){const row=await tx.expensePayment.findFirst({where:{...scope.filter,id:input.sourceId},include:{balance:true}});if(!row)throw missing();if(row.balance.superseded)throw conflict('原费用已替换或冲销，先查看其更正关系');sourceDocumentId=row.documentId;accountId=row.accountId;date=row.businessDate;amount=row.amount.toString();cashDelta=moneyResult(dec(amount));state.push(row);title='费用或工资付款';}
   else if(input.kind==='MARKET_CASH'){const row=await tx.marketCash.findFirst({where:{...scope.filter,id:input.sourceId},include:{allocations:{include:{settlement:true}}}});if(!row)throw missing();if(row.allocations.some(a=>a.settlement.cancelled))throw conflict('对应结算已变化');accountId=row.accountId;date=row.businessDate;amount=row.amount.toString();cashDelta=moneyResult(dec(amount).negated());state.push(row);title='超市收付款';}
   else{const row=await tx.supplierRefund.findFirst({where:{...scope.filter,id:input.sourceId},include:{payable:true}});if(!row)throw missing();sourceDocumentId=row.payable.documentId;accountId=row.accountId;date=row.businessDate;amount=row.amount.toString();cashDelta=moneyResult(dec(amount).negated());state.push(row);title='供应商退款到账';}
   if(input.businessDate<iso(date))throw invalid('更正日期不能早于原收付日期');if(sourceDocumentId){const doc=await this.documents.row(tx,scope,sourceDocumentId);const targets=await this.permissions(tx,scope,doc,action);stores=targets.map(t=>t.store.name);for(const t of targets)await periodGate(tx,{...t,correctionPermit:true},[input.businessDate],true);}
   effects.push('新增反向记账并恢复对应往来；这里只纠正记错的记录，不执行转账或代替真实退款。');
  }
  if(input.kind!=='DOCUMENT'&&(input.replacementAmount!==undefined||input.replacementLines))throw invalid('只有原单据支持同时重记');
  return{kind:input.kind,sourceId:input.sourceId,title,businessDate:input.businessDate,fingerprint:fingerprint({input,state}),sourceDocumentId,accountId,cashDelta,balanceDelta,costDelta,effects,storeNames:stores};
 }
 preview(token:string,org:string,store:string,input:CorrectionPreviewInput){return this.access.withStoreAccess(token,org,store,'record',(tx,s)=>this.prepare(tx,s,input));}
 request(token:string,org:string,store:string,input:CorrectionInput){return this.access.withStoreAccess(token,org,store,'record',async(tx,s)=>{await storeWriteLock(tx,s);const old=await replay(tx,s,input.requestId,'CORRECTION_REQUEST',input);if(old.resultId)return this.record(tx,s,await tx.correctionCase.findUniqueOrThrow({where:{id:old.resultId}}));const{requestId:_i,reason:_r,...base}=input;const preview=await this.prepare(tx,s,base);const row=await tx.correctionCase.create({data:{id:randomUUID(),...s.filter,kind:input.kind,sourceId:input.sourceId,sourceDocumentId:preview.sourceDocumentId,businessDate:new Date(input.businessDate),createdBy:s.userId,reason:input.reason,input:json(base),preview:json(preview),fingerprint:preview.fingerprint}});await command(tx,s,input.requestId,'CORRECTION_REQUEST',old.hash,row.id);return this.record(tx,s,row);},true);}
 finish(token:string,org:string,store:string,input:CorrectionInput){return this.access.withStoreAccess(token,org,store,'correct',async(tx,s)=>{
  await storeWriteLock(tx,s);const old=await replay(tx,s,input.requestId,'CORRECTION_FINISH',input);if(old.resultId)return this.record(tx,s,await tx.correctionCase.findUniqueOrThrow({where:{id:old.resultId}}));
  const{requestId:_i,reason:_r,...base}=input;const preview=await this.prepare(tx,s,base,'correct');const row=await tx.correctionCase.create({data:{id:randomUUID(),...s.filter,kind:input.kind,sourceId:input.sourceId,sourceDocumentId:preview.sourceDocumentId,businessDate:new Date(input.businessDate),createdBy:s.userId,reason:input.reason,input:json(base),preview:json(preview),fingerprint:preview.fingerprint}});
  const applied=await this.applyApproval(tx,s,row);const after=await tx.correctionCase.update({where:{id:row.id},data:{status:'APPROVED',version:{increment:1},...applied,...(row.kind!=='ACCOUNT_OPENING'?{effectKey:row.kind+':'+row.sourceId}:{})}});await command(tx,s,input.requestId,'CORRECTION_FINISH',old.hash,row.id);await tx.accessAudit.create({data:{id:randomUUID(),orgId:org,actorUserId:s.userId,actorMembershipId:s.membershipId,action:'CORRECTION_FINISH',targetType:'CORRECTION',targetId:row.id,after:json({version:after.version})}});return this.record(tx,s,after);
 },true);}
 list(token:string,org:string,store:string,cursor?:string){return this.access.withStoreAccess(token,org,store,'view',async(tx,s)=>{const rows=await tx.correctionCase.findMany({where:{...s.filter,...(cursor?{id:{gt:cursor}}:{})},orderBy:{id:'asc'},take:51});const items:CorrectionRecord[]=[];for(const r of rows.slice(0,50)){try{items.push(await this.record(tx,s,r));}catch(e){if(!(e instanceof AuthError)||e.getStatus()!==403)throw e;}}return{items,nextCursor:rows.length>50?rows[49]!.id:null};});}
 get(token:string,org:string,store:string,id:string){return this.access.withStoreAccess(token,org,store,'view',async(tx,s)=>{const row=await tx.correctionCase.findFirst({where:{...s.filter,id}});if(!row)throw missing();return this.record(tx,s,row);});}
 decide(token:string,org:string,store:string,id:string,action:'approve'|'reject',input:Decision){return this.access.withStoreAccess(token,org,store,'correct',async(tx,scope)=>{
  await storeWriteLock(tx,scope);const old=await replay(tx,scope,input.requestId,'CORRECTION_'+action,{id,input});if(old.resultId)return this.record(tx,scope,await tx.correctionCase.findUniqueOrThrow({where:{id:old.resultId}}));const row=await tx.correctionCase.findFirst({where:{...scope.filter,id}});if(!row)throw missing();await this.visible(tx,scope,row);if(row.version!==input.version||row.status!=='PENDING')throw conflict();
  let reversalDocumentId:string|null=null,replacementDocumentId:string|null=null;
  if(action==='approve'){const applied=await this.applyApproval(tx,scope,row);reversalDocumentId=applied.reversalDocumentId;replacementDocumentId=applied.replacementDocumentId;
  }else if(!input.reason.trim())throw invalid('请写明不批准的原因');
  const after=await tx.correctionCase.update({where:{id},data:{status:action==='approve'?'APPROVED':'REJECTED',decisionReason:input.reason,version:{increment:1},reversalDocumentId,replacementDocumentId,...(action==='approve'&&row.kind!=='ACCOUNT_OPENING'?{effectKey:row.kind+':'+row.sourceId}:{})}});await command(tx,scope,input.requestId,'CORRECTION_'+action,old.hash,id);await tx.accessAudit.create({data:{id:randomUUID(),orgId:org,actorUserId:scope.userId,actorMembershipId:scope.membershipId,action:'CORRECTION_'+action.toUpperCase(),targetType:'CORRECTION',targetId:id,after:json({version:after.version})}});return this.record(tx,scope,after);
 },true);}
  private async applyApproval(tx:Tx,scope:AuthorizedStore,row:CorrectionCase){
   let reversalDocumentId:string|null=null,replacementDocumentId:string|null=null;
   const policy=await tx.workflowPolicy.findUnique({where:{orgId:scope.orgId}});if(row.createdBy===scope.userId&&policy?.allowOwnerSelfReview===false)throw new AuthError('ACCESS_DENIED',403,'这项更正需要另一位有更正权限的负责人批准');
   const base=row.input as unknown as CorrectionPreviewInput,preview=await this.prepare(tx,scope,base,'correct');if(preview.fingerprint!==row.fingerprint)throw conflict('原记录或相关余额已变化，请拒绝旧申请并重新申请');
   const s={...scope,correctionPermit:true};await periodGate(tx,s,[iso(row.businessDate)]);if(row.sourceDocumentId){const original=await this.documents.row(tx,s,row.sourceDocumentId);for(const t of await this.permissions(tx,s,original,'correct')){await storeWriteLock(tx,t);await periodGate(tx,t,[iso(row.businessDate)]);}}
   if(row.kind==='DOCUMENT'){
    const original=await this.documents.row(tx,s,row.sourceId);reversalDocumentId=await this.reverseDocument(tx,s,row);
    if(base.replacementAmount!==undefined||base.replacementLines){const payload=JSON.parse(JSON.stringify(docData(original))) as ReturnType<typeof docData>;payload.paidAmount='';payload.accountId=null;payload.note='授权更正：'+row.reason;if(base.replacementAmount!==undefined){if(payload.expense)payload.expense.amount=base.replacementAmount;else if(payload.sales)payload.sales.amount=base.replacementAmount;}
     if(base.replacementLines)payload.lines=payload.lines.map(l=>{const replacement=base.replacementLines!.find(r=>r.lineId===l.id)!;return{...l,quantity:replacement.quantity,unitPrice:replacement.unitPrice};});
     replacementDocumentId=(await this.documents.postCorrected(tx,s,original,payload,row.businessDate,row.id,row.createdBy,row.reason)).id;
    }
   }
   else await this.reverseMoney(tx,s,row,preview);
   return{reversalDocumentId,replacementDocumentId};
  }
 private async reverseDocument(tx:Tx,s:AuthorizedStore,c:CorrectionCase){
  const original=await this.documents.row(tx,s,c.sourceId),data=docData(original),date=c.businessDate,id=randomUUID();
  const row=await tx.document.create({data:{id,...s.filter,authorUserId:s.userId,type:original.type,status:'POSTED',businessDate:date,total:moneyResult(dec(original.total).negated()),payload:json({...data,paidAmount:'',accountId:null,note:'更正冲销：'+c.reason}),...(original.calendarSnapshot?{calendarSnapshot:json(original.calendarSnapshot)}:{}),postedAt:new Date(),reversalOfId:original.id,correctionCaseId:c.id}});
  if(isSales(original.type)){
   const p=await tx.salesPosting.findUniqueOrThrow({where:{documentId:original.id}}),source=await tx.salesSource.findUniqueOrThrow({where:{id:p.sourceId}}),group=await tx.salesFeeGroup.findUniqueOrThrow({where:{id:source.groupId}}),rule=group.snapshot as unknown as {base:string;rate:string};
   const gross=dec(group.gross).sub(p.gross),refunds=dec(group.refunds).sub(p.refunds),charge=moneyResult((rule.base==='NET_SALES'?gross.sub(refunds):gross).mul(rule.rate)),fee=moneyResult(dec(charge).sub(group.charge)),g=dec(p.gross).negated(),r=dec(p.refunds).negated(),expected=moneyResult(g.sub(r).sub(fee));
   if(gross.isNegative()||refunds.isNegative())throw conflict('原销售累计控制已变化');await tx.salesFeeGroup.update({where:{id:group.id},data:{gross:gross.toString(),refunds:refunds.toString(),charge}});
   const receivable=await this.settlements.recordSales(tx,s,group.id,iso(date).slice(0,7),moneyResult(g),moneyResult(r),fee,expected);
   await tx.salesPosting.create({data:{documentId:id,...s.filter,sourceId:source.id,sourceDocumentId:p.sourceDocumentId,receivableId:receivable.id,businessDate:date,gross:g.toString(),refunds:r.toString(),fee,expected,snapshot:json(p.snapshot)}});
  }else if(isExpense(original.type)){
   const allocations=await tx.expenseAllocation.findMany({where:{documentId:original.id},orderBy:{id:'asc'}}),charge=await tx.expenseCharge.findUniqueOrThrow({where:{documentId:original.id}}),old=charge.estimateId?await tx.expenseCharge.findUniqueOrThrow({where:{documentId:charge.estimateId}}):null;
   for(const a of allocations)await tx.expenseAllocation.create({data:{id:randomUUID(),orgId:s.orgId,storeId:a.storeId,sourceStoreId:s.store.id,documentId:id,serviceMonth:a.serviceMonth,recognizedMonth:iso(date).slice(0,7),kind:a.kind,stage:'ACTUAL',categoryName:a.categoryName,amount:moneyResult(dec(a.amount).negated()),reversal:!a.reversal}});
   const delta=dec(charge.amount).sub(old?.amount??'0').negated();await tx.expenseCharge.create({data:{documentId:id,...s.filter,kind:original.type,stage:'ACTUAL',serviceMonth:iso(date).slice(0,7),amount:delta.toString()}});await tx.expenseCharge.update({where:{documentId:original.id},data:{cancelled:true}});
   await tx.expenseBalance.update({where:{documentId:original.id},data:{balance:'0',superseded:true,version:{increment:1}}});await tx.expenseBalance.create({data:{documentId:id,...s.filter,amount:'0',balance:'0',superseded:true}});
   if(old)await tx.expenseBalance.update({where:{documentId:old.documentId},data:{superseded:false,balance:old.amount.toString(),version:{increment:1}}});
   if(original.type==='PAYROLL')await tx.payrollCycle.update({where:{orgId_employeeId_serviceMonth:{orgId:s.orgId,employeeId:data.expense!.employeeId!,serviceMonth:data.expense!.serviceMonth}},data:{cancelled:!old,...(old?{documentId:old.documentId}:{})}});
  }else{
   const moves=await tx.stockMovement.findMany({where:{documentId:original.id},orderBy:[{itemId:'asc'},{id:'asc'}]});for(const m of moves){const b=await tx.stockBalance.findUniqueOrThrow({where:{storeId_itemId:{storeId:s.store.id,itemId:m.itemId}}}),quantity=dec(b.quantity).sub(m.quantityDelta),value=dec(b.value).sub(m.valueDelta);if(quantity.isNegative()||value.isNegative())throw conflict('反向库存不足，不能冲销');await tx.stockBalance.update({where:{storeId_itemId:{storeId:s.store.id,itemId:m.itemId}},data:{quantity:quantity.toString(),value:moneyResult(value),version:{increment:1}}});await tx.stockMovement.create({data:{id:randomUUID(),...s.filter,itemId:m.itemId,documentId:id,lineId:m.lineId,businessDate:date,type:original.type,quantityDelta:dec(m.quantityDelta).negated().toString(),valueDelta:moneyResult(dec(m.valueDelta).negated()),returnVariance:moneyResult(dec(m.returnVariance).negated())}});}
   if(original.type==='PURCHASE'){const p=await tx.payable.findUniqueOrThrow({where:{documentId:original.id}});await tx.payableCredit.create({data:{id:randomUUID(),...s.filter,payableId:p.id,documentId:id,amount:p.originalAmount}});await tx.payable.update({where:{id:p.id},data:{balance:moneyResult(dec(p.balance).sub(p.originalAmount)),version:{increment:1}}});}
   else if(original.type==='PURCHASE_RETURN'){const credit=await tx.payableCredit.findUniqueOrThrow({where:{documentId:original.id}});for(const line of data.lines){const source=await tx.purchaseLine.findUniqueOrThrow({where:{id:line.sourceLineId!}}),qty=dec(line.quantity).mul(line.snapshot.factor),move=moves.find(m=>m.lineId===line.id)!;const originalCredit=dec(move.valueDelta).negated().sub(move.returnVariance);await tx.purchaseLine.update({where:{id:source.id},data:{returnedBase:dec(source.returnedBase).sub(qty).toString(),returnedCredit:moneyResult(dec(source.returnedCredit).sub(originalCredit))}});}await tx.payableCredit.create({data:{id:randomUUID(),...s.filter,payableId:credit.payableId,documentId:id,correctionCaseId:c.id,amount:dec(credit.amount).negated().toString()}});await tx.payable.update({where:{id:credit.payableId},data:{balance:{increment:credit.amount},version:{increment:1}}});}
  }
  await tx.document.update({where:{id:original.id},data:{version:{increment:1}}});await this.documents.audit(tx,s,original,{...original,version:original.version+1},'REVERSED',c.reason);await this.documents.audit(tx,s,row,row,'REVERSAL',c.reason);return id;
 }
 private async reverseMoney(tx:Tx,s:AuthorizedStore,c:CorrectionCase,p:CorrectionPreview){
  let accountName='';if(p.accountId){const a=await tx.fundsAccount.findFirst({where:{...s.filter,id:p.accountId}});if(!a)throw missing();accountName=a.name;}
  await tx.correctionEntry.create({data:{id:randomUUID(),...s.filter,caseId:c.id,accountId:p.accountId,accountName,businessDate:c.businessDate,cashAmount:p.cashDelta,balanceAmount:p.balanceDelta,costAmount:p.costDelta,details:json({kind:c.kind,sourceId:c.sourceId})}});
  if(c.kind==='PURCHASE_PAYMENT'){const row=await tx.payment.findUniqueOrThrow({where:{id:c.sourceId}});await tx.payable.update({where:{id:row.payableId},data:{balance:{increment:row.amount},version:{increment:1}}});}
  else if(c.kind==='EXPENSE_PAYMENT'){const row=await tx.expensePayment.findUniqueOrThrow({where:{id:c.sourceId}});await tx.expenseBalance.update({where:{documentId:row.documentId},data:{paid:{decrement:row.amount},balance:{increment:row.amount},version:{increment:1}}});}
  else if(c.kind==='SUPPLIER_REFUND'){const row=await tx.supplierRefund.findUniqueOrThrow({where:{id:c.sourceId}});await tx.payable.update({where:{id:row.payableId},data:{balance:{decrement:row.amount},version:{increment:1}}});}
  else if(c.kind==='MARKET_CASH'){const rows=await tx.marketCashAllocation.findMany({where:{cashId:c.sourceId}});for(const a of rows)await tx.marketSettlement.update({where:{id:a.settlementId},data:{received:{decrement:a.amount},balance:{increment:a.amount},version:{increment:1}}});}
  else if(c.kind==='SETTLEMENT')await tx.marketSettlement.update({where:{id:c.sourceId},data:{cancelled:true,balance:'0',version:{increment:1}}});
 }
}
