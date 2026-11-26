import type { Tx } from '../documents/service.js';
import type { AuthorizedStore } from '../access/service.js';
import { AuthError } from '../auth/error.js';
export async function assertAccountDate(tx: Tx, scope: AuthorizedStore, accountId: string, date: string) {
  const opening = await tx.accountOpening.findFirst({ where: { ...scope.filter, accountId } });
  if (opening && date < opening.businessDate.toISOString().slice(0, 10)) throw new AuthError('INPUT_VALIDATION_FAILED', 422, '收付款日期不能早于账户记账起点');
}
