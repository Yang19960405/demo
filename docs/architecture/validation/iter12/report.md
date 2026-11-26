# ITER-12实际验证报告

2026年11月24日。Node24/pnpm11.25、Nest12.6、Taro4.3.3、MySQL8.4、Prisma7.10.1。主monorepo未提交/推送，One/及.metadata/保留。

共203项独立检查＝16基础/客户端＋164真实MySQL/前后端＋23H5。14新增数据库、5新增页面已包含164中；最后布局调整重复的5页面、截图和升级探针不重复计数。类型/API/微信/H5构建、7个Vant原生组件和33路由通过。H5既有入口体积警告，构建成功，不声称生产性能验收。

| 实际检查 | 结果与证据 |
| --- | --- |
| pnpm check | 通过：[workspace-check.log](workspace-check.log) |
| node scripts/test-auth-database.mjs --reports --browser | 164通过：[cross-stack.log](cross-stack.log) |
| PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/usr/bin/chromium pnpm test:h5 | 23通过：[h5-tests.log](h5-tests.log) |
| node scripts/test-auth-database.mjs --reports --reports-ui | 最终5重复页面通过：[browser-final.log](browser-final.log) |
| node scripts/test-reports-upgrade.mjs | 带旧数据9→10通过：[upgrade-probe.log](upgrade-probe.log) |
| 备份后pnpm db:migrate | 第10条三索引迁移成功：[development-migration.log](development-migration.log) |
| 实际截图与机械检查 | 9张已查看，机械0发现：[ui-detect.json](ui-detect.json) |

基准账实际得到：净900、领用280、毛利620、合同扣54、费用180、经营利润386、预计应结846；截止库存25kg/280。实际收付及采购不再计经营成本。旧记录保持原值，单据/库存/费用索引新增不回填经营数据。独立升级探针保留原采购付款20、应付80、账户名、已锁月版本7以及负值CHECK，结束清理。

新增14数据库用例覆盖：基准账、缺失与明确0、月费用每日尾差和子区间、时点库存、商品未知数量/历史名称/未分商品退款、授权多店合计及显式越权整次拒绝、工资汇总/资金隐私、52条明细50+2分页与旧token、结算差额冲销只计一次、暂估900→实际960→更正980、销售1000→1200带符号冲销、非法未来/过长日期无期间副作用、有效月结认证/重开失效、单店工资明细授权不能读跨店共享工资原单。原01—11回归都在164中。

新增5真实页面覆盖：基准概览/销售明细/原单、每日/分类/库存/商品缺录、全部门店对比与选店不改录入workspace、股东工资只看汇总、缺失与小屏/筛选错误保留。320/390/1280无横向溢出，快捷触控至少48。真实业务使用隔离MySQL/Nest/Taro，只有微信交换为测试DI；23H5还包括已有契约替身，不把它们都说成数据库业务。测试库与一次性用户结束清理，开发库不灌经营种子。

| 场景 | 实际截图 |
| --- | --- |
| 经营概览与利润推导 | [01-overview-profit.png](01-overview-profit.png) |
| 销售明细与原单 | [02-sales-drilldown.png](02-sales-drilldown.png) |
| 每天的账 | [03-daily-ledger.png](03-daily-ledger.png) |
| 费用分类 | [04-expense-categories.png](04-expense-categories.png) |
| 截止库存 | [05-cutoff-stock.png](05-cutoff-stock.png) |
| 授权门店对比 | [06-store-comparison.png](06-store-comparison.png) |
| 工资汇总权限 | [07-shareholder-summary.png](07-shareholder-summary.png) |
| 缺失不是0 | [08-missing-data.png](08-missing-data.png) |
| 320小屏 | [09-small-screen.png](09-small-screen.png) |

备份与SHA见[results.json](results.json)，0600受限目录，不进入交付。规则/限制/接口/回退见[12交接](../../../development/iter12-reports.md)。私有Site静态截图与正式H5不代表生产后端已接通，发布证据见[publication.json](publication.json)。真实微信、正式协议、手机与生产量级待14验收。09暂缓，按授权接着13，不自动开始14。
