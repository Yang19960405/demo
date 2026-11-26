# 技术方案初稿

来源：此前生成的实施方案，已纳入 shadcn/ui 样式要求。本文件为仓库中的当前工作文档；更新时同步需求和相关专题，原始 Pages 完整快照见 [归档](../archive/2026-11-22-implementation-plan.md)。

# 七 技术方案初稿

本文件保留早期跨模块方向概览，当前整体基线以[ITER-00架构V1](overall-architecture.md)及ADR-0001为准。ITER-00已交付，后续按[任务清单](../development/task-board.md)和[模块文档](modules/README.md)逐轮细化、编码与验证；模块工作页仍未完成详细方案或业务实现。本轮版本与通过/阻塞边界见[验证记录](validation/iter00-report.md)。

## 技术选型

| 层级 | 建议方案 | 选择理由 |
| --- | --- | --- |
| 小程序前端 | Taro + React + TypeScript；项目自有主题模块 | 共享基础变量与theme独立管理语义/组件样式，平台层适配最终UI库；不强制shadcn/ui，不将Web DOM组件直接用于小程序 |
| 后端框架 | NestJS + TypeScript，首版使用默认 Express 适配器 | Node.js 生态主流选择之一，适合模块化、校验、鉴权和接口文档；“最火”无统一标准，不作排名保证 |
| 数据库 | MySQL 8.4 LTS，开发前核对服务商支持 | 事务适合库存过账、单据和经营核算 |
| ORM 与迁移 | Prisma，版本在技术验证时锁定 | 类型和迁移清晰；库存锁等操作必要时使用参数化 SQL |
| 文件 | 私有对象存储与短期授权访问 | 保存票据照片，访问按单据权限鉴权 |
| 运行与入口 | Node.js 届时受支持的 LTS、Docker、HTTPS 反向代理 | 统一开发测试生产配置，便于发布回滚 |
| 质量工具 | OpenAPI、ESLint、TypeScript、Jest 及接口集成测试 | 约束接口、计算规则和关键业务闭环 |
| 可选组件 | Redis 与异步任务队列 | 达到导出量或任务需求后再加，首版不强制引入 |

采用模块化单体后端；首版无需微服务或 Kubernetes。报表由服务端统一计算，前端不独立维护另一套成本或利润公式。

2026年11月23日最新要求：shadcn/ui不再必须，但独立主题模块必须保留；UI实现仓库仍须超过3000星，taro-shadcn候选已撤回。Taro UI与Vant Weapp满足门槛，但各有兼容/接入待验证项，尚未最终选库。见[组件方案](ui-library-evaluation.md)与[主题模块](../design/theme-module.md)。

## 系统关系

```mermaid
flowchart TD
    A["微信小程序 Taro 与 React"] --> B["HTTPS API NestJS"]
    B --> C["身份 门店权限 业务校验"]
    C --> D["销售 采购 库存 费用 结账"]
    D --> E["MySQL 事务与业务流水"]
    B --> F["私有票据与附件存储"]
    E --> G["经营报表与审计"]
    B --> H["日志 告警 备份任务"]
```

## 数据模型草案

| 领域 | 主要数据对象 | 关键字段与关系 |
| --- | --- | --- |
| 门店与用户 | organizations、stores、users、memberships、roles、permissions | 组织、门店、用户角色、可见范围、敏感权限；所有业务查询约束组织与门店 |
| 可配置字典 | products、materials、suppliers、categories、field_definitions | 商品与原料分开，类别层级、启停、字段类型及配置版本 |
| 通用单据 | documents、document_lines、attachments | 单号、门店、业务日期、状态、创建人、版本、凭证及冲销关联；各领域保留结构化明细 |
| 采购 | purchases、purchase_items、receipts、purchase_returns | 供应商、数量、单位、单价、验收、退货及关联应付 |
| 销售 | sales_days、sale_items、refunds | 门店、日期、渠道、录入模式、商品快照、数量单价可空、销售金额与退款 |
| 库存 | stock_balances、inventory_movements、stock_counts、transfers | 原料、仓位、数量、价值、计价单价、来源、过账顺序、调拨状态 |
| 费用与工资 | expenses、employees、payroll_entries、expense_allocations | 类别、所属期间、敏感工资、暂估实际、分摊依据与尾差 |
| 扣费与结算 | fee_rule_versions、fee_accruals、settlements | 生效范围、基数、费率、快照、应扣实扣、结算差异 |
| 收付款 | receivables_payables、cash_transactions、allocations | 应收应付、资金账户、实收实付、核销与往来方 |
| 结账与审计 | daily_closings、period_closings、audit_logs、idempotency_keys | 检查项、结账版本、操作原因、前后变更、幂等结果 |
| 扩展字段 | field_definition_versions、document_extra_values | 字段定义版本及受校验值；金额等核心字段不得藏进自由 JSON |

金额采用 DECIMAL，不使用 JavaScript Number 做账务累计；数量、单位成本保留更多小数位，展示与结算到分，尾差有指定归属。费率独立存储。所有表时间存统一时间戳，另保存按门店时区确认的业务日期。

业务单号、销售日模式、幂等键等建立唯一约束；库存按门店和原料建立唯一余额行。常用索引覆盖组织、门店、业务日期、状态、来源单据。附件引用和下钻查询沿用相同权限。

## 核心接口契约

| 接口组 | 代表操作 |
| --- | --- |
| 身份与授权 | POST /auth/wechat、GET /me/stores、用户门店授权 |
| 基础配置 | 商品、原料、费用类别、补充字段及费率版本 CRUD |
| 采购 | 采购创建与提交、验收入库、采购退货、应付查询 |
| 销售 | 日销售创建、逐商品明细、退款、扣点试算 |
| 库存 | 余额与流水、领用退回、报损、盘点、调拨发出与接收 |
| 费用工资 | 费用创建、工资记录、分摊、暂估转实际 |
| 收付款结算 | 超市应收核对、到账登记、供应商付款、核销与差异调整 |
| 复核与结账 | 提交、退回、过账、冲销、日结检查、月结与授权更正 |
| 报表 | overview、store-profit、sales-items、expense-details、inventory-as-of |
| 附件与导出 | 申请上传、绑定单据、授权下载、导出创建与状态查询 |

技术阶段为每个接口补齐请求响应、字段精度、错误码、权限、分页、排序、幂等及状态流转。明细列表与汇总复用同一统计过滤逻辑；错误响应提供明确的业务原因及请求编号。

## 关键一致性与安全设计

单据过账、库存流水、余额、成本及应收应付在同一事务中提交。库存扣减加行锁或条件更新，失败整体回滚。调拨分发出、在途、接收处理，并有取消或退回规则。写接口使用幂等键及数据库唯一约束，不能只依赖按钮置灰。

单据编辑使用版本号防覆盖；规则采用生效区间和不可变历史快照。报表缓存如有引入，需按过账和结账版本失效。导出、图片下载与接口明细都验证门店和敏感字段权限。

微信临时登录凭证只在服务端换取身份，OpenID 不等于业务授权；服务器签发短期访问凭证并支持会话失效。密钥放入环境变量或密钥服务，日志不记录令牌、完整票据或个人薪资。附件校验类型与大小，下载链接短时有效。

关键技术风险需要在开发前验证：历史补录与成本重算、并发扣库存、跨期退款、暂估冲回、规则版本冲突及共享费用尾差。

## 工程初始化补充

当前采用 pnpm workspace，锁定 pnpm 11.25.0，Node.js 24 LTS。初始仓库不安装 Taro、NestJS、Prisma 等应用依赖，不包含框架生成源码。数据库文件在 database/ 集中管理；进入技术验证时再确定 Prisma 配置、生成路径和具体依赖版本。详见 [目录说明](repository-structure.md)。

