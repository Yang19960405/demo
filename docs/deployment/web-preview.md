# 可访问的 H5 私人预览

2026年11月23日，用户要求处理好实际访问入口。已使用 Sites 托管现有 Taro H5 的正式构建产物，原 NestJS/MySQL/微信工程仍在原工作区。

**访问地址：[打开多店账本预览](https://store-ledger-preview-1123-a7f6.dapperglade.chatgpt.site)**

权限为 custom 且仅 owner，无其他用户、群组或外部访客；如提示登录，使用当前 ChatGPT 账号。Sites 返回的发布状态为 succeeded，URL 已由服务端确认；侧栏打开请求仍返回 queued，不宣称用户浏览器已自动打开。

## 范围与限制

- 托管内容是原 apps/miniapp/dist-h5 的真实编译产物，当前入口为01登录页面（首次发布记录为00），没有另做界面或填充经营数据。
- 静态站点没有原开发服务器的 /api 代理，无法连接云端内网的 NestJS/MySQL。页面的“检查服务连接”可能提示暂时连不上；没有伪造健康接口。后端对外联通和业务服务发布仍待后续部署方案。
- 云端本机 dev:h5（5173）仍能通过代理调用本机 API（3000）；这条已通过浏览器检查的开发链路，与本静态预览分开记录。
- 业务登录、权限、记账、微信真机和 Prisma Client 生成状态未因静态发布而改变。

## 00首次发布记录

| 项目 | 值 |
| --- | --- |
| Site project_id | appgprj_6b03e8fdd2048191b07a57a222d0aaa3 |
| 托管源码目录 | /workspace/sites/store-ledger-preview |
| manifest | /workspace/sites/store-ledger-preview/.openai/hosting.json |
| 已推送的托管源码 commit | a25364e4851661b84862a147531a09c7ce6a10b5 |
| 发布 deployment_id | appgdep_6b03e9786f988191bcd8aa4072111817 |
| version_id | appgprj_6b03e8fdd2048191b07a57a222d0aaa3~appgver_3041b7e89c208191a2ac7c917fa230db |
| archive | /workspace/shared/store-ledger-private-preview.tar.gz |
| 状态 | succeeded |

主 monorepo 未提交或推送；只有用于此次私有预览的独立托管仓库提交并推送了静态产物。未改变站点为公开访问，未通过隧道绕过云端网络策略。

Sites 配套 helper 脚本未安装且资源读取不可用，本次用普通 Git 完成托管仓库准备、提交、推送与远端 SHA 核对，再从该 SHA 打包 manifest/dist。凭证只经隐藏 stdin 传入并保留在进程/子进程内存，未写入文件、Git配置或命令参数。原始应用代码和开发凭证未上传。

## 后续更新

继续使用同一 project_id，不重复创建 Site。修改原 Taro 源码后，重新构建 H5、同步托管 dist、获取该 Site 的短期源码凭证、推送相同待发布源码、从确认的 commit 打包，按 owner-private 流程发布并保留返回状态。需要改变访问人群时按用户明确授权另行处理。

发布由 [Sites 技能](skill://plugin_connector_1p_689987207de08191979cf68eca2941c6/sites/SKILL.md)工作流完成。工程验证记录见[H5报告](../architecture/validation/h5/report.md)。


## ITER-01更新

同一Site已更新登录/帮助/我的路由，默认入口为[登录与加入门店](https://store-ledger-preview-1123-a7f6.dapperglade.chatgpt.site/#/pages/login/index)，没有为每页建立新站点。Native发布返回succeeded，源码commit为c6d728fe06cb6c1a077fe98481286a3de710f65c；deployment_id为appgdep_6b040801ffcc81919d366684cd1a6a08；当前权限仍仅owner。

本地Auth代码/数据库检查已完成，但缺真实微信与协议，H5不模拟微信登录。静态托管的内网API限制保持不变，不把页面预览当完整微信验收。结构化发布记录见[01发布证据](../architecture/validation/iter01/publication.json)。

## ITER-02更新

复用原Site和owner-only权限，正式Taro H5已包含02的7个新页面，保护页仍需真实身份和授权，没有开放演示登录。另提供[02页面总览](https://store-ledger-preview-1123-a7f6.dapperglade.chatgpt.site/review/iter02/index.html)，只含实际页面截图与展示样例，不执行管理操作。

发布状态succeeded；托管仓库commit为2bdcc6db680f4bf4834e9bc2ef015c359aa149fa，deployment_id为appgdep_6b0441c4846c81919e3b6ec1a677dc7f，完整记录见[02发布证据](../architecture/validation/iter02/publication.json)。已将新构建与展示截图从对应SHA打包发布；未变更共享范围，主monorepo未提交/推送，静态站点仍不连接内网NestJS/MySQL。

## 2026年11月24日 03—06更新

沿用原owner私有Site，未扩大共享范围。最新正式Taro H5产物及模块截图总览已发布，原02总览保留。

- 页面总览：https://store-ledger-preview-1123-a7f6.dapperglade.chatgpt.site/review/iter03-06/index.html
- Site ID：appgprj_6b03e8fdd2048191b07a57a222d0aaa3
- 托管仓库提交：b7a8ebdc2d4e944568d794fa5943fe270cbe2684
- 部署：appgdep_6b04fcebb93c8191b230504525353835，状态succeeded
- 版本：appgprj_6b03e8fdd2048191b07a57a222d0aaa3~appgver_3acad2bdff308191af8c0b444a7bdcb3
- 产物：/workspace/shared/store-ledger-iter06-preview.tar.gz，与已推送提交的manifest/dist一致。

该地址仍是静态H5与实际页面截图总览，截图为隔离测试样例，不能在线记真实账；原NestJS/MySQL仍在当前云工作区，尚无可达生产后端/真实微信配置。未把截图称为可操作业务系统，未提供假身份或假API成功响应。主monorepo未提交/推送，只有独立静态托管仓库为此次更新提交。

本次已请求Codex侧栏打开03—06总览；工具返回queued，不据此声称浏览器已经完成打开。可直接点击上方私有总览地址。

## 2026年11月24日：易用性修订

原本人私有Site已更新正式Taro H5，并新增[简化版页面与前后对比](https://store-ledger-preview-1123-a7f6.dapperglade.chatgpt.site/review/usability/index.html)。旧03—06总览保留并增加最新入口。新总览包含老板/店员首页、录入/完成/他人确认、小屏、库存与货款的实际运行截图，均为隔离测试数据；不是模拟可记账系统。

发布返回succeeded，托管源码提交026e7de68bd6f21913385faae443f2915c50f44b，部署appgdep_6b0506cf057c819192af5176efe50d19，版本appgprj_6b03e8fdd2048191b07a57a222d0aaa3~appgver_46fc994dbcbc8191b82be9bc898dadba。权限仍仅原owner；只提交/推送独立静态托管仓库，主monorepo未提交/推送。构建归档与远端推送SHA对应，结构化记录见[发布证据](../design/usability-20261124/validation/publication.json)。静态托管的内网后端与真实微信限制保持原状。

## 2026年11月24日：ITER-07营业额与退款

同一owner私有Site已更新正式Taro H5（销售两条路由），并发布[07实际页面总览](https://store-ledger-preview-1123-a7f6.dapperglade.chatgpt.site/review/iter07/index.html)。10张截图为隔离真实前后端验证样例；此前usability/03—06/02总览保留，并在最近总览增加07入口。

托管源码提交4479bc8b2d4cc76e712a2bce4341e8d7c02533a2，部署appgdep_6b051151ca44819183f496f2dd66c154，版本appgprj_6b03e8fdd2048191b07a57a222d0aaa3~appgver_a0028b910d6c81919e1460c5a0880e93，状态succeeded。归档store-ledger-iter07-preview.tar.gz从推送的同一SHA打包，发布证据见[07 publication.json](../architecture/validation/iter07/publication.json)。

共享范围保持原owner-only，主monorepo未提交/推送；只有独立托管仓库为此次发布提交。静态总览不能在线记真实账，未连接内网Nest/MySQL或伪造真实微信登录；真实微信/手机和实际到账核销继续单列。

## ITER-08私有预览更新（2026年11月24日）

同一owner私有Site更新正式Taro H5（费用、工资、员工三路由），[08实际页面总览](https://store-ledger-preview-1123-a7f6.dapperglade.chatgpt.site/review/iter08/index.html)含11张隔离真实前后端截图，保留07及此前总览。静态托管仍没有可达生产后端，不能从登录页进入真实业务；看页面使用总览，不提供假微信登录。

托管源码提交13ed2024abc53d95a6ed0878aa8877400da12492，部署appgdep_6b0536ceb2d881918a2dc176282a8a5d，版本appgprj_6b03e8fdd2048191b07a57a222d0aaa3~appgver_918db6fd32308191860a121eb8e693b7，状态succeeded。归档来自同一已推送SHA，见[08发布证据](../architecture/validation/iter08/publication.json)。独立托管仓库才提交/推送，主monorepo未提交，受限数据库备份和.env未进入发布。

## ITER-10私有预览更新（2026年11月24日）

同一owner私有Site更新正式Taro H5（收付款、结算、账户三路由），[10实际页面总览](https://store-ledger-preview-1123-a7f6.dapperglade.chatgpt.site/review/iter10/index.html)含9张隔离真实前后端截图，保留08、07及此前总览，旧总览添加10入口。静态托管仍未连接可达生产后端，不能从登录页记真实账；不提供假微信登录。

托管仓库提交b2a0eb3799be41a68c7da07914db7fa3339d0f3b，部署appgdep_6b054334d13881919c65aa77d7e2c1f1，版本appgprj_6b03e8fdd2048191b07a57a222d0aaa3~appgver_d51f88ce0430819197f4ab8458803e08，状态succeeded；归档来自同一已推送SHA，见[10发布证据](../architecture/validation/iter10/publication.json)。未扩大观众范围，仅独立托管仓库提交/推送；主monorepo、受限备份和.env不进入发布。

## ITER-11私有预览更新（2026年11月24日）

同一owner私有Site更新正式Taro H5（31个实际路由，新增结账/更正两个路由），[11实际页面总览](https://store-ledger-preview-1123-a7f6.dapperglade.chatgpt.site/review/iter11/index.html)含11张隔离真实前后端截图，保留10、08及此前总览，旧总览增加11入口。静态托管仍未连接可达生产后端，不能从登录页记真实账，不提供假微信登录。

托管提交d5138963f8ab3a14ace9d0a23ac13fd957d3d04e，部署appgdep_6b0556107eac819184e7e7d6099850d9，版本appgprj_6b03e8fdd2048191b07a57a222d0aaa3~appgver_7d4c35cceae08191aaa2be95fab7f299，状态succeeded。归档来自同一已推送SHA，见[11发布证据](../architecture/validation/iter11/publication.json)。未扩大观众范围，仅独立托管仓库提交/推送，主monorepo及受限备份/.env不进入发布。

## ITER-12私有预览更新（2026年11月24日）

同一owner私有Site发布[12经营概览与报表总览](https://store-ledger-preview-1123-a7f6.dapperglade.chatgpt.site/review/iter12/index.html)，9张隔离实际页面截图与33路由正式H5产物；保留11及此前总览。状态succeeded，托管提交f1c453d98106d9db447bee3389ab3224dfc65cad，部署appgdep_6b055ea92d408191a632dd8a2421b462；归档与推送SHA一致，见[12发布证据](../architecture/validation/iter12/publication.json)。不扩大共享，不提交推送主monorepo，静态托管未接生产后端，不能在线记真实账。

## ITER-13私有预览更新（2026年11月24日）

同一owner私有Site发布[13导出、追溯与恢复总览](https://store-ledger-preview-1123-a7f6.dapperglade.chatgpt.site/review/iter13/index.html)，12张隔离实际页面截图及36路由正式H5产物。保留12及此前总览，旧总览添加13入口；静态托管未连接生产后端，不能在线记真实账。状态succeeded，托管提交374efb0ab1649c517ed88b798e2de6139a766759，部署appgdep_6b05662bce0c819186356286f4e1e28b，版本appgprj_6b03e8fdd2048191b07a57a222d0aaa3~appgver_d8901d8107a4819195637d40f9eab67c；归档来自同一已推送SHA，见[13发布证据](../architecture/validation/iter13/publication.json)。未扩大共享；只有独立托管仓库提交/推送，主monorepo/.env/数据库备份/实际工资与导出文件不进入发布。
