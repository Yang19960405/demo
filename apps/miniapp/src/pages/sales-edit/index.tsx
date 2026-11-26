import { DocumentClosingActions,ReversalNotice } from '../../features/closing/shared';
import { useEffect, useRef, useState } from 'react';
import { Text, View } from '@tarojs/components';
import Taro, { useRouter } from '@tarojs/taro';
import { documentSaveSchema } from '@store-ledger/contracts';
import type { DocumentAuditRecord, DocumentPreview, DocumentRecord, DocumentSave, ItemRecord, SaleInput, SalesContext, SalesPostingRecord, WorkflowPolicy } from '@store-ledger/contracts';
import { allCatalog } from '../../services/catalog';
import { documentApi } from '../../services/documents';
import { salesApi } from '../../services/sales';
import { operationId, workspace } from '../../services/access';
import { ApiError, errorMessage } from '../../services/api';
import { openReceipt, uploadReceipt } from '../../services/files';
import type { ReceiptSource } from '../../services/files';
import ReceiptUpload from '../../components/receipt-upload';
import { businessNavigate, Button, Card, DateField, DecimalInput, Feedback, Field, Page, SelectionPanel, unitLabel, useOperation, useStorePage } from '../../features/ledger/shared';
import { CustomFields, Quote, RuleNote } from '../../features/sales/shared';
type Data = {
    doc: DocumentRecord;
    items: ItemRecord[];
    context: SalesContext;
    policy: WorkflowPolicy;
    audits: DocumentAuditRecord[];
    source: DocumentRecord | null;
    sourcePosting: SalesPostingRecord | null;
    posting: SalesPostingRecord | null;
    quote: DocumentPreview | null;
};
type Picker = {
    kind: 'channel' | 'item' | 'unit' | 'field';
    id?: string;
};
function inputFor(row: DocumentRecord): DocumentSave { return { requestId: operationId(), version: row.version, businessDate: row.businessDate, supplierId: null, sourceDocumentId: row.data.sourceDocumentId, accountId: null, paidAmount: '', note: row.data.note, customValues: row.data.customValues, lines: [], sales: { ...row.data.sales!, lines: row.data.sales!.lines.map(({ snapshot: _s, ...line }) => line) } }; }
export default function SalesEditPage() {
    const { orgId, id, sourceStoreId } = useRouter().params;
    const page = useStorePage<Data>(orgId, async (s) => { if (!id)
        throw new ApiError('INPUT_VALIDATION_FAILED', '请从销售记录打开'); const doc = await documentApi.get(s.orgId, s.store.id, id); if (!['SALE', 'SALE_REFUND'].includes(doc.type))
        throw new ApiError('INPUT_VALIDATION_FAILED', '请打开销售或退款记录'); const editable = doc.authorUserId === s.userId && s.store.actions.includes('record') && ['DRAFT', 'RETURNED'].includes(doc.status); const [items, context, policy, audits, source, sourcePosting, posting, quote] = await Promise.all([editable && doc.type === 'SALE' ? allCatalog<ItemRecord>(s.orgId, s.store.id, 'PRODUCT') : [], salesApi.context(s.orgId, s.store.id, doc.businessDate!), documentApi.policy(s.orgId, s.store.id), documentApi.audit(s.orgId, s.store.id, doc.id), doc.data.sourceDocumentId ? documentApi.get(s.orgId, s.store.id, doc.data.sourceDocumentId) : null, doc.data.sourceDocumentId ? salesApi.posting(s.orgId, s.store.id, doc.data.sourceDocumentId) : null, doc.status === 'POSTED' ? salesApi.posting(s.orgId, s.store.id, doc.id) : null, doc.status === 'SUBMITTED' ? documentApi.quote(s.orgId, s.store.id, doc.id).catch(() => null) : null]); return { doc, items, context, policy, audits, source, sourcePosting, posting, quote }; },sourceStoreId);
    const state = page.state, scope = state?.data.scope, data = state?.data.value, row = data?.doc, operation = useOperation(page.report, page.revision, page.clearError);
    const [stored, setStored] = useState<{
        key: string;
        input: DocumentSave;
        dirty: boolean;
    } | null>(null), [picker, setPicker] = useState<Picker | null>(null), [showDate, setShowDate] = useState(false), [extras, setExtras] = useState(false), [quantities, setQuantities] = useState<string[]>([]), [validation, setValidation] = useState(''), [reason, setReason] = useState(''), [showReturn, setShowReturn] = useState(false), [showAudit, setShowAudit] = useState(false), [preview, setPreview] = useState<{
        key: string;
        quote: DocumentPreview | null;
        error: string;
    } | null>(null), [datedContext, setDatedContext] = useState<{
        key: string;
        date: string;
        value: SalesContext;
    } | null>(null);
    const keys = useRef<Record<string, string>>({}), modeDrafts = useRef<Record<string, Pick<SaleInput, 'amount' | 'lines'>>>({});
    const key = scope && row ? [scope.userId, scope.orgId, scope.store.id, row.id].join(':') : '', form = stored?.key === key ? stored : null, input = form?.input, sales = input?.sales, refund = row?.type === 'SALE_REFUND';
    const draftScope = scope ? { userId: scope.userId, orgId: scope.orgId, storeId: scope.store.id } : null, kind = 'document:' + id;
    const editable = Boolean(scope && row && row.authorUserId === scope.userId && scope.store.actions.includes('record') && ['DRAFT', 'RETURNED'].includes(row.status));
    const selfPost = scope?.role === 'OWNER' && data?.policy.allowOwnerSelfReview, canReview = scope && row && scope.store.actions.includes('review') && (row.authorUserId !== scope.userId || selfPost);
    useEffect(() => { setPicker(null); setValidation(''); setReason(''); if (!row || !draftScope)
        return; const draft = documentSaveSchema.safeParse(workspace.draft(draftScope, kind)); const restored = draft.success && draft.data.version === row.version && Boolean(draft.data.sales); const value = restored ? draft.data : inputFor(row); setStored({ key, input: value, dirty: restored }); setQuantities(value.sales!.lines.filter(l => Boolean(l.quantity || l.unitPrice)).map(l => l.id)); if(stored?.key!==key)setExtras(Boolean(value.note) && !refund); }, [key, row?.version]);
    const priceKey = input ? JSON.stringify([key, input.version, input.businessDate, input.sourceDocumentId, input.sales, refund ? input.note : '']) : '';
    useEffect(() => { let current = true; if (!scope || !row || !editable || !input)
        return; const value = input; const timer = setTimeout(() => { documentApi.preview(scope.orgId, scope.store.id, row.id, value).then(quote => { if (current)
        setPreview({ key: priceKey, quote, error: '' }); }).catch(error => { if (current)
        setPreview({ key: priceKey, quote: null, error: errorMessage(error) }); }); }, 350); return () => { current = false; clearTimeout(timer); }; }, [priceKey, editable]);
    useEffect(() => { let current = true; if (!scope || !input?.businessDate)
        return; const date = input.businessDate; salesApi.context(scope.orgId, scope.store.id, date).then(value => { if (current)
        setDatedContext({ key, date, value }); }).catch(() => { if (current)
        setDatedContext(null); }); return () => { current = false; }; }, [key, input?.businessDate]);
    const context = datedContext?.key === key && datedContext.date === input?.businessDate ? datedContext.value : data && data.context.businessDate === input?.businessDate ? data.context : null;
    const quote = editable ? (preview?.key === priceKey ? preview.quote?.sales : null) : data?.quote?.sales;
    const quoteError = preview?.key === priceKey ? preview.error : '';
    function change(changes: Partial<DocumentSave>) { if (!form || !editable || !draftScope || operation.busy)
        return; const value = { ...form.input, ...changes, requestId: operationId() }; setValidation(''); setStored({ key, input: value, dirty: true }); workspace.saveDraft(draftScope, kind, value); }
    function saleChange(changes: Partial<SaleInput>) { if (sales)
        change({ sales: { ...sales, ...changes } }); }
    function switchMode(mode: SaleInput['mode'], channel?: string) { if (!sales || mode === sales.mode)
        return; modeDrafts.current[key + sales.mode] = { amount: sales.amount, lines: sales.lines }; const previous = modeDrafts.current[key + mode]; saleChange({ mode, amount: mode === 'SUMMARY' ? previous?.amount ?? '' : '', lines: mode === 'DETAIL' ? previous?.lines ?? [] : [], ...(channel ? { channel } : {}) }); }
    function lineChange(id: string, changes: Partial<SaleInput['lines'][number]>) { if (sales)
        saleChange({ lines: sales.lines.map(l => l.id === id ? { ...l, ...changes } : l) }); }
    async function apply(row: DocumentRecord) { if (!scope || !data || !state || !draftScope)
        return; workspace.clearDraft(draftScope, kind); const result = await operation.run(async () => ({ posting: row.status === 'POSTED' ? await salesApi.posting(scope.orgId, scope.store.id, row.id) : null, quote: row.status === 'SUBMITTED' ? await documentApi.quote(scope.orgId, scope.store.id, row.id).catch(() => null) : null, audits: await documentApi.audit(scope.orgId, scope.store.id, row.id) })); page.updateData({ ...state.data, value: { ...data, doc: row, ...(result ?? {}) } }); }
    async function finish(saveOnly = false) {
        if (!scope || !row || !input || !sales)
            return;
        if (!saveOnly) {
            let message = !sales.channel ? '请选择售卖渠道' : !input.businessDate ? '请选择记账日期' : refund && !input.note.trim() ? '请说明这次为什么退款' : (refund || sales.mode === 'SUMMARY') && sales.amount === '' ? '请填写金额' : !refund && sales.mode === 'DETAIL' && !sales.lines.length ? '请选择卖了哪些商品' : '';
            if (!message) {
                const required = row.data.fields.find(f => f.required && !input.customValues[f.id]);
                if (required)
                    message = '请填写“' + required.name + '”';
            }
            if (message) {
                setValidation(message);
                return;
            }
        }
        const parsed = documentSaveSchema.safeParse(input);
        if (!parsed.success) {
            setValidation('请检查填写的内容，再试一次');
            return;
        }
        const result = await operation.run(() => saveOnly ? documentApi.save(scope.orgId, scope.store.id, row.id, parsed.data) : documentApi.finish(scope.orgId, scope.store.id, row.id, { ...parsed.data, completion: selfPost ? 'POST' : 'SUBMIT' }));
        if (result)
            await apply(result);
    }
    async function action(action: 'post' | 'return') { if (!scope || !row || operation.busy)
        return; if (action === 'return' && !reason.trim()) {
        setValidation('告诉对方哪里要改，再发回去');
        return;
    } const k = [key, row.version, action, reason].join(':'); const requestId = keys.current[k] ?? operationId(); keys.current[k] = requestId; const result = await operation.run(() => documentApi.action(scope.orgId, scope.store.id, row.id, action, { requestId, version: row.version, reason })); if (result) {
        if (action === 'return') {
            businessNavigate('sales', scope.orgId);
            return;
        }
        await apply(result);
    } }
    async function create(type: 'SALE' | 'SALE_REFUND') { if (!scope || !row)
        return; const k = key + type; const requestId = keys.current[k] ?? operationId(); keys.current[k] = requestId; const result = await operation.run(() => documentApi.create(scope.orgId, scope.store.id, { requestId, type, ...(type === 'SALE_REFUND' ? { sourceDocumentId: row.id } : {}) })); if (result) {
        delete keys.current[k];
        void Taro.redirectTo({ url: '/pages/sales-edit/index?orgId=' + encodeURIComponent(scope.orgId) + '&id=' + encodeURIComponent(result.id) });
    } }
    async function upload(source: ReceiptSource, requestId: string) { if (!scope || !row || !input || !form || !data || !state || !draftScope)
        return false; const result = await operation.run(async () => { const saved = form.dirty ? await documentApi.save(scope.orgId, scope.store.id, row.id, input) : row; try {
        return { doc: await uploadReceipt(scope.orgId, scope.store.id, row.id, saved.version, requestId, source), error: null };
    }
    catch (error) {
        return { doc: saved, error };
    } }); if (!result)
        return false; workspace.clearDraft(draftScope, kind); page.updateData({ ...state.data, value: { ...data, doc: result.doc } }); if (result.error) {
        page.report(result.error);
        return false;
    } return true; }
    const pickedLine = picker?.kind === 'unit' ? sales?.lines.find(l => l.id === picker.id) : null, pickedItem = pickedLine ? data?.items.find(i => i.id === pickedLine.itemId) : null;
    const options = picker?.kind === 'channel' ? (context?.channels ?? []).map(channel => ({ id: channel, label: channel })) : picker?.kind === 'item' ? data?.items.filter(i => i.status === 'ACTIVE').map(i => ({ id: i.id, label: i.name, description: '按' + unitLabel(i.baseUnitName) + '填写，可只记金额' })) ?? [] : picker?.kind === 'unit' ? pickedItem?.units.map(u => ({ id: u.unitId, label: unitLabel(u.name) })) ?? [] : picker?.kind === 'field' ? row?.data.fields.find(f => f.id === picker.id)?.choices.map(c => ({ id: c, label: c })) ?? [] : [];
    function choose(value: string) { if (!picker || !sales || !input || !data)
        return; const p = picker; setPicker(null); if (p.kind === 'channel') {
        const source = context?.sources.find(s => s.channel === value);
        if (source && source.mode !== sales.mode)
            switchMode(source.mode, value);
        else
            saleChange({ channel: value });
    }
    else if (p.kind === 'item') {
        const item = data.items.find(i => i.id === value)!;
        saleChange({ lines: [...sales.lines, { id: operationId(), itemId: item.id, unitId: item.baseUnitId, amount: '', quantity: '', unitPrice: '' }] });
    }
    else if (p.kind === 'unit' && p.id)
        lineChange(p.id, { unitId: value });
    else if (p.kind === 'field' && p.id)
        change({ customValues: { ...input.customValues, [p.id]: value } }); }
    function reload() { if (draftScope)
        workspace.clearDraft(draftScope, kind); setStored(null); void page.reload(); }
 if(scope&&row&&(row.reversalOfId||row.reversedById))return <Page title='更正关联记录' error={page.error} loading={page.loading} reload={page.reload}><ReversalNotice scope={scope} doc={row}/></Page>;
    return <Page title={refund ? '记一笔退款' : '记营业额'} loading={page.loading} error={page.error} reload={reload}>{scope && row && data && <View className={editable ? 'ledger-editor sales-editor' : 'ledger-section'}>{validation && <Feedback kind='error' title={validation}/>}
 {editable && input && sales ? <>
 <View className='ledger-context'><Text>{scope.store.name}</Text><Button className='ledger-quiet-button' disabled={operation.busy} onClick={() => setShowDate(!showDate)}>{input.businessDate} · 改日期</Button></View>{showDate && <DateField label={refund ? '退款记在哪一天？' : '记哪一天的营业额？'} value={input.businessDate ?? ''} disabled={operation.busy} onChange={value => change({ businessDate: value || null })}/>}
 {row.returnReason && <Feedback kind='conflict' title={'需要修改：' + row.returnReason}/>}
 {refund ? <Card title='原销售记录'><Text>{data.source?.businessDate} · {sales.channel}</Text><Text>原销售 ¥{data.source?.total} · 已退 ¥{data.sourcePosting?.refunded}</Text><Text className='auth-page__heading'>还可退 ¥{data.sourcePosting?.refundable}</Text></Card> : <>
 <Button className='ledger-supplier' disabled={operation.busy || !context?.channels.length} onClick={() => setPicker({ kind: 'channel' })}><Text>售卖渠道</Text><Text className='auth-page__heading'>{sales.channel || '点这里选择'} · 更换</Text></Button>
 {context?.sources.some(s => s.channel === sales.channel) && <Text className='auth-page__hint'>这个渠道这天已{context.sources.find(s => s.channel === sales.channel)?.mode === 'SUMMARY' ? '记过总额，请看原记录，避免再记一次' : '按商品记账，继续按商品填写'}。</Text>}
 {!context?.channels.length && <Text className='auth-page__hint'>还没有这个日期的售卖渠道，请负责人先设置扣费；没有扣点也可设为0。</Text>}
 <View className='ledger-context'><Text className='auth-page__heading'>{sales.mode === 'SUMMARY' ? '只记今天总额' : '按商品记'}</Text><Button className='ledger-quiet-button' disabled={operation.busy || Boolean(context?.sources.some(s => s.channel === sales.channel))} onClick={() => switchMode(sales.mode === 'SUMMARY' ? 'DETAIL' : 'SUMMARY')}>{sales.mode === 'SUMMARY' ? '改为按商品记' : '改为只记总额'}</Button></View>
 </>}
 {(refund || sales.mode === 'SUMMARY') ? <DecimalInput label={refund ? '这次退了多少钱？' : '今天卖了多少钱？'} unit='元' value={sales.amount} placeholder={refund ? '填写实际退款金额' : '没有销售可填0'} disabled={operation.busy} onChange={amount => saleChange({ amount })}/> : <>
 {sales.lines.map(line => {
                        const old = row.data.sales?.lines.find(l => l.id === line.id), item = data.items.find(i => i.id === line.itemId), name = old?.snapshot.name ?? item?.name ?? '商品', unit = unitLabel(old && old.unitId === line.unitId ? old.snapshot.unitName : item?.units.find(u => u.unitId === line.unitId)?.name ?? '单位'), expanded = quantities.includes(line.id), automatic = Boolean(line.quantity && line.unitPrice);
                        return <View className='ledger-entry-card' key={line.id}><View className='ledger-context'><Text className='auth-page__heading'>{name}</Text><Button className='ledger-quiet-button' disabled={operation.busy} onClick={() => saleChange({ lines: sales.lines.filter(l => l.id !== line.id) })}>移除{name}</Button></View>
 {automatic ? <Text className='ledger-amount'>卖出金额 {quote?.lines.find(l => l.id === line.id)?.amount ? '¥' + quote.lines.find(l => l.id === line.id)!.amount : '正在计算'}</Text> : <DecimalInput label='卖了多少钱' unit='元' value={line.amount} disabled={operation.busy} onChange={amount => lineChange(line.id, { amount })}/>}
 <Button className='ledger-disclosure' disabled={operation.busy} onClick={() => { if (expanded) {
                            lineChange(line.id, { quantity: '', unitPrice: '', amount: quote?.lines.find(l => l.id === line.id)?.amount ?? line.amount });
                            setQuantities(quantities.filter(v => v !== line.id));
                        }
                        else
                            setQuantities([...quantities, line.id]); }}>{expanded ? '只记金额' : '记数量和单价（选填）'}</Button>
 {expanded && <>{(item?.units.length ?? 0) > 1 && <Button className='ledger-quiet-button' disabled={operation.busy} onClick={() => setPicker({ kind: 'unit', id: line.id })}>按{unit}填写 · 换单位</Button>}<View className='ledger-entry-fields'><DecimalInput label='卖了多少' unit={unit} scale={6} value={line.quantity} disabled={operation.busy} onChange={quantity => lineChange(line.id, { quantity, amount: line.unitPrice ? '' : line.amount })}/><DecimalInput label={'每' + unit + '多少钱'} unit='元' scale={8} value={line.unitPrice} disabled={operation.busy} onChange={unitPrice => lineChange(line.id, { unitPrice, amount: unitPrice ? '' : line.amount })}/></View></>}
 </View>;
                    })}<Button className='access-page__card' disabled={operation.busy} onClick={() => setPicker({ kind: 'item' })}>{sales.lines.length ? '再加一种商品' : '选择卖了哪些商品'}</Button></>}
 {refund && <Field label='为什么退款？（必填）' value={input.note} placeholder='例如：顾客退货' max={500} disabled={operation.busy} onChange={note => change({ note })}/>}
 <CustomFields fields={row.data.fields} values={input.customValues} extras={extras} disabled={operation.busy} onChange={(id, value) => change({ customValues: { ...input.customValues, [id]: value } })} onChoice={id => setPicker({ kind: 'field', id })}/>
 <Button className='ledger-disclosure' disabled={operation.busy} onClick={() => setExtras(!extras)}>{extras ? '收起补充内容' : '票据和补充内容（选填）'}</Button>{extras && <View className='ledger-section'>{!refund && <Field label='补充说明（选填）' value={input.note} placeholder='有需要说明的事写在这里' max={500} disabled={operation.busy} onChange={note => change({ note })}/>}<ReceiptUpload key={row.id + scope.userId} disabled={operation.busy} onUpload={upload}/><Button className='auth-page__link' disabled={operation.busy} onClick={() => void finish(true)}>先存着，下次再填</Button></View>}
 {scope.store.actions.includes('configure') && (!context?.channels.length || sales.mode === 'DETAIL' && !data.items.length) && <Button className='auth-page__link' onClick={() => businessNavigate(!context?.channels.length ? 'fee-rules' : 'catalog-edit', scope.orgId, undefined, !context?.channels.length ? {} : { kind: 'PRODUCT' })}>{!context?.channels.length ? '设置这个渠道的扣费（无扣费可设0）' : '添加售卖商品'}</Button>}
 <View className='ledger-complete sales-complete'><Text className='auth-page__hint'>{input.businessDate} · {sales.channel || '渠道待选'}</Text>{quote ? <Quote quote={quote} refund={refund}/> : <><Text className='auth-page__heading'>{quoteError || '填好后自动计算合计与扣费'}</Text><Text className='auth-page__hint'>{refund ? '退款沿用原单扣费规则。' : '金额与数量可按实际情况填写。'}</Text></>}<Button className='auth-page__action' disabled={operation.busy} loading={operation.busy} onClick={() => void finish()}>{selfPost ? (refund ? '确认记录退款' : '确认记账') : '交给负责人'}</Button></View>
 </> : <>
 <View className='auth-page__hero'><Text className='auth-page__hero-title'>{row.status === 'POSTED' ? '已记好了' : row.status === 'SUBMITTED' ? (canReview ? '等你确认' : '已交给负责人') : '需要修改'}</Text><Text>{scope.store.name} · {row.businessDate} · {row.data.sales?.channel}</Text></View>
 <Card title={refund ? '这笔退款' : '这笔营业额'}><View className='ledger-detail'><Text className='ledger-amount'>¥{row.total}</Text>{row.data.sales?.lines.map(line => <View className='ledger-detail' key={line.id}><Text>{line.snapshot.name} · ¥{line.amount}</Text>{line.quantity && <Text>{line.quantity}{unitLabel(line.snapshot.unitName)}{line.unitPrice ? ' · 每' + unitLabel(line.snapshot.unitName) + ' ¥' + line.unitPrice : ''}</Text>}</View>)}{row.data.note && <Text>说明：{row.data.note}</Text>}{row.data.fields.map(f => <Text key={f.id}>{f.name}：{row.data.customValues[f.id] || '未填'}</Text>)}</View></Card>
 {quote && <Quote quote={quote} refund={refund}/>} {data.posting && <Card title='这笔入账的结算依据'><View className='ledger-detail'><RuleNote rule={data.posting.rule}/><Text>扣费变动 ¥{data.posting.fee} · 应收变动 ¥{data.posting.expected}</Text><Text className='auth-page__hint'>这是这笔入账时的记录；相关退款在对应日期另记，实际到账另行核销。</Text></View></Card>}
 {row.status === 'SUBMITTED' && canReview && <View className='ledger-section'><Button className='auth-page__action' disabled={operation.busy} loading={operation.busy} onClick={() => void action('post')}>没问题，记账</Button><Button className='auth-page__link' onClick={() => setShowReturn(!showReturn)}>有问题，让对方改一下</Button>{showReturn && <><Field label='哪里需要修改？' value={reason} placeholder='告诉对方改哪里' max={500} disabled={operation.busy} onChange={setReason}/><Button className='access-page__card' disabled={operation.busy} onClick={() => void action('return')}>发回修改</Button></>}</View>}
 {row.type === 'SALE' && row.status === 'POSTED' && data.posting && <View className='ledger-section'><Text>累计退款 ¥{data.posting.refunded} · 还可退 ¥{data.posting.refundable}</Text>{scope.store.actions.includes('record') && data.posting.refundable !== '0.00' && <Button className='access-page__card' disabled={operation.busy} onClick={() => void create('SALE_REFUND')}>登记这笔的退款</Button>}{data.posting.refundsList.map(r => <Button className='access-page__card' key={r.documentId} onClick={() => businessNavigate('sales-edit', scope.orgId, r.documentId)}>{r.businessDate} · 退款 ¥{r.amount} · 查看</Button>)}</View>}
 {scope.store.actions.includes('record') && (row.data.sales?.mode === 'DETAIL' || data.context.channels.length > 1) && (row.status !== 'SUBMITTED' || !canReview) && <Button className='auth-page__action' disabled={operation.busy} onClick={() => void create('SALE')}>再记一笔营业额</Button>}
 </>}
 {row.data.sourceDocumentId && <Button className='auth-page__link' onClick={() => businessNavigate('sales-edit', scope.orgId, row.data.sourceDocumentId!)}>查看原销售记录</Button>}
 {row.files.map(file => <Button className='access-page__card' disabled={operation.busy} key={file.id} onClick={() => void operation.run(() => openReceipt(scope.orgId, scope.store.id, row.id, file))}>{file.name} · 查看票据</Button>)}
 {!editable && <><Button className='auth-page__link' onClick={() => setShowAudit(!showAudit)}>{showAudit ? '收起修改记录' : '看谁改过这笔'}</Button>{showAudit && data.audits.map(a => <Text className='auth-page__hint' key={a.id}>{a.actorName} · {a.action === 'post' ? '确认记账' : a.action === 'submit' ? '交给负责人' : a.action === 'return' ? '发回修改' : a.action === 'FILE' ? '添加票据' : '保存内容'} · {new Date(new Date(a.createdAt).getTime() + 28800000).toISOString().slice(0, 16).replace('T', ' ')}</Text>)}</>}
 {!editable && <Button className='access-page__card' onClick={() => businessNavigate('store-home', scope.orgId)}>回到门店</Button>}
 <Button className='auth-page__link' onClick={() => businessNavigate('sales', scope.orgId)}>看营业额与退款</Button>
 <SelectionPanel immediate open={Boolean(picker)} title={picker?.kind === 'channel' ? '选择售卖渠道' : picker?.kind === 'item' ? '选择卖了哪些商品' : picker?.kind === 'unit' ? '选择单位' : '选择一项'} options={options} value={null} onConfirm={choose} onClose={() => setPicker(null)}/>
 {row&&scope&&<Button className='access-page__card' onClick={()=>businessNavigate('trace',scope.orgId,row.id,{kind:'DOCUMENT',sourceStoreId:scope.store.id})}>查看这笔账的来龙去脉</Button>}<DocumentClosingActions scope={scope} doc={row} busy={operation.busy} report={page.report}/></View>}</Page>;
}
