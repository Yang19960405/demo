# 月度经营汇总发布记录

**成品和签名发布成功，生产上线尚未确认。** 本次用户“发布”已授权联合发布；源码 `4818f685cbe0584c4bd6e611e926dc8ef2541831` 已推送 master。发布 `ledger-54-4818f685cbe0` / Deployment `8252450764` 当前仍是 `ledger:ledger-54-4818f685cbe0;sha:858f73d37c6ae365f15468f4a47029a1de0bc438;step:download`；不能把CI或GitHub Release成功说成服务器已更新。

## 已完成

- [CI47079266511](https://github.com/Yang19960405/demo/actions/runs/47079266511)成功：52项隔离Web、145项真实MySQL业务、58项真实库UI，以及类型/构建、旧库升级、发布协议、实际成品检查和PM2/MySQL加密恢复演练。
- [签名发布47081048595](https://github.com/Yang19960405/demo/actions/runs/47081048595)成功，复用同一CI成品，没有重新构建。
- Artifact15705378551，ZIP168,056,335字节；digest `e4f9f0af9fa6ce60043a1fc35c727138c49c6f4e629cd21b946684d1bb642adf`；签名归档168,514,892字节。清单/签名已重新核验。
- 仅提交月报前后端/契约/测试/文档，未捎带原工作区的Android代码、依赖、根锁文件或工作流；旧APK未重打。无新增数据库迁移，不重写历史账。

## 当前阻塞

命令 `pnpm release:all` 等待服务器回执20分钟超时返回1，已继续跟踪同一次发布，没有再次运行发布或创建第二个部署。服务器于10:00:43 UTC（北京时间18:00:43）返回download，尚无healthy。实际状态及公开版本记录见[production-status.json](production-status.json)。

已检查公网Web/API与live/ready：仍是旧前后端、服务正常，没有生产测试账目写入。22端口连接被拒绝，未取得SSH执行通道。用户随后提供systemd日志：18:15:39达到15分钟服务上限被SIGTERM，18:22:40重试报“附件下载网络暂不可用”，确认附件通道异常，尚无更底层网络诊断；不能宣称已修复网络或将现网称为新月报。

## 继续方式

接续查询Deployment `8252450764`，不要因文档提交重发。只有其精确healthy且公网Web/API均为 `4818f685cbe0584c4bd6e611e926dc8ef2541831` 后，才能执行本轮线上资源/匿名移动端检查并勾选REPORT-MONTH.PRODUCTION；原服务器定时器仍可自动完成同一次发布。

## API接续工具（服务器尚未执行）

`deploy/bootstrap/retry-release.py`仅允许ledger-54，改从GitHub API附件入口下载，最多四次尝试、断点续传和有界等待。继续使用已安装Agent的锁、签名、公钥、摘要、前置版本、备份、迁移与健康门禁，不修改Agent/配置/systemd、不接受其他发布或非GitHub目标、不转发Token到附件CDN。失败保留现有应用，成功仍写同一个Deployment回执；不宣称今后网络稳定性已修复。

8项工具检查、原有21项发布协议检查通过；已实测API清单/签名与原验证附件逐字节一致。需要有root控制台的人执行一次，云环境SSH22仍拒绝，AI无法代替在目标机执行。

接续工具已推送在源码`11b22ecf448e75b7f020e8d45a7cdd1ea5d2ab00`，SHA256`7a1bad97fb495d837d900326e125ed3ff7b13e51df59e0b7d2f2830b425290e1`；API下载到的工具与该摘要一致。命令已交给用户root控制台，尚未收到执行结果；云端能下载小附件不等于目标机附件网络已修复。修复工具这次push触发的CI47086824419仍在运行，不是新生产发布，不要把该工具源码当月报生产SHA。
