import { z } from 'zod';
import { idSchema } from './access.js';
import { decimalString } from './catalog.js';
const draft = z.union([z.literal(''), decimalString]);
export const saleModeSchema = z.enum(['SUMMARY', 'DETAIL']);
export const saleLineSchema = z.strictObject({ id: idSchema, itemId: idSchema, unitId: idSchema, amount: draft, quantity: draft, unitPrice: draft });
export const saleInputSchema = z.strictObject({ mode: saleModeSchema, channel: z.string().trim().max(60), amount: draft, lines: z.array(saleLineSchema).max(100) });
export type SaleInput = z.infer<typeof saleInputSchema>;
export interface SaleSaved extends Omit<SaleInput, 'lines'> {
    lines: (SaleInput['lines'][number] & {
        snapshot: {
            name: string;
            version: number;
            unitName: string;
            factor: string;
        };
    })[];
}
export interface SaleRuleSnapshot {
    id: string;
    version: number;
    channel: string;
    base: 'NET_SALES' | 'GROSS_SALES';
    rate: string;
    percentage: string;
    period: 'DAILY' | 'MONTHLY';
    startsOn: string;
    endsBefore: string | null;
}
export interface SaleQuote {
    gross: string;
    refunds: string;
    net: string;
    fee: string | null;
    expected: string | null;
    rule: SaleRuleSnapshot | null;
    message: string;
    lines: {
        id: string;
        amount: string;
    }[];
}
export interface SalesContext {
    businessDate: string;
    channels: string[];
    sources: {
        channel: string;
        documentId: string;
        mode: 'SUMMARY' | 'DETAIL';
    }[];
    totals: {
        gross: string;
        refunds: string;
        net: string;
        fee: string;
        expected: string;
    };
    hasPosted: boolean;
}
export interface ReceivableRecord {
    id: string;
    bookingMonth: string;
    channel: string;
    periodKey: string;
    gross: string;
    refunds: string;
    fee: string;
    expected: string;
    version: number;
    rule: SaleRuleSnapshot;
}
export interface SalesPostingRecord {
    documentId: string;
    sourceDocumentId: string | null;
    businessDate: string;
    gross: string;
    refunds: string;
    fee: string;
    expected: string;
    rule: SaleRuleSnapshot;
    refunded: string;
    refundable: string;
    refundsList: {
        documentId: string;
        businessDate: string;
        amount: string;
        fee: string;
        expected: string;
    }[];
}
