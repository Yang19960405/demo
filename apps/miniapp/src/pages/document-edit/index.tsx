import WarmContext from '../../components/warm/context';
import WarmIcon from '../../components/warm/icon';
import Details from '../../components/details';
import { DocumentClosingActions,ReversalNotice } from '../../features/closing/shared';
import { useEffect, useRef, useState } from 'react';
import { Text, View } from '../../platform/elements';
import Browser, { useRouter } from '../../platform/browser';
import { documentSaveSchema, documentStatusLabels } from '@store-ledger/contracts';
import type { DocumentAuditRecord, DocumentPreview, DocumentRecord, DocumentSave, FundsAccountRecord, ItemRecord, PurchaseLineRecord, SupplierRecord, WorkflowPolicy } from '@store-ledger/contracts';
import { allCatalog } from '../../services/catalog';
import { operationId, workspace } from '../../services/access';
import { ApiError } from '../../services/api';
import { documentApi, inventoryApi } from '../../services/documents';
import { openReceipt, uploadReceipt } from '../../services/files';
import type { ReceiptSource } from '../../services/files';
import ReceiptUpload from '../../components/receipt-upload';
import { businessNavigate, recordLabel, unitLabel, Button, Feedback, Card, DateField, DecimalInput, Field, Page, SelectionPanel, useOperation, useStorePage } from '../../features/ledger/shared';
type Data={doc:DocumentRecord;items:ItemRecord[];suppliers:SupplierRecord[];accounts:FundsAccountRecord[];purchases:DocumentRecord[];sourceLines:PurchaseLineRecord[];audits:DocumentAuditRecord[];policy:WorkflowPolicy};
type Form={key:string;input:DocumentSave;dirty:boolean};
type Picker={kind:'item'|'unit'|'supplier'|'account'|'purchase'|'source'|'field';lineId?:string;fieldId?:string};
async function purchases(org:string,store:string){const rows:DocumentRecord[]=[];let cursor:string|undefined;do{const page=await documentApi.list(org,store,{status:'POSTED',type:'PURCHASE',...(cursor?{cursor}:{})});rows.push(...page.items.filter(d=>!d.reversalOfId&&!d.reversedById));cursor=page.nextCursor??undefined;}while(cursor);return rows;}
function inputFor(row:DocumentRecord):DocumentSave{return{requestId:operationId(),version:row.version,businessDate:row.businessDate,supplierId:row.data.supplierId,sourceDocumentId:row.data.sourceDocumentId,accountId:row.data.accountId,paidAmount:row.data.paidAmount,note:row.data.note,customValues:row.data.customValues,lines:row.data.lines.map(({snapshot:_s,...line})=>line)};}
export default function DocumentEditPage(){
  const {orgId,id,sourceStoreId}=useRouter().params;
  const page=useStorePage<Data>(orgId,async s=>{if(!id)throw new ApiError('INPUT_VALIDATION_FAILED','请从记录列表打开单据');const doc=await documentApi.get(s.orgId,s.store.id,id);
    const editable=doc.authorUserId===s.userId&&s.store.actions.includes('record')&&['DRAFT','RETURNED'].includes(doc.status);
    const [items,suppliers,accounts,previous,sourceLines,audits,policy]=await Promise.all([editable?allCatalog<ItemRecord>(s.orgId,s.store.id,'MATERIAL'):[],editable&&doc.type==='PURCHASE'?allCatalog<SupplierRecord>(s.orgId,s.store.id,'suppliers'):[],editable?inventoryApi.accounts(s.orgId,s.store.id):[],editable&&doc.type==='PURCHASE_RETURN'?purchases(s.orgId,s.store.id):[],editable&&doc.data.sourceDocumentId?inventoryApi.lines(s.orgId,s.store.id,doc.data.sourceDocumentId):[],documentApi.audit(s.orgId,s.store.id,id),documentApi.policy(s.orgId,s.store.id)]);return{doc,items,suppliers,accounts,purchases:previous,sourceLines,audits,policy};},sourceStoreId);
  const state=page.state,scope=state?.data.scope,data=state?.data.value,row=data?.doc,operation=useOperation(page.report,page.revision,page.clearError);
  const [expandedLines,setExpandedLines]=useState<string[]>([]);
  const [stored,setStored]=useState<Form|null>(null),[picker,setPicker]=useState<Picker|null>(null),[reason,setReason]=useState(''),[preview,setPreview]=useState<{key:string;pricingKey:string;result:DocumentPreview}|null>(null);
  const [showDate,setShowDate]=useState(false),[showPayment,setShowPayment]=useState(false),[showExtras,setShowExtras]=useState(false),[showAudit,setShowAudit]=useState(false),[showReturn,setShowReturn]=useState(false),[focus,setFocus]=useState(''),[validation,setValidation]=useState('');
  useEffect(()=>{if(scope&&row&&['SALE','SALE_REFUND','EXPENSE','PAYROLL'].includes(row.type))void Browser.redirectTo({url:'/pages/'+(['EXPENSE','PAYROLL'].includes(row!.type)?'expense-edit':'sales-edit')+'/index?orgId='+encodeURIComponent(scope.orgId)+'&id='+encodeURIComponent(row.id)+'&sourceStoreId='+encodeURIComponent(scope.store.id)});},[scope?.orgId,row?.id]);
  const actionKeys=useRef<Record<string,string>>({});
  const key=scope&&row?[scope.userId,scope.orgId,scope.store.id,row.id].join(':'):'',form=stored?.key===key?stored:null;
  const draftScope=scope?{userId:scope.userId,orgId:scope.orgId,storeId:scope.store.id}:null,kind='document:'+id;
  const editable=Boolean(scope&&row&&row.authorUserId===scope.userId&&scope.store.actions.includes('record')&&['DRAFT','RETURNED'].includes(row.status));
  useEffect(()=>{setPicker(null);setReason('');setFocus('');setValidation('');if(!row||!draftScope||!data)return;
    const draft=documentSaveSchema.safeParse(workspace.draft(draftScope,kind));const restored=draft.success&&draft.data.version===row.version;
    const next=restored?draft.data:inputFor(row);const suppliers=data.suppliers.filter(s=>s.status==='ACTIVE');
    const autoSupplier=row.type==='PURCHASE'&&!next.supplierId&&suppliers.length===1;
    if(autoSupplier){next.supplierId=suppliers[0]!.id;next.requestId=operationId();}
    setStored({key,input:next,dirty:restored||autoSupplier});setShowPayment(Boolean(next.paidAmount));setShowExtras(Boolean(next.note)||row.data.fields.some(f=>!f.required&&next.customValues[f.id]));
  },[key,row?.version]);
  const pricingKey=form?JSON.stringify([key,form.input.version,form.input.businessDate,form.input.supplierId,form.input.sourceDocumentId,form.input.lines]):'';
  useEffect(()=>{
    let current=true;
    if(!scope||!row||!form||!editable||!['PURCHASE','STOCK_OPENING'].includes(row.type))return;
    const valid=documentSaveSchema.safeParse(form.input);if(!valid.success||!valid.data.lines.length||valid.data.lines.some(l=>!/^\d+(?:\.\d+)?$/.test(l.quantity)||!/^\d+(?:\.\d+)?$/.test(l.unitPrice)))return;
    const timer=setTimeout(()=>{documentApi.preview(scope.orgId,scope.store.id,row.id,valid.data).then(result=>{if(current)setPreview({key,pricingKey,result});}).catch(()=>{if(current)setPreview(null);});},400);
    return()=>{current=false;clearTimeout(timer);};
  },[pricingKey,editable]);
  function change(changes:Partial<DocumentSave>){if(!form||!draftScope||operation.busy||!editable)return;const input={...form.input,...changes,requestId:operationId()};setFocus('');setValidation('');setStored({key,input,dirty:true});workspace.saveDraft(draftScope,kind,input);}
  function editLine(lineId:string,changes:Partial<DocumentSave['lines'][number]>){if(form)change({lines:form.input.lines.map(line=>line.id===lineId?{...line,...changes}:line)});}
  async function save(){if(!scope||!row||!form||!draftScope)return;const parsed=documentSaveSchema.safeParse(form.input);if(!parsed.success){page.report(new ApiError('INPUT_VALIDATION_FAILED','请检查日期、数量和单价后保存'));return;}
    const result=await operation.run(()=>documentApi.save(scope.orgId,scope.store.id,row.id,parsed.data));if(result){workspace.clearDraft(draftScope,kind);page.updateData({...state!.data,value:{...data!,doc:result}});}}
  async function action(action:'return'|'post'){if(!scope||!row||!draftScope||operation.busy)return;if(action==='return'&&!reason.trim()){page.report(new ApiError('INPUT_VALIDATION_FAILED','请写明退回原因，方便对方修改'));return;}
    const commandKey=[key,row.version,action,reason].join(':');const requestId=actionKeys.current[commandKey]??operationId();actionKeys.current[commandKey]=requestId;const result=await operation.run(()=>documentApi.action(scope.orgId,scope.store.id,row.id,action,{requestId,version:row.version,reason}));if(result){workspace.clearDraft(draftScope,kind);if(action==='return'&&row.authorUserId!==scope.userId){businessNavigate('documents',scope.orgId,undefined,{status:'SUBMITTED'});return;}const audits=await operation.run(()=>documentApi.audit(scope.orgId,scope.store.id,row.id));page.updateData({...state!.data,value:{...data!,doc:result,audits:audits??data!.audits}});}}
  async function finish(){if(!scope||!row||!form||!draftScope)return;const value=form.input;
    let missing=!value.businessDate?'请选择记账日期':row.type==='PURCHASE'&&!value.supplierId?'请选择供应商':!value.lines.length?'先选一项原料，再填写数量':'';
    const incomplete=value.lines.find(l=>!l.quantity||(['PURCHASE','STOCK_OPENING'].includes(row.type)&&!l.unitPrice));
    if(incomplete){missing=!incomplete.quantity?'请填写数量':'请填写单价';setFocus(incomplete.id+(!incomplete.quantity?':quantity':':price'));}
    if(!missing&&showPayment&&!value.paidAmount)missing='请填写已付金额';
    if(!missing&&showPayment&&!value.accountId)missing='请选择付款账户';
    if(missing){setValidation(missing);return;}
    const parsed=documentSaveSchema.safeParse(value);if(!parsed.success){setValidation('请检查填写的内容，修改后再试');return;}
    const result=await operation.run(async()=>{const doc=await documentApi.finish(scope.orgId,scope.store.id,row.id,{...parsed.data,completion:scope.role==='OWNER'&&data!.policy.allowOwnerSelfReview?'POST':'SUBMIT'});const audits=await documentApi.audit(scope.orgId,scope.store.id,row.id).catch(()=>data!.audits);return{doc,audits};});
    if(result){workspace.clearDraft(draftScope,kind);page.updateData({...state!.data,value:{...data!,...result}});}
  }
  async function upload(source:ReceiptSource,requestId:string){if(!scope||!row||!form||!draftScope)return false;
    const result=await operation.run(async()=>{
      const saved=form.dirty?await documentApi.save(scope.orgId,scope.store.id,row.id,form.input):row;
      try{return{doc:await uploadReceipt(scope.orgId,scope.store.id,row.id,saved.version,requestId,source),error:null};}
      catch(error){return{doc:saved,error};}
    });
    if(!result)return false;
    workspace.clearDraft(draftScope,kind);page.updateData({...state!.data,value:{...data!,doc:result.doc}});
    if(result.error){page.report(result.error);return false;}return true;
  }
  async function next(){if(!scope||!row)return;const k=key+':next',requestId=actionKeys.current[k]??operationId();actionKeys.current[k]=requestId;const result=await operation.run(()=>documentApi.create(scope.orgId,scope.store.id,{type:row.type,requestId}));if(result){delete actionKeys.current[k];void Browser.redirectTo({url:'/pages/document-edit/index?orgId='+encodeURIComponent(scope.orgId)+'&id='+encodeURIComponent(result.id)});}}
  const input=form?.input;
  const line=picker?.lineId?input?.lines.find(l=>l.id===picker.lineId):null;
  const item=line?data?.items.find(i=>i.id===line.itemId):null;
  const options=picker?.kind==='item'?data?.items.filter(i=>i.status==='ACTIVE').map(i=>({id:i.id,label:i.name,description:'按'+unitLabel(i.baseUnitName)+'填写'}))??[]:picker?.kind==='unit'?item?.units.map(u=>({id:u.unitId,label:unitLabel(u.name),description:'1'+unitLabel(u.name)+' = '+u.factor+unitLabel(item.baseUnitName)}))??[]:picker?.kind==='supplier'?data?.suppliers.filter(s=>s.status==='ACTIVE').map(s=>({id:s.id,label:s.name}))??[]:picker?.kind==='account'?data?.accounts.filter(a=>a.status==='ACTIVE').map(a=>({id:a.id,label:a.name}))??[]:picker?.kind==='purchase'?data?.purchases.map(p=>({id:p.id,label:(p.businessDate??'')+' '+p.data.supplierName,description:'采购 ¥'+p.total+' · '+p.id.slice(-6)}))??[]:picker?.kind==='source'?data?.sourceLines.map(l=>({id:l.id,label:l.snapshot.itemName,description:'原收 '+l.quantity+l.snapshot.unitName+'，已退 '+l.returnedBase+l.snapshot.baseUnitName}))??[]:picker?.kind==='field'?row?.data.fields.find(f=>f.id===picker.fieldId)?.choices.map(c=>({id:c,label:c}))??[]:[];
  async function choose(value:string){if(!picker||!input||!scope||!data)return;const pick=picker;setPicker(null);
    if(pick.kind==='item'){const selected=data.items.find(i=>i.id===value)!;change({lines:[...input.lines,{id:operationId(),itemId:selected.id,unitId:selected.baseUnitId,quantity:'',unitPrice:'',sourceLineId:null}]});}
    else if(pick.kind==='unit'&&pick.lineId)editLine(pick.lineId,{unitId:value});
    else if(pick.kind==='supplier')change({supplierId:value});else if(pick.kind==='account')change({accountId:value});
    else if(pick.kind==='field'&&pick.fieldId)change({customValues:{...input.customValues,[pick.fieldId]:value}});
    else if(pick.kind==='purchase'){const source=data.purchases.find(p=>p.id===value)!;const lines=await operation.run(()=>inventoryApi.lines(scope.orgId,scope.store.id,value));if(lines){change({sourceDocumentId:value,supplierId:source.data.supplierId,lines:[]});page.updateData({...state!.data,value:{...data,sourceLines:lines}});}}
    else if(pick.kind==='source'){const source=data.sourceLines.find(l=>l.id===value)!;change({lines:[...input.lines,{id:operationId(),itemId:source.itemId,unitId:source.unitId,quantity:'',unitPrice:source.unitPrice,sourceLineId:source.id}]});}}
  const canSelfPost=scope?.role==='OWNER'&&data?.policy.allowOwnerSelfReview;
  const canReview=scope&&row&&scope.store.actions.includes('review')&&(row.authorUserId!==scope.userId||canSelfPost);
  const total=preview?.key===key&&preview.pricingKey===pricingKey?preview.result.total:null;
  function reload(){if(draftScope)workspace.clearDraft(draftScope,kind);setStored(null);void page.reload();}
 if(scope&&row&&(row.reversalOfId||row.reversedById))return <Page title='更正关联记录' error={page.error} loading={page.loading} reload={page.reload}><ReversalNotice scope={scope} doc={row}/></Page>;
  return <Page title={row?recordLabel(row.type):'查看记录'} loading={page.loading} error={page.error} reload={reload}>{scope&&row&&data&&<View className={editable?'ledger-editor':'ledger-section'}>
    {editable&&input?<>
      {validation&&<Feedback kind='error' title={validation}/>}
      <WarmContext name={scope.store.name} detail={input.businessDate??''} action='修改日期' disabled={operation.busy} onClick={()=>setShowDate(!showDate)}/>
      {row.returnReason&&<View className='ui-feedback ui-feedback--error'><Text>需要修改：{row.returnReason}</Text></View>}
      {showDate&&<DateField label='记账日期' value={input.businessDate??''} onChange={businessDate=>change({businessDate:businessDate||null})} disabled={operation.busy}/>}
      {row.type==='PURCHASE'&&<Button className='ledger-supplier warm-option' disabled={operation.busy} onClick={()=>setPicker({kind:'supplier'})}><WarmIcon name='store' className='warm-row__icon'/><span className='warm-row__body'><span className='warm-row__title'>供应商</span><span className='warm-row__description'>{(data.suppliers.find(s=>s.id===input.supplierId)?.name??row.data.supplierName)||'请选择供应商'}{input.supplierId?' · 更换':''}</span></span><span className='warm-row__chevron' aria-hidden='true'>›</span></Button>}
      {row.type==='PURCHASE_RETURN'&&<Button className='access-page__card' disabled={operation.busy} onClick={()=>setPicker({kind:'purchase'})}>原采购：{input.sourceDocumentId?data.purchases.find(p=>p.id===input.sourceDocumentId)?.businessDate+' · '+data.purchases.find(p=>p.id===input.sourceDocumentId)?.data.supplierName:'点击选择已入账采购'}</Button>}
      <Text className='warm-section-label'>{row.type==='PURCHASE'?'采购明细':row.type==='CONSUMPTION'?'领用明细':row.type==='PURCHASE_RETURN'?'退货明细':'期初库存明细'}</Text>
      {input.lines.map(line=>{const old=row.data.lines.find(l=>l.id===line.id),selected=data.items.find(i=>i.id===line.itemId),source=data.sourceLines.find(l=>l.id===line.sourceLineId);const name=old?.snapshot.itemName??source?.snapshot.itemName??selected?.name??'原料';const unit=unitLabel(old&&old.unitId===line.unitId?old.snapshot.unitName:source?.snapshot.unitName??selected?.units.find(u=>u.unitId===line.unitId)?.name??'单位');const expanded=expandedLines.includes(line.id)||!line.quantity||(['PURCHASE','STOCK_OPENING'].includes(row.type)&&!line.unitPrice)||focus.startsWith(line.id);return <View className='ledger-entry-card' key={line.id}>
        <Button className='warm-row' expanded={expanded} disabled={operation.busy} onClick={()=>setExpandedLines(expanded?expandedLines.filter(v=>v!==line.id):[...expandedLines,line.id])}><WarmIcon name='goods' className='warm-row__icon'/><span className='warm-row__body'><span className='warm-row__title'>{name}</span><span className='warm-row__description'>{line.quantity?line.quantity+' '+unit:'填写数量'}{line.unitPrice?' × ¥'+line.unitPrice:''}</span></span><span className='warm-row__chevron' aria-hidden='true'>›</span></Button>{expanded&&<>
        <View className='ledger-context'><Text className='auth-page__heading'>{name}</Text><Button className='ledger-quiet-button' disabled={operation.busy} onClick={()=>change({lines:input.lines.filter(l=>l.id!==line.id)})}>移除{name}</Button></View>
        {row.type!=='PURCHASE_RETURN'&&(selected?.units.length??0)>1&&<Button className='ledger-quiet-button' disabled={operation.busy} onClick={()=>setPicker({kind:'unit',lineId:line.id})}>按{unit}填写 · 切换单位</Button>}
        <View className='ledger-entry-fields'>
          <DecimalInput label={row.type==='CONSUMPTION'?'领用数量':row.type==='PURCHASE_RETURN'?'退货数量':'数量'} unit={unit} scale={6} value={line.quantity} placeholder='填数量' focus={focus===line.id+':quantity'} onChange={quantity=>editLine(line.id,{quantity})} disabled={operation.busy}/>
          {['PURCHASE','STOCK_OPENING'].includes(row.type)&&<DecimalInput label='单价' unit={'元/'+unit} scale={8} value={line.unitPrice} placeholder='填单价' focus={focus===line.id+':price'} onChange={unitPrice=>editLine(line.id,{unitPrice})} disabled={operation.busy}/>}
        </View>
        {row.type==='PURCHASE_RETURN'&&<Text>按原采购价 ¥{line.unitPrice}/{unit} 退货</Text>}
      </>}</View>;})}
      <Button className='access-page__card' disabled={operation.busy||row.type==='PURCHASE_RETURN'&&!input.sourceDocumentId} onClick={()=>setPicker({kind:row.type==='PURCHASE_RETURN'?'source':'item'})}>{input.lines.length?'添加货品':'选择货品'}</Button>
      {row.type==='PURCHASE'&&<View className='ledger-section'>
        <Button className='ledger-disclosure warm-option' disabled={operation.busy} onClick={()=>{if(showPayment){change({paidAmount:'',accountId:null});setShowPayment(false);}else{const accounts=data.accounts.filter(a=>a.status==='ACTIVE');change({accountId:accounts.length===1?accounts[0]!.id:input.accountId});setShowPayment(true);}}}><WarmIcon name='coin' className='warm-row__icon'/><span>{showPayment?'取消本次付款登记':'登记已付金额'}</span><span className='warm-row__chevron' aria-hidden='true'>›</span></Button>
        {showPayment&&<><DecimalInput label='已付金额' unit='元' value={input.paidAmount} placeholder='填已经付出的钱' onChange={paidAmount=>change({paidAmount})} disabled={operation.busy}/><Button className='access-page__card' disabled={operation.busy} onClick={()=>setPicker({kind:'account'})}>付款账户：{data.accounts.find(a=>a.id===input.accountId)?.name??'请选择'}</Button><Text className='auth-page__hint'>这里只记已经付的钱。</Text>{scope.store.actions.includes('configure')&&<Button className='auth-page__link' onClick={()=>businessNavigate('payables',scope.orgId)}>添加付款账户</Button>}</>}
      </View>}
      {row.data.fields.filter(field=>field.required||showExtras).map(field=>field.valueType==='CHOICE'?<Button className='access-page__card' key={field.id} disabled={operation.busy} onClick={()=>setPicker({kind:'field',fieldId:field.id})}>{field.name}{field.required?'（必填）':''}：{input.customValues[field.id]||'请选择'}</Button>:field.valueType==='DATE'?<DateField key={field.id} label={field.name+(field.required?'（必填）':'（选填）')} value={input.customValues[field.id]??''} onChange={value=>change({customValues:{...input.customValues,[field.id]:value}})} disabled={operation.busy}/>:field.valueType==='NUMBER'?<DecimalInput key={field.id} label={field.name+(field.required?'（必填）':'（选填）')} scale={8} value={input.customValues[field.id]??''} placeholder='填写数字' onChange={value=>change({customValues:{...input.customValues,[field.id]:value}})} disabled={operation.busy}/>:<Field key={field.id} label={field.name+(field.required?'（必填）':'（选填）')} value={input.customValues[field.id]??''} placeholder='填写说明' max={500} onChange={value=>change({customValues:{...input.customValues,[field.id]:value}})} disabled={operation.busy}/>)}
      <Button className='ledger-disclosure warm-option' disabled={operation.busy} expanded={showExtras} onClick={()=>setShowExtras(!showExtras)}><WarmIcon name='doc' className='warm-row__icon'/><span>{showExtras?'收起补充内容':'票据与备注（选填）'}</span><span className='warm-row__chevron' aria-hidden='true'>›</span></Button>
      {showExtras&&<View className='ledger-section'><Field label='备注（选填）' value={input.note} placeholder='填写备注' max={500} onChange={note=>change({note})} disabled={operation.busy}/><ReceiptUpload key={row.id+':'+scope.userId} disabled={operation.busy} onUpload={upload}/>{scope.store.actions.includes('configure')&&<Button className='auth-page__link' onClick={()=>businessNavigate('catalog-edit',scope.orgId,undefined,{kind:'MATERIAL'})}>新增货品资料</Button>}<Button className='auth-page__link' disabled={operation.busy} onClick={()=>void save()}>保存草稿</Button></View>}
      <View className='ledger-complete'><View className='ledger-context'><Text>{['PURCHASE','STOCK_OPENING'].includes(row.type)?'合计金额':'已选 '+input.lines.length+' 种原料'}</Text>{['PURCHASE','STOCK_OPENING'].includes(row.type)&&<Text className='ledger-amount'>{total!==null?'¥'+total:'待核算'}</Text>}</View>{!canSelfPost&&<Text className='auth-page__hint'>提交后由授权成员复核</Text>}<Button className='auth-page__action' disabled={operation.busy} loading={operation.busy} onClick={()=>void finish()}>{canSelfPost?'确认入账':'提交审核'}</Button></View>
    </>:<>
      <View className='auth-page__hero'><Text className='auth-page__hero-title'>{row.status==='POSTED'?'已入账':row.status==='SUBMITTED'?(canReview?'待审核':'已提交审核'):documentStatusLabels[row.status]}</Text><Text>{scope.store.name} · {row.businessDate}</Text></View>
      <Card title={row.status==='SUBMITTED'?'审核明细':'单据明细'}><View className='ledger-detail'>{row.data.supplierName&&<Text>供应商：{row.data.supplierName}</Text>}<Text className='ledger-amount'>{row.status==='POSTED'||['PURCHASE','STOCK_OPENING'].includes(row.type)?'¥'+row.total:'确认时按库存成本计算'}</Text>{row.data.lines.map(line=><View className='ledger-detail' key={line.id}><Text>{line.snapshot.itemName} · {line.quantity}{unitLabel(line.snapshot.unitName)}</Text>{line.unitPrice&&<Text>每{unitLabel(line.snapshot.unitName)} ¥{line.unitPrice}</Text>}</View>)}{row.data.paidAmount&&<Text>已付金额：¥{row.data.paidAmount}</Text>}{row.data.fields.map(field=><Text key={field.id}>{field.name}：{row.data.customValues[field.id]||'未填'}</Text>)}{row.data.note&&<Text className='ledger-note'>说明：{row.data.note}</Text>}</View></Card>
      {row.status==='SUBMITTED'&&canReview&&<View className='ledger-section'><Button className='auth-page__action' disabled={operation.busy} loading={operation.busy} onClick={()=>void action('post')}>确认入账</Button><Button className='auth-page__link' disabled={operation.busy} onClick={()=>setShowReturn(!showReturn)}>退回修改</Button>{showReturn&&<><Field label='退回原因' value={reason} placeholder='填写需修改的内容' max={500} onChange={setReason} disabled={operation.busy}/><Button className='access-page__card' disabled={operation.busy} onClick={()=>void action('return')}>确认退回</Button></>}</View>}
      {scope.store.actions.includes('record')&&(row.status!=='SUBMITTED'||!canReview)&&<Button className='auth-page__action' disabled={operation.busy} onClick={()=>void next()}>新增记录</Button>}
      <Button className='access-page__card' onClick={()=>businessNavigate('store-home',scope.orgId)}>返回门店</Button>
    </>}
    {row.files.map(file=><Button className='access-page__card' key={file.id} disabled={operation.busy} onClick={()=>void operation.run(()=>openReceipt(scope.orgId,scope.store.id,row.id,file))}>{file.name} · 查看票据</Button>)}
    {!editable&&<><Button className='auth-page__link' onClick={()=>setShowAudit(!showAudit)}>{showAudit?'收起修改记录':'操作记录'}</Button>{showAudit&&data.audits.map(a=><Text className='auth-page__hint' key={a.id}>{({'CREATE':'开始记录','SAVE':'保存内容','FILE':'添加票据','submit':'提交审核','return':'退回修改','post':'确认入账'} as Record<string,string>)[a.action]??a.action} · {a.actorName} · {new Date(new Date(a.createdAt).getTime()+28800000).toISOString().slice(0,16).replace('T',' ')}{a.reason?' · '+a.reason:''}</Text>)}</>}
    <SelectionPanel immediate open={Boolean(picker)} title={picker?.kind==='item'?'选择货品':picker?.kind==='unit'?'计量单位':picker?.kind==='purchase'?'选择原采购':picker?.kind==='source'?'选择退货货品':picker?.kind==='supplier'?'供应商':'选择一项'} options={options} value={null} onConfirm={value=>void choose(value)} onClose={()=>setPicker(null)}/>
  <Details title='更多操作'>{row&&scope&&<Button className='access-page__card' onClick={()=>businessNavigate('trace',scope.orgId,row.id,{kind:'DOCUMENT',sourceStoreId:scope.store.id})}>查看账目来源</Button>}<DocumentClosingActions scope={scope} doc={row} busy={operation.busy} report={page.report}/></Details></View>}</Page>;
}
