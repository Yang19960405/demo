# Monorepo 结构说明

当前前端：React + Vite，目录 `apps/miniapp` / workspace 名沿用以保持发布和测试路径兼容；`src/main.tsx` 为浏览器入口，`platform/` 提供原生 HTML、Hash 导航、存储与请求；`styles/theme/web.ts` 承接独立主题。小程序入口与平台依赖已从当前构建退出。API、contracts、数据库目录不变。详见 [本轮交接](../design/web-ezbookkeeping-20261202/README.md)，下方 Taro 双端目录叙述是历史阶段。

当前02增量：apps/api/src/modules/access提供统一门禁和管理接口；miniapp/features/stores与7个页面提供选店/门店/成员/邀请场景，services/access和workspace-storage提供真实接口及隔离存储；contracts/access为唯一跨端权限契约；数据库新增规则/审计及增量迁移。见[02交接](../development/iter02-access.md)，下方00时点说明保留历史。

## 工程选择

使用 pnpm workspace 统一管理应用与共享包，一个仓库、一份 pnpm-lock.yaml。当前已加入00正式工程基础、锁定框架依赖和可执行dev/build/test命令；不预置Turbo。详见[00编码交接](../development/iter00-foundation.md)及根README。下方原目录树保留领域预留位置，已实现文件以各应用/包README为准。

仓库根目录为本项目工作区。既有 One/ 是 Java 示例，.metadata/ 为旧工程元数据，两者保持原样，排除在 pnpm 的 apps/* 与 packages/* 匹配之外。

## 完整结构与职责

```text
.
├── apps/
│   ├── miniapp/
│   │   ├── src/
│   │   │   ├── pages/
│   │   │   ├── components/
│   │   │   ├── features/
│   │   │   ├── services/
│   │   │   ├── stores/
│   │   │   ├── styles/
│   │   │   │   └── theme/     平台生成的主题与导航；组件库适配待ITER-03
│   │   │   └── assets/
│   │   ├── package.json
│   │   └── README.md
│   └── api/
│       ├── src/
│       │   ├── common/
│       │   └── modules/
│       │       ├── auth/
│       │       ├── stores/
│       │       ├── catalog/
│       │       ├── purchases/
│       │       ├── sales/
│       │       ├── inventory/
│       │       ├── expenses/
│       │       ├── payroll/
│       │       ├── settlements/
│       │       ├── closing/
│       │       ├── reports/
│       │       ├── files/
│       │       └── audit/
│       ├── package.json
│       └── README.md
├── packages/
│   ├── contracts/
│   │   ├── src/
│   │   ├── package.json
│   │   └── README.md
│   ├── design-tokens/
│   │   ├── src/
│   │   ├── package.json
│   │   └── README.md
│   └── theme/
│       ├── src/
│       │   ├── presets/
│       │   ├── semantic/
│       │   └── components/
│       ├── package.json
│       └── README.md
├── database/
│   ├── schema/
│   ├── migrations/
│   ├── seeds/
│   └── README.md
├── docs/
│   ├── requirements/
│   ├── design/
│   ├── architecture/
│   ├── development/
│   ├── testing/
│   ├── deployment/
│   ├── decisions/
│   ├── archive/
│   └── README.md
├── tests/
│   ├── integration/
│   ├── e2e/
│   ├── fixtures/
│   └── README.md
├── deploy/
│   ├── docker/
│   ├── nginx/
│   ├── environments/
│   └── README.md
├── package.json
├── pnpm-workspace.yaml
├── pnpm-lock.yaml
├── .npmrc
├── .nvmrc
├── .editorconfig
├── .gitignore
├── AGENTS.md
├── agent.md
└── README.md
```

00已实现API工程入口、健康检查、小程序工程验证页、contracts、design-tokens和theme，包有真实exports与构建产物。未实施的业务目录仍以.gitkeep预留，不能当作功能完成。新增scripts/提供本地配置生成，tsconfig.base.json共享严格类型规则。

## 依赖边界

设计与开发模块的归属见[模块实施计划](../development/module-plan.md)。模块包位于docs/design/ui-v1/modules，只包含设计与交接文档；不新增工作区、微服务或业务源码。前端计划在既有features下承接场景，后端复用既有领域模块；身份、字典、计价、应收应付和权限各有唯一责任，不按画板数复制服务。

实施轮次与完成状态统一见[任务清单](../development/task-board.md)。整体架构位于docs/architecture/overall-architecture.md，各模块技术工作页位于docs/architecture/modules；按当前轮细化方案后同步编码、验证与进度，不一次性预写全部模块详细设计。

- miniapp 和 api 已通过workspace:*依赖contracts；小程序消费theme，theme消费design-tokens，均有真实源码和导出。
- contracts 只能包含框架无关的接口契约；不可从 API 的内部模块或 ORM 推导客户端运行时依赖。
- design-tokens 只能包含跨端设计变量，不直接依赖 Taro、React DOM 或 shadcn/ui 组件运行时。
- theme负责项目自有语义、组件状态和默认主题，不绑定第三方UI库；平台映射集中在miniapp/src/styles/theme。详细职责与改全局样式的方式见[主题模块](../design/theme-module.md)。
- 应用之间不直接导入源码，共享内容必须经过 packages 的明确契约。
- 数据库模型、迁移和种子集中在 database/，只由服务端或运维受控访问；前端不接触数据库。
- 根tests/foundation已有主题/边界测试，tests/integration已有真实数据库健康检查；API测试就近放apps/api/test。业务端到端测试随对应轮次补充。
- 没有创建 apps/admin。若用户以后授权 Web 管理端，再单独建立工作区、消费同一主题契约并选择适合的Web组件库。

## 当前运行配置

用户随后授权“开始00出码吧”，此前只做骨架的限制已被本轮授权更新。根README列出真实install/dev/build/typecheck/test与本地数据库命令；已引入NestJS、Taro和TypeScript配置，不增加未验证CI/CD或假业务模板。Prisma只保留datasource/generator，官方native engine下载403仍待解决。

## 文档与变更规则

[原始需求](../requirements/original-requirements.md)保留原话，仅追加。专题文档为当前需求与方案；[完整归档](../archive/2026-11-22-implementation-plan.md)保留导出快照。不要同时将归档和专题文档维护为两份当前方案。

新增业务决定记入 [变更记录](../decisions/change-log.md)，并同步受影响的需求、UI、技术、测试与部署说明。完整规划中仍有待定项，不表示全部需求已经确认。



## H5补充结构

同一apps/miniapp增加src/index.html、h5配置、styles/theme平台入口和platform-button/index.h5.tsx；不新增apps/admin。构建输出dist-h5，微信输出dist；生成样式与构建目录均忽略。根playwright.config.ts与tests/e2e/h5-preview.spec.ts提供真实H5检查。详见根README和H5验证报告。

## ITER-03—06实际增量

miniapp/pages新增components、catalog/catalog-list/catalog-edit/fee-rules、documents/document-edit/workflow-settings、inventory/payables；features/ledger复用统一录入/列表样式，services/files按H5/微信适配实际传输。API/modules/catalog、documents、inventory与settlements分别维护档案、工作流/票据、库存计价和往来/付款；通过同一事务协作。contracts新增catalog/documents/inventory，theme保留独立平台无关契约。

数据库增量至34模型，正式迁移及实际报告在各轮交接。PRODUCT.md/DESIGN.md记录既有用户确认事实与主题，不另起设计分支。预存One/和.metadata/保持原样；源码、数据库备份、私有票据与静态预览产物按现有边界区分。

## ITER-07增量

新增共享sales契约、API sales模块、DocumentContent类型内容扩展点与销售/库存过账派发，SettlementsService最小销售应收协作；前端sales/sales-edit两路由、features/sales共用展示和services/sales真实请求。新增SalesSource/SalesFeeGroup/SalesReceivable/SalesPosting及增量迁移。具体职责与事务见[07交接](../development/iter07-sales.md)，没有新增独立Web后台或更换Taro/Vant/自有主题。

## ITER-08增量

contracts新增expenses；API expenses模块维护员工、费用/工资策略、分摊、暂估调整及汇总，settlements新增最小费用应付/实际付款。DocumentService统一敏感原单/列表/票据/审计门禁，AccessService.scopeFor在同事务检查跨店权限。前端expenses/expense-edit/employees三路由及features/expenses、services/expenses、共用月份字段和动态字段。新增七表和第7条迁移，当前45模型。见[08交接](../development/iter08-expenses.md)；09暂缓不删既有库存模型。

## ITER-10增量

contracts/finance定义正式结算/核销/现金与账户契约及前端本地草稿契约；API finance模块扩展原settlements，维护超市核对与差额、实际到账/退给超市、供应商退款、起点与合并查询流水。原采购/费用付款仍由settlements拥有，共用account-date门禁与名称快照；expenses汇总/日视图纳入结算调整一次。前端finance、settlement-edit、funds三路由，features/finance和services/finance复用自有主题。七表第8条迁移，当前52模型，见[10交接](../development/iter10-settlements.md)。未新增银行直连、真实转账、独立Web后台或第二套资金账户。

## ITER-11实际增量

`packages/contracts/src/closing.ts`为日月结/更正的跨端契约；`apps/api/src/modules/closing`实现缺项/快照/受控重开/冲销与命令防重，复用原领域的事务内过账，不复制库存、工资或资金事实。`apps/miniapp/src/pages/{closing,correction}`是两个平台路由，`features/closing/shared.tsx`与`services/closing.ts`承接共享卡片和API。第9条迁移新增六表，累计58模型；31个Taro路由。真实测试、升级脚本与截图见[11交接](../development/iter11-closing.md)。

## ITER-12/13实际增量

reports领域以统一Decimal投影销售/成本/费用/现金/时点库存，exports领域复用该查询生成权限快照与XLSX/CSV；trace只读当前可见来源/审计。新增Taro reports、report-entries、exports、activity、trace五路由，累计36；60模型/11迁移，13两张导出表不改源事实。平台H5文件查看/下载隔离在.h5.ts，微信不依赖DOM，ExcelJS仅服务端。脚本test-reports-upgrade、test-exports-upgrade与purge-exports均有实际命令证据，见[12交接](../development/iter12-reports.md)/[13交接](../development/iter13-exports-trace.md)。

## ITER-14实际增量

`deploy/docker/Dockerfile`拆分API与H5构建，生成API/迁移/HTTPS三镜像；生产Compose持久数据库/私有文件/认证公钥/证书。`scripts/ops`放部署与恢复、TLS和数据库公钥卷初始化、监测及隔离压测；`apps/api/src/ops`为可在生产镜像运行的初始化/到期清理命令。runtime-environment/config/health/http负责挂载配置、生产门禁、维护与安全日志；access/reports/documents补一致只读与批量读取。新增release单元/集成与百万行压测，没有业务表/迁移或新UI路由。运维与试点文档在docs/deployment，完整验收状态只看task-board。

## 2026-11-30 AUTH-WEB增量

在auth内新增password-crypto/service/controller/initialization及受控ops/password-admin，不另建服务；contracts/password.ts提供输入与返回契约。PasswordCredential为第61模型，第12迁移，沿用User/Session/RefreshCredential和AccessService。H5登录使用原login入口，新增password-change/password-account两路由（累计38）；复用自有主题、角色/门店授权卡片，密码不进入workspace草稿。微信入口保留。技术/命令与证据见[Web账号密码交接](../development/web-password.md)。
