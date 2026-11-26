import test from 'node:test';
import assert from 'node:assert/strict';
import { loadConfig } from '../src/config.js';
import { OfficialWechatGateway } from '../src/modules/auth/wechat.js';
const config = loadConfig({ NODE_ENV: 'test', DATABASE_URL: 'mysql://test:fixture@localhost/test', WECHAT_APP_ID: 'fixture-app', WECHAT_APP_SECRET: 'fixture-secret' });
test('official WeChat gateway limits origin, time, redirects and returned identity', async () => {
  const previous = globalThis.fetch;
  try {
    globalThis.fetch = (async (input, options) => {
      const url = new URL(String(input));
      assert.equal(url.origin, 'https://api.weixin.qq.com');
      assert.equal(url.pathname, '/sns/jscode2session');
      assert.equal(url.searchParams.get('js_code'), 'fixture-code');
      assert.equal(options?.redirect, 'error'); assert.ok(options?.signal);
      return Response.json({ openid: 'fixture-identity', session_key: 'must-not-be-returned', unionid: 'unused' });
    }) as typeof fetch;
    assert.deepEqual(await new OfficialWechatGateway(config).exchange('fixture-code'), { appId: 'fixture-app', openId: 'fixture-identity' });
    globalThis.fetch = (async () => Response.json({ errcode: 40029, errmsg: 'private-debug-detail' })) as typeof fetch;
    await assert.rejects(() => new OfficialWechatGateway(config).exchange('fixture-code'), error => (error as {code:string}).code === 'AUTH_INVALID_CODE' && !(error as Error).message.includes('private-debug'));
    globalThis.fetch = (async () => { throw new Error('private-url-with-secret'); }) as typeof fetch;
    await assert.rejects(() => new OfficialWechatGateway(config).exchange('fixture-code'), error => (error as {code:string}).code === 'AUTH_WECHAT_UNAVAILABLE' && !(error as Error).message.includes('secret'));
  } finally { globalThis.fetch = previous; }
});
