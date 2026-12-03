import { useEffect, useState } from 'react';
import { Text } from '../../platform/elements';
import { useRouter } from '../../platform/browser';
import type { WorkflowPolicy } from '@store-ledger/contracts';
import Consent from '../../components/consent';
import { documentApi } from '../../services/documents';
import { Button, Page, useOperation, useStorePage } from '../../features/ledger/shared';
export default function WorkflowSettingsPage(){
  const{orgId}=useRouter().params;const page=useStorePage<WorkflowPolicy>(orgId,s=>documentApi.policy(s.orgId,s.store.id));const state=page.state,scope=state?.data.scope,operation=useOperation(page.report,page.revision,page.clearError);const[checked,setChecked]=useState(true);
  useEffect(()=>{if(state)setChecked(state.data.value.allowOwnerSelfReview);},[state]);
  async function save(){if(!scope||!state)return;const result=await operation.run(()=>documentApi.setPolicy(scope.orgId,scope.store.id,{version:state.data.value.version,allowOwnerSelfReview:checked}));if(result)page.updateData({...state.data,value:result});}
  return <Page title='复核设置' loading={page.loading} error={page.error} reload={page.reload}>{state&&scope&&<><Text className='auth-page__hint'>对全部门店生效；店长不能确认自己的记录。</Text>{scope.store.actions.includes('configure')?<><div className='warm-list warm-switch-list'><Consent checked={checked} onChange={setChecked} disabled={operation.busy}><Text>允许负责人复核自己录入的单据</Text></Consent></div><Text className='auth-page__hint'>关闭后，负责人录入的单据需由其他授权成员复核。</Text><Button className='auth-page__action' disabled={operation.busy} loading={operation.busy} onClick={()=>void save()}>保存复核设置</Button></>:<Text>当前没有更改复核设置的权限。</Text>}</>}</Page>;
}
