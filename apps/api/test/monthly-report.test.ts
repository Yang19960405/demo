import test from 'node:test';
import assert from 'node:assert/strict';
import { reportFilterSchema, reportMonthRange } from '@store-ledger/contracts';
import type { ReportMetrics, ReportResult } from '@store-ledger/contracts';
import { sheets } from '../src/modules/exports/format.js';

const metrics: ReportMetrics = { gross:'10000.00',refunds:'0.00',netSales:'10000.00',consumption:'0.00',inventoryVariance:'0.00',contractFees:'0.00',expenses:'3410.00',wages:'3100.00',settlementAdjustments:'0.00',grossProfit:'10000.00',profit:'6590.00',expectedSettlement:'10000.00',cashIn:'0.00',cashOut:'0.00',cashRestricted:false,stockValue:'0.00',hasStock:false,hasSales:true,hasConsumption:false,hasExpenses:true };
function report():ReportResult { return {
  filter:reportMonthRange('2026-12'),generatedAt:'2026-12-03T04:00:00Z',asOf:'2026-12-03',token:'a'.repeat(64),metrics,
  quality:{missingSalesDays:0,missingUsageDays:0,pendingDocuments:0,pendingCorrections:0,estimateCount:0,closedDays:0,expectedDays:3,verified:false,policyMissing:false,messages:[]},
  stores:[],availableStores:[],products:[],unassignedSales:'10000.00',unassignedRefunds:'0.00',categories:[{name:'员工工资',amount:'3100.00'},{name:'日常费用',amount:'310.00'}],stocks:[],canExport:true,basis:'ACCRUAL_MONTHLY_V2',
}; }
test('calendar months include leap-day and year boundaries and reject cross-month reporting',()=>{
  assert.deepEqual(reportMonthRange('2024-02'),{start:'2024-02-01',end:'2024-02-29'});
  assert.deepEqual(reportMonthRange('2025-02'),{start:'2025-02-01',end:'2025-02-28'});
  assert.equal(reportMonthRange('2026-12').end,'2026-12-31');
  assert.equal(reportFilterSchema.safeParse({start:'2026-11-30',end:'2026-12-03'}).success,false);
});
test('new export reports full monthly salary and costs with no daily sheet',()=>{
  const result=sheets({report:report(),entries:[],redacted:false});
  assert.equal(result.some(s=>s.name==='每天的账'),false);
  const monthly=result.find(s=>s.name==='月度汇总')!;
  assert.ok(monthly.rows[1]!.includes('3410.00'));assert.ok(monthly.rows[1]!.includes('3100.00'));assert.ok(monthly.rows[1]!.includes('6590.00'));
  assert.ok(monthly.rows[1]!.includes('2026-12-03'));
});
test('frozen V1 export retries keep captured daily amounts rather than reinterpreting as monthly facts',()=>{
  const legacy=report();delete legacy.asOf;legacy.basis='ACCRUAL_DAILY_V1';legacy.filter={start:'2026-12-03',end:'2026-12-03'};
  legacy.metrics={...metrics,expenses:'10.00',wages:'5.00',profit:'9990.00'};
  legacy.daily=[{date:'2026-12-03',metrics:legacy.metrics}];legacy.categories=[{name:'员工工资',amount:'5.00'},{name:'日常费用',amount:'5.00'}];
  const result=sheets({report:legacy,entries:[],redacted:false});
  assert.equal(result.some(s=>s.name==='月度汇总'),false);
  const daily=result.find(s=>s.name==='每天的账')!;
  assert.equal(daily.rows[1]![5],'10.00');assert.equal(daily.rows[1]![6],'5.00');assert.equal(daily.rows[1]![8],'9990.00');
});
test('frozen monthly exports keep their captured missing values after the live zero-reference rule changes',()=>{
  const frozen=report();frozen.metrics={...metrics,gross:null,netSales:null,grossProfit:null,profit:null,expectedSettlement:null,hasSales:false};
  const monthly=sheets({report:frozen,entries:[],redacted:false}).find(s=>s.name==='月度汇总')!;
  assert.equal(monthly.rows[1]![2],'尚未记录或需授权');assert.equal(monthly.rows[1]![9],'尚未记录或需授权');
  assert.equal(frozen.metrics.netSales,null);assert.equal(frozen.metrics.profit,null);
});
