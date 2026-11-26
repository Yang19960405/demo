# ITER-01 登录、受邀加入与会话技术方案

状态：用户已授权实施，TECH已细化；实现/验证状态只看任务清单。范围为A01登录、A03账号、A04帮助和最小组织/门店归属，完整门店权限管理仍在02。

## 登录与加入

1. 前端先读取GET /auth/config，拿到平台登录能力及当前协议版本；没有运营方确认的协议/隐私版本时不能正式登录。
2. 微信小程序勾选两个协议后调用wx.login，POST /auth/wechat/login只提交一次性code和协议版本。服务端HTTPS请求微信jscode2session，只从微信响应信任openid/appid；不接受客户端openid、组织、角色。
3. 身份唯一键(appid,openid)，并发首次登录只创建一个用户。session_key/unionid不保留或返回；微信code摘要防重复使用。
4. 返回高熵随机会话、到期时间和当前成员上下文。未加入成员可访问auth/me/join/logout，不能访问经营数据。已有成员免填邀请码。
5. 邀请码可预先填写保留本机；微信登录后POST /auth/join原子消费邀请并创建成员和指定门店关联。失败保留邀请码。已登录未加入时可单独重试加入，避免重复微信登录。
6. GET /auth/me从当前数据库归属返回用户和授权店；登出POST /auth/logout撤销当前会话。多组织合法归属可并存；01只显示真实归属，不提前实现02门店切换和权限编辑。

H5为页面预览，不能拿固定openid或客户端自报身份替代微信登录。测试使用依赖注入的微信交换替身，仅出现在测试代码；真实微信验收独立记录。

## 数据模型与约束

- User：UUID、可空displayName、ACTIVE/DISABLED、UTC创建时间。
- WechatIdentity：UUID、userId、appid、openid；(appid,openid)唯一，用户外键。
- Organization/Store：UUID、名称和状态；Store(orgId,id)唯一；不自动创建真实经营组织。
- Membership：UUID、orgId/userId、OWNER/MANAGER/STAFF/SHAREHOLDER角色、ACTIVE/DISABLED；(orgId,userId)唯一，(orgId,id)唯一。
- MembershipStore：以orgId连接成员和门店的复合外键，拒绝跨组织混关联。01只返回受邀范围；薪资字段无默认授权。
- Invitation：随机12位Crockford邀请码，仅保存SHA256；orgId、受控角色、expiresAt、revokedAt、usedAt、usedBy；单次使用。InvitationStore复合外键限定同组织授权店。API不能传入角色或门店扩大范围。
- Session：userId、accessDigest唯一、accessExpiresAt、absoluteExpiresAt、revokedAt；不透明访问凭证32随机字节，数据库不存明文。访问15分钟，绝对会话30天，服务端配置有范围限制。
- RefreshCredential：refreshDigest唯一、sessionId、expiresAt、usedAt；刷新凭证32随机字节，轮换后保留摘要历史用于重放识别。重用已用刷新凭证撤销整条会话，提交撤销后再返回401。
- LoginCodeUse：code摘要与到期，用于防止同一微信code在并发/重试中被重放；保留过期清理入口。
- 协议同意的termsVersion/privacyVersion和时间保存在Session/UserConsent记录；正式内容由运营方提供，不编造法律文本。

UUID主键，MySQL InnoDB、utf8mb4、UTC DATETIME(3)；凭证摘要CHAR(64) ASCII语义；登录/到期/摘要列建索引。跨表orgId用复合外键落实。迁移采用增量SQL并保留Prisma迁移历史；不对已有数据做reset。

## 接口契约

基路径/api/v1。成功{data,meta.requestId}，错误{error:{code,message,retryable,fields?},meta}。

| 接口 | 输入与返回 | 约束 |
| --- | --- | --- |
| GET /auth/config | 当前协议版本、微信是否已配置 | 不返回AppSecret或内部地址 |
| POST /auth/wechat/login | code、termsVersion、privacyVersion、accepted:true；返回TokenPair和AuthContext | 校验完整配置与版本，频率限制，不接受openid |
| POST /auth/join | invitationCode；返回AuthContext | Bearer会话；事务内锁邀请，失败不扣次数 |
| GET /auth/me | 当前AuthContext | 每次从会话/用户/成员现态检查，不缓存长期权限 |
| POST /auth/refresh | refreshToken；返回新TokenPair | 原子轮换，一次性；重放撤销会话 |
| POST /auth/logout | 无请求体；返回loggedOut:true | Bearer会话，服务端撤销；客户端清理本账号凭证 |

请求运行时严格校验，拒绝未知字段与任意角色/门店参数。错误包含AUTH_NOT_CONFIGURED(503)、AUTH_WECHAT_UNAVAILABLE(503)、AUTH_INVALID_CODE(401)、AUTH_UNAUTHENTICATED(401)、AUTH_SESSION_REVOKED(401)、AUTH_FORBIDDEN(403)、INVITATION_INVALID/EXPIRED(422)、CONSENT_REQUIRED/VERSION_CHANGED(422)、RATE_LIMITED(429)。文案不暴露其他门店、openid、SQL或密钥；接口响应与日志不包含原始微信交换结果。

## 事务与并发

- 微信网络交换在事务外；身份创建/协议记录/新会话在同一短事务，唯一键处理并发首次登录。禁止跨网络请求持有数据库锁。
- 邀请消费、成员关联和门店授权同一事务；先锁邀请行，再检查时效/使用/撤销及现有成员。已加入不借新邀请提升角色；同一用户重试已消费邀请返回原有效成员，其他用户失败。
- 刷新锁RefreshCredential/Session，过期/停用/撤销均拒绝；旧刷新重放先提交撤销，随后返回错误，避免错误回滚撤销。客户端刷新single-flight，最多重试一次，不刷新登录/退出请求。
- 每个受保护请求检查用户和会话状态。成员停用不会因session仍有效而开放组织。当前没有任何经营接口可绕过01的最小门禁。

## 受控初始化与运维

仅提供本机CLI：显式给出组织/店名创建组织/店及首位OWNER单次邀请；随后可由CLI为既有组织的指定门店发普通角色单次邀请。原始邀请码只返回操作者一次，运行日志/验收证据不收录。没有公开初始化管理员、公开自助开店或前端选择管理员身份接口。

迁移前先解决AR-01并跑CLI validate/generate/真实MySQL迁移和生成Client查询，不能用raw adapter代替。临时测试库使用随机凭证，严格与本地开发库隔离；回滚仅删除本轮专用临时测试资源，已有组织数据不reset。

## UI与验证

保持A01白底、苹果黑、浅橙卡片、可选邀请码、明确协议勾选、大按钮，加载禁用防重复；帮助页说明协议正文尚待运营确认。我的页只显示真实用户/成员/门店；未实施草稿、导出和管理入口不虚构数量或跳转。

必要验证：真实MySQL身份唯一并发、邀请码过期/撤销/抢用/同用户重试、跨组织外键、无成员门禁、会话到期/退出重用、刷新轮换与重放撤销、停用成员、协议版本、严格输入和敏感响应、微信服务超时/错误。浏览器验证A01勾选/保留输入/帮助导航、H5能力提示、移动布局；微信开发者工具/真机真实交换需AppID/AppSecret和确认协议文本，缺失时VERIFY/DONE不勾。


## 实施交付（2026年11月23日）

正式实现：database/schema/schema.prisma及202611230001_auth_init/migration.sql；apps/api/src/modules/auth/*、prisma.ts、受控scripts；contracts/auth.ts；miniapp的login/account/help页面及services/api.ts/session-client.ts。完整命令、状态和回滚见[01交接](../../development/iter01-auth.md)。

当前实现使用Session保存同意版本/时间，无独立UserConsent表；未建立会话/同意记录删除策略，cleanup只清理过期code摘要。11张模型表中WechatIdentity列以bin排序规则保证大小写身份唯一。所有Auth POST返回200；退出body可带refreshToken用于过期访问凭证的受控撤销。客户端会话核心独立于Taro以便直接验证刷新和账号切换竞态。

已执行本地检查见[验证报告](../validation/iter01/report.md)。AR-01在当前环境通过[官方源码编译引擎](../validation/iter01/engine-provenance.md)解决并已迁移实测；下载域名本身仍403。用户明确暂不提供微信/隐私配置，真实微信与真机保留待验收，不勾VERIFY/DONE。后续02复用本轮会话和最小归属，不把它当完整动作/敏感字段权限。
