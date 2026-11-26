# NestJS API

已实现00基础和01身份：健康/就绪、配置检查、请求号/错误，以及auth/config、wechat/login、join、me、refresh、logout。只接受服务端微信交换身份；没有客户端openid或公开管理员初始化接口。未配置微信和完整协议时正式登录返回AUTH_NOT_CONFIGURED。

按[根README](../../README.md)先生成Client、应用迁移，再运行dev:api。build/typecheck/dev入口会生成Client；生产环境需提供数据库与微信配置，不使用测试回退身份。原生引擎受限时使用已验证的同版本源码构建，见[01交接](../../docs/development/iter01-auth.md)。

会话不透明、摘要落库、刷新一次性轮换并识别重放；每次检查用户/成员状态。完整门店动作/敏感字段权限在02；当前未开放经营接口。后台启动/健康正常不代表微信真实交换或对外域名已验收。
# ITER-02当前增量

已加入modules/access的组织/店/动作门禁、字段投影、门店/成员/邀请管理及审计；仍为同一个NestJS应用，不新增服务。迁移、接口、测试和回滚见[02交接](../../docs/development/iter02-access.md)。`pnpm test:access:browser`执行真实前后端/隔离MySQL流程，需先运行H5。下方早期说明保留对应时点范围。

