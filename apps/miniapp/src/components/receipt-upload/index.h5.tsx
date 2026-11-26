import { useRef, useState } from 'react';
import Button from '../platform-button';
import { operationId } from '../../services/access';
import type { ReceiptSource } from '../../services/files.h5';
export interface ReceiptUploadProps { disabled: boolean; onUpload: (source: ReceiptSource, requestId: string) => Promise<boolean> }
export default function ReceiptUpload({disabled,onUpload}:ReceiptUploadProps){
  const input=useRef<HTMLInputElement>(null),[pending,setPending]=useState<{source:ReceiptSource;requestId:string}|null>(null);
  async function send(value:NonNullable<typeof pending>){setPending(value);if(await onUpload(value.source,value.requestId)){setPending(null);if(input.current)input.current.value='';}}
  return <><input ref={input} className='ledger-file-input' type='file' accept='image/png,image/jpeg,application/pdf' aria-label='选择票据文件' disabled={disabled} onChange={event=>{const file=event.target.files?.[0];if(file)void send({source:{file,name:file.name},requestId:operationId()});}}/><Button className='access-page__card' disabled={disabled} onClick={()=>{if(pending)void send(pending);else input.current?.click();}}>{pending?'重试上传这张票据':'添加票据（图片或PDF）'}</Button>{pending&&<Button className='auth-page__link' disabled={disabled} onClick={()=>{setPending(null);if(input.current){input.current.value='';input.current.click();}}}>换一张票据</Button>}</>;
}
