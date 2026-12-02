import type { ApiFailure, ApiSuccess, DocumentFile, DocumentRecord } from '@store-ledger/contracts';
import { apiUrl, ApiError, authorizedOperation } from './api';
import { workflowPath } from './documents';
export interface ReceiptSource { file: File; name: string }
const path=(org:string,store:string,doc:string)=>workflowPath(org,store)+'/documents/'+doc+'/files';
async function check(response:Response){if(!response.ok){let payload:ApiFailure;try{payload=await response.json() as ApiFailure;}catch{throw new ApiError('INVALID_RESPONSE','票据服务暂时不可用，请重试');}throw new ApiError(payload.error?.code??'INVALID_RESPONSE',payload.error?.message??'票据处理失败，请重试');}}
export function uploadReceipt(org:string,store:string,doc:string,version:number,requestId:string,source:ReceiptSource){return authorizedOperation<DocumentRecord>(async token=>{
  const form=new FormData();form.append('requestId',requestId);form.append('version',String(version));form.append('file',source.file,source.name);
  let response:Response;try{response=await fetch(apiUrl(path(org,store,doc)),{method:'POST',headers:{Authorization:'Bearer '+token},body:form});}catch{throw new ApiError('NETWORK','票据未传成功，请检查网络后重试');}
  await check(response);return(await response.json() as ApiSuccess<DocumentRecord>).data;
});}
export async function openReceipt(org:string,store:string,doc:string,file:DocumentFile){
 const view=window.open('about:blank','_blank');if(view)view.opener=null;
 try{const blob=await authorizedOperation(async token=>{let response;try{response=await fetch(apiUrl('/orgs/'+org+'/stores/'+store+'/workflow/documents/'+doc+'/files/'+file.id),{headers:{Authorization:'Bearer '+token},cache:'no-store'});}catch{throw new ApiError('NETWORK','票据未能读取，请检查网络后重试');}if(!response.ok){let v;try{v=await response.json();}catch{throw new ApiError('INVALID_RESPONSE','票据暂时无法读取');}throw new ApiError(v.error?.code??'INVALID_RESPONSE',v.error?.message??'票据暂时无法读取');}return response.blob();});const url=URL.createObjectURL(blob);if(view)view.location.href=url;else{const a=document.createElement('a');a.href=url;a.download=file.name;document.body.appendChild(a);a.click();a.remove();}setTimeout(()=>URL.revokeObjectURL(url),60000);return true;}catch(e){view?.close();throw e;}
}
