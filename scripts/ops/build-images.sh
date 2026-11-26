#!/usr/bin/env bash
set -euo pipefail
# Linux engine context containing schema-engine or schema-engine-d1b3f377.
: "${LEDGER_ENGINE_DIRECTORY:?Set verified Linux Prisma 7.10.1 engine directory}"
: "${LEDGER_IMAGE_PREFIX:=store-ledger}"
: "${LEDGER_IMAGE_TAG:?Set a unique release identifier}"
cd "$(dirname "$0")/../.."
extra=()
if [[ -n "${LEDGER_PROXY_CA_FILE:-}" ]]; then extra+=(--secret "id=proxy_ca,src=$LEDGER_PROXY_CA_FILE"); fi
for target in api migrate web; do
 docker build "${extra[@]}" --build-context "prisma_engine=$LEDGER_ENGINE_DIRECTORY" --file deploy/docker/Dockerfile --target "$target" --tag "$LEDGER_IMAGE_PREFIX-$target:$LEDGER_IMAGE_TAG" .
 docker image inspect --format '{{.Id}}' "$LEDGER_IMAGE_PREFIX-$target:$LEDGER_IMAGE_TAG"
done
