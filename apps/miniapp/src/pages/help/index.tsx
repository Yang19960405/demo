import {Page} from '../../features/stores/shared';
import WarmArtwork from '../../components/warm/artwork';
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
  return <Page title='使用帮助'><div className='warm-login-hero'><WarmArtwork name='shopBanner' className='warm-scene'/></div>
    <div className='warm-list warm-help-list'>
    <Details icon='doc' title='如何登记营业额'><Text>在“记账”中选择“营业额登记”，选择渠道，填写营业额并确认入账。需要退款时，从原销售记录登记。</Text></Details>
    <Details icon='doc' title='如何登记采购'><Text>在“记账”中选择“采购登记”，选择供应商和原料，填写数量与单价。实际付款后，再登记已付金额。</Text></Details>
    <Details icon='doc' title='结账与核对是什么'><Text>先补齐待处理记录，再核对营业额、领用和费用。结账后锁定该期间，修改需保留更正记录。</Text></Details>
    <Details icon='doc' title='权限与角色说明'><Text>负责人管理门店与成员；店长可录入与审核，成员可录入，股东查看授权门店账目。个人工资与导出需单独授权。</Text></Details>
    <Details icon='doc' title='登录帮助'><Text>账号、密码或邀请码请找负责人。已有账号直接登录。</Text></Details>
    <Details icon='doc' title='用户协议' defaultOpen={section==='terms'}><Text className='auth-page__paragraph'>{configuration?.terms?.text ?? '完整用户协议待经营方确认后提供。当前页面是开发预览，不作为正式协议。'}</Text></Details>
    <Details icon='doc' title='隐私说明' defaultOpen={section==='privacy'}><Text className='auth-page__paragraph'>{configuration?.privacy?.text ?? '隐私说明待经营方确认后提供，需写明收集内容、用途和联系处理方式。配置完成前不开放正式登录。'}</Text></Details>
    </div>
    <Button className='auth-page__action' onClick={() => void Browser.navigateBack().catch(() => Browser.redirectTo({ url: '/pages/login/index' }))}>返回</Button>
  </Page>;
}
