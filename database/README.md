# 数据库模型与迁移

唯一模型在schema/schema.prisma，Prisma配置在apps/api/prisma.config.ts。01已有11张身份、组织/门店、成员/邀请、会话/刷新及code摘要表；202611230001_auth_init为增量迁移。复合orgId外键拒绝跨组织关联，微信身份列使用大小写敏感排序规则；应用数据库会话显式UTC。

根命令：db:up → db:validate → db:generate → db:migrate；db:stop保留开发卷。没有经营数据seed，首个组织和OWNER邀请由本机受控CLI显式创建，见[01交接](../docs/development/iter01-auth.md)。不要运行reset或删卷代替迁移恢复。

当前云端通过精确官方源码构建解决原native engine下载403，已生成Client并完成真实迁移/身份事务；标准环境可直接官方下载安装。受限环境见[引擎证据](../docs/architecture/validation/iter01/engine-provenance.md)。生成Client不提交，build/typecheck/dev:api入口会生成。

test:auth只在随机iter01_test_测试库/一次性账号上运行并清理；开发库不删不重建。原00探针和失败证据保留，不把后续成功覆盖成历史下载通过。
# ITER-02增量

当前schema已有13个业务模型，02迁移为`202611230002_access_stores`：门店资料/版本、成员与邀请的每店工资/导出授权、组织内成员称呼、日期分界规则和权限审计。使用`pnpm db:migrate`增量升级，不reset。已有01数据升级及回填实测通过，详情见[02交接](../docs/development/iter02-access.md)。下方初始化说明保留历史。

