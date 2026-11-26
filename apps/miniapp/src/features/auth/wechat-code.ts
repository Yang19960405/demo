import Taro from '@tarojs/taro';
export async function wechatCode(): Promise<string> {
  const result = await Taro.login({ timeout: 8000 });
  if (!result.code) throw new Error('暂时未能取得微信登录信息，请重试');
  return result.code;
}
