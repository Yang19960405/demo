import { useState } from 'react';
import Taro from '@tarojs/taro';
import Button from '../platform-button';
import { operationId } from '../../services/access';
import type { ReceiptSource } from '../../services/files';
export interface ReceiptUploadProps { disabled: boolean; onUpload: (source: ReceiptSource, requestId: string) => Promise<boolean> }
export default function ReceiptUpload({disabled,onUpload}:ReceiptUploadProps){
  const [pending,setPending]=useState<{source:ReceiptSource;requestId:string}|null>(null);
  async function choose(){if(disabled)return;let value=pending;
    if(!value){
      let filePath:string;try{const choice=await Taro.showActionSheet({itemList:['拍照或从相册选','选择PDF票据']});
      if(choice.tapIndex===0){const picked=await Taro.chooseMedia({count:1,mediaType:['image'],sourceType:['album','camera']});filePath=picked.tempFiles[0]!.tempFilePath;}
      else{const picked=await Taro.chooseMessageFile({count:1,type:'file',extension:['pdf']});filePath=picked.tempFiles[0]!.path;}}
      catch{return;}
      value={source:{path:filePath,name:filePath.split('/').pop()??'票据'},requestId:operationId()};setPending(value);
    }
    if(await onUpload(value.source,value.requestId))setPending(null);
  }
  return <><Button className='access-page__card' disabled={disabled} onClick={()=>void choose()}>{pending?'重试上传这张票据':'添加票据（拍照或文件）'}</Button>{pending&&<Button className='auth-page__link' disabled={disabled} onClick={()=>setPending(null)}>换一张票据</Button>}</>;
}
