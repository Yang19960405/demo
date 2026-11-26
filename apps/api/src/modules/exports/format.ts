import ExcelJS from 'exceljs';
import type { ReportResult,ReportEntry } from '@store-ledger/contracts';
export interface ExportSnapshot{report:ReportResult;entries:ReportEntry[];redacted:boolean}
export type ExportSheet={name:string;rows:string[][]};
export function csvCell(value:string){const safe=/^[\s\x00-\x1f\x7f\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF]*[=+\-@]/.test(value)?"'"+value:value;return '"'+safe.replace(/"/g,'""')+'"';}
const v=(x:string|null)=>x===null?'尚未记录或需授权':x;
export function sheets(s:ExportSnapshot):ExportSheet[]{const r=s.report,m=r.metrics;return[
 {name:'口径与汇总',rows:[['项目','内容'],['开始日期',r.filter.start],['结束日期',r.filter.end],['门店',r.stores.map(s=>s.name).join('、')],['生成依据时间',r.generatedAt],['完整度',r.quality.verified?'已核定':'已登记参考数，尚未全部核定'],['注意事项',r.quality.messages.join('；')],['权限投影',s.redacted?'含仅汇总内容，部分原来源/个人或资金明细未授权':'依创建时授权导出，下载时再次校验'],['金额', '十进制精确文本，未写入Excel公式；采购与付款不重复成本'],['净营业额',v(m.netSales)],['营业额',v(m.gross)],['退款',m.refunds],['原料领用',m.consumption],['退货成本差额',m.inventoryVariance],['毛利',v(m.grossProfit)],['合同扣费',m.contractFees],['费用工资',m.expenses],['其中工资',m.wages],['结算费用调整',m.settlementAdjustments],['经营利润',v(m.profit)],['本期预计应结（不是已到账）',v(m.expectedSettlement)],['实际收款',v(m.cashIn)],['实际付款',v(m.cashOut)],['截止库存价值',m.hasStock?m.stockValue:'尚未记录'],['月费用','按确认月分到每天，向下取分，月末接尾差；不叠加日结的当天入账费用'],['原料/商品','商品未填数量不推算；未分商品退款不按比例虚分；无配方不自动扣原料'],['快照','此文件保留生成时的账目与版本，后来的新账不会改写这个文件。']]},
 {name:'门店对比',rows:[['门店','净营业额','领用成本','退货差额','合同扣费','费用工资','经营利润','本期预计应结','实际收款','实际付款','截止库存','状态'],...r.stores.map(s=>[s.name,v(s.metrics.netSales),s.metrics.consumption,s.metrics.inventoryVariance,s.metrics.contractFees,s.metrics.expenses,v(s.metrics.profit),v(s.metrics.expectedSettlement),v(s.metrics.cashIn),v(s.metrics.cashOut),s.metrics.hasStock?s.metrics.stockValue:'尚未记录',s.quality.verified?'已核定':'尚未全部核定'])]},
 {name:'每天的账',rows:[['日期','净营业额','领用成本','退货差额','合同扣费','分摊费用','工资分摊','结算调整','经营利润','实际收款','实际付款','截止库存（不可每日相加）'],...r.daily.map(d=>[d.date,v(d.metrics.netSales),d.metrics.consumption,d.metrics.inventoryVariance,d.metrics.contractFees,d.metrics.expenses,d.metrics.wages,d.metrics.settlementAdjustments,v(d.metrics.profit),v(d.metrics.cashIn),v(d.metrics.cashOut),d.metrics.hasStock?d.metrics.stockValue:'尚未记录'])]},
 {name:'商品销售',rows:[['商品','单位','已记毛额','数量','数量是否完整'],...r.products.map(p=>[p.name,p.unitName,p.gross,p.quantity??'未完整记录',p.quantityComplete?'是':'否']),['未分到商品的营业额','',r.unassignedSales,'',''],['未分到商品的退款','',r.unassignedRefunds,'','']]},
 {name:'费用分类',rows:[['分类','本期分摊费用'],...r.categories.map(c=>[c.name,c.amount])]},
 {name:'截止库存',rows:[['门店','原料','单位','数量','价值','截止日期'],...r.stocks.map(s=>[s.storeName,s.name,s.unitName,s.quantity,s.value,r.filter.end])]},
 {name:'来源明细',rows:[['种类','门店','日期或确认月起点','项目','本期金额','说明','原记录','原记录门店','更正依据','结算依据','是否仅汇总','是否月分摊'],...s.entries.map(e=>[e.kind,e.storeName,e.date,e.title,e.amount,e.note,e.documentId??'',e.sourceStoreId??'',e.correctionId??'',e.settlementId??'',e.restricted?'是':'否',e.derived?'是':'否'])]},
 {name:'结账版本',rows:[['门店','范围','日期或月份','版本','当前有效','核定记录'],...r.stores.flatMap(s=>s.versions.map(v=>[s.name,v.grain,v.key,String(v.version),v.current&&v.recordId?'是':'否',v.recordId??'']))]}
 ];}
export async function render(snapshot:ExportSnapshot,format:'XLSX'|'CSV'){const data=sheets(snapshot);if(format==='CSV'){const rows=data.flatMap(s=>[['表：'+s.name],...s.rows,[]]);return Buffer.from('\uFEFF'+rows.map(r=>r.map(csvCell).join(',')).join('\r\n')+'\r\n','utf8');}
 const book=new ExcelJS.Workbook();book.creator='店铺账本';book.created=new Date(snapshot.report.generatedAt);book.modified=book.created;
 for(const s of data){const sheet=book.addWorksheet(s.name);sheet.addRows(s.rows);sheet.views=[{state:'frozen',ySplit:1}];sheet.getRow(1).font={bold:true};sheet.columns.forEach(c=>{c.width=24;});sheet.eachRow(row=>row.eachCell(cell=>{cell.numFmt='@';cell.alignment={vertical:'top',wrapText:true};}));}
 return Buffer.from(await book.xlsx.writeBuffer());
}
