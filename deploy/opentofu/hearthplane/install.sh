#!/usr/bin/env bash
# Installs only inside the dedicated Hearthplane Ubuntu lab guest.
set -euo pipefail
umask 077
[[ $EUID == 0 && $(uname -m) == x86_64 ]] || { echo 'Requires root inside an amd64 Ubuntu guest' >&2; exit 1; }
revision=${1:?Reviewed CentralBank commit required}
[[ $revision =~ ^[0-9a-f]{40}$ ]] || { echo 'Expected full Git commit' >&2; exit 1; }
source /etc/os-release
[[ $ID == ubuntu ]] || { echo 'Only Ubuntu guests are supported' >&2; exit 1; }
cd /opt/centralbank
[[ $(git rev-parse HEAD) == "$revision" ]] || { echo 'Source revision mismatch' >&2; exit 1; }
[[ ! -e /var/lib/centralbank-lab ]] || { echo 'Retained lab exists; inspect it rather than reinstalling' >&2; exit 1; }
useradd --system --create-home --home-dir /var/lib/centralbank-lab --shell /usr/sbin/nologin centralbank
chmod 700 /var/lib/centralbank-lab
# The distribution web service must never expose this lab on a guest interface.
systemctl mask nginx.service
export DEBIAN_FRONTEND=noninteractive
apt-get update
apt-get install -y --no-install-recommends build-essential nginx-core
tools=/opt/centralbank-tools
mkdir -p "$tools/bin"
download=$(mktemp -d)
trap 'rm -rf "$download"' EXIT
curl --fail --silent --show-error --location --retry 3 \
  https://nodejs.org/dist/v22.24.0/node-v22.24.0-linux-x64.tar.xz -o "$download/node.tar.xz"
echo "d97f6cf3dcda8aac8401ffc168b0e6b6debb387a10816752e40e4bc88de33fa2  $download/node.tar.xz" | sha256sum -c -
tar -xJf "$download/node.tar.xz" --strip-components=1 -C "$tools"
curl --fail --silent --show-error --location --retry 3 \
  https://github.com/foundry-rs/foundry/releases/download/v1.7.1/foundry_v1.7.1_linux_amd64.tar.gz -o "$download/foundry.tar.gz"
echo "cf7e688ed0c4c48adffca788b496076e31060b67ac5afe1e43dbb5499c20c88b  $download/foundry.tar.gz" | sha256sum -c -
tar -xzf "$download/foundry.tar.gz" -C "$tools/bin" forge cast anvil
chmod -R a+rX "$tools"
git submodule update --init --depth 1 contracts/lib/forge-std
chown -R centralbank:centralbank /opt/centralbank
build() { runuser -u centralbank -- env HOME=/var/lib/centralbank-lab PATH="$tools/bin:/usr/bin:/bin" bash -c "$1"; }
build 'cd /opt/centralbank/api && npm ci && npm run build'
build 'cd /opt/centralbank/dashboard && npm ci && npm run build'
build 'cd /opt/centralbank/contracts && forge build'
runtime=/opt/centralbank/deploy/opentofu/hearthplane/runtime
install -m 644 "$runtime"/centralbank-*.service /etc/systemd/system/
install -m 644 "$runtime/centralbank-lab.target" /etc/systemd/system/
systemctl daemon-reload
systemctl enable --now centralbank-lab.target
for _ in $(seq 1 120); do
  if curl --fail --silent http://127.0.0.1:8080/api/v1/health/ready | grep -q '"status":"ready"'; then
    printf '%s\n' "$revision" > /var/lib/centralbank-lab/installed-revision
    echo 'CentralBank reference lab ready on guest loopback:8080 (SSH forwarding required)'
    exit 0
  fi
  sleep 1
done
echo 'Readiness failed; retain VM/state and inspect journalctl -u centralbank-*' >&2
exit 1
