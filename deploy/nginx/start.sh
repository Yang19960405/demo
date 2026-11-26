#!/bin/sh
set -eu
: "${LEDGER_PUBLIC_HOST:?Set LEDGER_PUBLIC_HOST}"
: "${LEDGER_PUBLIC_ORIGIN:?Set LEDGER_PUBLIC_ORIGIN}"
: "${LEDGER_API_UPSTREAM:=api:3000}"
# Treat operator values as data; never permit nginx directive injection.
case "$LEDGER_PUBLIC_HOST" in *[!a-zA-Z0-9.-]*|'') echo 'Invalid public hostname' >&2; exit 1;; esac
case "$LEDGER_API_UPSTREAM" in *[!a-zA-Z0-9.:-]*|'') echo 'Invalid API upstream' >&2; exit 1;; esac
case "$LEDGER_PUBLIC_ORIGIN" in "https://$LEDGER_PUBLIC_HOST"|"https://$LEDGER_PUBLIC_HOST:"[0-9]*) ;; *) echo 'Public origin must match HTTPS hostname' >&2; exit 1;; esac
case "$LEDGER_PUBLIC_ORIGIN" in *[!a-zA-Z0-9.:/-]*) echo 'Invalid public origin' >&2; exit 1;; esac
export LEDGER_API_UPSTREAM
envsubst '${LEDGER_PUBLIC_HOST} ${LEDGER_PUBLIC_ORIGIN} ${LEDGER_API_UPSTREAM}' < /etc/ledger.conf.template > /tmp/ledger-nginx.conf
exec nginx -c /tmp/ledger-nginx.conf -g 'daemon off;'
