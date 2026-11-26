import { z } from 'zod';
import { idSchema, stateSchema } from './access.js';
import { decimalString } from './catalog.js';
import type { LineSnapshot, DocumentType } from './documents.js';
export const accountCreateSchema = z.strictObject({ requestId: idSchema, name: z.string().trim().min(1).max(60) });
export const accountUpdateSchema = z.strictObject({ version: z.int().min(1), name: z.string().trim().min(1).max(60), status: stateSchema });
export const paymentSchema = z.strictObject({ requestId: idSchema, version: z.int().min(1), accountId: idSchema, amount: decimalString, businessDate: z.iso.date(), note: z.string().trim().max(500) });
export interface FundsAccountRecord { id: string; name: string; status: 'ACTIVE' | 'DISABLED'; version: number }
export interface StockRecord { itemId: string; name: string; baseUnitName: string; quantity: string; value: string; averageCost: string | null; version: number }
export interface StockMovementRecord { id: string; documentId: string; itemName: string; baseUnitName: string; type: DocumentType; businessDate: string; quantityDelta: string; valueDelta: string; returnVariance: string }
export interface PayableRecord { id: string; documentId: string; supplierName: string; originalAmount: string; balance: string; amountDue: string; refundReceivable: string; version: number; paid: string; credited: string }
export interface PaymentRecord { reversed?:boolean; id: string; accountName: string; amount: string; businessDate: string; note: string; createdAt: string }
export interface PurchaseLineRecord { id: string; itemId: string; unitId: string; quantity: string; unitPrice: string; amount: string; returnedBase: string; baseQuantity: string; snapshot: LineSnapshot }
