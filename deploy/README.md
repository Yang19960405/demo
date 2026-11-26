# 部署目录

开发库：`docker/compose.dev.yml`，由根目录 `pnpm db:up` 管理。开发配置只在被忽略的 `.env`。

ITER-14新增可运行的单实例生产部署材料，操作顺序见 [运维手册](../docs/deployment/operations.md)：

- `docker/Dockerfile`：不可变 API、迁移、H5/HTTPS 三个构建目标；API/迁移/代理均非 root，业务容器只读，数据另卷。
- `docker/compose.production.yml`：私有 MySQL、一次性迁移、API、HTTPS 入口、持久数据和证书卷；不把 MySQL 暴露到公网。
- `nginx/`：同源 H5 和 `/api/` 反代，私有路径阻断，安全响应头和脱敏访问日志。
- `environments/`：无密钥配置模板；复制到仓库外私有目录，空值不代表已配置。
- `systemd/`：单次备份 service 及调度接入说明，尚未安装到生产。
- `../scripts/ops/`：镜像构建、配置检查/迁移门禁/回滚、TLS 卷安装、认证加密备份/空目标恢复及健康监测。

真实域名、AppSecret、已确认协议、微信合法域名、证书与生产云账号仍需实际配置。本地容器演练不代表微信发布或实际门店试用。
