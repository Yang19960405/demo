# 项目任务清单与逐轮进度

## 当前完整设计图集（2026-12-03）

- [x] DESIGN-BOOK.EXPORT — 依据ledger-48当前Web实现，整理全部38路由（36业务+2工程附录）、52张页面/状态、13模块、25页PDF；提供可搜索/放大的离线HTML与独立PNG包。[交付入口](../design/current-ui-20261203/README.md)。
- [x] DESIGN-BOOK.VERIFY — PDF逐页渲染检查、页码/中文/图注边界，HTML搜索/放大/Esc/下载/390宽布局及ZIP完整性通过。只有文档产物，无产品代码变化或新发布。

## 字体与渐变分隔线（2026-12-03）

- [x] TYPE-DIVIDERS.CODE — 统一字体角色与字重、中心清晰两端渐淡的公共分隔线、移除重复线；保留清晰控件边界，补齐窄屏金额与200%字号导航布局。[交接与效果图](../design/typography-dividers-20261203/README.md)。
- [x] TYPE-DIVIDERS.VERIFY — 最终前端类型/生产构建、48条浏览器及57条真实MySQL业务浏览器通过；320/390/1280实际截图、200%字体无横向溢出且保存区避让通过。重复回归不累计，微信/iOS真机字体待复验。
- [x] TYPE-DIVIDERS.PRODUCTION — 用户授权后，仅frontend的ledger-48/Deployment8245930590于12月3日11:51:47北京时间healthy，命令返回0；公网前端5903bc4、后端仍8d02e29，实际字体/渐变/窄屏资源和匿名移动登录通过。188,692字节成品复用，无重复发布。[发布记录](../design/typography-dividers-20261203/release.md)。

## 明细分组与统一导航（2026-12-02）

- [x] NAV-SHELL.CODE — 紧凑明细入口/简洁文案、业务页持续底部导航、分类任务返回轨迹与直达上级、保存区避让、提交锁定；保留权限及财务草稿隔离。[交接与截图](../design/navigation-layout-20261202/README.md)。
- [x] NAV-SHELL.VERIFY — 前后端类型检查、前端生产构建、48条浏览器（42既有+6新增）、57条真实MySQL业务浏览器、10条客户端通过；查看320/390实际截图，行为回归覆盖1280，无横向溢出。微信真机未复验。
- [x] NAV-SHELL.PRODUCTION — 用户授权后，仅frontend的ledger-45/Deployment8226316628于12月2日20:49:48北京时间healthy，命令返回0；前端575a155、后端仍8d02e29，健康/实际导航和报表资源/匿名移动登录已核验。CI验证成品187,697字节复用，无重发。[发布记录](../design/navigation-layout-20261202/release.md)。

## 圆角与边距修订（2026-12-02）

- [x] SPACING-RADIUS.CODE — 修复门店对比卡片与平台按钮样式冲突，分类弹层独立圆角选项组、统一留白及单次安全区；保留原组件/流程。[交接与前后对照](../design/spacing-radius-20261202/README.md)。
- [x] SPACING-RADIUS.VERIFY — 前端类型/生产构建、42条浏览器与57条真实MySQL业务浏览器通过；390/320/1280实际截图已查看，短视口正文可滚动、标题不收缩，原选择/取消/焦点/权限保持。微信真机尚未复验。
- [x] SPACING-RADIUS.PRODUCTION — 随ledger-45仅前端发布，20:49:48北京时间healthy；实际分类分组CSS与公网版本核验通过，后端保持8d02e29。[发布记录](../design/navigation-layout-20261202/release.md)。

## 骨架屏与 Tab 连续交互（2026-12-02）

- [x] LOADING-TABS.CODE — 首屏列表/表单/报表骨架、首页分类保留内容、报表同组织筛选局部更新及乱序保护；权限失效清空、编辑器资源隔离保持。[交接与截图](../design/loading-tabs-20261202/README.md)。
- [x] LOADING-TABS.VERIFY — 类型/构建、42条不同范围浏览器检查与57条真实MySQL浏览器通过，含新增7条慢网/切换/撤权回归；初次本地API未启动的5条环境失败及复验保留记录，重复不加总。
- [x] LOADING-TABS.PRODUCTION — 用户明确“发布”后，仅frontend的ledger-42/Deployment8222756724于12月2日18:12:48北京时间healthy，命令返回0；公网前端c561aee、后端保持8d02e29，新骨架CSS/首页/报表资源与匿名移动登录均通过。183,532字节成品复用，无后端/数据库更新。[发布记录](../design/loading-tabs-20261202/release.md)。

## 费用录入样式修订（2026-12-02）

- [x] EXPENSE-STYLE.CODE — 保留组件，仅调整紧凑分组、层级、图标与展开指示；不改变业务/操作流程。[截图与交接](../design/expense-style-20261202/README.md)。
- [x] EXPENSE-STYLE.VERIFY — 前端类型与构建、30项既有隔离接口浏览器检查通过；已查看实际手机截图。
- [x] EXPENSE-STYLE.PRODUCTION — ledger-38/Deployment8221120389于12月2日17:19:05北京时间healthy；公网前后端8d02e29、实际费用JS/CSS和匿名移动登录核验通过。原20分钟超时保留，下载网络故障后原timer自动重试完成，未重发；[发布记录](../design/expense-style-20261202/release.md)。

## Web 移动端布局改版（2026-12-02）

- [x] WEB-UI.TECH — 用户确认仅参考 ezBookkeeping 前端，暂停小程序；采用 React/Vite、保留现有后端与共享契约，独立主题及原 hash 路由兼容。
- [x] WEB-UI.CODE — Web 构建入口、38 个现有页面迁移、公共紧凑布局、经营数据首页、货品新增入口、费用金额优先与原权限门禁。[交接](../design/web-ezbookkeeping-20261202/README.md)。
- [x] WEB-UI.VERIFY-BROWSER — 前端类型/构建、30 条隔离接口浏览器检查及 13 条客户端/主题检查通过，含草稿恢复、失败重试、角色与多尺寸。
- [x] WEB-UI.VERIFY-DATABASE — 当前运行源码8d02e29完整CI46843963606通过，含57条真实MySQL浏览器（38路由×3宽度、角色撤权与原业务流程）、35条基础浏览器及真实成品/PM2/备份恢复演练；本地重复检查不加总。[证据与发布记录](../design/expense-style-20261202/release.md)。
- [x] WEB-UI.PRODUCTION — 用户授权联合发布ledger-38/Deployment8221120389已healthy；公网前后端准确SHA、live/ready和实际Vite资源200，390×844匿名登录无JS错误/横向溢出。用户真实账号试用、微信及异地备份不一并完成。


更新日期：2026年12月1日（全页面精简与独立发布本地验证）。**13已完成，14工程与隔离运维交付已完成；14按最新约10位总使用者收敛，待日常规模与真实环境验收，完整DONE保留。00、02、04、05、06、07、08、10、11、12、13共11/15轮DONE；01真实微信/03手机待验收；09暂缓不计完成。**

235项独立功能/运维检查通过（21基础/客户端＋187真实MySQL/前后端＋23H5＋4种运维场景）；最新报表15/导出16重复回归不加总，类型/API/微信/H5构建通过。60模型/11迁移/36路由/7原生组件，无14新业务迁移。原百万数据/50并发是容量探索，历史未达标结果保留；按用户最新10人规模取消该首版门槛，不继续为此扩架构。完整部署脚本最后独立复验通过，证据见[14交接](iter14-release.md)、[验证报告](../architecture/validation/iter14/report.md)。

[整体架构工作页](../architecture/overall-architecture.md) · [分模块技术方案](../architecture/modules/README.md) · [UI模块与职责](module-plan.md) · [设计分包](../design/ui-v1/modules/README.md)

## 常用费用分类预置（2026-12-01）

- [x] EXPENSE-DEFAULTS.CODE — 9项可维护分类，微信/密码新组织初始化及第13条旧数据补齐迁移；不覆盖自定义/停用/改名数据。[交接](default-expense-categories-20261201/README.md)。
- [x] EXPENSE-DEFAULTS.VERIFY-LOCAL — 32项分类/认证/门店、34项账号/认证/门店、7项费用浏览器分别通过，重复不加总；旧数据升级与重复补齐、API构建/类型检查通过。
- [x] EXPENSE-DEFAULTS.PRODUCTION — 随ledger-38联合上线，第13条增量迁移已由签名发布代理执行并回传healthy，前后端8d02e29与ready核验通过；未在生产创建测试账。

## 报表日期单选修复（2026-12-01）

- [x] DATE-PRESET.CODE — 月初/第7天范围重合时只保留一个选中身份，刷新保留，自定义明确区分；不影响API日期、权限和计算。[交接](../design/report-period-20261201/README.md)。
- [x] DATE-PRESET.VERIFY-LOCAL — 7条真实MySQL报表浏览器回归通过，含月初/第7天、刷新、自定义、旧链接和API参数隔离；类型及H5/微信构建通过，7原生组件核验通过。
- [x] DATE-PRESET.PRODUCTION — 随ledger-38于12月2日17:19:05北京时间healthy，公网8d02e29及实际报表JS/CSS200，旧导航ledger-30记录保留为历史。

## 首页分类导航（2026-12-01）

- [x] NAV.CODE — 底部五分类、货品新增直达、按服务端权限显示；保留原有流程。[交接](../design/home-navigation-20261201/README.md)。
- [x] NAV.VERIFY-LOCAL — 38路由三宽度、真实货品新增/返回与四角色权限覆盖；原完整集54/55后修正剩余权限测试流程，3条相关复验全部通过。23条基础H5、类型和双端构建通过，详见交接，重复不加总。
- [x] NAV.PRODUCTION — ledger-30/Deployment8190748287于17:24:10北京时间收到晚到healthy；网页594e8ef、API4207c4c和导航实际JS/CSS、live/ready已核验200。保留原20分钟超时退出1，未重发；[完整记录](../design/home-navigation-20261201/release.md)。

## 专业文案统一（2026-12-01）

- [x] COPY.CODE — 所有现有页面的内置问句和聊天式标签改为专业字段/动作；统一规则写入最高产品约定。[交接与截图](../design/professional-copy-20261201/README.md)。
- [x] COPY.VERIFY-LOCAL — 38路由三种宽度覆盖、23条基础H5、类型与双端构建通过；完整浏览器集52/53后修正选择器，相关8条复验全部通过，详见交接。
- [x] COPY.PRODUCTION — 用户明确“发布”后，仅前端ledger-27于12月1日14:22:47北京时间healthy；网页0ce6ace、API保持4207c4c，准确回执、健康和实际文案资源均已核验，见[生产记录](../design/professional-copy-20261201/release.md)。

## 全页面精简与独立发布（2026-12-01）

- [x] UI-ALL.TECH/CODE — 38路由按“核心结果→具体待办→按需详情”统一；共用Details和平台展开状态，主金额/主动作明确，首页分组，渠道入口直达，低频历史/管理收起。[逐模块说明与总览](../design/usability-20261201-all-pages/README.md)。
- [x] UI-ALL.VERIFY-LOCAL — 53条隔离MySQL浏览器检查（含38路由×3种宽度）、23条基础交互、10条客户端、类型/H5/微信构建及7个原生组件核验通过；最后资金授权文案6条重复复验通过，不重复加总。截图与机器记录见上方交接；没有将历史235项和本轮检查混加。
- [x] UI-ALL.PRODUCTION — 按用户本轮“发布一下”完成ledger-24-4207c4cbdaa1，12月1日11:53:26北京时间healthy，命令返回0；网页/API准确SHA、live/ready和新版分包CSS已核验200，见[发布记录](../design/usability-20261201-all-pages/release.md)。微信手机与实际人员试用继续待验收。
- [x] DELIVERY-SPLIT.CODE — frontend/backend/all成品、指纹与基线门禁、独立SHA、组件回退与目录保留、一份工作流和三个明确命令已实现。[发布边界](../deployment/split-releases.md)。
- [x] DELIVERY-SPLIT.VERIFY-LOCAL — 46条工具/协议/分类检查、4条命令检查通过；需成品的1条原生演练在单独真实PM2/MySQL/Nginx运行中通过。前端/后端/联合成品分别烟测通过，前端API PID/数据库不动、后端网页inode不动、启动失败恢复通过；[机器记录](../deployment/split-release-validation.json)。生产启用不一并勾选。
- [x] DELIVERY-SPLIT.COMPAT-UPGRADE.PRODUCTION — 本次已说明后执行一次联合兼容升级，复用CI成品，ledger-24 healthy；业务后端/迁移未变化，发布器已随完整包更新，不要求手工安装。
- [x] DELIVERY-SPLIT.FRONTEND-PRODUCTION — 用户本轮明确发布专业文案修订，ledger-27仅frontend成功，网页/API独立版本与健康均已核验；未制造无关生产测试更新。


## CI/CD一条指令发布（2026年11月30日实现）

**正式发布主链已跑通**：已执行`pnpm release`，版本ledger-13-dde05d60cedd于北京时间18:00:23收到服务器healthy回执，网页/API SHA完全一致；命令返回0，同版本重试不新建Deployment。见[实际验收](../deployment/first-release-20261130.md)和[机器证据](../architecture/validation/ci-delivery/production-acceptance.json)。CI.A、CI.B完成；CI.C核心发布验收完成，异地副本/备份私钥独立保管仍待接入，整阶段不冒充全部完成。

此前进展：GitHub发布密钥已经用户保存并通过实际随机消息签名/公钥验证（b01800d，运行46386835734）；随后已完成CI.B接入，固定[安装脚本](../../deploy/bootstrap/install.sh)与[令牌说明](../../deploy/bootstrap/README.md)已准备。下方早先Secrets403为历史阻塞，不再归因为网络。

此前接入复核：网络revision3生效，4bc6144的master运行46372608637成功；集成写入Secret被HTTP403拒绝后，用户已手动保存并通过上述签名校验。该阶段未勾事项现已由上述真实发布证据更新，原阻塞仅作历史记录。见[接入复核](ci-access-followup.md)。

按用户最新“最好不要我操作……一条打包命令ai直接全流程接管”收敛[CI/CD方案](../deployment/ci-cd-plan.md)：日常一句“打包发布”，AI处理提交/检查/成品/发布/等待回执，服务器自动备份更新。不再让用户逐次选版本、点批准或贴日志；首次接入/权限仍据实处理。用户随后“开始实现吧”已授权实施。现已编码并隔离验证，真实接入分开记录，原ITER完成数不变。

- [x] CI.PLAN — 核对现有工作流与累计测试，完成一份交付工作流、一个发布入口/服务器代理、准确SHA与授权、自动版本/验包、签名、原生备份/迁移/兼容回退、可信Deployment回执和一次接入方案；文档命令/链接及状态已静态核对，未执行新CI。
- [x] CI.A.CODE — 一份Delivery工作流、发布/首次配置命令、可携带成品、签名和Deployment回执已实现。
- [x] CI.A.SIGNING-KEY — 用户保存LEDGER_RELEASE_KEY，GitHub实际只校验模式成功，签名公钥匹配；无业务部署，真实正式Release/服务器回执继续未验。
- [x] CI.B.CODE — 原生PM2代理、一致加密备份、受限恢复、签名验包、回执重试、安装中断恢复、systemd轮询/日备份与版本清理已实现。
- [x] CI.VERIFY-LOCAL — 类型/构建、协议/命令测试、成品真实登录、真实PM2/Nginx/MySQL/备份空目标恢复及启动失败恢复已通过；完整生产H5 CI、最终成品真实登录和原生演练均通过，详见报告。
- [x] CI.A.VERIFY-CHECKS — PR #1最终代码d3f6a9a的GitHub运行46369389524通过prepare/verify/CI required，已合并master为1812280；普通PR的publish按预期跳过。master运行46371011882亦通过完整CI/打包/成品登录/原生备份恢复/上传成品，签名发布未验；随后清理保护9df2a9b已通过本地故障注入及协议回归，后续推送按工作流自动复验。
- [x] CI.A — 云端入口：GitHub实际完整检查/成品/签名/Release/Deployment及准确目标回执已通过，一条pnpm release返回0。
- [x] CI.B — 服务器接入：用户首次控制台安装成功，实际下载/验签/目标机预检/发布前加密备份/迁移检查/PM2与H5切换/Nginx和API健康/HTTPS回执通过，timer enabled/active。故障与恢复在隔离环境验证，未对生产做破坏性演练；每日备份已配置，首个夜间执行尚未单独观察。
- [x] CI.C.DEPLOY — 真实一条命令发布成功，目标机与GitHub版本一致、匿名移动端页面正常；重复同版本返回已上线，不新建Deployment，不创建生产测试账。
- [ ] CI.C.BACKUP-COPY — 异地副本及备份私钥独立保管未验证；每日备份调度已配置，首个夜间运行尚未单独观察。
- [ ] CI.C — 核心全链发布已完成，保留上述备份外部条件待办；不将本机备份称作异地容灾，不冒称独立副本完成。

初稿C0—C5已合并为CI.A/B/C，避免两套任务并行维护。`pnpm release`已完成真实服务器发布验收；仅文档/普通push不自动上线，异地备份仍单列。实现见[交接](ci-delivery.md)，首次配置见[安装说明](../deployment/ci-delivery.md)，实际证据见[验证报告](../architecture/validation/ci-delivery/report.md)。

## 营业额录入与渠道入口修订（2026年11月30日）

- [x] SALES-UX.TECH/CODE — 渠道、金额、记账主次分层；当前页授权添加渠道并保留金额；低频操作收起；已有总额直达原单；管理渠道保持明确来源门店。复用原扣费接口和主题，不加服务/路由/迁移。
- [x] SALES-UX.VERIFY-LOCAL — 57项后端集成、10项H5流程、类型/API/H5/微信构建通过；320/390/1280宽及跨店、权限、未知响应重试验证通过。见[交接与截图](../design/usability-20261130-sales/README.md)，重复回归不加入旧总数。
- [x] SALES-UX.PRODUCTION — 12月1日核实ledger-20-bce413d0e254 / Deployment8166435523已于11月30日21:59健康成功；网页/API完整SHA一致，新版静态包与健康均200。保留20分钟客户端超时退出1历史，未重发。近1小时前置等待的原因与流程提速仍未解决，见[发布记录](../design/usability-20261130-sales/release.md)；真实手机/人员试用与ITER完成数不变。

## 报表信息层级修订（2026年11月30日）

- [x] REPORT-UX.TECH/CODE — 利润与关键数据分层、重复提醒合并、待办直接核对、计算和低频说明展开；最高优先级交互提示词补充“先结果、再待办、后详情”。
- [x] REPORT-UX.VERIFY-LOCAL — 15项报表集成、6项H5流程、类型/API/微信/H5构建及320/390/1280宽检查通过，见[截图与验证](../design/usability-20261130-reports/README.md)。重复回归不加入旧总数。
- [x] REPORT-UX.PRODUCTION — 按用户“发布下”发布ledger-16-df8f34ffe7d1，19:39:28服务器healthy、网页/API完整SHA一致，pnpm release返回0；[发布证据](../design/usability-20261130-reports/release.md)。真实手机与人员试用继续保留，ITER完成数不变。

## AUTH-WEB：账号密码补充（2026年11月30日）

在原ITER-01增加Web分支，不要求微信配置；不把01真实微信、03手机或14生产试点计为完成。交接见[Web账号密码](web-password.md)。

- [x] AUTH-WEB.TECH — 10人单实例、负责人统一开户/权限、现有微信User绑定、哈希/会话/限流/事务、接口及迁移/回滚边界已形成[技术方案](../architecture/modules/web-password.md)。
- [x] AUTH-WEB.CODE — H5真实登录/开户/设置密码/本人改密、受控负责人CLI、共享契约、第12迁移及无微信生产配置已接入。
- [x] AUTH-WEB.VERIFY-LOCAL — 34项真实MySQL、1条完整真实H5流程、11→12带数据升级和CLI绑定通过，构建与既有UI最终证据见[验证报告](../architecture/validation/web-password/report.md)。
- [x] AUTH-WEB.DONE-LOCAL — 代码、本地验证与部署/开户文档交付；原Sites静态地址未接后端，正式HTTPS和负责人初始化待实际部署，不冒称已在线。

当前结构更新为61模型/12迁移/38路由/7原生组件；上方235项及60/11/36为上一交付历史，不与本轮重复回归混加。原11/15轮DONE计数保留，新增Web分支独立记录。

## 03—06交付后的易用性修订（2026年11月24日）

- [x] UX.TECH — 记录用户原话、用当前实际页面走查前后流程，区分老板本人确认、店员提交和他人确认，保持原权限/本人复核策略/期间与事务。见[易用性交接](../design/usability-20261124/README.md)。
- [x] UX.CODE — 首页任务卡直达进货/用量；可见默认日期/唯一供货商/基本单位；选填展开；一次最终动作；票据自动保存与失败重试；查库存/货款文案；原子finish接口与审计，无新表或迁移。
- [x] UX.VERIFY-LOCAL — pnpm check通过；57项真实MySQL/前后端、23项H5、16项基础/客户端通过；末次局部错误提示修订后再次通过小程序类型/微信/H5构建及8项真实前后端浏览器回归。这8项重复回归不额外计入96。实际日志和截图见[验证结果](../design/usability-20261124/validation/results.json)。
- [x] UX.DONE-LOCAL — 现有03—06交互修订本地交付，原本人私有[简化版总览](https://store-ledger-preview-1123-a7f6.dapperglade.chatgpt.site/review/usability/index.html)已发布succeeded；原01真实微信/03真机仍待验收，07未启动。仅有一个供货商、一个单位且允许本人复核的老板进货样例，按钮点击13→4、填完后的完成动作5→1，不外推所有业务。

## 已有准备成果

- [x] PREP-01 原始需求与补充记录、需求初稿、待确认口径和基准样例账。
- [x] PREP-02 99张静态画板、10个功能模块加公共层、逐页说明与设计分包。
- [x] PREP-03 monorepo与独立主题模块骨架、主题契约、单位规范和Agent工作约定。
- [x] PREP-04 40条核心业务用例与部署计划文档；业务测试未执行、服务未部署。
- [x] PREP-05 本任务清单、整体架构工作页、13份模块技术方案工作页。

准备成果不等于对应实施轮次完成；静态稿没有证明真机可用性，空包没有证明主题或服务已实现。

## 怎样勾选与维护

每轮有TECH、CODE、VERIFY和DONE四项；ITER-00原架构BUILD验证保留，新增工程基础CODE单列验收。只勾真实完成的项，方案工作页存在不等于TECH完成。DONE要求本轮必需的方案、实现和验证都有证据；外部配置或真实链路未验证时保留未勾并写清原因。

- TECH：范围、规则、接口/错误码、表结构/约束、权限、事务与UI状态足够支撑该轮编码；总体架构轮按自己的交付范围。
- CODE：真实前后端/契约/迁移/组件已接入；所有开放分支都能解释账务处理，没有固定样例假装真实业务。
- VERIFY：执行本轮必要检查与样例，记录命令、环境、结果及未执行项；财务与权限失败不能用“不影响页面”带过。
- DONE：填写交付记录，勾选本轮DONE，更新顶部完成数与下一轮；影响既有功能时列出受影响用例并完成必要回归。

如果状态受新变更影响，保留原交付记录，写明重新打开的原因并取消相应勾选；不要覆盖掉历史通过条件。各模块技术文档只保存方案与实施证据，不维护另一套进度。UI模块M00—M10和新实施轮次ITER-00—14分开编号。

当用户授权执行某轮或连续多轮时，按授权范围持续推进；不把每轮文档完成新增为逐次请求批准的关卡。后续各轮仍按“技术方案→编码→验证→更新进度”完成。

## 实施轮次

### ITER-00 整体架构设计

依赖：无；第一轮先设计整体架构。 技术文档：[整体架构](../architecture/overall-architecture.md)。

- [x] ITER-00.TECH — 系统分层、领域边界、概念ER、API、身份权限、精度/事务、主题与环境已形成[整体架构V1](../architecture/overall-architecture.md)及专题文件。
- [x] ITER-00.BUILD — 在/tmp隔离工程执行Nest启动/TS编译、Taro与Vant接入编译、rpx输出和临时MySQL/adapter基础探针；正式业务schema/API未创建。[验证记录](../architecture/validation/iter00-report.md)明确列出Prisma CLI下载403未通过、generate未执行的限制。
- [x] ITER-00.VERIFY — 三条架构链路与独立Decimal参考复算已核对，23项基础/参考检查通过；业务API/真机/T01—T40未执行，[风险表](../architecture/risk-register.md)分配后继责任。
- [x] ITER-00.DONE — 原架构和新增正式工程基础均按限定范围完成，临时资源清理，进度1/15。[编码交接](iter00-foundation.md)与[正式验证](../architecture/validation/foundation/report.md)已落地。AR-01仍须在ITER-01业务schema前解决，ORM生成链路未通过。

交付证据：[ADR-0001](../decisions/0001-core-architecture.md)、[结构化结果](../architecture/validation/iter00-results.json)、[探针输入](../architecture/validation/iter00-probe-inputs.zip)。本轮没有正式业务迁移或运行服务需要回滚；架构变更追加ADR并重新检查受影响契约。

#### ITER-00 工程基础编码补充（用户新增授权）

保留上方原架构与临时探针证据。此次扩展为正式工作区：NestJS 启动/配置/健康检查/错误响应、Taro 微信入口、共享契约与主题量尺/平台生成、本地 MySQL Compose、可复现安装/构建/验证和启动交接。最小主题基础提前落地；完整组件和真机交互仍属于 ITER-03。

- [x] ITER-00.CODE — 正式工程基础接入，开发命令可运行；不加入登录或记账业务。
- [x] ITER-00.CODE-VERIFY — 正式工作区类型检查、HTTP/故障检查、主题单位、微信编译及临时 MySQL 实连有记录。
- [x] ITER-00.CODE-DOC — 启动、环境变量、已实现接口、已知限制和回滚交接已更新。
- [x] ITER-00.H5 — 按用户补充要求接入同源API代理、同源码H5预览、rem主题与可访问按钮；类型/微信/H5构建、5项真实浏览器检查已通过，见[H5报告](../architecture/validation/h5/report.md)。已补充[本人私有H5预览](https://store-ledger-preview-1123-a7f6.dapperglade.chatgpt.site)，Sites发布succeeded；静态预览未连接云端内网后端，见[托管交接](../deployment/web-preview.md)。侧栏打开仍为queued，不代表自动打开成功。

本次交付：[00工程交接](iter00-foundation.md)、[验证报告](../architecture/validation/foundation/report.md)。`pnpm check`通过，4个基础测试及1个真实数据库集成测试通过，编译入口与临时资源清理已验证；微信工具/真机、业务T01—T40和部署未执行。Prisma native schema-engine下载仍为AR-01；00数据库检查是官方adapter SELECT 1，不等于生成Client/迁移可用，01业务schema前必须解决。

### ITER-01 登录注册与首次加入

补充：用户已提供AppID wx7ea90fa74b4b01c8，前端已配置、微信构建通过并提供可导入预览包；AppSecret/正式协议/后端可达地址与真实扫码仍待完成。见[微信预览说明](wechat-preview.md)。

依赖：ITER-00。 技术文档：[登录注册与账号加入](../architecture/modules/auth-registration.md)。

- [x] ITER-01.TECH — 微信登录、首次建账号、邀请码加入与会话方案；最小身份/组织归属校验本轮就有。
- [x] ITER-01.CODE — 已实现正式模型/迁移、微信交换、身份/邀请/会话、受控CLI及登录/我的/帮助页面；未放入真实经营种子。见[01交接](iter01-auth.md)。
- [x] ITER-01.VERIFY-LOCAL — 11项基础/客户端单元检查、10项隔离真实MySQL集成、9项浏览器检查通过，含CLI初始化烟测；类型与两端构建通过，见[报告](../architecture/validation/iter01/report.md)。
- [ ] ITER-01.VERIFY — 本地身份/邀请/会话已验证；真实微信code交换、合法域名/网络、确认协议与真机待配置。用户明确“暂时没有，先完成代码和本地验证”，不将测试交换替身算真实微信通过。
- [ ] ITER-01.DONE — 代码/本地范围完成；完整微信验收未完成，保留未勾，不把完成数从1/15虚增为2/15。

### ITER-02 门店与权限系统

依赖：ITER-01。 技术文档：[门店与权限系统](../architecture/modules/access-stores.md)。

- [x] ITER-02.TECH — 已细化四角色×指定门店×动作×工资/导出矩阵、接口、组织锁/乐观锁、规则版本和增量迁移，见[详细方案](../architecture/modules/access-stores.md)。
- [x] ITER-02.CODE — 门店、选店/上下文、成员、邀请、统一服务端门禁及敏感字段投影已接入，7个新增Taro页面和账号入口、账号/组织/门店草稿隔离已实现。
- [x] ITER-02.VERIFY — 56项自动检查通过：14项基础/客户端、24项真实隔离MySQL/前后端流程、18项H5浏览器；包含已有01数据升级、撤权在途事务、股东只读、工资和导出分离。真实微信/真机、后续业务附件/报表/导出路径仍按01/相关轮次验收，见[报告](../architecture/validation/iter02/report.md)。
- [x] ITER-02.DONE — [02交接](iter02-access.md)、迁移和验证证据已落地；再次指定02后当前工作区62项回归及构建通过，详见[追加报告](../architecture/validation/iter02/report.md#再次指定02后的当前工作区回归2026年11月23日)。02复验时点完成数2/15（00、02）；该历史复验不取消03—06连续目标。本轮交付不是生产上线或完整微信验收。

### ITER-03 独立主题与公共组件

依赖：ITER-00—02；前两轮仅用必要平台基础组件，不先复制完整UI体系。 技术文档：[独立主题与公共UI](../architecture/modules/theme-ui.md)。

- [x] ITER-03.TECH — 已选官方Vant Weapp1.11.7（实际仓库18483星）并细化项目主题/平台适配/通用组件，见[03交接](iter03-theme-ui.md)。
- [x] ITER-03.CODE — 主题映射、金额数量字符串输入、字段/卡片/状态/选择面板已实现，登录和权限页面已接回；原生依赖按需随产物复制并校验。
- [x] ITER-03.VERIFY-LOCAL — 15项基础/客户端与23项浏览器检查通过，改色/圆角映射、焦点/取消/精度、小屏大字、单位和API/微信/H5构建通过，原生7组件依赖真实打包。
- [ ] ITER-03.VERIFY — 本地范围已通过；实际iPhone/Android微信键盘、触控、安全区/返回和原生弹层事件仍需真机，未用H5替代。
- [ ] ITER-03.DONE — 代码及本地交付完成，真机条件保留；03—06代码及本地目标已交付；03原生组件/键盘/安全区真机待验收，不将H5测试替代真机。

### ITER-04 基础配置与扣费规则

依赖：ITER-02/03。 技术文档：[基础配置与灵活字段](../architecture/modules/catalog-settings.md)、[扣费规则、应收应付与结算](../architecture/modules/settlements.md)。

- [x] ITER-04.TECH — 档案/单位/字段版本、权限、事务、规则区间/基数/试算与数据约束已细化，见[04交接](iter04-catalog.md)。
- [x] ITER-04.CODE — 8表增量迁移、真实接口和资料/扣费页面已接入；其他结算功能仍未标完成。
- [x] ITER-04.VERIFY — 71项本地检查通过，含33项真实MySQL/前后端、23项H5，新增资料/字段、精确扣费、历史版本和并发区间验证；见[报告](../architecture/validation/iter04/report.md)。
- [x] ITER-04.DONE — [04交接](iter04-catalog.md)与证据已完成；当前进入05，再连续06，真实微信/真机仍单列。

### ITER-05 单据、复核、草稿与票据基础

依赖：ITER-02—04。 技术文档：[单据基础、复核与事务](../architecture/modules/documents-workflow.md)、[票据、草稿、审计与导出](../architecture/modules/files-audit-exports.md)。

- [x] ITER-05.TECH — 状态/权限、命令/版本、同事务、期间门禁、字段快照、草稿与私有票据已细化，见[05交接](iter05-documents.md)。
- [x] ITER-05.CODE — 6表增量迁移、真实接口、草稿/提交/退回/复核、私有文件/审计和页面已接入06真实过账器。
- [x] ITER-05.VERIFY — 草稿/字段/版本/退回/策略/关闭期间/真实文件与权限已验证，并在06真实页面中复验完整入账与回滚；见[联合报告](../architecture/validation/iter06/report.md)。
- [x] ITER-05.DONE — [05交接](iter05-documents.md)及联合验证已落地；真实微信/真机和生产验收单列，完整导出仍在13。

### ITER-06 采购与库存成本基础

依赖：ITER-04/05。 技术文档：[采购、收货与退货](../architecture/modules/purchases.md)、[库存与成本](../architecture/modules/inventory.md)、[扣费规则、应收应付与结算](../architecture/modules/settlements.md)。

- [x] ITER-06.TECH — 采购实收/原单退货、期初/领用/加权/尾差、历史插单、应付/付款/差额及锁序已细化，见[06交接](iter06-purchases-inventory.md)。
- [x] ITER-06.CODE — 7表增量迁移、采购收货/期初/领用/退货、库存余额/流水、真实付款及应付核销与页面已接入同事务。
- [x] ITER-06.VERIFY — 当前88项检查通过；真实页面复算200+360、领用280、余25/280、付款100后待付260；并发/重放/退货差额/退款待收/回滚和换算均有证据。
- [x] ITER-06.DONE — [06交接](iter06-purchases-inventory.md)、[报告](../architecture/validation/iter06/report.md)、备份与开发库增量迁移完成；03—06代码/本地目标结束，不自动启动07。

### ITER-07 销售、营业额与退款

依赖：ITER-04—06。 技术文档：[销售、营业额与退款](../architecture/modules/sales.md)、[扣费规则、应收应付与结算](../architecture/modules/settlements.md)。

- [x] ITER-07.TECH — 设计销售主来源、退款、有效规则快照及应收原子生成。
- [x] ITER-07.CODE — 实现按商品或日汇总、销售核对、原单退款；调用已有规则与应收。
- [x] ITER-07.VERIFY — 验证主模式不双记，1000减100得900、6%扣54应结846；跨期退款可追溯。
- [x] ITER-07.DONE — 本轮交付记录已填写，必要检查通过，顶部进度与下一轮已更新。

实际交付：[07交接](iter07-sales.md)、[110项独立检查与截图](../architecture/validation/iter07/report.md)、[本人私有07页面总览](https://store-ledger-preview-1123-a7f6.dapperglade.chatgpt.site/review/iter07/index.html)（发布succeeded，实际运行截图）。新增9项真实MySQL、5项真实浏览器用例；重复局部回归不计入110。原始权限/采购/库存仍完整回归通过，开发库已备份后应用第6条增量迁移；主仓库未提交/推送，真实微信与手机继续单列。

### ITER-08 费用、工资、宿舍与分摊

依赖：ITER-02、04—07。 技术文档：[费用、工资与宿舍](../architecture/modules/expenses-payroll.md)、[扣费规则、应收应付与结算](../architecture/modules/settlements.md)。

- [x] ITER-08.TECH — 设计员工/工资/费用、所属期间、分摊尾差、暂估转实际及应付接口。
- [x] ITER-08.CODE — 实现自定义费用、工资宿舍水电、核对、分摊与实际核销；开放支付分支时接入真实收付款。
- [x] ITER-08.VERIFY — 验证工资隐私，3000按60/40分摊、三店尾差守恒、900暂估转960不重复计费。
- [x] ITER-08.DONE — [08交接](iter08-expenses.md)、[127项验证证据](../architecture/validation/iter08/report.md)、7表迁移及私有页面总览已交付；进度7/15，09首版暂缓，10未启动。真实微信/手机仍单列。

### ITER-09 库存进阶与期初导入完善（首版暂缓）

状态：首版暂缓，保留后续增强清单，不计为完成，不阻塞10—14。06已有基础库存继续使用。

依赖：ITER-06基础库存；ITER-05复核。 技术文档：[库存与成本](../architecture/modules/inventory.md)。

- [ ] ITER-09.TECH — 增量细化报损、盘点、领用退回、调拨在途/接收、导入与历史更正。
- [ ] ITER-09.CODE — 补齐库存高级操作和导入预检/幂等；沿用已有计价、余额和流水。
- [ ] ITER-09.VERIFY — 验证盘点复核前不改库存、调拨组织价值守恒、退回成本来源与并发负库存保护。
- [ ] ITER-09.DONE — 本轮交付记录已填写，必要检查通过，顶部进度与下一轮已更新。

### ITER-10 收付款、核销与超市结算

依赖：ITER-06—08的已确认原单与往来；09不是首版阻塞依赖。 技术文档：[扣费规则、应收应付与结算](../architecture/modules/settlements.md)。

- [x] ITER-10.TECH — 补齐资金账户、部分核销、应扣/实扣、其他扣费与差异处理方案。
- [x] ITER-10.CODE — 在已有最小往来接口上完成收付款、超市结算与差异记录，保留规则历史快照。
- [x] ITER-10.VERIFY — 验证付款不重复成本，部分核销余额、重复操作保护以及应扣54实扣55差异1元。
- [x] ITER-10.DONE — [10交接](iter10-settlements.md)、[147项验证及带数据升级](../architecture/validation/iter10/report.md)、七表迁移与交付已完成。进度8/15；09暂缓，11未启动，真实微信/手机仍单列。

### ITER-11 日月结、锁账与更正

依赖：ITER-05—08、10；09暂缓，未来补充操作须接入相同锁账门禁；完整利润展示在后续报表轮。 技术文档：[日月结、锁账与更正](../architecture/modules/closing.md)、[单据基础、复核与事务](../architecture/modules/documents-workflow.md)。

- [x] ITER-11.TECH — 缺项、规则版本、不可覆盖快照、日月门禁、受控重开、依赖与冲销重记边界已收敛，见11交接。
- [x] ITER-11.CODE — 实现日/月结检查确认及授权更正，服务端所有写入口执行锁账门禁。
- [x] ITER-11.VERIFY — 184项独立检查、类型/API/微信/H5构建通过；8→9带旧数据升级另行通过，11张实际截图及机械设计检查完成。
- [x] ITER-11.DONE — [11交接](iter11-closing.md)、六表迁移、备份、验证、原私有Site页面总览及源码/微信包已交付。当前9/15；09暂缓，12未启动，01真实微信/03手机仍单列。

### ITER-12 老板股东概览与报表

依赖：ITER-06—08、10—11；首版库存口径取06已实现流水，09暂缓；身份权限和凭证基础已具备。 技术文档：[老板股东概览与报表](../architecture/modules/reports.md)。

- [x] ITER-12.TECH — 逐项固定经营指标与筛选/权限、明细/导出口径、时点库存和索引。
- [x] ITER-12.CODE — 实现全店/本店/股东概览、利润成本、商品/费用/每日账、门店对比与下钻。
- [x] ITER-12.VERIFY — 统一样例毛利620、利润386、应结846；零与缺失区分，卡片/明细/权限一致。
- [x] ITER-12.DONE — [12交接](iter12-reports.md)、203项检查、三索引迁移、9张实际截图与私有总览、源码/微信包完成；10/15，依已授权顺序进入13，14不自动启动。

### ITER-13 导出、追溯与异常完善

依赖：ITER-05基础追溯、ITER-12查询口径。 技术文档：[票据、草稿、审计与导出](../architecture/modules/files-audit-exports.md)。

- [x] ITER-13.TECH — 补齐导出任务、字段权限、下载有效期与数据快照，核查全模块异常/追溯缺口。
- [x] ITER-13.CODE — 实现完整授权导出、下载与操作记录体验；完善已有草稿/票据，不另造同功能模块。
- [x] ITER-13.VERIFY — 226独立检查与构建、10→11带数据升级通过；实际XLSX/CSV、撤权/过期、注入/控制字符、文件恢复、来源工资保护、弱网、票据和审计已验证。
- [x] ITER-13.DONE — [13交接](iter13-exports-trace.md)、两表迁移/受限备份、12张实际页面、原私有Site总览及最新源码/微信包完成。当前11/15，14未启动；真实微信/手机与09暂缓保持。

### ITER-14 全链路测试、试点与部署交接

依赖：首版所选ITER-01—08、10—13的真实功能；09暂缓，其报损/盘点/调拨/导入用例不伪称已通过。 技术文档：[测试计划](../testing/test-plan.md)与[部署计划](../deployment/deployment-plan.md)。

- [x] ITER-14.TECH — [发布与运维方案](../architecture/modules/release-operations.md)、[操作手册](../deployment/operations.md)、[试点签收](../deployment/pilot-and-handoff.md)已细化环境、迁移、恢复、监控与单实例回滚边界。
- [x] ITER-14.CODE — 三目标Dockerfile/生产Compose/HTTPS、私有配置与生产门禁、维护/健康/脱敏日志、加密备份空目标恢复、发布/回滚/TLS/清理/监测及CI模板已编码；正在隔离演练，不代表生产发布。
- [x] ITER-14.VERIFY-OPERATIONS — 235项独立功能/运维检查、实际三镜像/HTTPS/配置回退、认证加密备份新目标恢复及完整Compose命令通过；最后报表15/导出16复验通过。见[结果](../architecture/validation/iter14/results.json)。
- 原ITER-14.PERFORMANCE大规模假设已由2026年11月25日用户规模要求替代：旧百万数据/50并发结果留档，作为可选容量探索，不计通过、不作当前上线阻塞。
- [ ] ITER-14.PERFORMANCE-SMALL — 按总使用者约10位组织日常录入/查询/汇总的轻量混合检查，使用样例及实际经营数据量；不另造百万数据，不引入新架构。尚未专项复测。
- [ ] ITER-14.VERIFY — 本地功能/运维已验证；约10人日常规模专项检查、真实微信/正式协议/生产域名云配置、手机与实际1—2店三方验账仍未完成。
- [ ] ITER-14.DONE — 工程与本地运维交付已填写；日常规模专项验证和真实条件未完成，保持未勾，完成数仍11/15。

## 每轮交付记录怎么写

本轮完成或遇到真实阻塞时，在对应模块技术文档末尾追加下面内容，并从本清单该轮引用；不要为了填表编造未发生的结果。

| 字段 | 必须记录的内容 |
| --- | --- |
| 轮次与状态 | ITER编号，已完成哪些子任务，仍未完成什么 |
| 技术与实现 | 方案版本、关键决策、实际改动文件与UI页面；有提交时附真实提交号，不为填表自动提交 |
| 契约与数据 | API/类型/错误码变化、迁移及兼容性；不涉及则写明 |
| 验证证据 | 实际命令/操作、环境与日期、结果、样例复算；未执行项明确标记 |
| 问题与限制 | 仍有的缺陷、外部条件和风险，是否阻塞本轮DONE |
| 回滚与下一步 | 数据/代码回滚或不适用原因；后继轮次依赖与受影响回归 |

## 需要提前处理的协作

ITER-04先提供扣费规则；ITER-05先提供复核/幂等/草稿/票据/审计基础；ITER-06采购轮同步交付库存和应付最小能力。后面再完善同一模块，不能把必要依赖留到报表或上线前才补。

登录注册暂沿用A01受邀账号模型：首次微信登录建立账号、凭有效邀请加入组织/门店，已有用户正常登录。完整门店/角色/敏感字段权限在ITER-02补齐，但ITER-01就必须校验身份与最小归属，不能先开放无授权经营数据。若以后明确需要公开自助开店或其他账号方式，再按需求变更细化。

全量数据库、接口、UI库与业务口径不要求此刻全部定完；ITER-00固定跨模块边界，当前模块需要的详细方案在本轮补齐。仍未确定的库存领用、合同基数、工资分摊与复核人员，在对应轮次实施前收敛，不把假设写成已确认规则。


### 2026-12-03 · 新版暖色 Web 设计复刻

- [x] 读取 46 个画板、素材清单与 assets.zip，归档来源与素材哈希。
- [x] 替换 Web 主题、导航、共用行/金额卡/插画和页面布局，保留真实业务规则与权限。
- [x] 按 375×772 对照核心画板；检查 320/390/430/1280 宽度。
- [x] 完成最终真实数据库回归与横屏/文字放大检查，更新 design-qa.md（48 浏览器、57 真实 MySQL；补 3 条全路由/权限复验）。
- [x] 发布：ledger-51-858f73d37c6a 于 2026-12-03 16:01:48（北京时间）healthy，CLI 返回 0；公网前端/后端版本、页面资源、原始插画及 390×844 匿名登录核验通过，仅 frontend，无后端重启或迁移。详见本轮 release.md。

交接：docs/design/warm-ui-v2-20261203/README.md。本轮不是新增业务迭代，不更改 ITER-00—14 完成统计。

### 2026-12-03 · 月度汇总，取消人工按天折算

- [x] REPORT-MONTH.TECH — 一个月份、月度全额费用/工资、月内事实截至今日/历史月末、原日期/门店分摊/历史快照与旧导出保留。
- [x] REPORT-MONTH.CODE — 四分类/月选择、首页/来源/导出同口径、服务端同月规范和未来月拒绝、退休费用日分摊；新XLSX/CSV月汇总。
- [x] REPORT-MONTH.VERIFY — 类型/构建、55浏览器、145真实库业务、58真实库UI、3月份/快照专项通过；见 design/monthly-reports-20261203/。
- [x] REPORT-MONTH.PRODUCTION — ledger-54-4818f685cbe0于2026-12-03T18:39:53+08:00 healthy，前后端4818f685cbe0584c4bd6e611e926dc8ef2541831一致，CLI等待超时1后同任务healthy；公网健康、实际月报/费用资源与匿名移动页核验通过，无新迁移，不含安卓改造。

本轮不改ITER计数；此前费用未计入的日均口径已按用户新决定替换，不能据此声称核对过用户生产某张单据。

### 2026-12-03 · 概览零值参考与默认当前门店

- [x] REPORT-DEFAULT.TECH — 查询按0参考仍区分缺失与核定；前端首笔显式当前店，多店主动选择，不改录入选店。[方案与边界](../design/report-defaults-20261203/README.md)。
- [x] REPORT-DEFAULT.CODE — API零基数利润、首页/概览提示和按路由/当前店隔离的筛选草稿；无新迁移或假0凭证。
- [x] REPORT-DEFAULT.VERIFY — 17真实MySQL报表、17真实MySQL导出、9真实API浏览器、29Web浏览器、4月份/冻结快照专项及前后端类型/构建通过；窄屏/权限与历史快照保持。[证据](../design/report-defaults-20261203/validation.json)。
- [x] REPORT-DEFAULT.PRODUCTION — ledger-59-a183de288c59/Deployment8255234653于2026-12-03T20:04:30+08:00 healthy，Web/API a183de288c59c8f755b9d9ca0b41c96dd213c5fe一致，CLI0；公网/匿名手机尺寸/合成筛选通过。独立Android0.1.1-internal/code96298599同原证书、版本递增及内置资源/Gradle/Lint检查通过，真机覆盖安装仍单列；不重复发布。

### 2026-12-03 · 自有服务器APK下载

- [x] APK-HOST.TECH — 沿用静态前端发布，固定APK摘要/大小和同站下载路径；后续Web构建复用服务器副本，访客不依赖国外文件站。
- [x] APK-HOST.CODE — 构建时纳入APK、下载页及latest.json，主仓库不提交二进制、不重打APK、不改API/迁移。
- [x] APK-HOST.VERIFY-LOCAL — 4项清单/来源/回退/损坏阻断专项，真实Web生产构建及本地匿名手机下载/原SHA核验通过。
- [x] APK-HOST.PRODUCTION — ledger-63-70179a09c5ca/Deployment8256591522精确healthy；后端仍a183de2，匿名完整下载13,369,326字节/原SHA、Range206及320/390浏览器点击下载核验通过。见deployment/server-apk-20261203/，不重复发布。

### 2026-12-03 · Android与安装包图标

- [x] ANDROID-ICON.TECH — 复用原稿橘猫，旧版安装器PNG/8+自适应/13+单色与启动图标统一，不引入新业务栈。
- [x] ANDROID-ICON.CODE — 资源生成脚本、原生图标引用、网页与下载页图标；0.1.2同签名递增构建，旧0.1.1下载保留。
- [x] ANDROID-ICON.VERIFY-LOCAL — 7策略、Gradle编译/Lint、实际APK五密度/签名/包名/版本/内置资源核验及5下载专项通过；真机边界保留。
- [x] ANDROID-ICON.PRODUCTION — ledger-66-01d510614378/Deployment8257361760精确healthy，CLI0；API仍a183de2，新旧APK匿名完整摘要、图标与320/390下载核验通过，不重发。
