# ITER-04 基础配置与扣费规则

2026年11月24日。连续03—06目标中的配置轮。实际代码位于`packages/contracts/src/catalog.ts`、`apps/api/src/modules/catalog/`、`apps/miniapp/src/pages/catalog*`及`fee-rules`。只提供规则与试算，销售应收、实际扣费和结算在后继轮接入。

## 方案与实现

组织共用单位、原料/商品、供应商、两级花销分类和补充字段；从已授权门店进入，读取需view，管理需configure，停用门店禁止改配置。单位最多20字符，名称按组织唯一；原料与商品分开，同组织/类型名称唯一。原料基本单位一经建立不可更换，配置采购换算因子必须为正，基本单位因子必须为1；停用在用单位被拒绝。所有输入金额/因子传十进制字符串，服务端48位十进制计算，结果按要求舍入，数据库DECIMAL。

供应商联系方式仅录入/结算/配置人员可见，股东列表和详情过滤联系方式。分类最多两级，禁止循环及停用仍有启用子类的父类。补充字段提供文本、数字、日期、单选四种类型、必填、顺序及选项；不执行自定义脚本。新类型/选项和名称变更追加CatalogRevision，不覆盖旧快照。

扣费按门店、渠道、生效区间配置，费率留空待填，不写死6%。支持毛营业额或退款后净额作为基数，按日或按月对提供的汇总计算一次并舍入到分。区间为开始日包含、结束日不包含，允许无结束日；同店同渠道重叠拒绝。调整已有规则通过未来生效替代：保留旧率、截止旧区间、新建下一段，版本与修订原子提交。试算1000减100后按6%为54，应结846；按毛额则60。试算不是实际结算或资金到账。

创建保存requestId及请求摘要，重试不新增记录，同键异参409；修改使用version，旧表单409。配置写入通过统一门店门禁并持组织排他锁，串行化单位/分类关系和费率重叠检查，源变更与修订同事务。跨组织单位用复合外键及服务校验拒绝，无删除档案接口。

## 数据与接口

迁移`202611230003_catalog_rules`新增8表：catalog_units、catalog_items、item_units、suppliers、expense_categories、field_definitions、catalog_revisions、fee_rules。包括组织复合外键、名称/幂等键/版本唯一约束，以及因子、价格、费率和日期区间CHECK。没有经营种子或重建库。

API统一前缀`/api/v1/orgs/:orgId/stores/:storeId/catalog`：units/suppliers/categories/fields/items的列表、详情、创建和PATCH；`history/:kind/:id`仅配置人员读修订；`fee-rules`列表/创建、`fee-rules/preview`试算、`fee-rules/:id/replace`未来替代。搜索/状态过滤及UUID游标分页，每页最多50。错误包括INPUT_VALIDATION_FAILED、ACCESS_DENIED、VERSION_CONFLICT、IDEMPOTENCY_CONFLICT、CONFIGURATION_CONFLICT、RULE_OVERLAP。

页面采用已有白底/橙色/苹果黑主题，按原料、商品、供应商、单位、花销分类、补充字段分卡；原料编辑可新增单位及换算。基本资料编辑、独立扣费页均调用真实接口，草稿按用户/组织/门店/场景隔离、失败保留。选择器取消不改变表单。配置页只在负责人有配置权限时开放编辑；从当前门店卡进入。

## 验证和交接

实际命令及最终结果保存在`docs/architecture/validation/iter04/`，进度只在task-board维护。真实微信交换与真机仍不计为通过；本轮真实前后端测试只在测试DI替代微信网络交换，不开放生产测试身份。

回滚应用先备份，保留新增档案/修订和规则，不删表、不重写历史；调整通过新版本或未来规则完成。后继05从档案捕获单据快照，06从快照计量，不能随当前单位/价格改变旧账。主仓库不自动提交或推送。
