import WarmContext from '../../components/warm/context';
import WarmIcon from '../../components/warm/icon';
import { DocumentClosingActions,ReversalNotice } from '../../features/closing/shared';
import { useEffect, useRef, useState } from 'react';
import { Text, View } from '../../platform/elements';
import Browser, { useRouter } from '../../platform/browser';
import { documentSaveSchema } from '@store-ledger/contracts';
import type { DocumentAuditRecord, DocumentPreview, DocumentRecord, DocumentSave, FeeRecord, ItemRecord, SaleInput, SalesContext, SalesPostingRecord, WorkflowPolicy } from '@store-ledger/contracts';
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
import ChannelSetup from '../../features/sales/channel-setup';
import '../../features/sales/sales.scss';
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
    } | null>(null), [more, setMore] = useState(false), [channelSetup, setChannelSetup] = useState(false), [setupChannel, setSetupChannel] = useState(''), [quoteEpoch, setQuoteEpoch] = useState(0), [picker, setPicker] = useState<Picker | null>(null), [showDate, setShowDate] = useState(false), [extras, setExtras] = useState(false), [quantities, setQuantities] = useState<string[]>([]), [validation, setValidation] = useState(''), [reason, setReason] = useState(''), [showReturn, setShowReturn] = useState(false), [showAudit, setShowAudit] = useState(false), [preview, setPreview] = useState<{
        key: string;
        quote: DocumentPreview | null;
        error: string;
    } | null>(null), [datedContext, setDatedContext] = useState<{
        key: string;
        date: string;
        value: SalesContext;
    } | null>(null);
    const contextSequence = useRef(0), keys = useRef<Record<string, string>>({}), modeDrafts = useRef<Record<string, Pick<SaleInput, 'amount' | 'lines'>>>({});
    const key = scope && row ? [scope.userId, scope.orgId, scope.store.id, row.id].join(':') : '', form = stored?.key === key ? stored : null, input = form?.input, sales = input?.sales, refund = row?.type === 'SALE_REFUND';
    const activeForm = useRef({ key, date: input?.businessDate, version: row?.version }); activeForm.current = { key, date: input?.businessDate, version: row?.version };
    const draftScope = scope ? { userId: scope.userId, orgId: scope.orgId, storeId: scope.store.id } : null, kind = 'document:' + id;
    const editable = Boolean(scope && row && row.authorUserId === scope.userId && scope.store.actions.includes('record') && ['DRAFT', 'RETURNED'].includes(row.status));
    const selfPost = scope?.role === 'OWNER' && data?.policy.allowOwnerSelfReview, canReview = scope && row && scope.store.actions.includes('review') && (row.authorUserId !== scope.userId || selfPost);
    useEffect(() => { setPicker(null); setValidation(''); setReason(''); if (!row || !draftScope)
        return; const draft = documentSaveSchema.safeParse(workspace.draft(draftScope, kind)); const restored = draft.success && draft.data.version === row.version && Boolean(draft.data.sales); const value = restored ? draft.data : inputFor(row); setStored({ key, input: value, dirty: restored }); setQuantities(value.sales!.lines.filter(l => Boolean(l.quantity || l.unitPrice)).map(l => l.id)); if(stored?.key!==key)setExtras(Boolean(value.note) && !refund); }, [key, row?.version]);
    useEffect(() => { setMore(false); setChannelSetup(false); setShowDate(false); }, [key]);
    const priceKey = input ? JSON.stringify([key, quoteEpoch, input.version, input.businessDate, input.sourceDocumentId, input.sales, refund ? input.note : '']) : '';
    useEffect(() => { let current = true; if (!scope || !row || !editable || !input)
        return; const value = input; const timer = setTimeout(() => { documentApi.preview(scope.orgId, scope.store.id, row.id, value).then(quote => { if (current)
        setPreview({ key: priceKey, quote, error: '' }); }).catch(error => { if (current)
        setPreview({ key: priceKey, quote: null, error: errorMessage(error) }); }); }, 350); return () => { current = false; clearTimeout(timer); }; }, [priceKey, editable]);
    useEffect(() => { let current = true; const sequence = ++contextSequence.current; if (!scope || !input?.businessDate)
        return; const date = input.businessDate; salesApi.context(scope.orgId, scope.store.id, date).then(value => { if (current && sequence === contextSequence.current)
        setDatedContext({ key, date, value }); }).catch(() => { if (current && sequence === contextSequence.current)
        setDatedContext(null); }); return () => { current = false; }; }, [key, input?.businessDate]);
    const context = datedContext?.key === key && datedContext.date === input?.businessDate ? datedContext.value : data && data.context.businessDate === input?.businessDate ? data.context : null;
    const quote = editable ? (preview?.key === priceKey ? preview.quote?.sales : null) : data?.quote?.sales;
    const quoteError = preview?.key === priceKey ? preview.error : '';
    const source = context?.sources.find(source => source.channel === sales?.channel);
    const duplicateSummary = !refund && source?.mode === 'SUMMARY';
    function openChannelSetup(channel = '') { setSetupChannel(channel); setChannelSetup(true); }
    async function channelSaved(record: FeeRecord) {
        if (!scope || !input?.businessDate || !row) return;
        const snapshot = activeForm.current, revision = page.revision(), sequence = ++contextSequence.current;
        const updated = await salesApi.context(scope.orgId, scope.store.id, input.businessDate);
        if (contextSequence.current !== sequence || activeForm.current.key !== snapshot.key || activeForm.current.date !== snapshot.date || activeForm.current.version !== snapshot.version || page.revision() !== revision) return;
        if (!updated.channels.includes(record.channel)) throw new ApiError('INPUT_VALIDATION_FAILED', '渠道已保存，但不适用于当前记账日期');
        setDatedContext({ key, date: input.businessDate, value: updated });
        const source = updated.sources.find(source => source.channel === record.channel);
        if (source && source.mode !== sales?.mode) switchMode(source.mode, record.channel);
        else saleChange({ channel: record.channel });
        setQuoteEpoch(value => value + 1); setChannelSetup(false);
    }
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
            let message = !sales.channel ? '请选择售卖渠道' : !input.businessDate ? '请选择记账日期' : refund && !input.note.trim() ? '请填写退款原因' : (refund || sales.mode === 'SUMMARY') && sales.amount === '' ? '请填写金额' : !refund && sales.mode === 'DETAIL' && !sales.lines.length ? '请选择卖了哪些商品' : '';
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
        setValidation('请填写退回原因');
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
        void Browser.redirectTo({ url: '/pages/sales-edit/index?orgId=' + encodeURIComponent(scope.orgId) + '&id=' + encodeURIComponent(result.id) });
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
    return <Page title={refund ? '退款登记' : '营业额登记'} loading={page.loading} error={page.error} reload={reload}>{scope && row && data && <View className={editable ? 'ledger-editor sales-editor' : 'ledger-section'}>{validation && <Feedback kind='error' title={validation}/>}
 {editable && input && sales ? <>
 <WarmContext name={scope.store.name} detail={input.businessDate??''} action='修改日期' disabled={operation.busy} onClick={()=>setShowDate(!showDate)}/>{showDate && <DateField label={refund ? '退款日期' : '营业日期'} value={input.businessDate ?? ''} disabled={operation.busy} onChange={value => change({ businessDate: value || null })}/>}
 {row.returnReason && <Feedback kind='conflict' title={'需要修改：' + row.returnReason}/>}
 {refund ? <Card title='原销售记录'><Text>{data.source?.businessDate} · {sales.channel}</Text><Text>原销售 ¥{data.source?.total} · 已退 ¥{data.sourcePosting?.refunded}</Text><Text className='auth-page__heading'>还可退 ¥{data.sourcePosting?.refundable}</Text></Card> : <>
 <View className={'sales-channel' + (context?.channels.length ? ' sales-channel--configured' : '')}>
   {context?.channels.length ? <><Button className='sales-channel__select' disabled={operation.busy} onClick={() => setPicker({ kind: 'channel' })}><WarmIcon name='cart' className='warm-row__icon'/><View className='sales-channel__value'><Text className='sales-caption'>售卖渠道</Text><Text className='sales-section-title'>{sales.channel || '选择售卖渠道'}</Text></View><Text className='sales-caption'><span aria-hidden='true'>›</span></Text></Button>
     {scope.store.actions.includes('configure') && <Button className='sales-quiet' disabled={operation.busy} onClick={() => openChannelSetup()}>添加渠道</Button>}
   </> : <><Text className='sales-section-title'>{context ? '先添加售卖渠道' : '正在读取售卖渠道'}</Text><Text className='sales-caption'>{scope.store.actions.includes('configure') ? '例如：超市收银、外卖、自营' : '请负责人设置渠道，已填金额会保留。'}</Text>{context && scope.store.actions.includes('configure') && <Button className='auth-page__action' disabled={operation.busy} onClick={() => openChannelSetup()}>添加渠道</Button>}</>}
 </View>
 {source && <View className='sales-source-note'><Text className='sales-caption'>{duplicateSummary ? '这个渠道当天已有总额，请查看原记录。' : '这个渠道当天按商品记账。'}</Text></View>}
 </>}
 <View className='sales-amount-card'>
 {!refund && <View className='sales-modes'>
   <Button className={'sales-mode' + (sales.mode === 'SUMMARY' ? ' sales-mode--selected' : '')} accessibleName='切换为总额登记' selected={sales.mode === 'SUMMARY'} disabled={operation.busy || Boolean(source)} onClick={() => switchMode('SUMMARY')}>总额登记</Button>
   <Button className={'sales-mode' + (sales.mode === 'DETAIL' ? ' sales-mode--selected' : '')} accessibleName='切换为商品明细登记' selected={sales.mode === 'DETAIL'} disabled={operation.busy || Boolean(source)} onClick={() => switchMode('DETAIL')}>商品明细</Button>
 </View>}
 {(refund || sales.mode === 'SUMMARY') ? <DecimalInput label={refund ? '退款金额' : '营业额'} unit='元' value={sales.amount} placeholder={refund ? '填写实际退款金额' : '没有销售可填0'} disabled={operation.busy} onChange={amount => saleChange({ amount })}/> : <>
 {sales.lines.map(line => {
                        const old = row.data.sales?.lines.find(l => l.id === line.id), item = data.items.find(i => i.id === line.itemId), name = old?.snapshot.name ?? item?.name ?? '商品', unit = unitLabel(old && old.unitId === line.unitId ? old.snapshot.unitName : item?.units.find(u => u.unitId === line.unitId)?.name ?? '单位'), expanded = quantities.includes(line.id), automatic = Boolean(line.quantity && line.unitPrice);
                        return <View className='ledger-entry-card' key={line.id}><View className='ledger-context'><Text className='auth-page__heading'>{name}</Text><Button className='ledger-quiet-button' disabled={operation.busy} onClick={() => saleChange({ lines: sales.lines.filter(l => l.id !== line.id) })}>移除{name}</Button></View>
 {automatic ? <Text className='ledger-amount'>卖出金额 {quote?.lines.find(l => l.id === line.id)?.amount ? '¥' + quote.lines.find(l => l.id === line.id)!.amount : '正在计算'}</Text> : <DecimalInput label='销售金额' unit='元' value={line.amount} disabled={operation.busy} onChange={amount => lineChange(line.id, { amount })}/>}
 <Button className='ledger-disclosure' disabled={operation.busy} onClick={() => { if (expanded) {
                            lineChange(line.id, { quantity: '', unitPrice: '', amount: quote?.lines.find(l => l.id === line.id)?.amount ?? line.amount });
                            setQuantities(quantities.filter(v => v !== line.id));
                        }
                        else
                            setQuantities([...quantities, line.id]); }}>{expanded ? '仅登记金额' : '数量与单价（选填）'}</Button>
 {expanded && <>{(item?.units.length ?? 0) > 1 && <Button className='ledger-quiet-button' disabled={operation.busy} onClick={() => setPicker({ kind: 'unit', id: line.id })}>按{unit}填写 · 切换单位</Button>}<View className='ledger-entry-fields'><DecimalInput label='销售数量' unit={unit} scale={6} value={line.quantity} disabled={operation.busy} onChange={quantity => lineChange(line.id, { quantity, amount: line.unitPrice ? '' : line.amount })}/><DecimalInput label='单价' unit={'元/' + unit} scale={8} value={line.unitPrice} disabled={operation.busy} onChange={unitPrice => lineChange(line.id, { unitPrice, amount: unitPrice ? '' : line.amount })}/></View></>}
 </View>;
                    })}<Button className='access-page__card' disabled={operation.busy} onClick={() => setPicker({ kind: 'item' })}>{sales.lines.length ? '添加商品' : '选择卖了哪些商品'}</Button></>}
 </View>
 {refund && <Field label='退款原因（必填）' value={input.note} placeholder='例如：顾客退货' max={500} disabled={operation.busy} onChange={note => change({ note })}/>}
 <CustomFields fields={row.data.fields} values={input.customValues} extras={extras} disabled={operation.busy} onChange={(id, value) => change({ customValues: { ...input.customValues, [id]: value } })} onChoice={id => setPicker({ kind: 'field', id })}/>
 <View className='sales-secondary-actions'><Button className='sales-quiet' accessibleName={extras ? '收起补充内容' : '票据与备注（选填）'} expanded={extras} disabled={operation.busy} onClick={() => setExtras(!extras)}>{extras ? '收起票据备注' : '票据与备注'}</Button><Button className='sales-quiet' expanded={more} disabled={operation.busy} onClick={() => setMore(!more)}>{more ? '收起其他操作' : '更多操作'}</Button></View>{extras && <View className='ledger-section'>{!refund && <Field label='备注（选填）' value={input.note} placeholder='填写备注' max={500} disabled={operation.busy} onChange={note => change({ note })}/>}<ReceiptUpload key={row.id + scope.userId} disabled={operation.busy} onUpload={upload}/></View>}
 {scope.store.actions.includes('configure') && sales.mode === 'DETAIL' && !data.items.length && <Button className='access-page__card' onClick={() => businessNavigate('catalog-edit', scope.orgId, undefined, { kind: 'PRODUCT' })}>添加售卖商品</Button>}
 <View className='ledger-complete sales-complete'>
   <View className='sales-total'><Text>{refund ? '本次退款' : '本次营业额'}</Text><Text className='sales-total__value'>{quote ? '¥' + (refund ? quote.refunds : quote.gross) : !sales.channel ? '先选渠道' : quoteError ? '暂未算出' : sales.amount || sales.lines.length ? '核算中' : '待填写'}</Text></View>
   {quote && <View className='sales-caption sales-settlement'><View><Text>{refund ? '扣费退回' : '扣费'}</Text><Text className='sales-settlement__amount'>{quote.fee === null ? '待设置' : '¥' + (refund ? quote.fee.replace(/^-/, '') : quote.fee)}</Text></View><View><Text>{refund ? '应收减少' : '预计应结'}</Text><Text className='sales-settlement__amount'>{quote.expected === null ? '待核对' : '¥' + (refund ? quote.expected.replace(/^-/, '') : quote.expected)}</Text></View></View>}
   {quote && <Text className='sales-caption'>{refund ? '记录退款，不会发起支付。' : '预计应结不是实际到账。'}{quote.rule ? ` ${quote.rule.percentage.replace(/(\.\d*?[1-9])0+$|\.0+$/, '$1')}% · ${quote.rule.period === 'MONTHLY' ? '按月合计' : '按日合计'}` : ''}</Text>}
   {quoteError && sales.channel && (sales.amount || sales.lines.length > 0) && <Text className='sales-error'>{quoteError}</Text>}
   {quote && !quote.rule && scope.store.actions.includes('configure') && !refund && <Button className='sales-quiet' onClick={() => openChannelSetup(sales.channel)}>设置这个渠道的扣点</Button>}
   <Button className='auth-page__action' disabled={operation.busy || !sales.channel} loading={operation.busy} onClick={() => { if (duplicateSummary && source) businessNavigate('sales-edit', scope.orgId, source.documentId, { sourceStoreId: scope.store.id }); else void finish(); }}>{duplicateSummary ? '查看已登记营业额' : selfPost ? (refund ? '确认记录退款' : '确认入账') : '提交审核'}</Button>
 </View>
 </> : <>
 <View className='auth-page__hero'><Text className='auth-page__hero-title'>{row.status === 'POSTED' ? '已入账' : row.status === 'SUBMITTED' ? (canReview ? '待审核' : '已提交审核') : '待修改'}</Text><Text>{scope.store.name} · {row.businessDate} · {row.data.sales?.channel}</Text></View>
 <Card title={refund ? '退款明细' : '营业额明细'}><View className='ledger-detail'><Text className='ledger-amount'>¥{row.total}</Text>{row.data.sales?.lines.map(line => <View className='ledger-detail' key={line.id}><Text>{line.snapshot.name} · ¥{line.amount}</Text>{line.quantity && <Text>{line.quantity}{unitLabel(line.snapshot.unitName)}{line.unitPrice ? ' · 每' + unitLabel(line.snapshot.unitName) + ' ¥' + line.unitPrice : ''}</Text>}</View>)}{row.data.note && <Text>说明：{row.data.note}</Text>}{row.data.fields.map(f => <Text key={f.id}>{f.name}：{row.data.customValues[f.id] || '未填'}</Text>)}</View></Card>
 {quote && <Quote quote={quote} refund={refund}/>} {data.posting && <Card title='入账结算依据'><View className='ledger-detail'><RuleNote rule={data.posting.rule}/><Text>扣费变动 ¥{data.posting.fee} · 应收变动 ¥{data.posting.expected}</Text><Text className='auth-page__hint'>这是这笔入账时的记录；相关退款在对应日期另记，实际到账另行核销。</Text></View></Card>}
 {row.status === 'SUBMITTED' && canReview && <View className='ledger-section'><Button className='auth-page__action' disabled={operation.busy} loading={operation.busy} onClick={() => void action('post')}>确认入账</Button><Button className='auth-page__link' onClick={() => setShowReturn(!showReturn)}>退回修改</Button>{showReturn && <><Field label='退回原因' value={reason} placeholder='填写需修改的内容' max={500} disabled={operation.busy} onChange={setReason}/><Button className='access-page__card' disabled={operation.busy} onClick={() => void action('return')}>确认退回</Button></>}</View>}
 {row.type === 'SALE' && row.status === 'POSTED' && data.posting && <View className='ledger-section'><Text>累计退款 ¥{data.posting.refunded} · 还可退 ¥{data.posting.refundable}</Text>{scope.store.actions.includes('record') && data.posting.refundable !== '0.00' && <Button className='access-page__card' disabled={operation.busy} onClick={() => void create('SALE_REFUND')}>登记退款</Button>}{data.posting.refundsList.map(r => <Button className='access-page__card' key={r.documentId} onClick={() => businessNavigate('sales-edit', scope.orgId, r.documentId)}>{r.businessDate} · 退款 ¥{r.amount} · 查看</Button>)}</View>}
 {scope.store.actions.includes('record') && (row.data.sales?.mode === 'DETAIL' || data.context.channels.length > 1) && (row.status !== 'SUBMITTED' || !canReview) && <Button className='auth-page__action' disabled={operation.busy} onClick={() => void create('SALE')}>新增营业额</Button>}
 </>}
 {row.data.sourceDocumentId && <Button className='auth-page__link' onClick={() => businessNavigate('sales-edit', scope.orgId, row.data.sourceDocumentId!)}>查看原销售记录</Button>}
 {row.files.map(file => <Button className='access-page__card' disabled={operation.busy} key={file.id} onClick={() => void operation.run(() => openReceipt(scope.orgId, scope.store.id, row.id, file))}>{file.name} · 查看票据</Button>)}
 {!editable && <><Button className='auth-page__link' onClick={() => setShowAudit(!showAudit)}>{showAudit ? '收起修改记录' : '操作记录'}</Button>{showAudit && data.audits.map(a => <Text className='auth-page__hint' key={a.id}>{a.actorName} · {a.action === 'post' ? '确认入账' : a.action === 'submit' ? '提交审核' : a.action === 'return' ? '退回修改' : a.action === 'FILE' ? '添加票据' : '保存内容'} · {new Date(new Date(a.createdAt).getTime() + 28800000).toISOString().slice(0, 16).replace('T', ' ')}</Text>)}</>}
 {!editable && <Button className='access-page__card' onClick={() => businessNavigate('store-home', scope.orgId)}>返回门店</Button>}
 {!editable && <Button className='auth-page__link' onClick={() => businessNavigate('sales', scope.orgId)}>营业额与退款</Button>}
 {editable && more && <View className='sales-more ledger-section'><Button className='access-page__card' disabled={operation.busy} onClick={() => void finish(true)}>保存草稿</Button><Button className='access-page__card' onClick={() => businessNavigate('sales', scope.orgId)}>营业额与退款</Button>{scope.store.actions.includes('configure') && <Button className='access-page__card' onClick={() => businessNavigate('fee-rules', scope.orgId, undefined, { sourceStoreId: scope.store.id })}>管理渠道与扣点</Button>}</View>}
 {channelSetup && editable && !refund && scope.store.actions.includes('configure') && <ChannelSetup key={key + input?.businessDate} scope={scope} date={input?.businessDate ?? ''} channel={setupChannel} onClose={() => setChannelSetup(false)} onSaved={channelSaved} />}
 <SelectionPanel immediate open={Boolean(picker)} title={picker?.kind === 'channel' ? '选择售卖渠道' : picker?.kind === 'item' ? '选择卖了哪些商品' : picker?.kind === 'unit' ? '选择单位' : '选择一项'} options={options} value={picker?.kind === 'channel' ? sales?.channel ?? null : null} onConfirm={choose} onClose={() => setPicker(null)} {...(picker?.kind === 'channel' && scope.store.actions.includes('configure') ? { onCreate: () => { setPicker(null); openChannelSetup(); }, createLabel: '添加售卖渠道' } : {})}/>
 {(!editable || more)&&row&&scope&&<Button className='access-page__card' onClick={()=>businessNavigate('trace',scope.orgId,row.id,{kind:'DOCUMENT',sourceStoreId:scope.store.id})}>查看账目来源</Button>}{(!editable || more) && <DocumentClosingActions scope={scope} doc={row} busy={operation.busy} report={page.report}/>}</View>}</Page>;
}
