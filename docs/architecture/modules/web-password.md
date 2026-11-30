# Web 账号密码登录（AUTH-WEB，2026-11-30）

用户原话：“现在微信渠道一时半会开通不了。看看能不能整个账号密码系统。走web端登陆。”

## 范围与交互

同一 Taro/React 前端的 H5 登录直接填账号、密码，登录后选择获授权门店；微信产物继续保留原登录。负责人创建其余成员，指定身份与门店；已有微信成员可直接设置账号，不重建身份和历史归属。本人在“我的”改密码，忘记密码由负责人重置。没有公开注册、自助成为负责人、短信或另建 Web 后台。

遵循“多展示，少操作”：登录只填两项、一个主要按钮；不要求微信邀请码或微信协议勾选；添加账号复用大卡片身份/门店授权，唯一营业门店自动勾选，明确展示工资与导出授权；新建完成直接回成员列表。密码只保留当前表单内存，关闭/离开页面不存草稿，保存成功清除；改密码二次输入防止误记，重置提示所有旧设备失效，这是必要操作。

## 身份与存储

新增 `PasswordCredential`（第12条增量迁移），`userId`唯一对应现有User，`orgId`归属经营组织，`username`全局唯一、NFKC/去首尾空白/转小写，允许2—32位中文、字母、数字、点、下划线、短横线。密码8—128位，不自动裁剪，不强制特殊字符。使用Node异步scrypt（N=32768,r=8,p=1）、16字节随机盐、32字节派生值与恒时比较；数据库仅存版本化哈希。

沿用Session/RefreshCredential随机令牌及摘要存储、刷新轮换、重放撤销、退出和现有服务端权限。Session增加authMethod=PASSWORD/WECHAT（兼容已有记录默认WECHAT），微信协议列改可空，密码登录不伪造微信授权或同意时间。

登录先异步验密码，事务按组织→用户→凭据加共享锁，再复验凭据版本、用户/成员/组织启用状态，最后创建会话。变更按现有AccessService组织排他栅栏执行，重验权限、更新版本并撤销该用户所有会话。密码修改候选版本不符时要求重试，避免旧验证覆盖已重置的密码。保留现有组织/门店/动作/工资/导出权限，无前端绕过。

负责人创建原子写User、Membership、MembershipStore、PasswordCredential及AccessAudit；重复账号409并回滚，无孤儿或双成员。原微信成员启用密码使用原User；不按姓名自动关联身份。负责人不能在普通网页给其他人提升OWNER或重置OWNER；首负责人初始化/恢复通过受控CLI，原负责人可按orgId/userId绑定密码，不新建组织。

## 接口（/api/v1）

| 方法/路径 | 行为与权限 |
| --- | --- |
| GET /auth/config | 增加passwordLoginEnabled，不公开密钥或哈希 |
| POST /auth/password/login | username/password，返回原LoginResult |
| GET /auth/password/profile | 本人登录账号（或null） |
| POST /auth/password/change | 本人currentPassword/newPassword，旧设备全撤销 |
| POST /orgs/:orgId/password-accounts | OWNER创建非OWNER账号，memberName/role/grants/username/password |
| GET /orgs/:orgId/members/:id/password | OWNER查看登录账号及canReset |
| POST /orgs/:orgId/members/:id/password | OWNER重置newPassword；原无账号成员需username；不更改原权限 |

登录错误统一AUTH_INVALID_CREDENTIALS，不区分未知账号/错误密码/停用；未知账号执行同成本派生。新增USERNAME_UNAVAILABLE，沿用401/403/422/409/429。单实例内存登录限流：IP每分钟20次、标准化账号每分钟10次；改密码会话每分钟5次，支持Retry-After。代理仅信任配置网段；重启会清限流，这是10人单实例方案的已知边界，不引入Redis/验证码。

## 配置与部署

AUTH_PASSWORD_ENABLED默认true，可显式false。仅密码生产模式允许全部微信/协议字段为空，FILE_STORAGE_ROOT仍须绝对持久目录；微信AppID与Secret必须同时提供，启用微信时仍校验完整正式协议。现有HTTPS同源Web反代/api，无CORS放开、无公共隧道。生产配置模板默认密码模式，数据库池5。

迁移不删除、更改财务记录；先备份再migrate deploy。生产MySQL DDL不保证跨语句原子，失败时停维护并按备份/实际状态恢复，不盲目migrate resolve。上线密码会话后，不可直接回滚到不识别可空协议列的旧Prisma二进制；保留新版本修复或按维护窗口恢复备份，不以删账号/删会话当自动回滚。

部署/账号交付见[Web部署说明](../../deployment/web-password.md)，实际验证结果见[交接](../../development/web-password.md)。
