import WarmArtwork from '../../components/warm/artwork';
import { TrendingUp, Package, Receipt, Wallet, ChevronDown, Download } from 'lucide-react';
import { useEffect, useState } from 'react';
import LoadingSkeleton from '../../components/loading-skeleton';
import Browser, { useRouter } from '../../platform/browser';
import { Text, View } from '../../platform/elements';
import type { ReportFilter, ReportKind, ReportQuality } from '@store-ledger/contracts';
import { reportFilterSchema, reportMonthSchema, reportMonthRange } from '@store-ledger/contracts';
import { reportsApi } from '../../services/reports';
import { businessNavigate, Button, Card, Consent, Feedback, Page, useStorePage } from '../../features/ledger/shared';
import MonthField from '../../components/fields/month-field';
import { amount, ProfitBreakdown, reportParams, today, monthlyReportFilter } from '../../features/reports/shared';
import '../../features/reports/reports.scss';

function Metric({ label, value }: { label: string; value: string | null }) {
  return <View className='reports-metric'><Text className='reports-label'>{label}</Text><Text className='reports-metric__value'>{value === null ? '未登记' : amount(value)}</Text></View>;
}

function QualityNotice({ quality: q, onReview }: { quality: ReportQuality; onReview: () => void }) {
  const [open, setOpen] = useState(false);
  const issues = [
    { label: '营业额待补', value: `${q.missingSalesDays} 天`, count: q.missingSalesDays },
    { label: '更正待处理', value: `${q.pendingCorrections} 笔`, count: q.pendingCorrections },
    { label: '单据待处理', value: `${q.pendingDocuments} 笔`, count: q.pendingDocuments },
    { label: '用量待核对', value: `${q.missingUsageDays} 天`, count: q.missingUsageDays },
    { label: '暂估待确认', value: `${q.estimateCount} 笔`, count: q.estimateCount },
    { label: '结账要求', value: '未设置', count: q.policyMissing ? 1 : 0 },
  ].filter(issue => issue.count > 0);
  return <View className='reports-notice'>
    <View className='reports-notice__top'><Button className='reports-notice__toggle' expanded={open} onClick={() => setOpen(!open)}>
      <View className='reports-notice__heading'><Text className='reports-section-title'>账目待核对</Text><Text className='reports-toggle-label'>{open ? '收起' : '详情'}{issues.length > 2 ? ` · ${issues.length}项` : ''}</Text></View>
      {issues.length ? issues.slice(0, 2).map(issue => <Text key={issue.label} className='reports-caption'>{issue.label} {issue.value}</Text>) : <Text className='reports-caption'>尚未完成结账核定</Text>}
    </Button><WarmArtwork name='mascotSmall' className='reports-notice__mascot'/><Button className='reports-notice__review' onClick={onReview}>去核对</Button></View>
    {open && <View className='reports-notice__details'>
      {issues.map(issue => <View key={issue.label} className='reports-value-row'><Text>{issue.label}</Text><Text className='reports-number'>{issue.value}</Text></View>)}
      {!issues.length && <Text>账目已登记，结账后才能核定利润。</Text>}
      <Text className='reports-caption'>缺漏天数按各店合计；当前利润尚未核定。</Text>
    </View>}
  </View>;
}

type ReportView = 'overview' | 'products' | 'expenses' | 'stock';
const views: { id: ReportView; label: string; name: string }[] = [
  { id: 'overview', label: '汇总', name: '经营汇总' },
  { id: 'products', label: '商品', name: '商品销量' }, { id: 'expenses', label: '费用', name: '费用分类' },
  { id: 'stock', label: '库存', name: '截止库存' },
];

export default function ReportsPage() {
  const p = useRouter().params, businessToday = today();
  const requestedFilter = monthlyReportFilter(p), month = requestedFilter.start.slice(0,7);
  const filterKey = JSON.stringify(requestedFilter);
  const page = useStorePage(p.orgId, async s => ({ filterKey, report: await reportsApi.get(s.orgId, monthlyReportFilter(p, s.store.id)) }), undefined, { keepContentOnRefresh: true });
  const scope = page.state?.data.scope, loaded = page.state?.data.value, data = loaded?.report;
  const filter: ReportFilter = monthlyReportFilter(p, scope?.store.id);
  const waiting = page.refreshing || loaded?.filterKey !== filterKey;
  const selectedStores = data?.availableStores.filter(store => !filter.storeIds || filter.storeIds.includes(store.id)) ?? [];
  const [versions, setVersions] = useState(false), [custom, setCustom] = useState(false), [calculation, setCalculation] = useState(false), [cash, setCash] = useState(false);
  const selectionKey = filterKey + ':' + (scope?.store.id ?? '');
  const [selection, setSelection] = useState<{ key:string; ids:string[] } | null>(null);
  const ids = selection?.key === selectionKey ? selection.ids : filter.storeIds ?? [];
  const setIds = (value:string[]) => setSelection({key:selectionKey, ids:value});
  const [validation, setValidation] = useState(''), [view, setView] = useState<ReportView>('overview');
  useEffect(() => { setValidation(''); }, [selectionKey]);
  function apply(f: ReportFilter) {
    const parsed = reportFilterSchema.safeParse(f);
    if (!scope || !parsed.success || f.start.slice(0,7) > today().slice(0,7)) { setValidation('请选择本月或以前的月份、至少一家门店'); return; }
    setCustom(false); setValidation('');
    void Browser.redirectTo({ url: '/pages/reports/index?orgId=' + scope.orgId + '&month=' + f.start.slice(0,7) + (f.storeIds ? '&storeIds=' + f.storeIds.join(',') : '') });
  }
  function changeMonth(value: string) {
    if (!reportMonthSchema.safeParse(value).success || value > businessToday.slice(0,7)) { setValidation('请选择本月或以前的月份'); return; }
    apply({ ...reportMonthRange(value), storeIds: ids });
  }
  function entries(kind: ReportKind) { if (scope && data) businessNavigate('report-entries', scope.orgId, undefined, { ...reportParams(data.filter), kind, token: data.token }); }
  function review() { if (scope && data) businessNavigate('closing', scope.orgId, undefined, { sourceStoreId: data.stores.find(s => !s.quality.verified)?.id ?? scope.store.id }); }
  return <Page title='经营概览' loading={page.loading} refreshing={page.refreshing} blockWhileRefreshing={false} error={page.error} reload={page.reload}>{scope && data && <View className='reports-page'>
    <View className='reports-filter'>
      <View className='reports-filter__top'><View className='reports-filter__identity'><Text className='reports-section-title'>{selectedStores.length === 1 ? selectedStores[0]!.name : '所选 ' + selectedStores.length + ' 家店'}</Text><Text className='reports-caption'>数据截至 {filter.end < businessToday ? filter.end : businessToday}</Text></View><Button className='reports-filter__edit' expanded={custom} onClick={() => setCustom(!custom)}>{custom ? '收起筛选' : '筛选门店'}</Button></View>
      <MonthField label='统计月份' value={month} max={businessToday.slice(0,7)} onChange={changeMonth} />
      {custom && <View className='ledger-section reports-filter__fields'>
        <Consent checked={data.availableStores.length > 0 && data.availableStores.every(store => ids.includes(store.id))} onChange={checked => setIds(checked ? data.availableStores.map(store => store.id) : [])}>全部已授权门店</Consent>
        {data.availableStores.map(s => <Consent key={s.id} checked={ids.includes(s.id)} onChange={checked => setIds(checked ? [...new Set([...ids, s.id])] : ids.filter(id => id !== s.id))}>{s.name}</Consent>)}
        <Button className='auth-page__action' onClick={() => apply({ ...filter, storeIds: ids })}>查看门店汇总</Button>
      </View>}
      {validation && <Feedback kind='error' title={validation} />}
    </View>

    <View className='reports-tabs' role='group' aria-label='报表分类'>{views.map(v => <Button key={v.id} accessibleName={v.name} selected={view === v.id} className={'reports-tab' + (view === v.id ? ' reports-tab--selected' : '')} onClick={() => setView(v.id)}>{v.label}</Button>)}</View>
    <View className='reports-content' role='region' aria-label={views.find(item => item.id === view)!.name} aria-busy={waiting}>
    {waiting ? !page.error && <LoadingSkeleton variant='report' label='正在更新报表' /> : <>{view === 'overview' && <><View className='reports-summary warm-hero'>
      <View className='reports-summary__heading'><Text className='reports-label'>经营利润</Text><Text className='reports-status'>{data.quality.verified ? '已核定' : '待核对'}</Text></View>
      <Text className={'reports-profit-value' + (data.metrics.profit === null ? ' reports-profit-value--missing' : '')}>{data.metrics.profit === null ? '暂未算出' : amount(data.metrics.profit)}</Text>
      {!data.quality.verified && <Text className='reports-caption'>{!data.metrics.hasSales ? '营业额未登记，暂按0计' : '仅供参考，尚未核定'}</Text>}
      <span className='warm-hero__dots' aria-hidden='true'/><WarmArtwork name='mascotHero' className='warm-hero__mascot'/><span className='warm-hero__scallop' aria-hidden='true'/>
    </View>
      <View className='reports-metrics'>
        <Metric label='净营业额' value={data.metrics.netSales} /><Metric label='原料成本' value={data.metrics.consumption} />
        <Metric label='费用工资' value={data.metrics.expenses} /><Metric label='合同扣费' value={data.metrics.contractFees} />
      </View>
      <View className='reports-calculation-card'><Button className='reports-disclosure' expanded={calculation} onClick={() => setCalculation(!calculation)}><Text>利润怎么算</Text><Text className='reports-toggle-label'>{calculation ? '收起' : '查看'}</Text></Button>
      {calculation && <ProfitBreakdown m={data.metrics} />}
    </View>

    {!data.quality.verified && <QualityNotice quality={data.quality} onReview={review} />}</>}
    {view !== 'overview' && <View className='reports-panel-heading'><Text className='reports-section-title'>{views.find(item => item.id === view)!.name}</Text><Text className='reports-caption'>{data.quality.verified ? '已核定' : '仅供参考，尚未核定'}</Text></View>}
    {view === 'overview' && <>
      {data.stores.length > 1 && <View className='reports-section'><Text className='reports-section-title'>门店对比</Text>{data.stores.map(s => <Card key={s.id} variant='surface' title={s.name} onClick={() => apply({ ...data.filter, storeIds: [s.id] })}>
        <View className='reports-value-row'><Text className='reports-label'>经营利润</Text><Text className='reports-store-profit'>{s.metrics.profit === null ? '暂未算出' : amount(s.metrics.profit)}</Text></View>
        <View className='reports-value-row reports-caption'><Text>净营业额 {s.metrics.netSales === null ? '未登记' : amount(s.metrics.netSales)}</Text><Text>{s.quality.verified ? '已核定' : '待核对'} · 查看</Text></View>
      </Card>)}</View>}
      <View className='reports-section'><Text className='reports-section-title'>明细</Text><View className='reports-links'>
        <Button className='access-page__card' onClick={() => entries('SALES')}><TrendingUp aria-hidden='true' /><Text>营业额</Text></Button><Button className='access-page__card' onClick={() => entries('COST')}><Package aria-hidden='true' /><Text>原料成本</Text></Button>
        <Button className='access-page__card' onClick={() => entries('EXPENSE')}><Receipt aria-hidden='true' /><Text>费用工资</Text></Button><Button className='access-page__card' onClick={() => entries('CASH')}><Wallet aria-hidden='true' /><Text>收付款</Text></Button>
      </View></View>

    </>}
    {view === 'products' && <View className='reports-section'><Text className='reports-caption'>日汇总营业额不推算商品销量。</Text>{data.products.length === 0 && <Feedback kind='empty' title='还没有记录到具体商品' />}{data.products.map(s => <Card key={s.itemId + s.name + s.unitName} title={s.name}><Text>已记销售 ¥{s.gross} · 数量 {s.quantityComplete ? s.quantity + ' ' + s.unitName : '未完整记录'}</Text></Card>)}<Text className='reports-caption'>未分到商品的营业额 ¥{data.unassignedSales}</Text><Text className='reports-caption'>未分到商品的退款 ¥{data.unassignedRefunds}</Text></View>}
    {view === 'expenses' && <View className='reports-section'><Text className='reports-caption'>暂估和更正已计入，付款不重复计费。</Text>{data.categories.length === 0 && <Feedback kind='empty' title='这段日期还没有费用记录' />}{data.categories.map(c => <Card key={c.name} title={c.name}><Text className='reports-store-profit'>¥{c.amount}</Text></Card>)}<Button className='access-page__card' onClick={() => entries('EXPENSE')}>查看费用来源与票据</Button></View>}
    {view === 'stock' && <View className='reports-section'><Text className='reports-caption'>截至 {data.asOf ?? (data.filter.end < businessToday ? data.filter.end : businessToday)} 的账面库存，非实际盘点。</Text>{data.stocks.length === 0 && <Feedback kind='empty' title='还没有库存记录' />}{data.stocks.map(s => <Card key={s.storeId + s.itemId} title={s.name}><View className='ledger-detail'><Text className='reports-caption'>{s.storeName}</Text><Text>{s.quantity} {s.unitName} · 价值 ¥{s.value}</Text></View></Card>)}</View>}

    {view === 'overview' && <View className='reports-more'>
    {view === 'overview' && <>      <View><Button className='reports-disclosure' expanded={cash} onClick={() => setCash(!cash)}><Text>资金概况</Text><ChevronDown className={'reports-fold-icon' + (cash ? ' reports-fold-icon--open' : '')} aria-hidden='true' /></Button>{cash && <View className='reports-section reports-expanded'>
        <View className='reports-value-row'><Text>预计应结</Text><Text className='reports-number'>{amount(data.metrics.expectedSettlement)}</Text></View>
        <View className='reports-value-row'><Text>实际收款</Text><Text className='reports-number'>{data.metrics.cashRestricted ? '无查看权限' : amount(data.metrics.cashIn)}</Text></View>
        <View className='reports-value-row'><Text>实际付款</Text><Text className='reports-number'>{data.metrics.cashRestricted ? '无查看权限' : amount(data.metrics.cashOut)}</Text></View>
        <Text className='reports-caption'>应结不等于到账；收付款不重复计入利润。</Text>
      </View>}</View></>}
    <View><Button className='reports-disclosure' expanded={versions} onClick={() => setVersions(!versions)}><Text>结账记录</Text><ChevronDown className={'reports-fold-icon' + (versions ? ' reports-fold-icon--open' : '')} aria-hidden='true' /></Button>{versions && <View className='reports-section reports-expanded'>
      {data.stores.map(s => <View key={s.id} className='reports-section'><Text className='reports-section-title'>{s.name}</Text>{s.versions.length === 0 && <Text className='reports-caption'>所选日期还没有结账版本</Text>}{s.versions.map(v => <Button key={v.grain + v.key} className='access-page__card' onClick={() => businessNavigate('closing', scope.orgId, undefined, { sourceStoreId: s.id, grain: v.grain, key: v.key })}>{v.key} · {v.grain === 'MONTH' ? '月结' : '日结'} · 版本{v.version} · {v.current && v.recordId ? '当前有效' : '尚无有效核定'}</Button>)}</View>)}
      <Text className='reports-caption'>费用工资按确认月份完整计入；该月月结后才算已核定。期初和余额更正不计经营收付，采购和付款不重复计成本。</Text>
      <Text className='reports-caption'>个人工资和跨店来源按权限查看；筛选不会切换录入门店。数据变化后请刷新。</Text>
    </View>}</View>
    </View>}
    {data.canExport && <Button className='access-page__card reports-export' onClick={() => businessNavigate('exports', scope.orgId, undefined, { ...reportParams(data.filter), token: data.token })}><Download aria-hidden='true' /><Text>导出账目</Text></Button>}</>}
    </View>
  </View>}</Page>;
}
