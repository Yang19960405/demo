# 验证范围

- `pnpm test`：API 配置/HTTP 请求号/错误/依赖故障/关闭，以及主题单位和平台无关边界；当前4个 node:test 测试。
- `pnpm test:db`：本地 .env 对应的真实 MySQL 就绪与错误凭证检查，需先启动数据库，不写业务数据。
- `pnpm check`：类型检查、以上不依赖数据库的测试和完整构建。

foundation/ 是工程基础测试，integration/database.test.mjs 为真实数据库集成；e2e 和 fixtures 保留后续业务位置。T01—T40目前仍未执行，微信工具/真机和部署未验收。最新证据见[00工程报告](../docs/architecture/validation/foundation/report.md)。


新增 `pnpm test:h5`：5项真实Chromium检查，覆盖320/390/1280宽度、真实API、失败重试、键盘与加载禁用。需先启动API和H5，Playwright浏览器安装/系统Chromium配置见根README。`pnpm check`包含两端构建，不自动启动有外部依赖的浏览器套件。


## ITER-01当前检查

- pnpm test：11项，包含3个API基础/微信交换单元、2个主题/边界、6个客户端刷新/账号竞态。
- pnpm test:auth：隔离真实MySQL迁移及10项Auth集成，另含受控CLI烟测；微信交换使用测试依赖注入，不是微信真实链路。
- pnpm test:h5：9项浏览器检查，包含4项登录/帮助/未登录跳转和5项基础回归；需API/H5已启动。

test:auth清理本次随机测试库/账号，不reset开发库。真实微信、真机、T01—T40全量业务用例不因此标通过。[01报告](../docs/architecture/validation/iter01/report.md)保存实际范围。
