#!/usr/bin/env bash
set -euo pipefail
umask 077
export PATH="/opt/centralbank-tools/bin:$PATH"
[[ "$EUID" != 0 ]] || { echo "Initialization must run as an ordinary user" >&2; exit 1; }
state="${STATE_DIRECTORY:-/var/lib/centralbank-lab}"
source_dir="${CENTRALBANK_SOURCE:-/opt/centralbank}"
rpc=http://127.0.0.1:8545
mkdir -p "$state"
if [[ ! -e "$state/api.env" && -e "$state/deployment-pending" ]]; then
  echo "Prior deployment has uncertain outcome; explicit recovery required" >&2
  exit 1
fi
ready=false
for attempt in {1..60}; do
  if chain="$(cast chain-id --rpc-url "$rpc" 2>/dev/null)"; then
    [[ "$chain" == 31337 ]] || { echo "Unexpected retained ledger chain ID" >&2; exit 1; }
    ready=true
    break
  fi
  sleep 1
done
[[ "$ready" == true ]] || { echo "Ledger RPC unavailable" >&2; exit 1; }

verify_contracts() {
  local env_file="$1" key address code
  for key in CONTRACT_PERMISSIONING CONTRACT_WALLET_REGISTRY CONTRACT_CONDITIONAL_PAYMENTS CONTRACT_TOKEN_LEDGER CONTRACT_MINT_BURN_CONTROLLER CONTRACT_ESCROW_CONTROLLER CONTRACT_WATERFALL_CONTROLLER CONTRACT_SANCTIONS_POLICY CONTRACT_EMERGENCY_POLICY CONTRACT_HOLDING_LIMIT_POLICY; do
    address="$(sed -n "s/^${key}=//p" "$env_file")"
    [[ "$address" =~ ^0x[[:xdigit:]]{40}$ ]] || { echo "Invalid retained contract address: $key" >&2; return 1; }
    code="$(cast code "$address" --rpc-url "$rpc")"
    [[ "$code" =~ ^0x([[:xdigit:]]{2})+$ ]] || { echo "Contract missing from retained ledger: $key" >&2; return 1; }
  done
  [[ "$(sed -n 's/^BLOCKCHAIN_RPC_URL=//p' "$env_file")" == "$rpc" ]] || { echo "Unexpected retained API RPC" >&2; return 1; }
  [[ "$(sed -n 's/^BLOCKCHAIN_CHAIN_ID=//p' "$env_file")" == 31337 ]] || { echo "Unexpected retained API chain" >&2; return 1; }
}
if [[ -e "$state/api.env" ]]; then
  verify_contracts "$state/api.env"
  exit 0
fi
mkdir "$state/deployment-pending"
# The ledger service owns chain startup; the smoke script must never create a fresh fallback chain.
anvil() { echo "Ledger service unavailable; refusing fallback chain" >&2; return 1; }
export -f anvil
(cd "$source_dir" && RPC_URL="$rpc" bash scripts/lab-mvp-smoke.sh)
verify_contracts "$source_dir/api/.env.lab"
node --input-type=module - "$source_dir/api/.env.lab" "$state/api.env" <<'NODE'
import { readFileSync, writeFileSync, renameSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
const [source, target] = process.argv.slice(2);
const lines = readFileSync(source, 'utf8').split(/\r?\n/)
  .filter(line => !/^(JWT_SECRET|CORS_ORIGIN)=/.test(line));
lines.push(`JWT_SECRET=${randomBytes(32).toString('hex')}`, 'CORS_ORIGIN=http://localhost:8080');
writeFileSync(target + '.pending', lines.join('\n') + '\n', { mode: 0o600, flag: 'wx' });
renameSync(target + '.pending', target);
NODE
rmdir "$state/deployment-pending"
