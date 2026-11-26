import Taro from '@tarojs/taro';
import { API_PREFIX, isHealthResponse } from '@store-ledger/contracts';
export async function checkApi(): Promise<void> {
  const base = process.env.TARO_APP_API_BASE_URL ?? '';
  const sameOriginH5 = process.env.TARO_ENV === 'h5' && base === '';
  if (!sameOriginH5 && !/^https?:\/\//.test(base)) throw new Error('请先配置服务地址');
  const response = await Taro.request<unknown>({ url: `${base.replace(/\/$/, '')}${API_PREFIX}/health/live`, method: 'GET', timeout: 5000 });
  if (response.statusCode !== 200 || !isHealthResponse(response.data)) throw new Error('暂时连不上服务，请检查网络后重试');
}
