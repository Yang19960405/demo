import { useRef, useState } from 'react';
import { Text, View } from '../../platform/elements';
import Button from '../../components/platform-button';
import { checkApi } from '../../services/health';
import './index.scss';

export default function FoundationPage() {
  const [state, setState] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const busy = useRef(false);
  async function verify() {
    if (busy.current) return;
    busy.current = true;
    setState('loading');
    try { await checkApi(); setState('success'); }
    catch { setState('error'); }
    finally { busy.current = false; }
  }
  return <View className='foundation'>
    <Text className='foundation__title'>多店账本</Text>
    <Text className='foundation__intro'>工程基础验证</Text>
    <View className='foundation__card'>
      <Text className='foundation__heading'>先检查服务连接</Text>
      <Text className='foundation__description'>开发检查，不写入账目。</Text>
      <Button className={`foundation__button${state === 'loading' ? ' foundation__button--disabled' : ''}`} hoverClass='foundation__button--pressed' loading={state === 'loading'} disabled={state === 'loading'} onClick={verify}>
        {state === 'loading' ? '正在检查…' : state === 'error' ? '重新检查连接' : '检查服务连接'}
      </Button>
      <Text className={`foundation__status${state === 'error' ? ' foundation__status--error' : ''}`} aria-live='polite'>
        {state === 'success' ? '连接正常' : state === 'error' ? '连接失败，请检查服务与网络。' : state === 'loading' ? '请稍候，正在连接服务。' : '等待检查'}
      </Text>
    </View>
  </View>;
}
