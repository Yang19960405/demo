# 新版暖色 Web 发布

2026-12-03 用户明确“发布”，授权本轮 frontend 独立发布。仅更新 React Web 主题、布局、插画、录入和导航适配；没有后端、共享契约、数据库迁移、依赖或发布代理变更。

## 本轮版本

| 项目 | 记录 |
| --- | --- |
| 源码 | `858f73d37c6ae365f15468f4a47029a1de0bc438`，已推送 master |
| CI | [47060279215](https://github.com/Yang19960405/demo/actions/runs/47060279215)，成功 |
| 签名发布 | [47061093738](https://github.com/Yang19960405/demo/actions/runs/47061093738)，成功，复用 CI 成品 |
| 发布 ID | `ledger-51-858f73d37c6a` |
| Deployment | `8249831841` |
| Request | `7bc97a16-34ba-48bd-a8cc-5d6e507ff3eb` |
| 前置前端 | `5903bc420d243ca7701329b9561b809954c4d34b`（ledger-48） |
| 保持的后端 | `8d02e29277256a6eeaa70d9f47cda570aba32642` |
| 成品 | frontend 归档 4,998,349 字节；CI artifact ZIP 5,001,245 字节 |

CI 完成类型检查、生产构建、48 条浏览器及 57 条真实隔离 MySQL 浏览器回归、发布协议检查和前端实包检查。成品只含 Web，不打包 API/MySQL。公开发布清单与签名已在云端重新核验，前置版本与现网相符；下载清单 HTTP 200。

## 上线确认

**已上线并核验通过。** `pnpm release:frontend` 返回 0。服务器于北京时间 2026-12-03 16:01:43 返回 download、16:01:47 返回 preflight、16:01:48 返回对应完整源码 SHA 与 releaseId 的 healthy 成功回执。

从 15:49:57 queued 到 healthy 等待 11 分 51 秒。本轮曾检查到 SSH 22 拒绝连接、尚无接收回执，因此请求用户补充服务日志；请求发出后原自动重试完成，已明确告知无需再提供日志。没有重新打包、重发或修改服务器传输策略；具体等待原因仍未获服务器日志证明，不宣称网络故障已修复。

公网核验见 [production-status.json](production-status.json)：

- `/version.json` 为 `858f73d37c6ae365f15468f4a47029a1de0bc438`。
- 后端版本保持 `8d02e29277256a6eeaa70d9f47cda570aba32642`，live/ready 均 200。
- 实际主 JS/CSS、经营概览、工作台、费用和档案页面资源均 200，新版主题与组件样式已确认。
- 橘猫大小图及店铺插画与用户原始文件 SHA256 一致。
- 生产匿名登录页 390×844 Chromium 检查通过：14px 正文、暖白背景、插画加载、无横向溢出或 JavaScript 异常；截图见 [production-login.png](production-login.png)。

本轮仅前端成品切换，无后端重启、迁移或数据库备份。没有在生产写入测试账目，也没有以匿名页面检查代替登录后业务验收或 iPhone/微信真机测试。

本地实现验证见 validation.json、coverage.json、仓库根 design-qa.md；这些是发布前快照，不代表生产验收。原 output/ 中历史设计书保持本地，不混入运行包。
