#!/bin/bash
# Tests the server, builds it for Linux and puts it live. Needs Rust,
# cargo-zigbuild and zig (`uv tool install ziglang`), and SSH to the machine.
set -euo pipefail
cd "$(dirname "$0")"
host=${1:-root@2.31.10.195}
target=x86_64-unknown-linux-musl
export PATH="$HOME/.cargo/bin:$PATH"
export CARGO_ZIGBUILD_ZIG_PATH="${CARGO_ZIGBUILD_ZIG_PATH:-$(command -v zig || command -v python-zig)}"

cargo test
cargo zigbuild --release --target $target
scp target/$target/release/openpanda-server "$host:/usr/local/bin/openpanda-server.new"
scp deploy/openpanda.service "$host:/etc/systemd/system/"
scp deploy/openpanda.caddy "$host:/etc/caddy/sites/"
ssh "$host" '
  set -e
  mv /usr/local/bin/openpanda-server.new /usr/local/bin/openpanda-server
  systemctl daemon-reload
  systemctl enable --quiet openpanda
  systemctl restart openpanda
  curl -sf --retry 10 --retry-delay 1 --retry-connrefused http://127.0.0.1:8140/health
  # Also checks the sites of others on the machine.
  caddy validate --config /etc/caddy/Caddyfile >/dev/null 2>&1
  systemctl reload caddy
'
