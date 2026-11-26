import { useRef, useState } from 'react';
import { Text, View } from '@tarojs/components';
import { useRouter } from '@tarojs/taro';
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
    return <Page title='营业额与退款' loading={page.loading} error={page.error} reload={page.reload}>{scope && data && <><View className='ledger-context'><Text className='auth-page__heading'>{scope.store.name}</Text><Button className='ledger-quiet-button' onClick={() => setChangeDate(!changeDate)}>{date} · 换一天</Button></View>{changeDate && <DateField label='看哪一天？' value={date} onChange={value => { if (value)
            businessNavigate('sales', scope.orgId, undefined, { date: value }); }}/>}
 <Card title={data.context.hasPosted ? '这天已经记好的账' : '这天还没有确认的营业额'} tone='sales'>{data.context.hasPosted ? <View className='ledger-detail'><Text className='ledger-amount'>净营业额 ¥{data.context.totals.net}</Text><Text>卖出 ¥{data.context.totals.gross} · 退款 ¥{data.context.totals.refunds}</Text><Text>扣费 ¥{data.context.totals.fee} · 预计应结 ¥{data.context.totals.expected}</Text><Text className='auth-page__hint'>包含这天记下的退款；预计应结不代表实际到账。</Text></View> : <Text className='auth-page__hint'>尚未记录或还在等待负责人确认，不当作零营业额。</Text>}</Card>
 {scope.store.actions.includes('record') && <Button className='auth-page__action' disabled={operation.busy} loading={operation.busy} onClick={() => void create()}>{data.context.channels.length === 1 && data.context.sources[0]?.mode === 'SUMMARY' ? '查看这天已记的总额' : '记营业额'}</Button>}
 <Text className='auth-page__heading'>这天的记录</Text>{!data.records.items.length && <Feedback kind='empty' title='还没有记录' detail='记当天总额，或按商品轻量记录。已记好的销售点进去可以登记退款。'/>}
 {data.records.items.map(row => <Button key={row.id} className='access-page__card' onClick={() => businessNavigate('sales-edit', scope.orgId, row.id)}><Text className='auth-page__heading'>{row.type === 'SALE_REFUND' ? '退款' : row.data.sales?.mode === 'DETAIL' ? '按商品记' : '当天总额'} · {({ DRAFT: '没填完', RETURNED: '需要修改', SUBMITTED: '等确认', CANCELLED: '已取消', POSTED: '已记好' })[row.status]}</Text><Text>{row.data.sales?.channel || '渠道待选'} · {row.status==='POSTED'||row.status==='SUBMITTED'?'¥'+row.total:'金额还没确认'}</Text>{row.returnReason && <Text>需要修改：{row.returnReason}</Text>}</Button>)}
 {data.records.nextCursor && <Button className='auth-page__link' disabled={operation.busy} onClick={() => void more()}>更多销售记录</Button>}
 <Button className='auth-page__link' onClick={() => setShowReceivables(!showReceivables)}>{showReceivables ? '收起应结明细' : '各期应该结多少？'}</Button>{showReceivables && <View className='ledger-section'>{!data.receivables.items.length && <Text>还没有应结记录</Text>}{data.receivables.items.map(r => <Card key={r.id} title={r.bookingMonth + ' · ' + r.channel}><View className='ledger-detail'><Text className='ledger-amount'>{r.expected.startsWith('-') ? '本期冲减 ¥' + r.expected.slice(1) : '预计应结 ¥' + r.expected}</Text><Text>销售 ¥{r.gross} · 退款 ¥{r.refunds} · 扣费变动 ¥{r.fee}</Text><RuleNote rule={r.rule}/><Text className='auth-page__hint'>原计费期间：{r.periodKey}。这里只显示应结及调整，实际到账另行核销。</Text></View></Card>)}{data.receivables.nextCursor && <Button className='auth-page__link' disabled={operation.busy} onClick={() => void more(true)}>更多应结记录</Button>}</View>}
 <Button className='access-page__card' onClick={() => businessNavigate('store-home', scope.orgId)}>回到门店</Button></>}</Page>;
}
