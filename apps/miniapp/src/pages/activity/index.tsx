import { systemLabel } from '../../features/ledger/terminology';
import { Text,View } from '../../platform/elements';
import { useRouter } from '../../platform/browser';
import { traceApi } from '../../services/exports';
import { businessNavigate,Button,Card,Feedback,Page,useOperation,useStorePage } from '../../features/ledger/shared';
export default function ActivityPage(){const p=useRouter().params,page=useStorePage(p.orgId,s=>traceApi.feed(s.orgId,s.store.id),p.sourceStoreId),state=page.state,scope=state?.data.scope,data=state?.data.value,op=useOperation(page.report,page.revision,page.clearError);
 async function more(){if(!scope||!state||!data?.nextCursor)return;const r=await op.run(()=>traceApi.feed(scope.orgId,scope.store.id,data.nextCursor!));if(r)page.updateData({...state.data,value:{items:[...data.items,...r.items],nextCursor:r.nextCursor}});}
 return <Page title='操作记录' error={page.error} loading={page.loading} reload={page.reload}>{scope&&data&&<><Text className='auth-page__hint'>{scope.store.name}</Text>{data.items.length===0&&<Feedback kind='empty' title='本批没有可查看的操作记录' detail={data.nextCursor?'可以继续检查更早的记录。':'新记录和确认后会在这里保留依据。'}/>} {data.items.map(e=><Card key={e.id} title={systemLabel(e.title)} {...(e.link?{onClick:()=>businessNavigate('trace',scope.orgId,e.link!.id,{kind:e.link!.kind,sourceStoreId:e.link!.storeId})}:e.exportId?{onClick:()=>businessNavigate('exports',scope.orgId,e.exportId)}:{})}><View className='ledger-detail'><Text className='auth-page__hint'>{e.actorName} · {new Date(new Date(e.at).getTime()+28800000).toISOString().replace('T',' ').slice(0,16)}</Text><Text>{e.detail}</Text></View></Card>)}{data.nextCursor&&<Button className='access-page__card' disabled={op.busy} onClick={()=>void more()}>继续看更早的记录</Button>}</>}</Page>;
}
