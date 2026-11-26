import Taro from '@tarojs/taro';
import { API_PREFIX } from '@store-ledger/contracts';
import type { ApiSuccess, ApiFailure } from '@store-ledger/contracts';
import { ApiError, createAuthClient } from './session-client';
export { ApiError } from './session-client';
const key = 'store-ledger:auth:v1';
function baseUrl(): string {
  const base = process.env.TARO_APP_API_BASE_URL ?? '';
  if (base === '' && process.env.TARO_ENV === 'h5') return '';
  if (!/^https?:\/\//.test(base)) throw new ApiError('CONFIGURATION', '服务地址尚未配置');
  return base.replace(/\/$/, '');
}
export const apiUrl = (path: string) => `${baseUrl()}${API_PREFIX}${path}`;
async function send<T>(path: string, method: 'GET' | 'POST' | 'PATCH', body?: object, token?: string): Promise<T> {
  let response;
  try {
    response = await Taro.request<ApiSuccess<T> | ApiFailure>({ url: `${baseUrl()}${API_PREFIX}${path}`, method,
      ...(body ? { data: body } : {}), header: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, timeout: 8000 });
  } catch { throw new ApiError('NETWORK', '暂时连接不上，请检查网络后重试'); }
  const payload = response.data;
  if (typeof payload !== 'object' || payload === null || !('meta' in payload)) throw new ApiError('INVALID_RESPONSE', '服务暂时不可用，请稍后再试');
  if ('error' in payload) throw new ApiError(payload.error.code, payload.error.message);
  if (response.statusCode < 200 || response.statusCode >= 300 || !('data' in payload)) throw new ApiError('INVALID_RESPONSE', '暂时未能完成，请重试');
  return payload.data;
}
const client = createAuthClient({
  read: () => Taro.getStorageSync(key), write: tokens => Taro.setStorageSync(key, tokens),
  clear: () => Taro.removeStorageSync(key), send,
});
export const { authApi, credentials, forgetCredentials, authorizedRequest, authorizedOperation, sessionGeneration } = client;
export function errorMessage(error: unknown) { return error instanceof Error ? error.message : '暂时未能完成，请重试'; }
