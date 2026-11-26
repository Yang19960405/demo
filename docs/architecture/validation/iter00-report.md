# ITER-00验证记录

日期：2026年11月23日。结论：架构交付与限定范围的基础验证已完成；**23项通过，1项明确阻塞**。阻塞项为Prisma官方引擎下载，后继责任AR-01，未绕过校验和。没有把未完成项算成业务测试通过。

[结构化结果](iter00-results.json) · [探针输入与临时锁文件](iter00-probe-inputs.zip) · [依赖元数据](dependency-observations.json) · [整体架构](../overall-architecture.md)

## 范围与环境

所有探针在/tmp/store-ledger-iter00执行；Node24.19.0、pnpm11.25.0、Docker28.4.0。数据库是本轮一次性MySQL8.4容器，实际版本8.4.13，只绑定127.0.0.1随机端口，使用合成数据。容器/匿名卷及临时秘密文件已清理，证据包不含实际凭证。

正式仓库没有增加Taro/NestJS/Prisma依赖，没有正式业务实体、页面、接口或迁移。探针归档只是复现材料，不能作为应用源码启动上线。

## 实际执行

| 操作 | 结果与证据 |
| --- | --- |
| npm发布元数据核对与匹配版本选择 | Prisma latest为8.0.0-rc.34，探针选择匹配稳定7.10.1；Taro4.3.3和React18匹配声明 |
| 隔离目录pnpm install --ignore-scripts | 安装完成；补齐React Babel preset/react-refresh的显式peer依赖后重跑构建。没有在项目根安装框架 |
| node nest-probe.mjs | Nest/Express启动127.0.0.1临时HTTP端口，实际请求200后关闭；见[nest日志](nestjs-http.log) |
| pnpm exec tsc nest-di-probe.mts ... 与node输出 | TypeScript6、NodeNext/ESM、装饰器元数据与DI运行通过；见[日志](nestjs-typescript.log) |
| pnpm exec taro build --type weapp | 最小页面编译通过；见[首次成功构建](taro-build.log) |
| 同命令加入Vant原生组件及copy规则 | 构建与组件引用文件检查通过；见[Vant构建日志](taro-vant-build.log)；未测试微信运行与交互 |
| 读取实际dist/app.wxss | margin20→38.46154rpx，radius/font16→30.76923rpx，height54→103.84615rpx，border1px保留；自有与Vant主题变量存在 |
| node database-probe.mjs | MySQL十进制/回滚/条件并发/复合外键/唯一键和Prisma adapter基础查询/回滚通过；见[数据库日志](mysql-adapter.log) |
| pnpm exec prisma validate | schema-engine.gz.sha256端点403，validate失败；后续generate未执行、生成Client未测试；见[原始错误](prisma-cli-blocked.log) |
| 独立Decimal参考复算 | 采购库存应付、销售扣费利润与授权门店汇总结果一致；不是业务接口或中间件测试 |

最初Taro构建缺少显式peer依赖，补齐后成功，不把首次失败删掉当作从未发生；归档包含最终输入和临时锁。Prisma阻塞没有通过禁用校验、替换假引擎或模拟生成客户端规避。数据库adapter结果只代表驱动层，不能代替生成Prisma Client的集成验证。

## 逐项结果

| 检查 | 结果 |
| --- | --- |
| nestjs12-http-bootstrap | 通过 |
| typescript6-esm-decorators-di | 通过 |
| taro433-react18-weapp-build | 通过 |
| design390-px-to-rpx | 通过 |
| fixed1px-not-rescaled | 通过 |
| vant-native-component-build | 通过 |
| vant-copied-component-references | 通过 |
| theme-css-variable-output | 通过 |
| mysql84-connect | 通过 |
| mysql-strict-mode | 通过 |
| decimal-sql-serialization | 通过 |
| mysql-transaction-rollback | 通过 |
| mysql-concurrent-conditional-update | 通过 |
| mysql-composite-tenant-foreign-key | 通过 |
| mysql-unique-operation-key | 通过 |
| prisma-mariadb-adapter-query | 通过 |
| prisma-mariadb-adapter-rollback | 通过 |
| decimaljs-exact-sum | 通过 |
| reference-purchase-stock-payable | 通过 |
| reference-sales-fees-profit | 通过 |
| reference-authorized-aggregation | 通过 |
| prisma-cli-validate-generate | 阻塞，未通过 |
| repository-no-business-code | 通过 |
| temporary-container-and-secrets-cleaned | 通过 |

## 三条设计链路走查

1. 采购收货由采购领域提供事实，库存领域生成流水/余额，应付领域生成债务，状态和审计一次提交。参考账期初200+收货360=560，领用成本280、余280；付款360不再扣成本。故障点定义为任一步失败整体回滚，不允许半笔账。
2. 销售主来源唯一，1000减100退款得900；按样例快照6%得54，应收846。领用280、经营费用180时利润386；到账仅改变应收和资金。缺有效合同规则不默认套6%，历史规则不由新费率改写。
3. 股东授权A/B两店，汇总为22260/5475，C店排除；从汇总、明细、单据、附件到导出每层重用同一范围和敏感字段策略。独立参考投影只校验预期加总，实际撤权/越权中间件、附件/导出保护仍待业务实现验证。

数据和步骤对应整体架构、权限模型、数据约束及API契约，未发现需要跨独立服务提交半笔账或在前端另算利润的设计依赖。业务待定口径仍分配至后续轮次。

## 未执行与交接

未执行：生成Prisma Client与业务迁移；微信真实登录、设备键盘/原生组件视觉与事件；正式业务权限、库存和关账集成；T01—T40；真实试点、性能和备份/发布演练。

AR-01需在ITER-01业务schema前解决；AR-02真实微信配置在登录验收前具备；UI库与真机适配在ITER-03定版。它们明确作为对应轮次的前置条件，本轮只完成架构和可执行的基础探针范围。

证据输入包SHA-256：`74824a81c3b1aeb896d4f8b838250e300419d1d5f1291fc019dadbe41517ef72`。该包不包含node_modules、真实数据库或秘密文件；复现环境需要重新准备隔离依赖和一次性数据库配置。
