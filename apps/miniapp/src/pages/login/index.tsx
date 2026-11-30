import { useEffect, useRef, useState } from 'react';
import { Image, Text, View } from '@tarojs/components';
import Taro from '@tarojs/taro';
import type { AuthConfiguration } from '@store-ledger/contracts';
import { invitationCodeSchema } from '@store-ledger/contracts';
import Button from '../../components/platform-button';
import PasswordLogin from '../../features/auth/password-login';
import Consent from '../../components/consent';
import TextField from '../../components/fields/text-field';
import { authApi, credentials, errorMessage } from '../../services/api';
import { wechatCode } from '../../features/auth/wechat-code';
import receipt from '../../assets/receipt.generated.svg';
import '../../features/auth/auth.scss';
const isWeb = process.env.TARO_ENV === 'h5';
export default function LoginPage() { return isWeb ? <PasswordLogin /> : <WechatLogin />; }
function WechatLogin() {
  const [configuration, setConfiguration] = useState<AuthConfiguration | null>(null);
  const [invitation, setInvitation] = useState('');
  const [accepted, setAccepted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [unavailable, setUnavailable] = useState(false);
  const working = useRef(false);
  async function load() { setUnavailable(false); try { setConfiguration(await authApi.configuration()); } catch { setUnavailable(true); } }
  useEffect(() => { void load(); }, []);
  const ready = Boolean(configuration?.wechatConfigured && configuration.legalReady);
  const disabled = !accepted || busy || !ready || isWeb;
  async function submit() {
    if (working.current || disabled) return;
    const parsed = invitation.trim() ? invitationCodeSchema.safeParse(invitation) : null;
    if (parsed && !parsed.success) { setError('请填写完整的邀请码，或留空后直接微信登录'); return; }
    working.current = true; setBusy(true); setError('');
    try {
      let context = credentials() ? await authApi.me() : await authApi.login({ code: await wechatCode(), accepted: true,
        termsVersion: configuration!.terms!.version, privacyVersion: configuration!.privacy!.version });
      if (parsed?.success) context = await authApi.join(parsed.data);
      await Taro.redirectTo({ url: '/pages/account/index' });
    } catch (failure) { setError(errorMessage(failure)); }
    finally { working.current = false; setBusy(false); }
  }
  return <View className='auth-page login-page'>
    <Text className='auth-page__title'>登录与加入门店</Text>
    <View className='auth-page__hero'>
      <Image className='auth-page__symbol' src={receipt} mode='aspectFit' />
      <Text className='auth-page__hero-title'>每一笔，都记清楚</Text>
      <Text className='auth-page__copy'>买货、卖货、花销，放心记在一起</Text>
    </View>
    <View><Text className='auth-page__copy'>仅受邀成员可以查看门店账目。</Text><Text className='auth-page__hint'>已有账号直接微信登录；首次加入时填写邀请码。</Text></View>
    <TextField label='邀请码（首次加入时填写）' max={40} value={invitation} placeholder='填写负责人给你的邀请码' onChange={setInvitation} />
    <View>
      <Consent checked={accepted} onChange={setAccepted}><Text>我已阅读并同意以下协议</Text></Consent>
      <Button className='auth-page__link' onClick={() => void Taro.navigateTo({ url: '/pages/help/index?section=terms' })}>用户协议</Button>
      <Button className='auth-page__link' onClick={() => void Taro.navigateTo({ url: '/pages/help/index?section=privacy' })}>隐私说明</Button>
    </View>
    {isWeb && <Text className='auth-page__hint'>网页当前用于界面预览，请在微信小程序中完成微信登录。</Text>}
    {!isWeb && !ready && <Text className='auth-page__hint'>{unavailable ? '暂时连不上登录服务，请稍后重试。' : '登录服务准备中，配置完成后即可使用。'}</Text>}
    {!configuration?.legalReady && <Text className='auth-page__hint'>完整协议待经营方确认，当前不能正式提交登录。</Text>}
    {error && <Text className='auth-page__error' aria-live='polite'>{error}</Text>}
    <Button className={`auth-page__action${disabled ? ' auth-page__action--disabled' : ''}`} hoverClass='auth-page__action--pressed' disabled={disabled} loading={busy} onClick={submit}>
      {busy ? '正在登录…' : '微信登录并加入'}
    </Button>
    {!isWeb && unavailable && <Button className='auth-page__link' onClick={() => void load()}>重新连接登录服务</Button>}
    <Text className='auth-page__hint'>微信身份用于识别你，不请求聊天记录权限。</Text>
  </View>;
}
