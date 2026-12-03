import WarmIcon from '../../components/warm/icon';
import WarmArtwork from '../../components/warm/artwork';
import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { ArrowDownLeft, ArrowUpRight, ChevronRight, Receipt } from 'lucide-react';
import type { DocumentRecord, ReportResult, StoreAccess } from '@store-ledger/contracts';
import { documentApi } from '../../services/documents';
import { reportMonthRange } from '@store-ledger/contracts';
import { reportsApi } from '../../services/reports';
import { errorMessage } from '../../services/api';
import LoadingSkeleton from '../../components/loading-skeleton';
import { navigate } from '../../features/stores/shared';
import { businessNavigate, recordLabel } from '../../features/ledger/shared';

export default function Overview({ scope, children, summaryOnly = false }: { scope: StoreAccess; children?: ReactNode; summaryOnly?: boolean }) {
  const [data, setData] = useState<{ report: ReportResult; recent: DocumentRecord[] } | null>(null);
  const [error, setError] = useState(''), [revision, setRevision] = useState(0);
  const [loading, setLoading] = useState(true);
  const end = new Date(Date.now() + 28800000).toISOString().slice(0, 10);
  useEffect(() => {
    let active = true; setError(''); setLoading(true);
    Promise.all([
      reportsApi.get(scope.orgId, { ...reportMonthRange(end.slice(0,7)), storeIds: [scope.store.id] }),
      documentApi.list(scope.orgId, scope.store.id, { status: 'POSTED' }),
    ]).then(([report, recent]) => { if (active) setData({ report, recent: recent.items.slice(0, 5) }); })
      .catch(failure => { if (active) { setData(null); setError(errorMessage(failure)); } })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [scope, end, revision]);
  return <>
    <section className='workspace-summary warm-hero' aria-label='本月经营概览'>
      <div className='workspace-summary__heading'><h2><button aria-label='查看报表' onClick={() => navigate('reports', scope.orgId)}>{summaryOnly?'经营利润':'本月概览'}</button></h2>{data&&<span className='warm-badge'>{data.report.quality.verified?'已核定':'待核对'}</span>}</div>
      {error ? <div className='workspace-summary__error' role='status'><span>{error}</span><button onClick={() => setRevision(value => value + 1)}>重试</button></div> : !data ? <LoadingSkeleton variant='summary' label='正在加载经营概览'/> : <>
        <strong className='workspace-summary__amount'>{data.report.metrics.profit===null?'未记账':'¥'+data.report.metrics.profit}</strong>
        <p className='workspace-summary__detail'>{summaryOnly?(!data.report.metrics.hasSales?'营业额未登记，暂按0计':data.report.quality.verified?'本月 · 已核定':'本月 · 仅供参考'):<>净营业额 {data.report.metrics.netSales===null?'未登记':'¥'+data.report.metrics.netSales}{!data.report.metrics.hasSales?'（暂按0计）':''} · 费用工资 ¥{data.report.metrics.expenses} · 经营利润 {data.report.metrics.profit===null?'未登记':'¥'+data.report.metrics.profit}</>}</p>
      </>}
      <span className='warm-hero__dots' aria-hidden='true'/><WarmArtwork name='mascotHero' className='warm-hero__mascot'/><span className='warm-hero__scallop' aria-hidden='true'/>
    </section>
    {!summaryOnly&&children}
    {!summaryOnly&&<section className='workspace-recent'>
      <div className='web-list-header'><h2>已入账记录</h2><button onClick={() => navigate('documents', scope.orgId)}>全部记录<ChevronRight size={14} aria-hidden='true' /></button></div>
      <div className='warm-list'>{data?.recent.map(row => <button className='web-list-row' key={row.id} onClick={() => businessNavigate(['EXPENSE', 'PAYROLL'].includes(row.type) ? 'expense-edit' : ['SALE', 'SALE_REFUND'].includes(row.type) ? 'sales-edit' : 'document-edit', scope.orgId, row.id)}>
        <span className='web-list-row__icon'><WarmIcon name={row.type==='CONSUMPTION'?'swap':row.type==='SALE'?'cart':'doc'}/></span>
        <span className='web-list-row__body'><span className='web-list-row__name'>{row.data.expense?.snapshot.categoryName || row.data.supplierName || recordLabel(row.type)}</span><span className='web-list-row__meta'>{recordLabel(row.type)} · {row.businessDate}</span></span>
        <span className='web-list-row__value'>¥{row.total}</span><ChevronRight className='ui-card__chevron' aria-hidden='true' />
      </button>)}</div>
      {data && !data.recent.length && <div className='workspace-empty'><Receipt aria-hidden='true' /><span>暂无入账记录</span></div>}
      {!data && !error && <LoadingSkeleton variant='list' label='正在加载入账记录' />}
      {error && <span className='auth-page__hint'>记录可在“全部记录”中查看</span>}
    </section>}
  </>;
}
