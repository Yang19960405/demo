# AR-01 官方引擎源码构建证据

原下载地址仍被云端出站策略以403拒绝。当前环境通过编译对应的官方源码解决CLI原生引擎依赖，未换ORM、未升级到RC、未设置CHECKSUM_IGNORE_MISSING、未用空文件或假引擎。

- 官方仓库：https://github.com/prisma/prisma-engines
- 对应CLI/client/adapter：7.10.1。
- 精确源码commit：d1b3f377ca835d73fd50954a5e22128b9ebdd6b8。
- 源码自带工具链：Rust1.97.1；通过官方static.rust-lang.org安装minimal工具链，不修改全局shell配置。
- 构建：cargo build --locked -p schema-engine-cli --bin schema-engine；CARGO_BUILD_JOBS=2，未修改跟踪源码，Cargo.lock锁定依赖。
- 实际构建完成：dev profile约2分50秒。二进制--version返回schema-engine-cli及上述精确commit。
- 本环境二进制缓存：/workspace/.cache/store-ledger/prisma/schema-engine-d1b3f377；根被忽略.env中配置PRISMA_SCHEMA_ENGINE_BINARY，二进制和Rust依赖不进入源码包或前端托管。
- 此后真实执行：CLI validate、临时schema生成Client并通过生成Client查询MySQL SELECT 1、正式身份schema生成、migrate deploy/status、隔离库Auth集成。不是仅raw adapter探针。

## 其他受限机器的复现方式

正常可访问官方二进制域名的环境直接执行db:generate，无需源码构建。若同样受限，可按精确版本源码构建：

```sh
git init prisma-engine-source
git -C prisma-engine-source remote add origin https://github.com/prisma/prisma-engines.git
git -C prisma-engine-source fetch --depth 1 origin d1b3f377ca835d73fd50954a5e22128b9ebdd6b8
git -C prisma-engine-source checkout --detach FETCH_HEAD
rustup toolchain install 1.97.1 --profile minimal
cd prisma-engine-source
RUSTUP_TOOLCHAIN=1.97.1 CARGO_NET_GIT_FETCH_WITH_CLI=true CARGO_BUILD_JOBS=2 cargo build --locked -p schema-engine-cli --bin schema-engine
./target/debug/schema-engine --version
```

需要Git、C/C++编译环境、pkg-config/OpenSSL及Rust；使用用户可写缓存，不要求修改安全策略。把验证后的可执行文件绝对路径配置到私有环境，重新验证CLI/生成/迁移。换Prisma版本时重新核对对应engine commit，不能沿用不匹配二进制。官方构建依据见[仓库README](https://github.com/prisma/prisma-engines#building-prisma-engines)。
