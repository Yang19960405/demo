# ITER-05 单据、复核、草稿与票据

2026年11月24日。连续03—06目标的单据基础轮；方案见documents-workflow.md、files-audit-exports.md。本轮公共能力与06第一张真实采购一起验收，未用空过账器或固定成功响应替代领域写入。

## 实际代码与数据

- `packages/contracts/src/documents.ts`：严格输入、状态/类型、快照、预览/附件/审计响应。
- `apps/api/src/modules/documents/`：DocumentService、DocumentFiles、控制器和事务内领域过账端口；AccessService继续负责统一组织/门店/动作门禁。
- 迁移`202611240001_documents_workflow`新增Document、DocumentCommand、DocumentAudit、PrivateAttachment、StorePeriod、WorkflowPolicy，共6表；组织/门店/原单复合外键，命令组织内唯一requestId，金额非负、文件大小约束。
- Document保存营业日、作者、状态/version、总额、payload与营业日规则快照；DocumentAudit保存动作、前后状态、操作者ID/组织内称呼快照、原因、版本及时间。不存令牌或文件内容。
- 小程序新增documents、document-edit、workflow-settings；平台文件上传/下载适配与ReceiptUpload复用现有主题、DecimalInput、SelectionPanel，不新增Web管理端或低星适配库。

## 行为与接口

草稿只保存内容，不改变库存/应付。作者可编辑DRAFT/RETURNED，提交SUBMITTED后锁普通编辑；复核可有原因退回，作者修改再提交；只有库存/应付/付款都成功后才成为POSTED。已入账不可普通覆盖/删除，冲销与完整结账在11。股东仅查看已入账单据及其票据；其他人的草稿/退回记录不可读，复核人退回他人单据后返回待复核列表。

预设角色沿用02：店长复核他人、负责人可兼任本人录入；组织配置可禁止负责人本人复核。实际人选仍由老板分配，并未假定用户已确认复核岗位。负责人关闭本人复核后仍可恢复设置。

所有写入通过组织权限锁→门店UPDATE锁→期间/单据/库存的固定顺序。同店先串行写入，关账轮必须复用同一门店锁；StorePeriod延迟创建OPEN，已关闭月份拒绝普通修改，跨日期编辑同时检查旧/新期间。requestId摘要和version保护保存、提交、退回、过账、票据的重试和并发；同键异参409，旧版本409。源数据、状态、审计、命令及06领域结果一次事务提交。

API统一前缀`/api/v1/orgs/:orgId/stores/:storeId/workflow`：

| 路径 | 实际用途 |
| --- | --- |
| GET/POST documents | 按状态/类型分页，创建真实云端草稿 |
| GET/PATCH documents/:id | 按权限查看/保存，作者修改未提交内容 |
| POST documents/:id/preview | 服务端十进制逐行合计，不写单据/库存/命令 |
| POST documents/:id/actions/submit\|return\|post | 提交、带原因退回或真实领域入账 |
| GET documents/:id/audit | 按原单据权限查看真实操作记录 |
| GET/PATCH policy | 查看/负责人配置组织复核策略 |
| POST documents/:id/files | multipart真实上传，携requestId/version |
| GET documents/:id/files/:fileId | 按原单据重新鉴权，私有下载 |

错误包括ACCESS_DENIED、VERSION_CONFLICT、IDEMPOTENCY_CONFLICT、DOCUMENT_STATE_CONFLICT、PERIOD_CLOSED、FILE_INVALID。严格UUID/日期/字段校验，不接受客户端快照、作者或角色。没有入账成功前不返回POSTED。

旧单据保存原料/单位因子/供应商名称和补充字段定义版本；新档案或新必填字段不改写旧单。草稿允许未填数量/价格，提交时检查必填、正数量和精确基本单位换算。自定义字段仅文本/数字/日期/单选，不执行脚本。金额从输入到响应均为字符串，在服务端48位十进制计算。

## 页面与私有票据

按采购、期初、领用、退货卡片进入，搜索选原料和明确单位；数量/单价填好由真实接口自动合计。先保存草稿，再加票据或提交，失败保留输入；版本冲突提示重新载入，不静默覆盖另一台设备。内容按账号/组织/门店/单据存本机24小时；云端Document另有版本。进入页面重取权限，异步响应核对账号与资源版本。入账后不整页闪回加载，刷新真实审计；权限撤销反馈继续生效。

票据为PNG/JPEG/PDF，单文件5MiB、每单20个；校验签名/MIME、修复multipart中文文件名编码并清除控制字符。随机存储键，目录0700、文件0600；默认API工作目录`.cache/private-files`，可用绝对FILE_STORAGE_ROOT，空变量也使用私有默认目录。非公开静态路径，不返回对象键。下载强制attachment、no-store、nosniff和CSP。H5/微信上传下载与普通JSON请求共用刷新单飞和账号切换保护。

文件先写私有对象再在数据库事务内绑定；数据库失败会移除本次对象。文件系统和MySQL不是分布式原子事务，宕机孤儿对象需后续按引用清理；部署须备份数据库与文件并在多实例时使用共享私有存储。工资附件、完整导出、票据OCR不在05/06开放。

## 验证与回滚

最终检查/日志见[05/06联合报告](../architecture/validation/iter06/report.md)：真实草稿隔离、旧版本、快照、退回原因、本人复核设置、关闭期间、上传/下载字节和权限，及真实页面端到端。只有测试DI替代微信交换。未执行真实微信/手机真机和生产发布。

开发库升级前已生成忽略目录内0600备份，随后增量应用05/06；无reset、无经营种子。回滚应用前备份，保留单据、命令、票据及审计；不能删除已入账记录或恢复旧库而遗失之后的真实账目。文件与数据库一致性恢复、正式关账/冲销和导出继续按11/13/14验收。
