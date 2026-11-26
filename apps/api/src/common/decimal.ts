import { Prisma } from '../generated/prisma/client.js';
import { AuthError } from '../modules/auth/error.js';
export const Decimal = Prisma.Decimal.clone({ precision: 48, rounding: Prisma.Decimal.ROUND_HALF_UP });
export const dec = (value: string | { toString(): string }) => new Decimal(value.toString());
export function decimalInput(value: string, precision: number, scale: number, positive = false) {
  const number = dec(value), limit = new Decimal(10).pow(precision - scale);
  if (!number.isFinite() || number.isNegative() || (positive && number.isZero()) || number.gte(limit) || number.decimalPlaces() > scale) throw new AuthError('INPUT_VALIDATION_FAILED', 422, '数值超出范围或小数位数过多');
  return number;
}
export const moneyInput = (value: string) => decimalInput(value, 18, 2);
export function moneyResult(value: Prisma.Decimal): string {
  const result = value.toDecimalPlaces(2);
  if (!result.isFinite() || result.abs().gte('10000000000000000')) throw new AuthError('INPUT_VALIDATION_FAILED', 422, '合计金额超出范围');
  return result.toFixed(2);
}
export const shanghaiToday = () => new Date(Date.now() + 28800000).toISOString().slice(0, 10);
