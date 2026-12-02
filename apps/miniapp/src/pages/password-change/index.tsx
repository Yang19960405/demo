import { useRef, useState } from 'react';
import { Text, View } from '../../platform/elements';
import Browser from '../../platform/browser';
import { changePasswordSchema } from '@store-ledger/contracts';
import PasswordField from '../../components/fields/password-field';
import Button from '../../components/platform-button';
import { passwordApi } from '../../services/password';
import { errorMessage, forgetCredentials } from '../../services/api';
import '../../features/auth/auth.scss';
export default function PasswordChangePage() {
  const [currentPassword, setCurrent] = useState(''), [newPassword, setNew] = useState(''), [confirmation, setConfirmation] = useState('');
  const [error, setError] = useState(''), [busy, setBusy] = useState(false); const working = useRef(false);
  async function save() {
    if (working.current) return;
    const input = changePasswordSchema.safeParse({ currentPassword, newPassword });
    if (!input.success) { setError('请填写原密码，新密码需要8—128位'); return; }
    if (newPassword !== confirmation) { setError('两次新密码不一样，请再检查一下'); return; }
    working.current = true; setBusy(true); setError('');
    try { await passwordApi.change(currentPassword, newPassword); setCurrent(''); setNew(''); setConfirmation(''); forgetCredentials(); await Browser.showToast({ title: '密码已修改，请重新登录', icon: 'none' }); await Browser.reLaunch({ url: '/pages/login/index' }); }
    catch (failure) { setError(errorMessage(failure)); }
    finally { working.current = false; setBusy(false); }
  }
  return <View className='auth-page'><Text className='auth-page__title'>修改密码</Text><Text className='auth-page__hint'>修改成功后，所有设备都需要重新登录。</Text>
    <PasswordField autoComplete='current-password' label='原密码' value={currentPassword} placeholder='填写现在的密码' onChange={setCurrent} disabled={busy} />
    <PasswordField label='新密码' value={newPassword} placeholder='至少8位，最多128位' onChange={setNew} disabled={busy} />
    <PasswordField label='确认新密码' value={confirmation} placeholder='再次输入新密码' onChange={setConfirmation} disabled={busy} onConfirm={() => void save()} />
    {error && <Text className='auth-page__error' aria-live='polite'>{error}</Text>}<Button className='auth-page__action' disabled={busy} loading={busy} onClick={() => void save()}>保存并重新登录</Button>
  </View>;
}
