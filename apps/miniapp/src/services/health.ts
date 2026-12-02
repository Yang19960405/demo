import Browser from '../platform/browser';
import { API_PREFIX, isHealthResponse } from '@store-ledger/contracts';
export async function checkApi(): Promise<void> {
  const base = import.meta.env.VITE_API_BASE_URL ?? '';
  if (base !== '' && !/^https?:\/\//.test(base)) throw new Error('请先配置服务地址');
  const response = await Browser.request<unknown>({ url: `${base.replace(/\/$/, '')}${API_PREFIX}/health/live`, method: 'GET', timeout: 5000 });
  if (response.statusCode !== 200 || !isHealthResponse(response.data)) throw new Error('暂时连不上服务，请检查网络后重试');
}
