import { Inject,Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { z } from 'zod';
import type { DocumentCreate,DocumentData,DocumentSave,ExpenseSaved,ExpenseQuote,ExpenseSummary,EmployeeRecord,employeeCreateSchema,employeeUpdateSchema,expensePaymentSchema,StoreAction } from '@store-ledger/contracts';
import type { Document } from '../../generated/prisma/client.js';
import { AccessService } from '../access/service.js';
import type { AuthorizedStore } from '../access/service.js';
import { SettlementsService } from '../settlements/service.js';
import { docData,json,periodGate,monthGate,storeWriteLock } from '../documents/service.js';
import type { Tx } from '../documents/service.js';
import { isExpense } from '../documents/posting.js';
import { AuthError } from '../auth/error.js';
import { digest } from '../auth/crypto.js';
import { dec,Decimal,decimalInput,moneyInput,moneyResult,shanghaiToday } from '../../common/decimal.js';
const denied=()=>new AuthError('ACCESS_DENIED',403,'没有这笔费用涉及门店或个人工资的权限');
const invalid=(message:string)=>new AuthError('INPUT_VALIDATION_FAILED',422,message);
const conflict=(message:string)=>new AuthError('EXPENSE_CONFLICT',409,message);
type EmployeeCreate=z.infer<typeof employeeCreateSchema>;type EmployeeUpdate=z.infer<typeof employeeUpdateSchema>;
@Injectable()
export class ExpensesService{
 constructor(@Inject(AccessService)readonly access:AccessService,@Inject(SettlementsService)readonly settlements:SettlementsService){}
 private payroll(scope:AuthorizedStore){if(!scope.actions.includes('payrollDetails'))throw denied();}
 private async targets(tx:Tx,scope:AuthorizedStore,ids:string[],action:StoreAction,payroll=false){const result:AuthorizedStore[]=[];for(const id of [...new Set([scope.store.id,...ids])].sort()){const target=await this.access.scopeFor(tx,scope,id,action);if(payroll)this.payroll(target);result.push(target);}return result;}
 async visible(tx:Tx,scope:AuthorizedStore,row:Document){if(!isExpense(row.type))return;const data=docData(row);let ids=data.expense?.allocations.map(a=>a.storeId)??[];
  if(data.sourceDocumentId){const source=await tx.document.findFirst({where:{...scope.filter,id:data.sourceDocumentId}});if(!source||!isExpense(source.type))throw denied();ids=[...ids,...(docData(source).expense?.allocations.map(a=>a.storeId)??[])];}
  await this.targets(tx,scope,ids,'view',row.type==='PAYROLL');
 }
 private async estimate(tx:Tx,scope:AuthorizedStore,id:string,type:Document['type']){const row=await tx.document.findFirst({where:{...scope.filter,id,type,status:'POSTED',reversalOfId:null,reversedBy:null}});if(!row||docData(row).expense?.stage!=='ESTIMATE')throw invalid('请选择本店已记好的同类暂估记录');await this.visible(tx,scope,row);return row;}
 async create(tx:Tx,scope:AuthorizedStore,input:DocumentCreate):Promise<Partial<DocumentData>>{if(!isExpense(input.type))return{};if(input.type==='PAYROLL')this.payroll(scope);const date=input.businessDate??shanghaiToday();
  if(input.sourceDocumentId){const source=await this.estimate(tx,scope,input.sourceDocumentId,input.type),old=docData(source).expense!;return{sourceDocumentId:source.id,expense:{...old,stage:'ACTUAL',amount:'',allocations:old.allocations.map(a=>({...a}))}};}
  return{expense:{stage:'ACTUAL',serviceMonth:date.slice(0,7),categoryId:null,employeeId:null,amount:'',payee:'',allocations:[{storeId:scope.store.id,weight:'1'}],snapshot:{categoryName:input.type==='PAYROLL'?'员工工资':'',categoryVersion:null,employeeName:null,employeeVersion:null,stores:[{id:scope.store.id,name:scope.store.name}]}}};
 }
 async prepare(tx:Tx,scope:AuthorizedStore,row:Document,input:DocumentSave):Promise<DocumentData>{if(!input.expense||input.sales||input.lines.length||input.supplierId)throw invalid('请只填写这笔费用的内容');const old=docData(row),expense=input.expense;
  if(new Set(expense.allocations.map(a=>a.storeId)).size!==expense.allocations.length)throw invalid('分摊门店不能重复');for(const a of expense.allocations)decimalInput(a.weight,20,6,true);
  if(scope.role!=='OWNER'&&(expense.allocations.length>1||expense.allocations.some(a=>a.storeId!==scope.store.id)))throw denied();
  const stores=await this.targets(tx,scope,expense.allocations.map(a=>a.storeId),'record',row.type==='PAYROLL');
  let snapshot:ExpenseSaved['snapshot']={categoryName:row.type==='PAYROLL'?'员工工资':'',categoryVersion:null,employeeName:null,employeeVersion:null,stores:expense.allocations.map(a=>({id:a.storeId,name:stores.find(s=>s.store.id===a.storeId)!.store.name}))};
  if(row.type==='PAYROLL'){
    if(expense.categoryId)throw invalid('工资使用独立工资记录，不混填普通分类');
    if(expense.employeeId){if(old.expense?.employeeId===expense.employeeId&&old.expense.snapshot.employeeName){snapshot={...old.expense.snapshot,stores:snapshot.stores};const allowed=await tx.employeeStore.findMany({where:{orgId:scope.orgId,employeeId:expense.employeeId}});if(expense.allocations.some(a=>!allowed.some(s=>s.storeId===a.storeId)&&!old.expense!.allocations.some(s=>s.storeId===a.storeId)))throw invalid('工资只能分摊到员工所属门店');}
     else{const employee=await tx.employee.findFirst({where:{orgId:scope.orgId,id:expense.employeeId,status:'ACTIVE'},include:{stores:true}});if(!employee)throw invalid('请选择启用的员工');await this.targets(tx,scope,employee.stores.map(s=>s.storeId),'payrollDetails',true);if(expense.allocations.some(a=>!employee.stores.some(s=>s.storeId===a.storeId)))throw invalid('工资只能分摊到员工所属门店');snapshot.employeeName=employee.name;snapshot.employeeVersion=employee.version;}
    }
  }else{
    if(expense.employeeId)throw invalid('员工工资请使用记工资入口');
    if(expense.categoryId){if(old.expense?.categoryId===expense.categoryId&&old.expense.snapshot.categoryName)snapshot={...old.expense.snapshot,stores:snapshot.stores};else{const category=await tx.expenseCategory.findFirst({where:{orgId:scope.orgId,id:expense.categoryId,status:'ACTIVE'}});if(!category)throw invalid('请选择启用的费用分类');snapshot.categoryName=category.name;snapshot.categoryVersion=category.version;}}
  }
  if(input.sourceDocumentId!==old.sourceDocumentId)throw invalid('暂估来源不能直接更换，请从原记录转实际');
  if(input.sourceDocumentId){const source=await this.estimate(tx,scope,input.sourceDocumentId,row.type),original=docData(source).expense!;if(expense.stage!=='ACTUAL'||expense.serviceMonth!==original.serviceMonth||expense.employeeId!==original.employeeId)throw invalid('转实际必须沿用原所属月份、员工和费用类型');}
  for(const id of Object.keys(input.customValues))if(!old.fields.some(f=>f.id===id))throw invalid('补充字段不属于这张记录');
  return{supplierId:null,supplierName:'',sourceDocumentId:input.sourceDocumentId,accountId:input.accountId,paidAmount:input.paidAmount,note:input.note,lines:[],fields:old.fields,customValues:input.customValues,expense:{...expense,snapshot}};
 }
 validate(row:Document){const data=docData(row),e=data.expense;if(!e)throw invalid('请填写费用');if(e.serviceMonth<'2000-01'||e.serviceMonth>shanghaiToday().slice(0,7))throw invalid('所属月份请选择本月或以前');if(row.type==='PAYROLL'&&!e.employeeId)throw invalid('请选择是哪位员工的工资');if(row.type==='EXPENSE'&&!e.categoryId)throw invalid('请选择费用分类');if(e.amount==='')throw invalid('请填写金额，确定没有费用可填0');const amount=moneyInput(e.amount);if(e.stage==='ESTIMATE'&&(moneyInput(data.paidAmount||'0').gt(0)||data.accountId))throw invalid('暂估先不记录付款，拿到账单转实际后再登记');const paid=moneyInput(data.paidAmount||'0');if(paid.gt(amount)||!paid.isZero()&&!data.accountId)throw invalid('已付不能超过费用金额，有付款时请选择实际账户');return amount.toFixed(2);}
 private split(e:ExpenseSaved){const rows=[...e.allocations].sort((a,b)=>a.storeId.localeCompare(b.storeId));const total=moneyInput(e.amount),sum=rows.reduce((s,r)=>s.add(r.weight),dec('0'));let used=dec('0');return rows.map((r,i)=>{const amount=i===rows.length-1?total.sub(used):total.mul(r.weight).div(sum).toDecimalPlaces(2,Decimal.ROUND_DOWN);used=used.add(amount);return{storeId:r.storeId,amount:moneyResult(amount),storeName:e.snapshot.stores.find(s=>s.id===r.storeId)?.name??'门店'};});}
 async preview(tx:Tx,scope:AuthorizedStore,row:Document){if(!row.businessDate)return{total:null,lines:[]};let amount:string;try{amount=this.validate({...row,payload:json({...docData(row),paidAmount:'',accountId:null}) as typeof row.payload});}catch{return{total:null,lines:[]};}const e=docData(row).expense!,parts=this.split(e),sourceId=docData(row).sourceDocumentId;const original=sourceId?await this.estimate(tx,scope,sourceId,row.type):null;const old=original?this.split(docData(original).expense!):[];const ids=[...new Set([...parts.map(a=>a.storeId),...old.map(a=>a.storeId)])].sort();const reversal=original?original.total.toFixed(2):'0.00';const quote:ExpenseQuote={amount,stage:e.stage,serviceMonth:e.serviceMonth,recognizedMonth:original?row.businessDate!.toISOString().slice(0,7):e.serviceMonth,reversal,net:moneyResult(dec(amount).sub(reversal)),allocations:ids.map(id=>{const part=parts.find(a=>a.storeId===id),before=old.find(a=>a.storeId===id);return{storeId:id,storeName:part?.storeName??before!.storeName,amount:part?.amount??'0.00',reversed:before?.amount??'0.00',net:moneyResult(dec(part?.amount??'0').sub(before?.amount??'0'))};})};return{total:amount,lines:[],expense:quote};}
 async post(tx:Tx,scope:AuthorizedStore,row:Document){const amount=this.validate(row),data=docData(row),e=data.expense!;const original=data.sourceDocumentId?await this.estimate(tx,scope,data.sourceDocumentId,row.type):null;const old=original?docData(original).expense!:null;
  const targets=await this.targets(tx,scope,[...e.allocations.map(a=>a.storeId),...(old?.allocations.map(a=>a.storeId)??[])],'review',row.type==='PAYROLL');for(const target of targets){await storeWriteLock(tx,target);await periodGate(tx,target,[row.businessDate!.toISOString().slice(0,10)]);if(!original)await monthGate(tx,target,[e.serviceMonth]);}
  if(original&&await tx.expenseCharge.findFirst({where:{cancelled:false,estimateId:original.id}}))throw conflict('这笔暂估已经转为实际，请查看实际记录');
  if(row.type==='PAYROLL'){const cycle=await tx.payrollCycle.findUnique({where:{orgId_employeeId_serviceMonth:{orgId:scope.orgId,employeeId:e.employeeId!,serviceMonth:e.serviceMonth}}});if(cycle&&!cycle.cancelled&&cycle.documentId!==original?.id)throw conflict('这位员工这个月已经记过工资，请查看原记录');await tx.payrollCycle.upsert({where:{orgId_employeeId_serviceMonth:{orgId:scope.orgId,employeeId:e.employeeId!,serviceMonth:e.serviceMonth}},create:{orgId:scope.orgId,employeeId:e.employeeId!,serviceMonth:e.serviceMonth,storeId:scope.store.id,documentId:row.id},update:{storeId:scope.store.id,documentId:row.id,cancelled:false}});}
  await tx.expenseCharge.create({data:{...scope.filter,documentId:row.id,kind:row.type,stage:e.stage,serviceMonth:e.serviceMonth,amount,estimateId:original?.id??null}});
  const recognizedMonth=original?row.businessDate!.toISOString().slice(0,7):e.serviceMonth;
  for(const part of this.split(e))await tx.expenseAllocation.create({data:{id:randomUUID(),orgId:scope.orgId,storeId:part.storeId,sourceStoreId:scope.store.id,documentId:row.id,serviceMonth:e.serviceMonth,recognizedMonth,kind:row.type,stage:e.stage,categoryName:e.snapshot.categoryName,amount:part.amount}});
  if(original&&old)for(const part of this.split(old))await tx.expenseAllocation.create({data:{id:randomUUID(),orgId:scope.orgId,storeId:part.storeId,sourceStoreId:scope.store.id,documentId:row.id,serviceMonth:old.serviceMonth,recognizedMonth,kind:row.type,stage:'ACTUAL',categoryName:old.snapshot.categoryName,amount:dec(part.amount).negated().toFixed(2),reversal:true}});
  await this.settlements.recordExpense(tx,scope,row,amount,original?.id??null);return amount;
 }
 async employees(token:string,org:string,store:string,cursor?:string){return this.access.withStoreAccess(token,org,store,'payrollDetails',async(tx,scope)=>{const rows=await tx.employee.findMany({where:{orgId:org,...(cursor?{id:{gt:cursor}}:{})},include:{stores:{include:{store:true}}},orderBy:{id:'asc'},take:51});const items:EmployeeRecord[]=[];for(const e of rows.slice(0,50)){try{await this.targets(tx,scope,e.stores.map(s=>s.storeId),'payrollDetails',true);items.push({id:e.id,name:e.name,version:e.version,status:e.status,stores:e.stores.map(s=>({id:s.storeId,name:s.store.name}))});}catch(error){if(!(error instanceof AuthError)||error.code!=='ACCESS_DENIED')throw error;}}return{items,nextCursor:rows.length>50?rows[49]!.id:null};});}
 private async employeeWrite(token:string,org:string,store:string,id:string|null,input:EmployeeCreate|EmployeeUpdate){return this.access.withStoreAccess(token,org,store,'configure',async(tx,scope)=>{this.payroll(scope);if(new Set(input.storeIds).size!==input.storeIds.length)throw invalid('员工所属门店不能重复');const before=id?await tx.employee.findFirst({where:{orgId:org,id},include:{stores:true}}):null;if(id&&!before)throw invalid('没有找到这位员工');await this.targets(tx,scope,[...input.storeIds,...(before?.stores.map(s=>s.storeId)??[])],'configure',true);
  if(id){if(before!.version!==(input as EmployeeUpdate).version)throw new AuthError('VERSION_CONFLICT',409,'员工资料已被修改，请重新载入');await tx.employee.update({where:{id},data:{name:input.name,status:(input as EmployeeUpdate).status,version:{increment:1}}});await tx.employeeStore.deleteMany({where:{orgId:org,employeeId:id}});}else{const key=(input as EmployeeCreate).requestId,hash=digest(JSON.stringify({name:input.name,storeIds:[...input.storeIds].sort()})),replay=await tx.employee.findUnique({where:{orgId_requestId:{orgId:org,requestId:key}}});if(replay){if(replay.requestDigest!==hash)throw conflict('这次员工保存内容已经变化');return replay.id;}id=randomUUID();await tx.employee.create({data:{id,orgId:org,name:input.name,requestId:key,requestDigest:hash}});}
  await tx.employeeStore.createMany({data:input.storeIds.map(storeId=>({orgId:org,employeeId:id!,storeId}))});await tx.accessAudit.create({data:{id:randomUUID(),orgId:org,actorUserId:scope.userId,actorMembershipId:scope.membershipId,action:'EMPLOYEE_SAVED',targetType:'EMPLOYEE',targetId:id!,after:json({version:before?before.version+1:1})}});return id!;
 },true);}
 createEmployee(token:string,org:string,store:string,input:EmployeeCreate){return this.employeeWrite(token,org,store,null,input).then(id=>({id}));}
 updateEmployee(token:string,org:string,store:string,id:string,input:EmployeeUpdate){return this.employeeWrite(token,org,store,id,input).then(id=>({id}));}
 summary(token:string,org:string,store:string,month:string,cursor?:string):Promise<ExpenseSummary>{return this.access.withStoreAccess(token,org,store,'view',async(tx,scope)=>{
  const where={...scope.filter,recognizedMonth:month},start=new Date(month+'-01'),end=new Date(Date.UTC(Number(month.slice(0,4)),Number(month.slice(5,7)),1));
  const adjustmentWhere={...scope.filter,businessDate:{gte:start,lt:end}};
  const [all,rows,adjustments,adjustmentRows]=await Promise.all([
   tx.expenseAllocation.findMany({where,select:{kind:true,amount:true}}),
   tx.expenseAllocation.findMany({where:{...where,...(!scope.actions.includes('payrollDetails')?{NOT:{kind:'PAYROLL' as const}}:{}),...(cursor?{id:{gt:cursor}}:{})},orderBy:{id:'asc'},take:51,include:{document:true}}),
   tx.settlementAdjustment.findMany({where:adjustmentWhere}),
   tx.settlementAdjustment.findMany({where:{...adjustmentWhere,...(cursor?{settlementId:{gt:cursor}}:{})},orderBy:{settlementId:'asc'},take:51})]);
  const correctionRows=(await tx.correctionEntry.findMany({where:{...adjustmentWhere,costAmount:{not:'0'},...(cursor?{id:{gt:cursor}}:{})},orderBy:{id:'asc'},take:51}));
  const candidates=[...correctionRows.map(c=>({id:c.id,row:null,adjustment:{settlementId:c.id,amount:c.costAmount,caseId:c.caseId}})),...rows.map(row=>({id:row.id,row,adjustment:null})),...adjustmentRows.map(adjustment=>({id:adjustment.settlementId,row:null,adjustment}))].sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
  const costCorrections=await tx.correctionEntry.findMany({where:adjustmentWhere});const entries:ExpenseSummary['entries']=[];
  for(const candidate of candidates.slice(0,50)){
   if(candidate.adjustment){const r=candidate.adjustment;entries.push({id:r.settlementId,...('caseId' in r?{correctionId:r.caseId as string}:{settlementId:r.settlementId}),documentId:null,sourceStoreId:null,kind:'SETTLEMENT',stage:'ACTUAL',categoryName:'caseId' in r?'结算费用冲销':'超市结算费用调整',amount:r.amount.toFixed(2),serviceMonth:month,recognizedMonth:month,reversal:r.amount.lt(0)});continue;}
   const r=candidate.row!;let allowed=true;try{const source=await this.access.scopeFor(tx,scope,r.sourceStoreId,'view');await this.visible(tx,source,r.document);}catch(error){if(!(error instanceof AuthError)||error.code!=='ACCESS_DENIED')throw error;allowed=false;}
   if(r.kind==='PAYROLL'&&!allowed)continue;entries.push({id:r.id,documentId:allowed?r.documentId:null,sourceStoreId:allowed?r.sourceStoreId:null,kind:r.kind as 'EXPENSE'|'PAYROLL',stage:r.stage as 'ESTIMATE'|'ACTUAL',categoryName:r.categoryName,amount:r.amount.toFixed(2),serviceMonth:r.serviceMonth,recognizedMonth:r.recognizedMonth,correction:Boolean(r.document.reversalOfId),reversal:r.reversal});
  }
  const total=all.reduce((s,r)=>s.add(r.amount),dec('0')).add(adjustments.reduce((s,r)=>s.add(r.amount),dec('0'))).add(costCorrections.reduce((s,r)=>s.add(r.costAmount),dec('0'))),wages=all.filter(r=>r.kind==='PAYROLL').reduce((s,r)=>s.add(r.amount),dec('0'));
  return{month,total:moneyResult(total),wages:moneyResult(wages),other:moneyResult(total.sub(wages)),hasRecords:all.length>0||adjustments.length>0||costCorrections.some(c=>!c.costAmount.isZero()),hasWages:all.some(r=>r.kind==='PAYROLL'),entries,nextCursor:candidates.length>50?candidates[49]!.id:null};
 });}
 balance(token:string,org:string,store:string,id:string){return this.access.withStoreAccess(token,org,store,'view',async(tx,scope)=>{const row=await this.expenseRow(tx,scope,id);await this.visible(tx,scope,row);return this.settlements.expenseBalance(tx,scope,row);});}
 async expenseRow(tx:Tx,scope:AuthorizedStore,id:string){const row=await tx.document.findFirst({where:{...scope.filter,id,status:'POSTED',type:{in:['EXPENSE','PAYROLL']}}});if(!row)throw new AuthError('RESOURCE_NOT_FOUND',404,'没有找到已经记好的费用');return row;}
 pay(token:string,org:string,store:string,id:string,input:z.infer<typeof expensePaymentSchema>){return this.access.withStoreAccess(token,org,store,'settle',async(tx,scope)=>{const row=await this.expenseRow(tx,scope,id);await this.visible(tx,scope,row);await this.targets(tx,scope,docData(row).expense!.allocations.map(a=>a.storeId),'settle',row.type==='PAYROLL');await storeWriteLock(tx,scope);await this.settlements.applyExpensePayment(tx,scope,row,input);return this.settlements.expenseBalance(tx,scope,row);},true);}
}
