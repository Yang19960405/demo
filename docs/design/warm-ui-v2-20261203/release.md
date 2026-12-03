# 新版暖色 Web 发布

2026-12-03 用户明确“发布”，授权提交、推送和现有 CI/CD 的 frontend 发布。范围为新版主题、页面布局、原始素材、录入和导航适配及相应检查；没有后端业务、共享契约、依赖锁、数据库或发布代理变更。

发布前 origin/master 与本地 HEAD 同为 f487b571681d478a988049f79d21c0db72193147。最近可信生产为 ledger-48（前端 5903bc420d243ca7701329b9561b809954c4d34b），后端 8d02e29277256a6eeaa70d9f47cda570aba32642。

本地 Web 类型/构建、48 条浏览器和 57 条真实 MySQL 浏览器通过；最后档案只读库存展示补全 3 条全路由/权限复验。详见 validation.json、coverage.json 和仓库根 design-qa.md。

发布流程：固定本轮源码，推送 master，等待 CI 验证成品，然后执行 pnpm release:frontend 复用成品；只在收到对应 SHA/releaseId 的 healthy 且公网版本及实际页面资源核验后认定上线。原 output/ 目录中上一轮设计书交付文件保持本地，不混入运行包。

当前状态：发布进行中，尚未认定上线。
