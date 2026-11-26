import { apiUrl,authorizedOperation,ApiError } from './api';
export async function openExport(org:string,id:string,ticket:string,format:'XLSX'|'CSV'){
 const blob=await authorizedOperation(async token=>{let response;try{response=await fetch(apiUrl('/orgs/'+org+'/exports/'+id+'/file?ticket='+encodeURIComponent(ticket)),{headers:{Authorization:'Bearer '+token},cache:'no-store'});}catch{throw new ApiError('NETWORK','文件未下载成功，请检查网络后重试');}if(!response.ok){let value;try{value=await response.json();}catch{throw new ApiError('INVALID_RESPONSE','文件暂时无法读取，请重试');}throw new ApiError(value.error?.code??'INVALID_RESPONSE',value.error?.message??'文件暂时无法读取');}return response.blob();});
 const url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download='店铺账本-'+id.slice(0,8)+'.'+format.toLowerCase();document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);return true;
}
