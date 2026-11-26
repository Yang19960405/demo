# syntax=docker/dockerfile:1
# Official images resolved and pinned during ITER-14. Ubuntu builder supports the
# exact official source-built Prisma engine used by restricted build machines.
FROM node:24-bookworm-slim@sha256:873f586f3794f52281bd039bf02c048a0be08fde619338f9941bad1eb6b34530 AS node
FROM ubuntu:24.04@sha256:562111b88caa79c71391c0c4d3c2114a7d5c35915c20561fd893cb1e07929e6b AS toolchain
COPY --from=node /usr/local/bin/node /usr/local/bin/node
COPY --from=node /usr/local/lib/node_modules/npm /usr/local/lib/node_modules/npm
RUN ln -s /usr/local/lib/node_modules/npm/bin/npm-cli.js /usr/local/bin/npm
RUN --mount=type=secret,id=proxy_ca \
    apt-get update && apt-get install -y --no-install-recommends ca-certificates libssl3t64 libzstd1 zlib1g libstdc++6 && rm -rf /var/lib/apt/lists/*
RUN --mount=type=secret,id=proxy_ca \
    if [ -f /run/secrets/proxy_ca ]; then export NODE_EXTRA_CA_CERTS=/run/secrets/proxy_ca; fi; npm install --global pnpm@11.25.0
WORKDIR /work
FROM toolchain AS dependencies
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc tsconfig.base.json ./
COPY apps/api/package.json ./apps/api/package.json
COPY apps/miniapp/package.json ./apps/miniapp/package.json
COPY packages/contracts/package.json ./packages/contracts/package.json
COPY packages/design-tokens/package.json ./packages/design-tokens/package.json
COPY packages/theme/package.json ./packages/theme/package.json
RUN --mount=type=secret,id=proxy_ca --mount=type=cache,id=ledger-pnpm,target=/root/.local/share/pnpm/store \
    if [ -f /run/secrets/proxy_ca ]; then export NODE_EXTRA_CA_CERTS=/run/secrets/proxy_ca; fi; pnpm install --frozen-lockfile
FROM dependencies AS common
COPY packages ./packages
RUN pnpm build:packages
FROM common AS api-build
COPY apps/api ./apps/api
COPY database ./database
COPY scripts/generate-prisma.mjs ./scripts/generate-prisma.mjs
RUN mkdir -p /opt/prisma
RUN --mount=type=secret,id=proxy_ca --mount=from=prisma_engine,target=/engine,readonly \
    if [ -f /run/secrets/proxy_ca ]; then export NODE_EXTRA_CA_CERTS=/run/secrets/proxy_ca; fi; \
    if [ -f /engine/schema-engine-d1b3f377 ]; then cp /engine/schema-engine-d1b3f377 /opt/prisma/schema-engine; elif [ -f /engine/schema-engine ]; then cp /engine/schema-engine /opt/prisma/schema-engine; fi; test -f /opt/prisma/schema-engine || { echo 'Provide the verified Linux Prisma 7.10.1 schema engine build context' >&2; exit 1; }; chmod 755 /opt/prisma/schema-engine; export PRISMA_SCHEMA_ENGINE_BINARY=/opt/prisma/schema-engine; case "$(/opt/prisma/schema-engine --version)" in *d1b3f377ca835d73fd50954a5e22128b9ebdd6b8*) ;; *) echo 'Prisma engine version mismatch' >&2; exit 1;; esac; \
    pnpm --filter @store-ledger/api build
RUN --mount=type=secret,id=proxy_ca --mount=type=cache,id=ledger-pnpm,target=/root/.local/share/pnpm/store \
    if [ -f /run/secrets/proxy_ca ]; then export NODE_EXTRA_CA_CERTS=/run/secrets/proxy_ca; fi; \
    pnpm --filter @store-ledger/api deploy --legacy --prod /release/api && pnpm --filter @store-ledger/api deploy --legacy /release/migrate
FROM common AS web-build
COPY apps/miniapp ./apps/miniapp
RUN pnpm --filter @store-ledger/miniapp build:h5
FROM node AS api
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3000 FILE_STORAGE_ROOT=/data/private
WORKDIR /app
COPY --from=api-build --chown=node:node /release/api ./
RUN mkdir -p /data/private && chown node:node /data/private && chmod 700 /data/private
USER node
EXPOSE 3000
HEALTHCHECK --interval=10s --timeout=5s --start-period=15s --retries=3 CMD node -e 'fetch("http://127.0.0.1:3000/api/v1/health/ready").then(r=>{if(!r.ok)process.exit(1)}).catch(()=>process.exit(1))'
CMD ["node","dist/main.js"]
FROM toolchain AS migrate
WORKDIR /work/apps/api
COPY --from=api-build --chown=1000:1000 /release/migrate ./
COPY --from=api-build --chown=1000:1000 /work/database /work/database
COPY --from=api-build /opt/prisma /opt/prisma
COPY --chown=1000:1000 --chmod=644 deploy/docker/migrate.mjs ./migrate.mjs
USER 1000:1000
CMD ["node","migrate.mjs"]
FROM nginx:stable-alpine@sha256:8eb2b5540eae779603cc3db84b3986a15ecb5308b54303146eee9837c137b51a AS web
COPY --from=web-build /work/apps/miniapp/dist-h5 /usr/share/nginx/html
COPY --chown=1000:1000 --chmod=644 deploy/nginx/ledger.conf.template /etc/ledger.conf.template
COPY --chmod=755 deploy/nginx/start.sh /ledger-start.sh
USER 1000:1000
EXPOSE 8088 8443
HEALTHCHECK --interval=10s --timeout=3s --retries=3 CMD wget -Y off -q -O /dev/null http://127.0.0.1:8088/__live || exit 1
ENTRYPOINT ["/ledger-start.sh"]
