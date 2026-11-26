import Taro from '@tarojs/taro';
import type { ApiFailure, ApiSuccess, DocumentFile, DocumentRecord } from '@store-ledger/contracts';
import { apiUrl, ApiError, authorizedOperation } from './api';
import { workflowPath } from './documents';
export interface ReceiptSource { path: string; name: string }
const path = (org: string, store: string, doc: string) => workflowPath(org,store) + '/documents/' + doc + '/files';
function failure(raw: string): never {
  let payload: ApiFailure; try { payload = JSON.parse(raw) as ApiFailure; } catch { throw new ApiError('INVALID_RESPONSE','票据服务暂时不可用，请重试'); }
  throw new ApiError(payload.error?.code ?? 'INVALID_RESPONSE',payload.error?.message ?? '票据处理失败，请重试');
}
export function uploadReceipt(org: string, store: string, doc: string, version: number, requestId: string, source: ReceiptSource) {
  return authorizedOperation<DocumentRecord>(async token => {
    let response;
    try { response = await Taro.uploadFile({url:apiUrl(path(org,store,doc)),filePath:source.path,name:'file',formData:{requestId,version:String(version)},header:{Authorization:'Bearer '+token},timeout:60000}); }
    catch { throw new ApiError('NETWORK','票据未传成功，请检查网络后重试'); }
    if(response.statusCode!==200)failure(response.data);
    const payload=JSON.parse(response.data) as ApiSuccess<DocumentRecord>;if(!payload.data)failure(response.data);return payload.data;
  });
}
export async function openReceipt(org:string,store:string,doc:string,file:DocumentFile){
  const filePath=await authorizedOperation(async token=>{
    const response=await Taro.downloadFile({url:apiUrl(path(org,store,doc)+'/'+file.id),header:{Authorization:'Bearer '+token},timeout:60000});
    if(response.statusCode!==200){const raw=Taro.getFileSystemManager().readFileSync(response.tempFilePath,'utf8');failure(typeof raw==='string'?raw:'');}
    return response.tempFilePath;
  });
  if(file.mime.startsWith('image/'))await Taro.previewImage({urls:[filePath]});else await Taro.openDocument({filePath,fileType:'pdf',showMenu:true});return true;
}
