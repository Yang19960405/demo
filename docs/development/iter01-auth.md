# ITER-01 登录与受邀加入交接

2026年11月23日。用户授权开始01，并明确目前没有微信配置，先完成代码和本地验证。**TECH、CODE和LOCAL验证已完成；真实微信/真机VERIFY与DONE保持未勾。** [任务清单](task-board.md)为唯一进度入口。

## 已交付

- 正式Prisma模型与增量迁移：11张身份/组织/门店/成员/邀请/会话表，复合组织外键、身份唯一键、凭证摘要和UTC会话时间；不创建经营数据种子。
- 真实微信HTTPS交换代码、首次身份建立、受邀加入、当前用户、刷新轮换及重放撤销、退出与过期校验。测试微信替身只在依赖注入的测试文件中，不提供公开开发登录接口，不接受客户端openid/角色。
- A01登录、A03我的和最小受邀加入、A04帮助/协议；已加入账号取真实归属，无伪造草稿数、营业额或管理入口。默认前端入口已切换为登录页，基础验证页仍可通过路由访问。
- H5复用同一源码显示页面，不伪造微信身份；明确提示需在微信小程序登录。缺少微信配置或完整协议时不开放正式提交。
- 本机受控bootstrap/invite/cleanup命令；邀请只保存摘要，操作员一次性取得原码。完整邀请管理、门店权限矩阵和敏感字段管理仍在02。

[详细技术方案](../architecture/modules/auth-registration.md)包含模型/接口/事务和权限边界；[实际检查报告](../architecture/validation/iter01/report.md)区分本地验证与外部待验收。

## 本地启动与迁移

```sh
pnpm install --frozen-lockfile
pnpm setup:local
pnpm db:up
pnpm db:validate
pnpm db:generate
pnpm db:migrate
pnpm dev:api
```

另开终端 `pnpm dev:h5`（本机5173）或 `pnpm dev:miniapp`（微信dist）。build/typecheck/dev:api会生成Prisma Client，生成目录不提交。migrate deploy仅应用增量SQL，不执行reset；已有库不要为回滚随意删卷。

无真实配置时，GET /api/v1/auth/config返回wechatConfigured=false、legalReady=false；健康检查仍可用。正式微信交换需WECHAT_APP_ID、WECHAT_APP_SECRET，以及AUTH_TERMS_VERSION、AUTH_PRIVACY_VERSION、AUTH_TERMS_TEXT、AUTH_PRIVACY_TEXT，字段模板见根.env.example。只在服务端环境提供AppSecret，不能放入TARO_APP变量、聊天或截图。当前用户已说明暂不提供，真实联调不算通过。

会话默认访问15分钟、绝对30天；AUTH_ACCESS_SECONDS范围60—3600，AUTH_REFRESH_DAYS范围1—90。MariaDB驱动和MySQL会话显式使用+00:00；展示/营业日仍按业务Asia/Shanghai解释，不能依赖宿主机时区。

## 受控初始化

仅由拥有数据库运维权限的操作者在本机执行，名称由操作者给出，不写死真实经营组织。

```sh
pnpm auth:bootstrap -- --organization "你的经营组织名称" --store "首家店铺名称"
pnpm auth:invite -- --orgId "已有组织UUID" --storeIds "授权店UUID,授权店UUID" --role STAFF
pnpm auth:cleanup
```

bootstrap创建组织、首家店和24小时有效的单次OWNER邀请；先完成首位负责人加入，再发普通角色邀请。invite只允许MANAGER/STAFF/SHAREHOLDER，不能借此提升已有成员。邀请码是12位Crockford字符，可粘贴，空格/连字符和大小写会规范化；A01旧设计中的6位数字仅是历史示例，不是实际安全规则。原码只在操作者终端显示，验收报告不会保存。重复执行bootstrap会新建组织，不要当重试或数据修复命令。

cleanup只清理过期微信code摘要，不删除用户、协议版本、会话或经营数据。数据库迁移失败先查具体SQL与记录，禁止直接删库。开发阶段一次错误配置路径生成了空迁移，被MySQL 1065拒绝；修正SQL、将失败迁移标记rolled-back后重新deploy成功，未reset或删除业务表。新隔离测试库均从完整迁移成功创建。

## 接口与客户端

路径均在/api/v1，POST鉴权操作返回200。

| 接口 | 作用 |
| --- | --- |
| GET /auth/config | 仅公开能力与当前完整协议文本，不含AppSecret |
| POST /auth/wechat/login | 严格校验code/accepted/协议版本，创建或取得身份和会话 |
| POST /auth/join | Bearer会话原子消费邀请；客户端不能指定角色或门店 |
| GET /auth/me | 实时检查会话、用户及现有成员/门店状态 |
| POST /auth/refresh | 一次性刷新，旧凭证重放会提交整条会话撤销后返回401 |
| POST /auth/logout | 允许过期访问凭证配合刷新证明撤销；重复退出幂等 |

客户端刷新由无框架session-client控制，Taro适配层只处理网络和存储。并发401共用刷新，迟到401不重复刷新；账号世代阻止旧响应/旧刷新/旧退出覆盖新账号。网络失败保留可重试凭证，确认撤销才清理，不通过解析中文文案决定分支。

当前限流按单进程直连socket地址，未信任任意X-Forwarded-For。生产反代、多实例限流、完整权限、账号停用管理和审计按02/后续轮补齐，不能把01最小归属当作完整权限系统。

## 真实微信和发布边界

待补：有效AppID/AppSecret、运营方完整协议文本、微信合法request域名及后端可达地址、当前环境到api.weixin.qq.com的出站许可、微信工具/真机实际code交换。H5中不使用小程序wx.login，未擅自扩展公众号OAuth、短信或密码登录。

私人Sites仍仅托管H5产物，无法调用云端内网API。浏览器预览可以查看登录/帮助交互，不能当作真实微信登录或完整应用已对外发布；地址与最新版本见[预览交接](../deployment/web-preview.md)。后续02可继续复用已验证的身份与归属基础，真实微信验收条件仍须单独保留。


## 微信预览AppID补充

用户随后提供wx7ea90fa74b4b01c8，已配置前端项目并重新构建通过；服务端AppSecret和完整协议未提供，真实登录仍未验收。已交付[微信预览说明](wechat-preview.md)和可直接导入的编译包，未将普通二维码当作微信预览码，未上传或发布微信版本。
