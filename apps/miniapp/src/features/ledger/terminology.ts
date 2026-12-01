/** Display names only. API keys and saved business data retain their original values. */
export const documentTypeLabel = (type: string) => ({
  PURCHASE: '采购收货', STOCK_OPENING: '期初库存', CONSUMPTION: '原料领用',
  PURCHASE_RETURN: '采购退货', SALE: '营业额', SALE_REFUND: '销售退款',
  EXPENSE: '日常费用', PAYROLL: '员工工资',
} as Record<string, string>)[type] ?? '单据';

// These are known system-generated headings, never user names, notes, or reasons.
const kinds = ['营业额', '销售退款', '采购', '采购退货', '原料领用', '库存起点', '费用', '员工工资', '账目', '更正', '超市结算'];
const actions: Record<string, string> = { '交给负责人': '提交审核', '退回补充': '退回修改', '填写并完成': '登记完成' };
const systemLabels: Record<string, string> = Object.fromEntries(kinds.flatMap(kind => {
  const label = kind === '库存起点' ? '期初库存' : kind;
  return [[kind + '的来龙去脉', label + '来源'], ...Object.entries(actions).map(([old, next]) => [kind + ' · ' + old, label + ' · ' + next])];
}));
systemLabels['余额起点变动'] = '期初余额变动';
export const systemLabel = (value: string) => systemLabels[value] ?? value;
