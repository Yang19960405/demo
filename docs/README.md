# 项目文档导航

APK已更新为[橘猫图标0.1.2](deployment/android-icon-20261203/README.md)，[自有服务器下载](deployment/android-download.md)，仅frontend上线；新旧包匿名完整下载与手机尺寸核验通过。

最新调整：[概览零值参考、默认当前门店](design/report-defaults-20261203/README.md)。已上线ledger-59-a183de288c59，Android0.1.1-internal已构建并核验；下载与边界见该交接。

最新：[只按月汇总，人工与费用不折算每天](design/monthly-reports-20261203/README.md)。已联合上线ledger-54-4818f685cbe0，生产核验见同目录release.md。

最新前端方向：[2026-12-02 Web 改版与源码对照](design/web-ezbookkeeping-20261202/README.md)。用户已暂停小程序，当前 React + Vite；原双端时点与真实微信验收记录保留，不能覆盖最新决定。

首先遵守[最高优先级交互设计哲学：多展示，少操作](design/interaction-principles.md)，权威提示词位于根目录AGENTS.md。此原则适用于所有现有和后续模块。

最新模块：[14发布、恢复与验收交接](development/iter14-release.md)（按最新10人规模，日常专项与真实条件待验收）、[12经营概览与报表](development/iter12-reports.md)、[13导出、追溯与异常恢复](development/iter13-exports-trace.md)，实际验收状态见唯一任务清单。

最新交互修订：[03—06降低使用门槛：前后截图、实施和验证](design/usability-20261124/README.md)。

当前已有00工程基础、01身份代码/本地验证、02门店权限，以及03—06主题/配置/单据/采购库存、07销售与原单退款、08费用/工资/分摊、10收付款/核销/超市结算、11日月结/锁账/更正、12概览报表、13导出追溯的代码与本地验证；交接分别见[03](development/iter03-theme-ui.md)、[04](development/iter04-catalog.md)、[05](development/iter05-documents.md)、[06](development/iter06-purchases-inventory.md)。[02交接](development/iter02-access.md)与[验证报告](architecture/validation/iter02/report.md)记录真实范围；01真实微信、03手机及14最终交接保持待验收。

实施方式保持整体架构→登录注册→权限→逐模块方案/编码/验证。[任务清单](development/task-board.md)是唯一进度入口，当前11/15轮DONE（00、02、04—08、10—13）；01真实微信/03手机条件单列，09暂缓不计完成。Prisma当前环境的官方源码构建与实际ORM验证见01证据；旧下载403记录保留为历史。未实施的[模块工作页](architecture/modules/README.md)仍需在所属轮次细化。

最新交付：[CI/CD实现](development/ci-delivery.md) · [一次接入](deployment/ci-delivery.md) · [方案](deployment/ci-cd-plan.md) · [验证](architecture/validation/ci-delivery/report.md)。发布命令/签名成品/原生服务器代理及隔离演练已实现；真实GitHub授权和服务器首次接入/生产回执按任务清单单列。

## 阅读顺序

1. [原始需求与补充原文](requirements/original-requirements.md)：用户原话，只追加。
2. [产品需求初稿](requirements/product-requirements.md)：功能范围、权限、账目规则与可配置能力。
3. [待确认事项](requirements/open-questions.md)：开发前需要收敛的口径。
4. [UI 计划](design/ui-plan.md)：页面、状态、自有设计规范与适配。
   [独立主题模块](design/theme-module.md)：基础变量、语义、组件样式、默认主题、平台适配与后续全局修改规则；最小运行主题和平台生成已实现，完整公共组件在ITER-03完成。
   [完整 UI 设计稿 V1](design/ui-v1/README.md)：99张画板、可编辑SVG、PNG、104页PDF及交互说明。
   [按模块查看设计](design/ui-v1/modules/README.md)与[模块实施计划](development/module-plan.md)：10个功能模块加公共层，每包有独立PDF、设计ZIP、前后端职责、依赖与验收任务。
   [设计 Skill 选型与安装记录](design/skill-selection.md)记录本轮 UI 优化的工具来源、固定版本和适配依据。
   [数据录入交互方案](design/data-entry-interaction.md)记录白底、浅彩磨砂、无蓝色、苹果黑文字、简单文案、分步录入与动效边界。
5. [技术方案](architecture/technical-plan.md)和[目录说明](architecture/repository-structure.md)。
   [UI组件方案与星标门槛](architecture/ui-library-evaluation.md)：实际UI实现仓库必须超过3000星，taro-shadcn已排除；shadcn/ui不再是必须条件，主题独立于最终组件库。
6. [实施阶段](development/milestones.md)、[测试计划](testing/test-plan.md)、[部署计划](deployment/deployment-plan.md)。

## 文档权威与状态

- 原始记录保留事实与原话；需求初稿解释这些记录，未确认的假设必须保留标识。
- docs 的各专题文件是今后持续维护的当前方案。
- [此前完整实施方案归档](archive/2026-11-22-implementation-plan.md)是截至初始化的完整快照，已包含 shadcn/ui 要求，不作为第二份当前方案维护。
- [变更记录](decisions/change-log.md)记录新增决定、影响与依据。
- [Agent 约定](../AGENTS.md)约束后续助手的工作方式。

测试计划包含 T01 至 T40 共 40 条待执行业务用例，不能以文档或目录存在推断功能完成。



当前新增交付：[01登录与受邀加入](development/iter01-auth.md)、[本地验证报告](architecture/validation/iter01/report.md)、[AR-01引擎解决证据](architecture/validation/iter01/engine-provenance.md)。用户选择暂不提供微信/隐私配置，TECH/CODE/LOCAL完成，真实微信VERIFY/DONE保留待验收。

最新新增：[Web账号密码技术](architecture/modules/web-password.md) · [开发交接/验证](development/web-password.md) · [启动/负责人开户/部署](deployment/web-password.md)。


最新运维交付：[2026-11-30首次真实发布验收](deployment/first-release-20261130.md)，一条pnpm release已返回成功并核验精确服务器版本；异地备份/私钥独立保管及域名HTTPS未冒充完成。
