import { Text, View } from '../../platform/elements';
import type { FieldSnapshot, SaleQuote, SaleRuleSnapshot } from '@store-ledger/contracts';
import { Button, DateField, DecimalInput, Field } from '../ledger/shared';
export {CustomFields} from '../ledger/custom-fields';
export function RuleNote({ rule }: {
    rule: SaleRuleSnapshot;
}) { return <Text className='auth-page__hint'>扣费：{rule.base === 'NET_SALES' ? '退款后的净额' : '退款前的销售额'} × {rule.percentage}% · {rule.period === 'MONTHLY' ? '按月合计' : '按日合计'}</Text>; }
export function Quote({ quote, refund }: {
    quote: SaleQuote;
    refund: boolean;
}) { return <View className='ledger-section'><View className='ledger-context'><Text>{refund ? '本次退款' : '合计金额'}</Text><Text className='ledger-amount'>¥{refund ? quote.refunds : quote.gross}</Text></View>{quote.rule && <RuleNote rule={quote.rule}/>}<View className='ledger-context'><Text>{refund ? '扣费退回' : '这次扣费'}</Text><Text>{quote.fee === null ? '待设置' : '¥' + (refund ? quote.fee.replace(/^-/, '') : quote.fee)}</Text></View><View className='ledger-context'><Text>{refund ? '应收减少' : '预计应结'}</Text><Text>{quote.expected === null ? '待核对' : '¥' + (refund ? quote.expected.replace(/^-/, '') : quote.expected)}</Text></View>{quote.message && <Text className='auth-page__hint'>{quote.message}</Text>}<Text className='auth-page__hint'>{refund ? '这里只记退款，不发起退款支付。' : '预计应结与实际到账分开记录。'}</Text></View>; }
