import Details from '../../components/details';
import { useEffect, useState } from 'react';
import { Text, View } from '../../platform/elements';
import Browser, { useRouter } from '../../platform/browser';
import type { AuthConfiguration } from '@store-ledger/contracts';
import Button from '../../components/platform-button';
import { authApi } from '../../services/api';
import '../../features/auth/auth.scss';
export default function HelpPage() {
  const { section } = useRouter().params;
  const [configuration, setConfiguration] = useState<AuthConfiguration | null>(null);
  useEffect(() => { authApi.configuration().then(setConfiguration).catch(() => {}); }, []);
  return <View className='auth-page help-page'>
    <Text className='auth-page__title'>帮助与隐私</Text>
    <Text className='auth-page__heading'>登录帮助</Text><Text>账号、密码或邀请码请找负责人。已有账号直接登录。</Text>
    <Details title='用户协议' defaultOpen={section==='terms'}><Text className='auth-page__paragraph'>{configuration?.terms?.text ?? '完整用户协议待经营方确认后提供。当前页面是开发预览，不作为正式协议。'}</Text></Details>
    <Details title='隐私说明' defaultOpen={section==='privacy'}><Text className='auth-page__paragraph'>{configuration?.privacy?.text ?? '隐私说明待经营方确认后提供，需写明收集内容、用途和联系处理方式。配置完成前不开放正式登录。'}</Text></Details>
    <Button className='auth-page__action' onClick={() => void Browser.navigateBack().catch(() => Browser.redirectTo({ url: '/pages/login/index' }))}>返回</Button>
  </View>;
}
