# Web 账号密码启动与交付

不需要微信AppSecret。使用原NestJS/MySQL和Taro H5，生产仍需服务器、HTTPS入口及持久存储。原Sites地址是静态预览，没有运行NestJS/MySQL，不能自动变成正式在线账本。

## 本地启动

1. 复制`.env.example`至私有`.env`，填写本机MySQL信息、DATABASE_URL，保留`AUTH_PASSWORD_ENABLED=true`；暂不启用微信时，WECHAT_APP_ID与WECHAT_APP_SECRET都留空，旧WECHAT_APP_SECRET_FILE挂载也应清空。
2. `pnpm install --frozen-lockfile`、`pnpm db:up`、`pnpm build:packages`。已有库先做私有备份，再`pnpm db:migrate`，应用第12条迁移。
3. 首次建立负责人账号（Bash，密码不显示、不进入命令历史/进程参数；勿开set -x）：

```bash
read -r -s -p '设置负责人密码（至少8位）：' ledger_password
printf '\n'
printf '%s' "$ledger_password" | pnpm auth:password bootstrap -- --username 老板 --organization 我的账本 --store 首家店
unset ledger_password
```

已有负责人和账目时，**不要重新创建组织**，改用下面命令绑定原User（替换两个ID）：

```bash
read -r -s -p '设置负责人密码：' ledger_password
printf '\n'
printf '%s' "$ledger_password" | pnpm auth:password bootstrap -- --username 老板 --orgId 原组织UUID --userId 原负责人UserUUID
unset ledger_password
```

4. 分别运行`pnpm dev:api`、`pnpm dev:h5`。浏览器打开`http://localhost:5173/#/pages/login/index`，使用刚设置的账号密码。该localhost是运行项目的电脑本机地址，不是可转发的公网链接。
5. “成员与邀请 → 添加登录账号”，填写称呼、账号和密码，选角色/门店，保存后私下交付本人。现有微信成员用“设置某某的登录密码”，保留历史记录。成员本人“我的账号 → 修改密码”；忘记则由负责人重置。只有一家营业门店时自动选中。

## 生产部署

沿用[14运维交接](../development/iter14-release.md)和`deploy/docker/compose.production.yml`。`deploy/environments/production.env.example`已改为密码模式，微信字段全部留空即可。密码登录不依赖微信的域名访问，但Web仍需要自己的HTTPS地址。登录/API响应no-store；后端日志只记路由/状态/耗时，不记录正文或密码。

构建包含新增迁移与`dist/ops/password-admin.js`的API/migrate/Web镜像，维护窗口先备份、跑迁移、更新三镜像，再通过受控终端初始化/绑定负责人。容器初始化示意（使用已核验的Compose配置，密码仅stdin）：

```bash
printf '%s' "$ledger_password" | docker compose --env-file /私有路径/compose.env -f deploy/docker/compose.production.yml exec -T api node dist/ops/password-admin.js bootstrap --username 老板 --orgId 原组织UUID --userId 原负责人UserUUID
```

负责人自己忘记密码，仅服务器操作者使用`recover --orgId ... --userId ...`（同样stdin提供新密码）。命令不接受`--password`参数，也不输出密码。操作审计不保存密码/哈希。

现有私有Sites仅有静态产物，当前云环境无入站portal。未经实际HTTPS服务部署，不能把私有静态地址或localhost宣称为可以供10位成员共同记账的地址；也不要把测试账号用于真实经营。

验证命令：`pnpm test:password`（真实隔离MySQL，含旧auth/access回归）；先启动H5后`pnpm test:password:ui`（真实浏览器/后端/数据库）。测试自动清除隔离库和一次性数据库账号，不写开发经营库。
