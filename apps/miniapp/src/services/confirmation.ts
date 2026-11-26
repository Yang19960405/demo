import Taro from '@tarojs/taro';
import { defaultTheme } from '@store-ledger/theme';
export async function confirmAction(options: { title: string; content: string; confirmText?: string; cancelText?: string }): Promise<boolean> {
  const result = await Taro.showModal({ ...options, confirmColor: defaultTheme.color.action, cancelColor: defaultTheme.color.text }); return Boolean(result.confirm);
}
