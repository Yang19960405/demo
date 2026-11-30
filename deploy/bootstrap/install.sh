#!/usr/bin/env bash
set -euo pipefail
umask 077
ledger_install_dir=$(mktemp -d /tmp/ledger-install.XXXXXXXX)
trap 'rm -rf "$ledger_install_dir"' EXIT
curl -fsSL --proto '=https' --max-time 120 'https://codeload.github.com/Yang19960405/demo/tar.gz/4bc6144fa8440d8ca79c01c807474bfbb666cc25' -o "$ledger_install_dir/source.tar.gz"
printf '%s  %s\n' '7f89a4414009843a4db921a10410aa582e6a7f3e08266c6bfca5c29c6fcc4744' "$ledger_install_dir/source.tar.gz" | sha256sum --check --status
tar -xzf "$ledger_install_dir/source.tar.gz" --strip-components=1 -C "$ledger_install_dir"
python3 "$ledger_install_dir/scripts/delivery/install.py"
