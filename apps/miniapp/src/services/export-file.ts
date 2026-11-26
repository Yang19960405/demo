import Taro from '@tarojs/taro';
import { apiUrl,authorizedOperation,ApiError } from './api';
export async function openExport(org:string,id:string,ticket:string,format:'XLSX'|'CSV'){
 const path=await authorizedOperation(async token=>{let response;try{response=await Taro.downloadFile({url:apiUrl('/orgs/'+org+'/exports/'+id+'/file?ticket='+encodeURIComponent(ticket)),header:{Authorization:'Bearer '+token},timeout:60000});}catch{throw new ApiError('NETWORK','文件未下载成功，请检查网络后重试');}if(response.statusCode!==200){const raw=Taro.getFileSystemManager().readFileSync(response.tempFilePath,'utf8');let value;try{value=JSON.parse(String(raw));}catch{throw new ApiError('INVALID_RESPONSE','文件暂时无法读取，请重试');}throw new ApiError(value.error?.code??'INVALID_RESPONSE',value.error?.message??'文件未下载成功');}return response.tempFilePath;});
 if(format==='XLSX')await Taro.openDocument({filePath:path,fileType:'xlsx',showMenu:true});else await Taro.shareFileMessage({filePath:path,fileName:'店铺账本.csv'});return true;
}
