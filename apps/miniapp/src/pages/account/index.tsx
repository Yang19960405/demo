import WarmRow from '../../components/warm/row';
import {Page} from '../../features/stores/shared';
import Details from '../../components/details';
import { useRef, useState } from 'react';
import { Input, Text, View } from '../../platform/elements';
import Browser, { useDidShow } from '../../platform/browser';
import type { AuthContext } from '@store-ledger/contracts';
import { invitationCodeSchema } from '@store-ledger/contracts';
import Button from '../../components/platform-button';
import { passwordApi } from '../../services/password';
import { authApi, credentials, errorMessage } from '../../services/api';
import '../../features/auth/auth.scss';
const roleNames = { OWNER: '负责人', MANAGER: '店长', STAFF: '成员', SHAREHOLDER: '股东' };
export default function AccountPage() {
  const [username, setUsername] = useState<string | null>(null);
  const [context, setContext] = useState<AuthContext | null>(null);
  const [invitation, setInvitation] = useState('');
  const [error, setError] = useState(''); const [busy, setBusy] = useState(false); const working = useRef(false);
  useDidShow(() => {
    if (!credentials()) { void Browser.redirectTo({ url: '/pages/login/index' }); return; }
    void passwordApi.profile().then(p => setUsername(p.username)).catch(() => {});
    authApi.me().then(setContext).catch(failure => { setError(errorMessage(failure)); if (!credentials()) void Browser.redirectTo({ url: '/pages/login/index' }); });
  });
  async function action(kind: 'join' | 'logout') {
    if (working.current) return;
    if (kind === 'join' && !invitationCodeSchema.safeParse(invitation).success) { setError('请填写完整的邀请码'); return; }
    working.current = true; setBusy(true); setError('');
    try {
      if (kind === 'join') { setContext(await authApi.join(invitation)); setInvitation(''); }
      else { await authApi.logout(); await Browser.redirectTo({ url: '/pages/login/index' }); }
    } catch (failure) { setError(errorMessage(failure)); }
    finally { working.current = false; setBusy(false); }
  }
  return <Page title='我的' showBack={false}>
    {context?<><Text className='warm-section-label'>{context.user.displayName??'微信成员'}</Text><div className='warm-kv'><span>{context.needsInvitation?'已登录，等待加入门店':'门店工作台'}</span></div></>:<Text>正在读取账号信息…</Text>}
    {context?.memberships.map(m=><div className='access-page__group' key={m.id}><Text className='warm-section-label'>{m.organization.name}</Text><div className='warm-kv'><span>{roleNames[m.role]}</span>{m.stores.length>1&&<Text className='auth-page__hint'>{m.stores.map(store=>store.name).join('、')}</Text>}{!m.stores.length&&<Text className='auth-page__hint'>暂未分配门店，请联系负责人。</Text>}</div></div>)}
    {context && !context.needsInvitation && <Button className='auth-page__action' onClick={() => void Browser.navigateTo({ url: '/pages/stores/index' })}>选择门店</Button>}
    {context?.memberships.some(m=>m.role==='OWNER')&&<div className='warm-list warm-help-list'><Details icon='store' title='门店与成员管理'>{context?.memberships.filter(m => m.role === 'OWNER').map(m => <View className='auth-page__card' key={'manage-' + m.id}><Text className='auth-page__heading'>{m.organization.name} · 管理</Text><Button className='auth-page__link' onClick={() => void Browser.navigateTo({ url: `/pages/store-manage/index?orgId=${m.organization.id}` })}>管理门店</Button><Button className='auth-page__link' onClick={() => void Browser.navigateTo({ url: `/pages/members/index?orgId=${m.organization.id}` })}>成员与邀请</Button></View>)}
    </Details></div>}{context?.needsInvitation && <View className='auth-page__field'><Text>填写邀请码加入门店</Text><Input className='auth-page__input' value={invitation} maxlength={40} placeholder='填写负责人给你的邀请码' onInput={event => setInvitation(event.detail.value)} /><Button className={`auth-page__action${busy ? ' auth-page__action--disabled' : ''}`} disabled={busy} loading={busy} onClick={() => void action('join')}>加入门店</Button></View>}
    {error && <Text className='auth-page__error' aria-live='polite'>{error}</Text>}
    {username && <View className='auth-page__card'><Text>登录账号：{username}</Text><Button className='auth-page__link' onClick={() => void Browser.navigateTo({ url: '/pages/password-change/index' })}>修改密码</Button></View>}
    <div className='warm-list'><WarmRow icon='doc' title='使用帮助与隐私' onClick={()=>void Browser.navigateTo({url:'/pages/help/index'})}/></div>
    <div className='warm-list'><WarmRow icon='swap' title={busy?'正在处理…':'退出登录'} disabled={busy} onClick={()=>void action('logout')}/></div>
  </Page>;
}
