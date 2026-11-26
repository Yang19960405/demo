# T01—T40 当前证据映射

自动化使用合成业务、真实MySQL/Nest/浏览器；微信换码为测试注入，不等于真实微信/真机或门店验收。用例标题映射到对应测试文件，不把每项断言重复计作独立用例。当前实际执行次数/失败及性能数值以[报告](report.md)和结构化JSON为准。

| 核心用例 | 自动化实现/证据 | 范围/限制 |
| --- | --- | --- |
| T01 门店隔离 | access、documents、reports、exports.integration.ts | 汇总/来源/票据/导出服务端权限 |
| T02 工资权限 | expenses、finance、reports、exports.integration.ts | 个人明细、跨店分摊来源及敏感资金 |
| T03 新增商品 | catalog、sales.integration.ts 与对应browser | 可自定义、不强制条码；非真机键盘 |
| T04 简化销售 | sales.integration.ts | 只录金额，不猜数量及原料消耗 |
| T05 模式去重 | sales.integration.ts | 同店日渠道双记被拒绝 |
| T06 费用扩展 | catalog、expenses.integration.ts | 自定义分类与扩展字段 |
| T07 停用配置 | catalog、documents.integration.ts | 旧快照保留，新单限制 |
| T08 字段版本 | catalog、documents.integration.ts | 新旧版本分离 |
| T09 扣点试算 | sales、finance、reports.integration.ts | 1000−100−54=846 |
| T10 按店配置 | catalog、sales.integration.ts | 多店独立规则 |
| T11 生效版本 | catalog、sales.integration.ts | 历史规则冻结 |
| T12 区间冲突 | catalog.integration.ts | 重叠拒绝 |
| T13 结算差异 | finance、reports.integration.ts | 应扣与实扣及独立调整 |
| T14 采购与付款 | inventory、finance.integration.ts | 不重复成本/库存 |
| T15 移动加权 | inventory、reports.integration.ts | 25kg/280、成本280 |
| T16 单位换算 | catalog、inventory.integration.ts | 定点金额与数量 |
| T17 并发库存 | inventory.integration.ts | 事务锁及不足拒绝 |
| T18 幂等与事务 | documents、inventory、finance、exports.integration.ts | 同键/异参/过账失败/并发 |
| T19 报损 | 无 | 09暂缓，不记通过 |
| T20 盘点 | 无 | 09暂缓，不记通过 |
| T21 内部调拨 | 无 | 09暂缓，不记通过 |
| T22 原单退回 | inventory.integration.ts | 来源计价与数量约束 |
| T23 工资分摊 | expenses、reports.integration.ts | 合计与授权投影 |
| T24 分摊尾差 | expenses.integration.ts | Decimal尾差一致 |
| T25 暂估转实际 | expenses、reports.integration.ts | 替代净额与来源 |
| T26 月费用去重 | expenses、reports.integration.ts | 按日摊分与月累计相等 |
| T27 基准利润 | reports、exports、release.integration.ts | 620/386/846/280；真实门店三方验账仍待做 |
| T28 资金与利润 | finance、reports.integration.ts | 应收应付与实际资金分离 |
| T29 汇总与下钻 | reports.integration.ts / reports-browser | 相同筛选、权限及来源 |
| T30 库存汇总 | reports.integration.ts | 历史时点与真实移动 |
| T31 零值与缺项 | reports、closing.integration.ts | 零与未记区分、未核定提示 |
| T32 锁账与改账 | closing.integration.ts / closing-browser | 日/月锁、更正及冲销重记 |
| T33 跨期退款 | sales、finance、closing.integration.ts | 来源快照与开放期间调整 |
| T34 历史补录 | inventory、closing.integration.ts | 拒绝破坏后续计价 |
| T35 弱网与冲突 | documents、interaction、exports、对应browser及客户端测试 | 浏览器断网/丢响应/同键，真实手机弱网待做 |
| T36 附件与导出 | documents、exports.integration.ts / exports-browser | 鉴权/过期/公式注入/文件完整性 |
| T37 真机兼容 | 未执行 | iPhone/Android/微信拍照键盘待条件 |
| T38 备份恢复 | release.integration.ts + backup-restore.json | 新空库、认证加密、私有文件、恢复后账/权限与源库新账 |
| T39 日常使用流畅性 | 按2026年11月25日约10位总使用者的要求重新组织；尚未专项复测 | 旧30店/百万数据/50并发结果只作历史容量探索，不再作为首版门槛，不改写为通过 |
| T40 发布回滚 | release.integration.ts + containers.json | 故意无效迁移/缺配置候选、生产只读镜像、维护/恢复，不覆盖数据库 |

[试点签收清单](../../../deployment/pilot-and-handoff.md)须由实际负责人完成，不由自动化代签。
