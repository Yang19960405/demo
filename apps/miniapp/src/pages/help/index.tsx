import { useEffect, useState } from 'react';
import { Text, View } from '@tarojs/components';
import Taro from '@tarojs/taro';
import type { AuthConfiguration } from '@store-ledger/contracts';
import Button from '../../components/platform-button';
import { authApi } from '../../services/api';
import '../../features/auth/auth.scss';
export default function HelpPage() {
  const [configuration, setConfiguration] = useState<AuthConfiguration | null>(null);
  useEffect(() => { authApi.configuration().then(setConfiguration).catch(() => {}); }, []);
  return <View className='auth-page help-page'>
    <Text className='auth-page__title'>帮助与隐私</Text>
    <View className='auth-page__card'><Text className='auth-page__heading'>邀请码从哪里拿？</Text><Text>请向负责人索取，仅限受邀成员使用。</Text></View>
    <View className='auth-page__card'><Text className='auth-page__heading'>已有账号还要填邀请码吗？</Text><Text>不用，直接微信登录。登录后只能查看获准的门店。</Text></View>
    <View className='auth-page__card'><Text className='auth-page__heading'>用户协议</Text><Text className='auth-page__paragraph'>{configuration?.terms?.text ?? '完整用户协议待经营方确认后提供。当前页面是开发预览，不作为正式协议。'}</Text></View>
    <View className='auth-page__card'><Text className='auth-page__heading'>隐私说明</Text><Text className='auth-page__paragraph'>{configuration?.privacy?.text ?? '隐私说明待经营方确认后提供，需写明收集内容、用途和联系处理方式。配置完成前不开放正式登录。'}</Text></View>
    <Button className='auth-page__action' onClick={() => void Taro.navigateBack().catch(() => Taro.redirectTo({ url: '/pages/login/index' }))}>返回</Button>
  </View>;
}
