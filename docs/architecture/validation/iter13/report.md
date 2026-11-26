# ITER-13实际验证报告

2026年11月24日，Node24/pnpm11.25、Nest12.6、Taro4.3.3、MySQL8.4、Prisma7.10.1、ExcelJS4.4.0。主monorepo未提交/推送，保留One/、.metadata/及原用户文件。

共226项独立检查＝16基础/客户端＋187真实MySQL/前后端＋23H5。187含已有164、1项分入店报表回归、16新增导出数据库和6新增真实页面。CSV控制字符补强后重复16项导出回归与API构建/测试类型检查通过，重复用例不额外计数。所有财务业务使用隔离MySQL、Nest/Taro和Chromium，只有微信换码为测试DI；23H5含已有契约替身，不能全部称真实数据库业务。隔离库/一次性用户结束清理，开发库无经营种子。

| 实际命令/检查 | 实际结果 |
| --- | --- |
| pnpm check | 类型、16基础/客户端、API/微信/H5构建通过：[workspace-check.log](workspace-check.log) |
| node scripts/test-auth-database.mjs --exports --browser | 187通过，无跳过：[cross-stack.log](cross-stack.log) |
| PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/usr/bin/chromium pnpm test:h5 | 23通过：[h5-tests.log](h5-tests.log) |
| node scripts/test-auth-database.mjs --exports --exports-only | 最终CSV控制字符补强后16重复场景通过，API重新构建：[export-final.log](export-final.log) |
| API测试TypeScript检查 | 最新测试代码通过：[test-types.log](test-types.log) |
| node scripts/test-exports-upgrade.mjs | 10→11带原付款/余额/锁月升级通过：[upgrade-probe.log](upgrade-probe.log) |
| 受限备份后pnpm db:migrate | 第11条两表迁移成功：[development-migration.log](development-migration.log) |
| pnpm exports:purge | 开发库真实运行0到期/0失败，没有删未到期文件：[development-purge.log](development-purge.log) |
| 真实截图与机械设计检查 | 12张已查看，发现0：[ui-detect.json](ui-detect.json) |

7个官方Vant原生组件依赖与36路由已验证；H5既有入口体积警告，构建成功，未声称生产性能/手机验收。备份路径、字节数和SHA见[results.json](results.json)，0600保留在忽略目录，不进入源码或预览包。

## 新增16项数据库场景

1. 实际生成并读取XLSX字节，8表含620/386/846/280精确文本，单元格无公式；文件0600，认证下载no-store/nosniff，下载审计；数据库拒绝非法格式/状态/负字节。
2. 实际CSV有UTF-8 BOM，防护恶意分类、带空白/控制/零宽/方向字符前缀的公式、逗号/引号/说明与负退款；Excel不自动写公式/外链。
3. 能查看不等于能导出，未授权创建/其他人状态/票据/下载和跨组织均被拒绝。
4. 股东只授导出可得工资汇总，不含员工名、私有工资备注/单号、敏感资金和可反推总额。
5. 已发票据后撤销导出或个人工资权限，文件仍拒绝，任务列表不暴露旧敏感任务。
6. 票据到期/文件到期、错票据/跨任务票据不能读对象，过期重试和发票据410。
7. 并发同键只生成一个任务，异参409，不新增单据/库存/经营事实。
8. 旧报表哈希在快照之前拒绝；后续费用使新利润376，原文件仍保留386。
9. 实际文件目录故障保存FAILED，恢复后从同一快照重试，不把后来新账混入。
10. 文件被篡改503，显式重建恢复原快照，同键重试不重复任务。
11. 跨店工资可见但另一店未授导出时只得本店50汇总，没有原单/个人名。
12. 实际过期对象/快照/票据被清理，元数据与审计保留，未到期文件不删除。
13. 原单、反向单、正确重记及真实批准审计连通，工资追溯仍拒绝越权。
14. 真实票据字节与原来源鉴权一致，不返回对象键或公开URL。
15. 同毫秒超过101个操作仍完整分页，不重复、不漏；股东看不到私有草稿/工资来源，游标非法422且不暴露原ID。
16. 充分授权分入店使用原单来源店鉴权，导出50分摊金额及正确来源，不404、不把原100全额当本店费用。

另加1项12接收店报表回归：全店100、本店50、来源店正确，旧权限投影仍保持。原12交付日志保留其时点203，本次完整修订随最新13源码提供。

## 新增6项真实页面场景

- 从报表带筛选一次生成真实Excel，实际浏览器下载并读出386，只有一个任务。
- CSV响应丢失保留格式和命令，同键重试不重复；实际下载BOM，320/390/1280无横向溢出，主动作至少48。
- 股东未授权没有生成按钮；单独授导出后生成有敏感遮蔽说明的汇总文件。
- 原单进入冲销/重记/更正追溯，批准时间线与门店操作记录可查。
- 保留H5原FormData文件上传/版本契约，从私有追溯直接打开真实票据Blob图片；采购旧回归同样更新为实际打开图片，不再误等原下载事件。
- 实际生成目录故障显示失败，可同快照恢复；到期文件没有打开入口，明确重新核对后导出。

| 场景 | 实际截图 |
| --- | --- |
| 报表条件自动带入 | [01-export-scope.png](01-export-scope.png) |
| 已生成真实文件 | [02-ready-file.png](02-ready-file.png) |
| 320小屏 | [03-small-export.png](03-small-export.png) |
| 弱网同键重试 | [04-safe-retry.png](04-safe-retry.png) |
| 独立导出授权 | [05-export-permission.png](05-export-permission.png) |
| 工资来源保护 | [06-protected-summary.png](06-protected-summary.png) |
| 原单/冲销/重记 | [07-original-trace.png](07-original-trace.png) |
| 实际批准时间线 | [08-correction-history.png](08-correction-history.png) |
| 门店操作记录 | [09-store-activity.png](09-store-activity.png) |
| 原票据直接查看 | [10-private-receipt.png](10-private-receipt.png) |
| 失败及原快照恢复 | [11-generation-failure.png](11-generation-failure.png) |
| 到期无下载入口 | [12-expired-file.png](12-expired-file.png) |

10→11升级沿用合成原付款20、应付80、账户名称和锁月版本7，新增两表为空，不生成假导出/核定/更正，原负值CHECK与索引保持。完整业务/权限/错误码/回退与物理清理边界见[13交接](../../../development/iter13-exports-trace.md)。私有发布结果见[publication.json](publication.json)。

文件有效24h不代表已配置生产物理清理调度，后台队列/多实例共享存储/生产量级未验收。活动游标重启失效可刷新，旧管理审计显示现成员名而非伪造历史姓名。已下载副本不能远程撤回。真实微信/正式协议/手机仍保留；静态Site未接生产后端，不能在线记真实账。09暂缓，14未启动。
