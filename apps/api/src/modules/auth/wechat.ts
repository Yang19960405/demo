import type { AppConfig } from '../../config.js';
import { AuthError } from './error.js';
export interface WechatGateway { exchange(code: string): Promise<{ appId: string; openId: string }> }
export const WECHAT_GATEWAY = Symbol('WECHAT_GATEWAY');
export class OfficialWechatGateway implements WechatGateway {
  constructor(private readonly config: AppConfig) {}
  async exchange(code: string): Promise<{ appId: string; openId: string }> {
    const { appId, appSecret } = this.config.auth;
    if (!appId || !appSecret) throw new AuthError('AUTH_NOT_CONFIGURED', 503, '微信登录暂未配置好');
    const url = new URL('https://api.weixin.qq.com/sns/jscode2session');
    url.search = new URLSearchParams({ appid: appId, secret: appSecret, js_code: code, grant_type: 'authorization_code' }).toString();
    let data: { openid?: unknown; errcode?: unknown };
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(5000), redirect: 'error' });
      if (!response.ok) throw new Error('Wechat unavailable');
      data = await response.json() as typeof data;
      if (typeof data !== 'object' || data === null) throw new Error('Wechat unavailable');
    } catch { throw new AuthError('AUTH_WECHAT_UNAVAILABLE', 503, '微信登录暂时繁忙，请稍后再试'); }
    if (data.errcode === 40029 || data.errcode === 40163) throw new AuthError('AUTH_INVALID_CODE', 401, '登录已过期，请重新微信登录');
    if (data.errcode || typeof data.openid !== 'string' || !data.openid || data.openid.length > 128) {
      throw new AuthError('AUTH_WECHAT_UNAVAILABLE', 503, '微信登录暂时繁忙，请稍后再试');
    }
    return { appId, openId: data.openid };
  }
}
