# ITER-07 销售、营业额与退款

用户于2026年11月24日授权“开发07”。详细设计见[销售模块](../architecture/modules/sales.md)，唯一完成状态见[任务清单](task-board.md)。本轮不启动08，不替代真实微信和手机验收。

## 实现范围

- 当天总额与按商品两种主来源。按商品可只填金额，也可按实际数量/单位/单价计算，不强制条码、配方或数量。金额计算由服务端十进制完成，商品与原料分开。
- 同店、同营业日、同渠道首次过账确定主模式。SUMMARY仅一张已入账汇总，DETAIL允许同模式追加；不同方式不能混记。草稿可改方式，已经入账不直接覆盖或切换，完整受控冲销仍在11。
- 原单退款要求来源、原因、正金额和合法日期，累计不超原销售。退回/复核/本人确认遵守现有权限，已入账记录只读。这里记录经营退款，不发起真实支付，也不影响原料库存。
- 复用04的真实渠道扣费配置。NET_SALES退款冲回原扣费，GROSS_SALES退款不冲回原扣费；DAILY/MONTHLY按规则期间累计并只对累计金额舍入，单笔记录前后差额，避免分笔尾差。
- 规则快照、应收及跨期调整。缺少规则时不假定0扣费，过账明确拒绝；没有扣费也需配置0。实际到账、核销和结算差异仍属于10，不显示假到账。
- SALES补充字段在创建时捕获定义，必填项始终可见；商品名称/版本/单位因子在保存时捕获。后续停用/改名或新增字段不静默改旧单。销售复用私有票据上传下载与操作审计。

## 少操作、多展示如何落地

首页“记营业额”直接进入当天录入，默认“只记今天总额”；唯一渠道可见带出，用户只填一个金额即可看到扣费、预计应结、日期和渠道。老板已有本人复核权限时一个最终按钮记账；店员一个按钮交给负责人，对方看明细后一次确认。

按商品和数量单价按需开启；切换录入方式保留本页未提交内容，最终只记录当前方式。日期从销售列表继承，改日期时才展开。票据备注与低频明细按需展开；不能忽略的字段、原因和异常保持可见。

当天唯一渠道已经记过总额时，从首页或销售列表再次进入会打开原记录，避免让人重新填写后才提示重复。跨渠道和多种商品仍需明确选择。成功后可回门店或继续允许的记录；失败保留输入，同一命令可安全重试。

## 代码与接口

- `packages/contracts/src/sales.ts`：销售明细、日汇总、规则快照、试算、当日摘要和应收契约；`documents.ts`新增SALE/SALE_REFUND与sales内容、按组/日期筛选，创建可指定合法营业日。
- `apps/api/src/modules/sales/{service,controller}.ts`：来源、产品快照、金额、期间/规则、退款额度、计费控制与查询。`documents/posting.ts`新增DocumentContent扩展点，已有工作流仍拥有身份/作者/版本/状态/审计/私有附件。
- `settlements/service.ts`拥有最小销售应收与当期变动，SalesService生成来源Posting；app按类型选择销售或库存过账。原DocumentService采购路径保留，不能在销售内混填采购或实际付款。
- 前端 `pages/sales`、`pages/sales-edit`两条实际路由，`features/sales/shared.tsx`和`services/sales.ts`；首页和统一记录列表接入口，原单可直接进入退款。

复用 `/workflow/documents` 的create/save/preview/finish/actions/audit/files；新增GET `documents/:id/quote`供有权读取尚未入账单据的人看试算。列表支持`group=sales|inventory`和`businessDate`。新增GET `/sales/context?businessDate=...`、`/sales/receivables?cursor=...`、`/sales/documents/:id/posting`。所有地址仍在`/orgs/:orgId/stores/:storeId`内，不提供免登录销售接口。

通用错误使用422、403、404、旧版本/期间409；新增SALES_SOURCE_CONFLICT、REFUND_LIMIT_EXCEEDED、FEE_RULE_MISSING。写入requestId同键同参返回当前有权读取的结果；同键异参拒绝。

## 数据、事务与跨期

新增迁移`202611240003_sales_receivables`，扩展共享单据类型枚举并新建SalesSource、SalesFeeGroup、SalesReceivable、SalesPosting四表。沿用DECIMAL(18,2)金额；商品数量与单价以契约字符串验证20,6/24,8精度、名称和单位因子存入历史JSON快照。关键来源/单据/应收采用组织与门店复合外键，来源有store/date/channel唯一约束，Posting以documentId唯一。无既有经营数据回填或破坏性删除。

组织权限与在途撤权锁→门店写锁→原/新月份门禁→作者/状态/版本→主模式/退款额度→规则/累计控制→应收/Posting→状态/命令/审计，全部在同一事务。旧采购与销售共享店锁，避免并发记账穿透。试算只读，不预占主模式。

SalesFeeGroup的累计毛额、退款和已舍入费用是计费/防超退控制。SalesPosting是不可覆盖的当次变动，SalesReceivable是开放月份内的应收。跨月退款只在当前开放月写负向调整；原已关月的应收和原Posting不改。原组累计控制可更新以防多次退款和处理尾差，不把该累计控制当作已经关账的财务报表。

例：原月销售1000、按净额6%应收940，原月关闭后，本月退款100；本月记录费用-6、应收-94，原月应收仍为940，退款来源可追溯。相同开放月份的样例则累计净额900、扣费54、应收846。费用按原规则版本，不使用退款当天的新费率。

## 验证和发布

本轮测试使用隔离临时MySQL/一次性用户、真实NestJS/Taro请求，只有微信换码采用测试依赖；没有公开假登录或业务数据替身。结果、截图及实际命令追加于[验证目录](../architecture/validation/iter07/)，通过后更新任务清单，不以本文件存在宣告完成。

范围限制：实际微信身份、隐私/服务文本、手机键盘/安全区及原生文件选择/打开仍待01/03/14验收。静态私有页面总览是实际运行截图，不是可在线记真实账的生产后端。07未提供收银对接、配方扣库存、真实退款或资金到账。

回退时先停止新增销售写入并备份。兼容回退可保留新增表/数据和枚举，前端隐藏07入口、路由及应用注册即可；已有销售数据必须保留，不能用删表/删单撤回业务。尚无销售数据的隔离环境才可按依赖倒序移除新增结构并恢复旧枚举。应用开发库迁移前的本地受限备份不进入交付包。


## 本轮实际验收结果

110项独立检查通过：16基础/客户端、71真实MySQL/前后端、23H5。新增销售9项真实数据库和5项真实页面测试，最后局部提示修订后小程序类型/微信/H5构建及5项销售页面回归再次通过，重复回归不多计。`pnpm check`通过；H5入口体积有既有Webpack提示，不影响构建成功。已查看10张实际截图，机械设计检查无发现。

开发MySQL在0600本地备份后应用第6条迁移，无reset和业务种子；备份位于忽略的.cache/backups，不进入源码包或静态预览。完整命令、测试分解、限制与证据见[07验证报告](../architecture/validation/iter07/report.md)。进度6/15轮，下一轮08未启动。

最新私有预览已发布succeeded：[07页面总览](https://store-ledger-preview-1123-a7f6.dapperglade.chatgpt.site/review/iter07/index.html)，同一Site和原owner-only范围。实际构建与截图归档来自托管仓库已推送SHA，见[发布证据](../architecture/validation/iter07/publication.json)。源码包和微信导入包分别为`/workspace/shared/store-ledger-iter07-source.zip`、`/workspace/shared/store-ledger-iter07-wechat-preview.zip`，不包含密钥、数据库备份、依赖或实际经营数据。
