import WarmArtwork from '../../components/warm/artwork';
import { useEffect, useRef, useState } from 'react';
import { Text, View } from '../../platform/elements';
import Browser from '../../platform/browser';
import type { AuthConfiguration } from '@store-ledger/contracts';
import { passwordLoginSchema } from '@store-ledger/contracts';
import Button from '../../components/platform-button';
import TextField from '../../components/fields/text-field';
import PasswordField from '../../components/fields/password-field';
import { authApi, credentials, errorMessage } from '../../services/api';
export default function PasswordLogin() {
  const [configuration, setConfiguration] = useState<AuthConfiguration | null>(null);
  const [username, setUsername] = useState(''), [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false), [error, setError] = useState(''), [unavailable, setUnavailable] = useState(false);
  const working = useRef(false);
  async function load() { setUnavailable(false); try { setConfiguration(await authApi.configuration()); } catch { setUnavailable(true); } }
  useEffect(() => { void load(); if (credentials()) void authApi.me().then(c => { if (c.memberships.length) void Browser.redirectTo({ url: '/pages/stores/index' }); }).catch(() => {}); }, []);
  const ready = configuration?.passwordLoginEnabled === true;
  async function submit() {
    if (working.current || !ready) return;
    const input = passwordLoginSchema.safeParse({ username, password });
    if (!input.success) { setError('请填写账号和密码'); return; }
    working.current = true; setBusy(true); setError('');
    try { const context = await authApi.passwordLogin(input.data); setPassword(''); await Browser.redirectTo({ url: context.needsInvitation ? '/pages/account/index' : '/pages/stores/index' }); }
    catch (failure) { setError(errorMessage(failure)); }
    finally { working.current = false; setBusy(false); }
  }
  return <View className='auth-page login-page'>
    <Text className='auth-page__title'>登录账本</Text>
    <View className='auth-page__hero'><WarmArtwork name='shopBanner' className='warm-scene'/><WarmArtwork name='mascotHero' className='warm-mascot-float'/><Text className='auth-page__hero-title'>每一笔，都记清楚</Text><Text className='auth-page__hint'>使用负责人分配的账号</Text></View>
    <TextField autoComplete='username' label='账号' value={username} placeholder='填写登录账号' max={32} disabled={busy} onChange={setUsername} />
    <PasswordField autoComplete='current-password' label='密码' value={password} placeholder='填写登录密码' disabled={busy} onChange={setPassword} onConfirm={() => void submit()} />
    {error && <Text className='auth-page__error' aria-live='polite'>{error}</Text>}
    {!ready && <Text className='auth-page__hint'>{unavailable ? '暂时连不上登录服务，请检查网络后重试。' : configuration ? '账号密码登录暂未启用，请联系负责人。' : '正在连接登录服务…'}</Text>}
    <Button className={`auth-page__action${!ready || busy ? ' auth-page__action--disabled' : ''}`} disabled={!ready || busy} loading={busy} onClick={() => void submit()}>{busy ? '正在登录…' : '登录账本'}</Button>
    {unavailable && <Button className='auth-page__link' onClick={() => void load()}>重新连接</Button>}
    <Text className='auth-page__hint'>忘记密码请联系负责人重置。</Text>
  </View>;
}
