# 数据关系总图与隔离约束

ITER-00概念级ER，2026年11月23日。用于确定所有权和跨模块关系；不是数据库迁移或已实现Prisma schema。详细字段、索引和迁移在[模块方案](modules/README.md)随轮次补齐。

## 身份、组织与配置

```mermaid
erDiagram
  USER ||--o{ WECHAT_IDENTITY : binds
  USER ||--o{ SESSION : has
  USER ||--o{ MEMBERSHIP : joins
  ORGANIZATION ||--o{ MEMBERSHIP : includes
  ORGANIZATION ||--o{ STORE : owns
  MEMBERSHIP ||--o{ ROLE_GRANT : receives
  ROLE ||--o{ ROLE_GRANT : defines
  ROLE ||--o{ ROLE_PERMISSION : grants
  PERMISSION ||--o{ ROLE_PERMISSION : names
  MEMBERSHIP ||--o{ STORE_ACCESS : permits
  STORE ||--o{ STORE_ACCESS : scopes
  ORGANIZATION ||--o{ INVITE : issues
  INVITE ||--o{ INVITE_REDEMPTION : records
  ORGANIZATION ||--o{ PRODUCT : defines
  ORGANIZATION ||--o{ MATERIAL : defines
  MATERIAL ||--o{ UNIT_CONVERSION : uses
  ORGANIZATION ||--o{ SUPPLIER : maintains
  ORGANIZATION ||--o{ CATEGORY : defines
  ORGANIZATION ||--o{ FIELD_DEFINITION_VERSION : versions
```

微信身份唯一键至少包含应用标识与openid，不能假定跨AppID的openid相同；unionid如可用作为附加关联，不作为首发必须条件。用户身份是全局对象，经营关系由membership明确归属组织。邀请先定义组织和允许加入范围，消费后记录加入结果，不能由客户端自行选角色或组织。

## 单据、库存、费用与资金

```mermaid
erDiagram
  ORGANIZATION ||--o{ DOCUMENT : owns
  DOCUMENT ||--o{ DOCUMENT_LINE : contains
  DOCUMENT ||--o{ REVIEW_DECISION : reviewed
  DOCUMENT ||--o{ POSTING_EVENT : commits
  DOCUMENT ||--o{ ATTACHMENT_LINK : references
  ATTACHMENT ||--o{ ATTACHMENT_LINK : linked
  DOCUMENT ||--o{ AUDIT_ENTRY : records
  DOCUMENT ||--o| PURCHASE : specializes
  PURCHASE ||--o{ RECEIPT : receives
  PURCHASE ||--o{ PURCHASE_RETURN : returns
  DOCUMENT ||--o| SALE : specializes
  SALE ||--o{ REFUND : adjusts
  SALE ||--o{ FEE_ACCRUAL : accrues
  STORE ||--o{ SALES_DAY_MODE : selects
  FEE_RULE_VERSION ||--o{ FEE_ACCRUAL : snapshots
  POSTING_EVENT ||--o{ INVENTORY_MOVEMENT : generates
  MATERIAL ||--o{ STOCK_BALANCE : balances
  STORE ||--o{ STOCK_BALANCE : holds
  DOCUMENT ||--o| STOCK_COUNT : counts
  DOCUMENT ||--o| STOCK_TRANSFER : transfers
  STOCK_TRANSFER ||--o{ TRANSFER_RECEIPT : receives
  DOCUMENT ||--o| EXPENSE : specializes
  DOCUMENT ||--o| PAYROLL_ENTRY : specializes
  EMPLOYEE ||--o{ PAYROLL_ENTRY : earns
  EXPENSE ||--o{ EXPENSE_ALLOCATION : allocates
  PAYROLL_ENTRY ||--o{ PAYROLL_ALLOCATION : allocates
  POSTING_EVENT ||--o{ RECEIVABLE_PAYABLE : recognizes
  RECEIVABLE_PAYABLE ||--o{ CASH_ALLOCATION : settles
  CASH_TRANSACTION ||--o{ CASH_ALLOCATION : funds
  CASH_ACCOUNT ||--o{ CASH_TRANSACTION : records
  STORE ||--o{ PERIOD_CLOSING : closes
```

每种正式单据以document承接统一状态/版本与审计，领域表保存结构化细节；不用任意JSON代替采购明细、工资或库存。POSTING_EVENT是一次领域过账操作的唯一来源标识，不是法定会计总账。采购、收货、退货、退款、调拨等可以有明确关联的独立单据，不能靠覆盖原明细表达全部历史。

图中的概念名不提前绑定最终表名或一对一实现策略。领域必须能从库存/费用/往来追溯到具体来源操作和单据版本；同一原单的不同合法收货/调整操作有各自operationId，不能只凭documentId去掉所有后续合法操作。

## 跨表必须遵守的约束

| 约束 | 技术基线 |
| --- | --- |
| 组织隔离 | 经营表携带organizationId；跨经营表关联使用同组织复合外键或等效可验证约束，禁止只验“id存在” |
| 门店隔离 | 普通经营单据明确一店；门店、原料余额、资金与人员关联均校验组织与店范围 |
| 共享费用 | 分摊父单可为组织级，分摊行绑定门店；门店报表使用对应分摊行，不再加父单金额。限制股东只看授权分摊，不借父单泄露其他店或个人工资 |
| 门店调拨 | 显式保留调出店、接收店和在途；按动作分别校验发出/接收权限，不把组织内另一店库存直接当已收货 |
| 销售来源 | 同店、营业日、渠道的主记账模式唯一；汇总由选定来源生成，不能同时累计独立日汇总和商品明细 |
| 库存余额 | 同组织、门店、原料（首版无复杂仓位）唯一；变动由来源操作+行唯一，余额与流水在同一事务 |
| 债务与核销 | 应收应付唯一关联来源过账；核销行分别关联债务和实际资金流水，累计不可超过可核销余额 |
| 规则版本 | 费率适用店/渠道/期间不重叠；单据保留适用基数、费率、舍入及名称快照，不用当前规则覆盖历史 |
| 幂等/版本 | 幂等键按组织、调用者、操作作用域唯一；同键请求摘要一致，单据编辑用期望版本，过账事件另有来源唯一约束 |
| 删除 | 引用中的档案停用，已过账单据冲销/调整；不通过物理删除制造无来源余额 |

分摊、调拨和多店报表不能简单套用storeId可空就不校验的通用过滤器。文档范围由单据类型和相关门店集合确定，接口与报表按[权限模型](security-model.md)处理。

## 公共字段与索引方向

对外ID使用不透明字符串UUID，不用可被JS舍入的长整型ID；内部存储编码在模块schema细化时确定，但所有契约保持字符串。经营对象携带组织、创建/更新人、UTC时间、版本；单据另有营业日、类型、来源、状态和必要快照。

列表索引优先组织/门店/营业日或状态/稳定ID；库存索引覆盖门店原料，往来覆盖方向/未结状态/来源，审计覆盖来源与时间。实际组合以本模块查询与EXPLAIN确认，不预先建立大量无用索引。

金额、数量、单位成本与费率的跨层表示见[计算和事务](transaction-and-calculation.md)。每轮迁移采用可兼容增量；不会在本轮生成几十张尚未实现的业务空表。
