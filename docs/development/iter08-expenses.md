# ITER-08 费用、工资、宿舍与分摊

用户授权“完成08”，09按先前意向首版暂缓。本轮交付自定义费用、员工工资、跨店分摊、暂估转实际和必要的实际付款登记。技术规则见[费用方案](../architecture/modules/expenses-payroll.md)，实施状态只在[任务清单](task-board.md)维护；不自动启动10。

## 少操作、多展示

首页“记花销”直达。默认今天、本月、当前店；只有一个可用分类或员工时可见带出，用户填写金额即可继续。不存在的费用分类可在当前页面新增，不固定宿舍、水电等条目。

工资、分摊和暂估共用录入页，不为每张画板复制流程。所属月、跨店权重、已付款、备注和票据按需展开，必填补充字段始终显示。底部显示费用合计、分到各店的金额、所属月及下一步；只允许本人确认的老板一次“确认记账”，店员一次“交给负责人”，复核者看实际金额和拟登记的付款后确认。

暂估转实际明确显示原暂估冲回、实际金额和净变化。付款只登记已经发生的支付，界面显示尚未付款额，不默认已付款、不发起转账。票据自动保存后上传；失败保留选中的文件和当前单据版本，响应丢失使用同一命令安全重试。

## 代码、接口与数据

- `packages/contracts/src/expenses.ts`：费用输入与快照、分摊试算、员工、月汇总、应付与付款契约；金额与权重保持十进制字符串。
- `apps/api/src/modules/expenses/{service,controller}.ts`：员工维护、费用/工资策略、全门店授权、所属月、分摊、暂估冲回、汇总和每日推导。`AccessService.scopeFor`复用事务内授权；统一DocumentService保护详情、列表、审计、重试及私有票据。
- `settlements/service.ts`：同事务创建费用应付、冲回暂估待付、登记部分实际付款；付款不增加第二遍成本。采购应付及销售应收仍沿用原模块。
- `pages/expenses`、`pages/expense-edit`、`pages/employees`三条Taro路由；`features/expenses/shared.tsx`、`services/expenses.ts`及共用月份字段/动态补充字段。跨店来源以明确的来源店上下文查看，不静默改变当前选店。

复用 `/orgs/:orgId/stores/:storeId/workflow/documents` 的创建、保存、试算、finish、复核、审计与票据。新增同一org/store作用域下的 `/expenses/employees` GET/POST、`/expenses/employees/:id` PATCH、`/expenses/summary?month&cursor`、`/expenses/daily?month`、`/expenses/documents/:id/balance` GET及`/expenses/documents/:id/payments` POST。写入遵守requestId幂等/版本和现有错误契约，重复工资或替换暂估使用EXPENSE_CONFLICT。

增量迁移 `202611240004_expenses_payroll` 新建Employee、EmployeeStore、ExpenseCharge、ExpenseAllocation、ExpenseBalance、ExpensePayment、PayrollCycle七表，共45个模型、7条迁移。扩展共享单据枚举EXPENSE/PAYROLL，不改变采购/销售既有事实，不插入业务种子。

## 账目与权限

每笔费用只确认一次。工资3000按60/40分为1800/1200；100按三店平均分为33.33/33.33/33.34，按稳定店ID排序、前N−1向下取分、末店承接尾差。每日展示从月分摊推导，不写第二份日费用。明确填0与尚未填写分开处理。

暂估900转实际960新增−900/+960的分摊事实，累计960，旧待付归零、新待付960。跨期更正只调整当前开放记账月，原已关月成本不改。ExpenseBalance是当前待付控制，11/12不能用它代替历史关账快照。

员工与月份唯一控制防止重复发一份工资费用；暂估来源只能替换一次。写入在组织排他锁内重新鉴权，再检查全部目标店、账期、版本和本人复核策略；单据、分摊、工资月控制、待付、实际付款、审计和幂等同事务提交。

跨店分摊录入由有全部目标店相应权限的老板维护；另有全部目标店复核权限的负责人可复核。个人工资需要全部相关店的独立工资明细权限，保护贯穿单据、列表、附件、审计、试算、员工与付款。股东在授权店可以看工资合计，无明细权限时没有员工姓名、工资单ID或票据；普通跨店费用只向该店展示分到本店的金额，来源授权不足不开放原单。

## 验证、限制与回退

实际检查、截图和迁移证据见[08验证报告](../architecture/validation/iter08/report.md)。全部使用隔离随机MySQL库、一次性账号、真实NestJS与Taro；只有微信换码为测试依赖，没有公开假登录或真实工资样例。

本轮没有考勤、自动算薪、代发、税务申报或实际资金转账。完整核销/超市结算在10，锁账操作与受控更正在11，完整老板股东报表和导出在12/13；真实微信及iPhone/Android原生交互仍待01/03/14验收。私有页面总览是实际运行截图，静态H5尚未连接生产后端。

开发库迁移前受限备份，禁止reset和测试数据灌入。回退先停止08写入，备份并撤回入口/注册，保留新增表和不可覆盖的费用事实；有真实费用后不删表、缩枚举或删单冒充业务回退。尚无业务数据的隔离环境才能按外键逆序撤销结构。原monorepo不自动提交/推送，只有既有独立私有托管仓库按原授权更新。

## 实际交付结果

127项独立检查通过：16基础/客户端、88真实MySQL/前后端、23H5；先行6项08页面重复回归不多计。类型/API/微信/H5构建通过，7个Vant原生组件依赖已核对；11张实际截图已查看，机械设计检查无发现。开发库在0600受限备份后应用第7条迁移，无reset/业务种子。

[08私有页面总览](https://store-ledger-preview-1123-a7f6.dapperglade.chatgpt.site/review/iter08/index.html)已发布succeeded，保留原owner-only范围与旧总览。[发布证据](../architecture/validation/iter08/publication.json)记录独立托管仓库真实SHA和部署版本。源码包与微信导入包为`/workspace/shared/store-ledger-iter08-source.zip`、`/workspace/shared/store-ledger-iter08-wechat-preview.zip`，不含密钥、真实票据、数据库备份或依赖。任务清单已更新7/15；09首版暂缓不计完成，10未启动。
