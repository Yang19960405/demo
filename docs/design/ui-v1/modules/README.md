# 按开发模块查看设计稿

把99张画板整理为**10个功能模块 + 1套公共组件与状态**。每张画板只归属一个模块，编号和设计内容保持不变。每包提供独立PDF、可编辑SVG、PNG、页面说明，以及前后端责任和验收任务。

状态：本次只拆分设计和开发计划，业务尚未出码。[查看开发批次与依赖](../../../development/module-plan.md) · [返回全套设计](../README.md)

| 模块 | 归属画板 | 首次实施轮 | 下载 |
| --- | --- | --- | --- |
| [M00 公共组件、入口与状态](M00-shared-ui/README.md) | 20 | ITER-03 | [PDF](M00-shared-ui/design.pdf) · [独立ZIP](M00-shared-ui/design.zip) |
| [M01 登录、门店与权限](M01-identity-stores/README.md) | 8 | ITER-01 / 02 | [PDF](M01-identity-stores/design.pdf) · [独立ZIP](M01-identity-stores/design.zip) |
| [M02 商品、原料与灵活配置](M02-catalog-settings/README.md) | 8 | ITER-04 | [PDF](M02-catalog-settings/design.pdf) · [独立ZIP](M02-catalog-settings/design.zip) |
| [M03 采购、收货与退货](M03-purchases/README.md) | 6 | ITER-06 | [PDF](M03-purchases/design.pdf) · [独立ZIP](M03-purchases/design.zip) |
| [M04 销售、营业额与退款](M04-sales/README.md) | 6 | ITER-07 | [PDF](M04-sales/design.pdf) · [独立ZIP](M04-sales/design.zip) |
| [M05 库存、领用与盘点](M05-inventory/README.md) | 11 | ITER-06 / 09 | [PDF](M05-inventory/design.pdf) · [独立ZIP](M05-inventory/design.zip) |
| [M06 费用、工资与宿舍](M06-expenses-payroll/README.md) | 9 | ITER-08 | [PDF](M06-expenses-payroll/design.pdf) · [独立ZIP](M06-expenses-payroll/design.zip) |
| [M07 扣费规则、收付款与结算](M07-fees-settlements/README.md) | 11 | ITER-04 | [PDF](M07-fees-settlements/design.pdf) · [独立ZIP](M07-fees-settlements/design.zip) |
| [M08 复核、日月结与更正](M08-review-closing/README.md) | 7 | ITER-05 | [PDF](M08-review-closing/design.pdf) · [独立ZIP](M08-review-closing/design.zip) |
| [M09 老板股东概览与报表](M09-overview-reports/README.md) | 9 | ITER-12 | [PDF](M09-overview-reports/design.pdf) · [独立ZIP](M09-overview-reports/design.zip) |
| [M10 票据、草稿、审计与导出](M10-evidence-drafts-exports/README.md) | 4 | ITER-05 | [PDF](M10-evidence-drafts-exports/design.pdf) · [独立ZIP](M10-evidence-drafts-exports/design.zip) |

合计99张：82业务画面、14状态示意、3组件规范。M00的20张包含3张入口/结果业务画面和17张状态/组件示意；其余10包合计79张业务画面。不是99条路由，也不是11个独立项目或服务。

最新顺序和完成进度以[逐轮任务清单](../../../development/task-board.md)为准。模块PDF封面中的P编号是此前排期快照；当前按ITER-00整体架构、ITER-01登录注册、ITER-02权限，随后各模块推进。

## 怎样安排编码

先看[模块实施计划](../../../development/module-plan.md)，再只打开当前模块README、对应页面和涉及的共用状态。前端按features组织，后端保持NestJS模块化单体与统一MySQL事务。每个批次都包含需要的前后端、数据迁移、异常与样例验账，不先做完全部静态页面。

M07先做扣费规则、后做核销与结算；M08先提供复核和过账基础、后补日月结；M10先做草稿票据审计、后补导出。首次介入某模块不等于该包全部完成。

## 归属与引用

[模块映射JSON](module-map.json)是本轮画板归属清单。跨模块页面只引用原编号；独立ZIP仅包含自己的画板，外部目标在说明中标为跨模块参考。共用状态和统一颜色规范通过引用复用，不能复制出多套计价或权限逻辑。

[拆分完整性核对](validation-report.md)只记录文件、归属、PDF和归档核对，不代表业务测试通过。原平铺设计ZIP保留为上轮交付快照，新开发建议按本目录的独立包阅读。
