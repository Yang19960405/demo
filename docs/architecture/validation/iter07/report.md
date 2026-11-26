# ITER-07 实际验证报告

2026年11月24日；Node24/pnpm11.25、Nest12.6、Taro4.3.3、MySQL8.4、Prisma7.10.1。原monorepo为未提交工作区，保留既有One/、.metadata/及用户文件；不编造主仓库提交号。

| 实际命令/检查 | 结果 | 证据 |
| --- | --- | --- |
| `pnpm check` | 工作区类型、API/微信/H5构建及16基础/客户端检查通过 | [workspace-check.log](workspace-check.log) |
| `node scripts/test-auth-database.mjs --sales --browser` | 71项真实MySQL/前后端检查通过 | [cross-stack.log](cross-stack.log) |
| `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/usr/bin/chromium pnpm test:h5` | 23项H5通过 | [h5-tests.log](h5-tests.log) |
| 最后提示修订后的miniapp typecheck/build/build:h5 | 通过，7个原生Vant组件与依赖已核对 | [delivery-build.log](delivery-build.log) |
| `node scripts/test-auth-database.mjs --sales --sales-ui` | 5项销售页面重复回归通过，不额外计数 | [delivery-ui.log](delivery-ui.log) |
| 开发库增量迁移 | 本地受限备份后应用第6条迁移，无reset/业务种子 | [development-migration.log](development-migration.log) |
| 机械设计检查和实际截图查看 | 无机械发现，已查看10张实际截图 | [ui-detect.json](ui-detect.json)、下方PNG |

共110项独立检查：16基础/客户端＋71真实MySQL/前后端＋23H5。重复的局部回归、迁移升级探针、受控CLI冒烟和截图不重复加总；结构化记录见[results.json](results.json)。H5编译有Webpack包体提示，构建成功；不声称已完成性能或手机验收。

## 新增关键场景

9项真实MySQL测试覆盖：

- 销售1000、退款100、净额900、配置6%费用54、应收846；不生成库存/实际资金流水，股东可读已过账。
- 同日同渠道SUMMARY并发只有一笔成功，与DETAIL混用拒绝；失败没有部分来源或Posting。
- PRODUCT金额直录、可选数量/单价、历史名称/单位快照、停用后已存单据可继续核对；MATERIAL不能冒充售卖商品。
- 并发退款不超原销售，重试相同命令不重复写入；全部退回后费用尾差清零。
- GROSS基数退款不冲费用；缺规则过账全回滚，不能猜测0扣费。
- MONTHLY累计只舍入一次：两笔0.05按6%累计费用0.01，全部退款后费用/应收归零。
- 原月1000按6%应收940，原月关闭、当前渠道已换5%后，本月退款100仍按原6%冲费6/应收94；原月应收版本与金额不改。
- 店员不能自己确认，必填SALES字段和他人复核有效；关闭当前月份拒绝新记账。
- 明确0营业额与0费率、股东不可创建、跨组织退款来源拒绝、原因与退款额度校验。

5项真实H5→NestJS→MySQL测试覆盖：

- 首页直接录总额→内联费用/应结→记账→关联原单退款→900/54/846汇总与应收；唯一渠道已记总额时重进直接打开原单，不创建重复草稿。
- 商品只填金额与数量单价并用，切换方式保留本页未提交内容，一个明确最终操作。
- 店员一键交负责人，另一个有权限的人看实际试算后确认；股东无录入按钮。
- 服务端已成功但响应丢失时保留内容，同键重试只记一次；320/390/1280无水平溢出、主操作可见且触控不小于48。
- 没填完的草稿显示金额尚未确认；票据自动保存、无备注时上传失败仍保留重试文件，重试后文件与过账均只记一次。

既有48项数据库业务/身份检查和9项真实浏览器流程一起回归，包括登录/撤权、资料配置、采购私有票据、加权库存/领用、部分付款、退货及旧版本冲突。旧付款选择测试调整为兼容“已选”标签，未移除其实际付款/库存断言；新增销售浏览器在服务关闭前先关闭浏览器，避免尚在发送请求的页面拖住测试清理。

测试只在随机`iter07_test_`隔离库和一次性账户运行，完成后清理。API使用真实Nest与MySQL，只有微信换码采用测试DI；没有公开假登录或真实业务数据。文件使用测试临时私有目录。开发库未插入测试样例。

## 实际截图

| 场景 | 页面 |
| --- | --- |
| 首页 | [01-home.png](01-home.png) |
| 默认总额录入 | [02-summary-entry.png](02-summary-entry.png) |
| 已记销售 | [03-sale-posted.png](03-sale-posted.png) |
| 原单退款录入 | [04-refund-entry.png](04-refund-entry.png) |
| 已记退款 | [05-refund-posted.png](05-refund-posted.png) |
| 营业额与应结明细 | [06-sales-list.png](06-sales-list.png) |
| 商品明细与可选数量 | [07-detail-entry.png](07-detail-entry.png) |
| 店员提交 | [08-staff-entry.png](08-staff-entry.png) |
| 负责人确认 | [09-reviewer.png](09-reviewer.png) |
| 320宽度 | [10-small-screen.png](10-small-screen.png) |

默认单渠道总额样例只需首页入口、填一个金额、最终确认。该说明不含登录、初始资料、改日期、多渠道、商品/票据/退款等选填步骤，不是实际人员用时实验。保持白底、苹果黑、橙色操作和浅彩主题。

## 迁移、回退与限制

备份：忽略目录`.cache/backups/before-iter07-20261124.sql`，0600，54885字节，SHA256 `a57bbc5ba1980a0a407e50b3dcba97eb2fa099322e223e2b5f0c7433bf2252dd`；备份不放入交付包。迁移只新增四表并扩展现有共享枚举，既有采购资料保留。01已有成员数据升级探针及六条迁移部署通过。

兼容回退保留新增表/销售记录，撤回07入口/业务注册；有销售后不得删表或缩减枚举来伪造回退。实际冲销、到账/核销、结算差异分别在11/10完善，当前不对外提供假功能。

真实微信配置/隐私文本与手机键盘、安全区、原生文件交互仍待验收。私有Site页面总览仅为实际代码截图及受保护H5产物，静态托管没有可达生产后端；不把截图当在线经营系统。发布与源码推送只涉及独立托管仓库，主monorepo未提交/推送。
