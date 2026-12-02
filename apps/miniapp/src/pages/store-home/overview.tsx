import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { ArrowDownLeft, ArrowUpRight, ChevronRight, Receipt } from 'lucide-react';
import type { DocumentRecord, ReportResult, StoreAccess } from '@store-ledger/contracts';
import { documentApi } from '../../services/documents';
import { reportsApi } from '../../services/reports';
import { errorMessage } from '../../services/api';
import LoadingSkeleton from '../../components/loading-skeleton';
import { navigate } from '../../features/stores/shared';
import { businessNavigate, recordLabel } from '../../features/ledger/shared';

export default function Overview({ scope, children }: { scope: StoreAccess; children?: ReactNode }) {
  const [data, setData] = useState<{ report: ReportResult; recent: DocumentRecord[] } | null>(null);
  const [error, setError] = useState(''), [revision, setRevision] = useState(0);
  const [loading, setLoading] = useState(true);
  const end = new Date(Date.now() + 28800000).toISOString().slice(0, 10);
  useEffect(() => {
    let active = true; setError(''); setLoading(true);
    Promise.all([
      reportsApi.get(scope.orgId, { start: end.slice(0, 7) + '-01', end, storeIds: [scope.store.id] }),
      documentApi.list(scope.orgId, scope.store.id, { status: 'POSTED' }),
    ]).then(([report, recent]) => { if (active) setData({ report, recent: recent.items.slice(0, 5) }); })
      .catch(failure => { if (active) { setData(null); setError(errorMessage(failure)); } })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [scope, end, revision]);
  return <>
    <section className='workspace-summary' aria-label='本月经营概览'>
      <div className='web-list-header'><h2>本月概览</h2><button onClick={() => navigate('reports', scope.orgId)}>查看报表<ChevronRight size={14} aria-hidden='true' /></button></div>
      {error ? <div className='workspace-summary__error' role='status'><span>{error}</span><button onClick={() => setRevision(value => value + 1)}>重试</button></div> : !data ? <LoadingSkeleton variant='summary' label='正在加载经营概览' /> : <>
        <div className='workspace-summary__values'>{(['netSales','expenses','profit'] as const).map((key,index)=><div key={key}><span>{['净营业额','费用工资','经营利润'][index]}</span><strong>{!data?'—':data.report.metrics[key]===null?'未登记':'¥'+data.report.metrics[key]}</strong></div>)}</div>
        <div className='workspace-summary__footer'><span className={'web-badge' + (!data.report.quality.verified ? ' web-badge--warning' : '')}>{data.report.quality.verified ? '已核定' : '待核对'}</span><span>{loading ? '更新中 · ' : ''}{end.slice(0,7).replace('-',' 年 ')} 月</span></div>
      </>}
    </section>
    {children}
    <section className='workspace-recent'>
      <div className='web-list-header'><h2>已入账记录</h2><button onClick={() => navigate('documents', scope.orgId)}>全部记录<ChevronRight size={14} aria-hidden='true' /></button></div>
      {data?.recent.map(row => <button className='web-list-row' key={row.id} onClick={() => businessNavigate(['EXPENSE', 'PAYROLL'].includes(row.type) ? 'expense-edit' : ['SALE', 'SALE_REFUND'].includes(row.type) ? 'sales-edit' : 'document-edit', scope.orgId, row.id)}>
        <span className='web-list-row__icon'>{row.type === 'SALE' ? <ArrowDownLeft aria-hidden='true' /> : <ArrowUpRight aria-hidden='true' />}</span>
        <span className='web-list-row__body'><span className='web-list-row__name'>{row.data.expense?.snapshot.categoryName || row.data.supplierName || recordLabel(row.type)}</span><span className='web-list-row__meta'>{recordLabel(row.type)} · {row.businessDate}</span></span>
        <span className='web-list-row__value'>¥{row.total}</span><ChevronRight className='ui-card__chevron' aria-hidden='true' />
      </button>)}
      {data && !data.recent.length && <div className='workspace-empty'><Receipt aria-hidden='true' /><span>暂无入账记录</span></div>}
      {!data && !error && <LoadingSkeleton variant='list' label='正在加载入账记录' />}
      {error && <span className='auth-page__hint'>记录可在“全部记录”中查看</span>}
    </section>
  </>;
}
