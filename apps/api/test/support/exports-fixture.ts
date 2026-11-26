import type { TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import type { ExportCreate,ExportTaskRecord,ExportTicket } from '@store-ledger/contracts';
import { reportsFixture } from './reports-fixture.js';
export async function exportsFixture(t:TestContext){const f=await reportsFixture(t),path='/orgs/'+f.org.orgId+'/exports';
 async function input(format:'XLSX'|'CSV'='XLSX',token=f.token):Promise<ExportCreate>{const report=await f.report({},token);return{requestId:randomUUID(),filter:report.filter,format,reportToken:report.token};}
 const req=<T>(tail:string,body?:object,token=f.token)=>f.request<T>(path+tail,body,token);
 async function create(format:'XLSX'|'CSV'='XLSX',token=f.token){const r=await req<ExportTaskRecord>('',await input(format,token),token);assert.equal(r.status,200,JSON.stringify(r.payload));return r.data!;}
 async function ticket(id:string,token=f.token){const r=await req<ExportTicket>('/'+id+'/ticket',{},token);assert.equal(r.status,200,JSON.stringify(r.payload));return r.data!;}
 const file=(id:string,ticket:string,token=f.token)=>fetch(f.base+'/api/v1'+path+'/'+id+'/file?ticket='+encodeURIComponent(ticket),{headers:{Authorization:'Bearer '+token}});
 async function grant(user:{memberId:string},payroll=false,canExport=true,storeIds:string[]=[f.org.storeId]){const m=await f.db.membership.findUniqueOrThrow({where:{id:user.memberId}});const r=await f.request('/orgs/'+f.org.orgId+'/members/'+user.memberId,{version:m.version,role:'SHAREHOLDER',status:'ACTIVE',memberName:'',grants:storeIds.map(storeId=>({storeId,canViewPayrollDetails:payroll,canExport}))},f.token,'PATCH');assert.equal(r.status,200,JSON.stringify(r.payload));}
 return{...f,exportPath:path,exp:req,exportInput:input,exportCreate:create,ticket,file,grant};
}
