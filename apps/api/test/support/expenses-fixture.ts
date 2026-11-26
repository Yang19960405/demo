import type { TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import type { DocumentRecord,DocumentSave,ExpenseInput,CategoryRecord,StoreProfile } from '@store-ledger/contracts';
import { businessFixture } from './business-fixture.js';
export async function expensesFixture(t:TestContext){const f=await businessFixture(t),today=new Date(Date.now()+28800000).toISOString().slice(0,10),month=today.slice(0,7);const category=(await f.req<CategoryRecord>('/categories',{requestId:randomUUID(),name:'水电费',parentId:null})).data!;
 const path=f.root+'/workflow/documents',expenses=f.root+'/expenses';const doc=<T>(tail:string,body?:object,token=f.token,method?:string)=>f.request<T>(path+tail,body,token,method);
 async function store(name='分摊店'){const r=await f.request<StoreProfile>('/orgs/'+f.org.orgId+'/stores',{requestId:randomUUID(),name,location:'',managerName:'',businessDayStart:'00:00'},f.token);assert.equal(r.status,200,JSON.stringify(r.payload));return r.data!;}
 async function employee(storeIds:string[]=[f.org.storeId],name='测试员工'){const r=await f.request<{id:string}>(expenses+'/employees',{requestId:randomUUID(),name,storeIds},f.token);assert.equal(r.status,200,JSON.stringify(r.payload));return r.data!.id;}
 async function create(type:'EXPENSE'|'PAYROLL'='EXPENSE',sourceDocumentId?:string,token=f.token){const r=await doc<DocumentRecord>('',{requestId:randomUUID(),type,...(sourceDocumentId?{sourceDocumentId}:{})},token);assert.equal(r.status,200,JSON.stringify(r.payload));return r.data!;}
 function input(row:DocumentRecord,changes:Partial<ExpenseInput>={},fields:Partial<DocumentSave>={}):DocumentSave{const {snapshot:_s,...expense}=row.data.expense!;return{requestId:randomUUID(),version:row.version,businessDate:row.businessDate,supplierId:null,sourceDocumentId:row.data.sourceDocumentId,accountId:null,paidAmount:'',note:'',customValues:{},lines:[],expense:{...expense,categoryId:row.type==='EXPENSE'?category.id:null,...changes},...fields};}
 async function finish(row:DocumentRecord,changes:Partial<ExpenseInput>={},fields:Partial<DocumentSave>={},completion:'POST'|'SUBMIT'='POST',token=f.token){return doc<DocumentRecord>('/'+row.id+'/finish',{...input(row,changes,fields),completion},token);}
 async function posted(amount='900',changes:Partial<ExpenseInput>={},fields:Partial<DocumentSave>={}){const r=await finish(await create(),{amount,...changes},fields);assert.equal(r.status,200,JSON.stringify(r.payload));return r.data!;}
 async function account(){const r=await f.request<{id:string}>(f.root+'/inventory/accounts',{requestId:randomUUID(),name:'门店现金'},f.token);assert.equal(r.status,200);return r.data!;}
 return{...f,today,month,category,path,expenses,doc,store,employee,create,input,finish,posted,account};
}
