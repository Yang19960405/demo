import { Inject, Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { DocumentCreate, DocumentData, DocumentPreview, DocumentSave, SaleQuote, SaleRuleSnapshot, SaleSaved, SalesContext, SalesPostingRecord } from '@store-ledger/contracts';
import type { Document, SalesFeeGroup, SalesSource } from '../../generated/prisma/client.js';
import { AccessService } from '../access/service.js';
import type { AuthorizedStore } from '../access/service.js';
import { SettlementsService } from '../settlements/service.js';
import { docData, json } from '../documents/service.js';
import type { Tx } from '../documents/service.js';
import { isSales } from '../documents/posting.js';
import { AuthError } from '../auth/error.js';
import { dec, decimalInput, moneyInput, moneyResult, shanghaiToday } from '../../common/decimal.js';
const invalid = (message: string) => new AuthError('INPUT_VALIDATION_FAILED', 422, message);
const sourceConflict = (message: string) => new AuthError('SALES_SOURCE_CONFLICT', 409, message);
const day = (date: Date) => date.toISOString().slice(0, 10);
@Injectable()
export class SalesService {
    constructor(
    @Inject(AccessService)
    private readonly access: AccessService, 
    @Inject(SettlementsService)
    private readonly settlements: SettlementsService) { }
    async original(tx: Tx, scope: AuthorizedStore, id: string | null) { const row = id ? await tx.document.findFirst({ where: { ...scope.filter, id, type: 'SALE', status: 'POSTED',reversalOfId:null,reversedBy:null } }) : null; if (!row)
        throw invalid('请选择本店已经记好的原销售记录'); return row; }
    async create(tx: Tx, scope: AuthorizedStore, input: DocumentCreate): Promise<Partial<DocumentData>> {
        if (!isSales(input.type)) {
            if (input.sourceDocumentId)
                throw invalid('这类记录不能指定原销售');
            return {};
        }
        if (input.type === 'SALE_REFUND') {
            const original = await this.original(tx, scope, input.sourceDocumentId ?? null), data = docData(original).sales!;
            return { sourceDocumentId: original.id, sales: { mode: data.mode, channel: data.channel, amount: '', lines: [] } };
        }
        if (input.sourceDocumentId)
            throw invalid('销售不能填写退款原单');
        const date = new Date(input.businessDate ?? shanghaiToday());
        const fees = await tx.feeRule.findMany({ where: { ...scope.filter, startsOn: { lte: date }, OR: [{ endsBefore: null }, { endsBefore: { gt: date } }] } });
        const channels = [...new Set(fees.map(f => f.channel))];
        const channel = channels.length === 1 ? channels[0]! : '';
        const source = channel ? await tx.salesSource.findUnique({ where: { storeId_businessDate_channel: { storeId: scope.store.id, businessDate: date, channel } } }) : null;
        return { sales: { mode: source?.mode === 'DETAIL' ? 'DETAIL' : 'SUMMARY', channel, amount: '', lines: [] } };
    }
    async prepare(tx: Tx, scope: AuthorizedStore, row: Document, input: DocumentSave): Promise<DocumentData> {
        if(input.expense)throw invalid('销售不能混填费用');
        if (!input.sales)
            throw invalid('请填写销售内容');
        if (input.lines.length || input.supplierId || input.accountId || input.paidAmount)
            throw invalid('销售不能同时填写采购或实际收付款');
        const old = docData(row), sales = input.sales;
        for (const key of Object.keys(input.customValues))
            if (!old.fields.some(f => f.id === key))
                throw invalid('补充字段不属于这张记录');
        let saved: SaleSaved;
        if (row.type === 'SALE_REFUND') {
            if (input.sourceDocumentId !== old.sourceDocumentId)
                throw invalid('退款原销售不能直接更换');
            const original = await this.original(tx, scope, old.sourceDocumentId), source = docData(original).sales!;
            if (sales.channel !== source.channel || sales.mode !== source.mode || sales.lines.length)
                throw invalid('退款沿用原销售的渠道和方式，只填写实际退款金额');
            saved = { ...sales, lines: [] };
        }
        else {
            if (input.sourceDocumentId)
                throw invalid('销售不能指定退款原单');
            if (sales.mode === 'SUMMARY' && sales.lines.length || sales.mode === 'DETAIL' && sales.amount)
                throw invalid('总额与商品明细只能记一种，避免重复营业额');
            if (new Set(sales.lines.map(l => l.id)).size !== sales.lines.length)
                throw invalid('商品行重复，请重新选择');
            const lines: SaleSaved['lines'] = [];
            for (const line of sales.lines) {
                const previous = old.sales?.lines.find(l => l.id === line.id && l.itemId === line.itemId && l.unitId === line.unitId);
                let snapshot = previous?.snapshot;
                if (!snapshot) {
                    const item = await tx.catalogItem.findFirst({ where: { orgId: scope.orgId, id: line.itemId, kind: 'PRODUCT', status: 'ACTIVE' }, include: { units: { where: { unitId: line.unitId }, include: { unit: true } } } });
                    const unit = item?.units[0];
                    if (!item || !unit || unit.unit.status !== 'ACTIVE')
                        throw invalid('请选择启用的售卖商品和已配置单位');
                    snapshot = { name: item.name, version: item.version, unitName: unit.unit.name, factor: unit.factor.toString() };
                }
                let amount = line.amount;
                if (line.quantity)
                    decimalInput(line.quantity, 20, 6, true);
                if (line.unitPrice) {
                    if (!line.quantity)
                        throw invalid('填写单价时请同时填写数量');
                    const calculated = moneyResult(decimalInput(line.quantity, 20, 6, true).mul(decimalInput(line.unitPrice, 24, 8)));
                    if (amount && moneyInput(amount).toFixed(2) !== calculated)
                        throw invalid('商品金额与数量、单价不一致，请只用一种计价方式');
                    amount = calculated;
                }
                if (amount)
                    amount = moneyInput(amount).toFixed(2);
                lines.push({ ...line, amount, snapshot });
            }
            saved = { ...sales, lines };
        }
        return { supplierId: null, supplierName: '', sourceDocumentId: input.sourceDocumentId, accountId: null, paidAmount: '', note: input.note, lines: [], customValues: input.customValues, fields: old.fields, sales: saved };
    }
    validate(row: Document) {
        const data = docData(row), sales = data.sales;
        if (!sales?.channel)
            throw invalid('请选择售卖渠道');
        if (row.type === 'SALE_REFUND') {
            if (!data.note.trim())
                throw invalid('请说明这次为什么退款');
            if (!sales.amount || !moneyInput(sales.amount).gt(0))
                throw invalid('退款金额要大于0');
            return moneyInput(sales.amount).toFixed(2);
        }
        if (sales.mode === 'SUMMARY') {
            if (sales.amount === '')
                throw invalid('请填写今天卖了多少钱，没有销售可填0');
            return moneyInput(sales.amount).toFixed(2);
        }
        if (!sales.lines.length)
            throw invalid('请选择卖了哪些商品');
        let total = dec('0');
        for (const line of sales.lines) {
            if (line.amount === '')
                throw invalid('请填写每种商品卖了多少钱，或填写数量和单价');
            total = total.add(moneyInput(line.amount));
        }
        return moneyResult(total);
    }
    private async rule(tx: Tx, scope: AuthorizedStore, date: Date, channel: string): Promise<SaleRuleSnapshot | null> { const rules = await tx.feeRule.findMany({ where: { ...scope.filter, channel, startsOn: { lte: date }, OR: [{ endsBefore: null }, { endsBefore: { gt: date } }] } }); if (rules.length !== 1)
        return null; const r = rules[0]!; return { id: r.id, version: r.version, channel: r.channel, base: r.base, rate: r.rate.toFixed(8), percentage: dec(r.rate).mul(100).toString(), period: r.period, startsOn: day(r.startsOn), endsBefore: r.endsBefore ? day(r.endsBefore) : null }; }
    private async basis(tx: Tx, scope: AuthorizedStore, row: Document) {
        const data = docData(row), sales = data.sales!;
        let source: SalesSource | null, group: SalesFeeGroup | null;
        if (row.type === 'SALE_REFUND') {
            const original = await this.original(tx, scope, data.sourceDocumentId);
            if (!row.businessDate || row.businessDate < original.businessDate!)
                throw invalid('退款日期不能早于原销售日期');
            const posted = await tx.salesPosting.findUniqueOrThrow({ where: { documentId: original.id } });
            source = await tx.salesSource.findUniqueOrThrow({ where: { id: posted.sourceId } });
            group = await tx.salesFeeGroup.findUniqueOrThrow({ where: { id: source.groupId } });
            const refunded = await tx.salesPosting.aggregate({ where: { ...scope.filter, sourceDocumentId: original.id }, _sum: { refunds: true } });
            if (moneyInput(sales.amount).gt(dec(original.total).sub(refunded._sum.refunds ?? '0')))
                throw new AuthError('REFUND_LIMIT_EXCEEDED', 409, '退款超过这笔销售还可以退的金额，请重新核对');
            return { source, group, rule: group.snapshot as unknown as SaleRuleSnapshot };
        }
        source = await tx.salesSource.findUnique({ where: { storeId_businessDate_channel: { storeId: scope.store.id, businessDate: row.businessDate!, channel: sales.channel } } });
        if (source && (source.mode !== sales.mode || sales.mode === 'SUMMARY'&&await tx.salesPosting.count({where:{sourceId:source.id,document:{reversalOfId:null,reversedBy:null}}})))
            throw sourceConflict(source.mode === 'SUMMARY' ? '这天这个渠道已记总额，请查看原记录，不能再加一笔' : '这天这个渠道已按商品记账，请继续按商品记录');
        group = source ? await tx.salesFeeGroup.findUniqueOrThrow({ where: { id: source.groupId } }) : null;
        let rule = group ? group.snapshot as unknown as SaleRuleSnapshot : await this.rule(tx, scope, row.businessDate!, sales.channel);
        if (!group && rule) {
            const periodKey = rule.period === 'MONTHLY' ? day(row.businessDate!).slice(0, 7) : day(row.businessDate!);
            group = await tx.salesFeeGroup.findUnique({ where: { storeId_channel_ruleId_periodKey: { storeId: scope.store.id, channel: sales.channel, ruleId: rule.id, periodKey } } });
            if (group)
                rule = group.snapshot as unknown as SaleRuleSnapshot;
        }
        return { source, group, rule };
    }
    private calculate(group: SalesFeeGroup | null, rule: SaleRuleSnapshot, amount: string, refund: boolean) { const gross = dec(group?.gross ?? '0').add(refund ? '0' : amount), refunds = dec(group?.refunds ?? '0').add(refund ? amount : '0'); const charge = moneyResult((rule.base === 'NET_SALES' ? gross.sub(refunds) : gross).mul(rule.rate)); const fee = moneyResult(dec(charge).sub(group?.charge ?? '0')); return { gross: moneyResult(gross), refunds: moneyResult(refunds), charge, fee, expected: moneyResult(dec(refund ? amount : '0').negated().add(refund ? '0' : amount).sub(fee)) }; }
    async preview(tx: Tx, scope: AuthorizedStore, row: Document): Promise<DocumentPreview> {
        if (!row.businessDate || day(row.businessDate) > shanghaiToday() || day(row.businessDate) < '2000-01-01')
            return { total: null, lines: [] };
        let amount: string;
        try {
            amount = this.validate(row);
        }
        catch {
            return { total: null, lines: [] };
        }
        const sales = docData(row).sales!, refund = row.type === 'SALE_REFUND', basis = await this.basis(tx, scope, row);
        const values = basis.rule ? this.calculate(basis.group, basis.rule, amount, refund) : null;
        const quote: SaleQuote = { gross: refund ? '0.00' : amount, refunds: refund ? amount : '0.00', net: moneyResult(refund ? dec(amount).negated() : dec(amount)), fee: values?.fee ?? null, expected: values?.expected ?? null, rule: basis.rule, message: basis.rule ? '' : '这个日期和渠道还没设置扣费，请负责人设置；没有扣费也要明确设为0。', lines: sales.lines.map(l => ({ id: l.id, amount: l.amount })) };
        return { total: amount, lines: quote.lines, sales: quote };
    }
    async post(tx: Tx, scope: AuthorizedStore, row: Document) {
        const amount = this.validate(row), refund = row.type === 'SALE_REFUND';
        let { source, group, rule } = await this.basis(tx, scope, row);
        if (!rule)
            throw new AuthError('FEE_RULE_MISSING', 409, '这个日期和渠道还没设置扣费，请负责人设置；没有扣费也要设为0');
        const sales = docData(row).sales!;
        if (!group) {
            group = await tx.salesFeeGroup.create({ data: { id: randomUUID(), ...scope.filter, channel: sales.channel, ruleId: rule.id, periodKey: rule.period === 'MONTHLY' ? day(row.businessDate!).slice(0, 7) : day(row.businessDate!), snapshot: json(rule) } });
        }
        if (!source)
            source = await tx.salesSource.create({ data: { id: randomUUID(), ...scope.filter, businessDate: row.businessDate!, channel: sales.channel, mode: sales.mode, groupId: group.id } });
        const values = this.calculate(group, rule, amount, refund);
        await tx.salesFeeGroup.update({ where: { id: group.id }, data: { gross: values.gross, refunds: values.refunds, charge: values.charge } });
        const receipt = await this.settlements.recordSales(tx, scope, group.id, day(row.businessDate!).slice(0, 7), refund ? '0.00' : amount, refund ? amount : '0.00', values.fee, values.expected);
        await tx.salesPosting.create({ data: { ...scope.filter, documentId: row.id, sourceId: source.id, sourceDocumentId: refund ? docData(row).sourceDocumentId : null, receivableId: receipt.id, businessDate: row.businessDate!, gross: refund ? '0.00' : amount, refunds: refund ? amount : '0.00', fee: values.fee, expected: values.expected, snapshot: json(rule) } });
        return amount;
    }
    context(token: string, org: string, store: string, date: string): Promise<SalesContext> { return this.access.withStoreAccess(token, org, store, 'view', async (tx, scope) => { const businessDate = new Date(date); const [fees, sources, totals] = await Promise.all([tx.feeRule.findMany({ where: { ...scope.filter, startsOn: { lte: businessDate }, OR: [{ endsBefore: null }, { endsBefore: { gt: businessDate } }] }, select: { channel: true } }), tx.salesSource.findMany({ where: { ...scope.filter, businessDate }, select: { channel: true, mode: true, postings: { where: { sourceDocumentId: null,document:{reversalOfId:null,reversedBy:null} }, select: { documentId: true }, take: 1 } } }), tx.salesPosting.aggregate({ where: { ...scope.filter, businessDate }, _sum: { gross: true, refunds: true, fee: true, expected: true }, _count: true })]); const gross = totals._sum.gross?.toFixed(2) ?? '0.00', refunds = totals._sum.refunds?.toFixed(2) ?? '0.00'; return { businessDate: date, channels: [...new Set([...fees.map(f => f.channel), ...sources.map(s => s.channel)])], sources: sources.filter(s=>s.postings.length>0).map(s => ({ channel: s.channel, mode: s.mode as 'SUMMARY' | 'DETAIL', documentId: s.postings[0]!.documentId })), totals: { gross, refunds, net: moneyResult(dec(gross).sub(refunds)), fee: totals._sum.fee?.toFixed(2) ?? '0.00', expected: totals._sum.expected?.toFixed(2) ?? '0.00' }, hasPosted: totals._count > 0 }; }); }
    posting(token: string, org: string, store: string, id: string): Promise<SalesPostingRecord> { return this.access.withStoreAccess(token, org, store, 'view', async (tx, scope) => { const p = await tx.salesPosting.findFirst({ where: { ...scope.filter, documentId: id }, include: { document: true } }); if (!p || p.document.status !== 'POSTED')
        throw new AuthError('RESOURCE_NOT_FOUND', 404, '这笔记录还没有入账结果'); const refunds = await tx.salesPosting.findMany({ where: { ...scope.filter, sourceDocumentId: id }, orderBy: [{ businessDate: 'asc' }, { documentId: 'asc' }] }); const refunded = moneyResult(refunds.reduce((sum, r) => sum.add(r.refunds), dec('0'))); return { documentId: id, sourceDocumentId: p.sourceDocumentId, businessDate: day(p.businessDate), gross: p.gross.toFixed(2), refunds: p.refunds.toFixed(2), fee: p.fee.toFixed(2), expected: p.expected.toFixed(2), rule: p.snapshot as unknown as SaleRuleSnapshot, refunded, refundable: moneyResult(dec(p.gross).sub(refunded)), refundsList: refunds.map(r => ({ documentId: r.documentId, businessDate: day(r.businessDate), amount: r.refunds.toFixed(2), fee: r.fee.toFixed(2), expected: r.expected.toFixed(2) })) }; }); }
}
