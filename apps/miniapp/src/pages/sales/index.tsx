import WarmContext from '../../components/warm/context';
import WarmRow from '../../components/warm/row';
import { useRef, useState } from 'react';
import { Text, View } from '../../platform/elements';
import { useRouter } from '../../platform/browser';
import type { DocumentRecord, PageResult, ReceivableRecord, SalesContext } from '@store-ledger/contracts';
import { documentApi } from '../../services/documents';
import { salesApi } from '../../services/sales';
import { operationId } from '../../services/access';
import { businessNavigate, Button, Card, DateField, Feedback, Page, useOperation, useStorePage } from '../../features/ledger/shared';
import { RuleNote } from '../../features/sales/shared';
type Data = {
    context: SalesContext;
    records: PageResult<DocumentRecord>;
    receivables: PageResult<ReceivableRecord>;
};
export default function SalesPage() {
    const params = useRouter().params;
    const date = params.date ?? new Date(Date.now() + 28800000).toISOString().slice(0, 10);
    const page = useStorePage<Data>(params.orgId, async (s) => { const [context, records, receivables] = await Promise.all([salesApi.context(s.orgId, s.store.id, date), documentApi.list(s.orgId, s.store.id, { group: 'sales', businessDate: date }), salesApi.receivables(s.orgId, s.store.id)]); return { context, records, receivables }; });
    const state = page.state, scope = state?.data.scope, data = state?.data.value, operation = useOperation(page.report, page.revision, page.clearError), keys = useRef<Record<string, string>>({});
    const [changeDate, setChangeDate] = useState(false), [showReceivables, setShowReceivables] = useState(false);
    async function create() { if (!scope || !data)
        return; if (data.context.channels.length === 1 && data.context.sources.length === 1 && data.context.sources[0]!.mode === 'SUMMARY') {
        businessNavigate('sales-edit', scope.orgId, data.context.sources[0]!.documentId);
        return;
    } const key = scope.userId + scope.store.id; const requestId = keys.current[key] ?? operationId(); keys.current[key] = requestId; const row = await operation.run(() => documentApi.create(scope.orgId, scope.store.id, { requestId, type: 'SALE', businessDate: date })); if (row) {
        delete keys.current[key];
        businessNavigate('sales-edit', scope.orgId, row.id);
    } }
    async function more(receipts = false) { if (!scope || !data || !state)
        return; if (receipts) {
        if (!data.receivables.nextCursor)
            return;
        const result = await operation.run(() => salesApi.receivables(scope.orgId, scope.store.id, data.receivables.nextCursor!));
        if (result)
            page.updateData({ ...state.data, value: { ...data, receivables: { items: [...data.receivables.items, ...result.items], nextCursor: result.nextCursor } } });
    }
    else {
        if (!data.records.nextCursor)
            return;
        const result = await operation.run(() => documentApi.list(scope.orgId, scope.store.id, { group: 'sales', businessDate: date, cursor: data.records.nextCursor! }));
        if (result)
            page.updateData({ ...state.data, value: { ...data, records: { items: [...data.records.items, ...result.items], nextCursor: result.nextCursor } } });
    } }
    return <Page title='营业额与退款' loading={page.loading} error={page.error} reload={page.reload}>{scope && data && <><WarmContext name={scope.store.name} detail={date} action='修改日期' onClick={()=>setChangeDate(!changeDate)}/>{changeDate && <DateField label='营业日期' value={date} onChange={value => { if (value)
            businessNavigate('sales', scope.orgId, undefined, { date: value }); }}/>}
 <div className='warm-metrics'>{[{label:'营业额',value:data.context.totals.gross},{label:'退款',value:data.context.totals.refunds},{label:'渠道扣费',value:data.context.totals.fee},{label:'净营业额',value:data.context.totals.net}].map((m,i)=><div className={'warm-metric'+(i===1||i===2?' warm-metric--cost':'')} key={m.label}><span>{m.label}</span><b>{data.context.hasPosted?'¥'+m.value:'未登记'}</b></div>)}</div><p className='auth-page__hint'>{data.context.hasPosted?'预计应结 ¥'+data.context.totals.expected+' · 尚未实际到账':'尚未记录或等待确认，金额待定。'}</p>
 {scope.store.actions.includes('record') && <Button className='auth-page__action' disabled={operation.busy} loading={operation.busy} onClick={() => void create()}>{data.context.channels.length === 1 && data.context.sources[0]?.mode === 'SUMMARY' ? '查看当日已登记总额' : '营业额登记'}</Button>}
 <Text className='auth-page__heading'>这天的记录</Text>{!data.records.items.length && <Feedback kind='empty' title='还没有记录' detail='支持总额或商品明细登记，退款从原销售单发起。'/>}
 <div className='warm-list'>{data.records.items.map(row=><WarmRow key={row.id} icon={row.type==='SALE_REFUND'?'swap':'cart'} title={(row.businessDate??'日期待填')+' · '+(row.data.sales?.channel||'渠道待选')} badge={({DRAFT:'草稿',RETURNED:'待修改',SUBMITTED:'待审核',CANCELLED:'已取消',POSTED:'已入账'})[row.status]} description={(row.type==='SALE_REFUND'?'退款':row.data.sales?.mode==='DETAIL'?'商品明细':'当天总额')+(row.returnReason?' · 需要修改：'+row.returnReason:'')} value={row.status==='POSTED'||row.status==='SUBMITTED'?'¥'+row.total:'金额待确认'} onClick={()=>businessNavigate('sales-edit',scope.orgId,row.id)}/>)}</div>
 {data.records.nextCursor && <Button className='auth-page__link' disabled={operation.busy} onClick={() => void more()}>更多销售记录</Button>}
 <Button className='auth-page__link' onClick={() => setShowReceivables(!showReceivables)}>{showReceivables ? '收起应结明细' : '各期应结金额'}</Button>{showReceivables && <View className='ledger-section'>{!data.receivables.items.length && <Text>还没有应结记录</Text>}{data.receivables.items.map(r => <Card key={r.id} title={r.bookingMonth + ' · ' + r.channel}><View className='ledger-detail'><Text className='ledger-amount'>{r.expected.startsWith('-') ? '本期冲减 ¥' + r.expected.slice(1) : '预计应结 ¥' + r.expected}</Text><Text>销售 ¥{r.gross} · 退款 ¥{r.refunds} · 扣费变动 ¥{r.fee}</Text><RuleNote rule={r.rule}/><Text className='auth-page__hint'>原计费期间：{r.periodKey}。这里只显示应结及调整，实际到账另行核销。</Text></View></Card>)}{data.receivables.nextCursor && <Button className='auth-page__link' disabled={operation.busy} onClick={() => void more(true)}>更多应结记录</Button>}</View>}
 <Button className='auth-page__link' onClick={() => businessNavigate('store-home', scope.orgId)}>返回门店</Button></>}</Page>;
}
