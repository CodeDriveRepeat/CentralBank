#!/usr/bin/env bash
set -euo pipefail
umask 077
export PATH="/opt/centralbank-tools/bin:$PATH"
[[ "$EUID" != 0 ]] || { echo "Ledger must run as an ordinary user" >&2; exit 1; }
state="${STATE_DIRECTORY:-/var/lib/centralbank-lab}"
mkdir -p "$state"
snapshot="$state/ledger-state.json"
marker="$state/ledger-started"
args=(--host 127.0.0.1 --port 8545 --chain-id 31337 --dump-state "$snapshot" --state-interval 1)
if [[ -e "$marker" ]]; then
  [[ -s "$snapshot" ]] || { echo "Retained ledger snapshot missing; explicit recovery required" >&2; exit 1; }
  args+=(--load-state "$snapshot")
else
  [[ ! -e "$snapshot" ]] || { echo "Untracked ledger snapshot; explicit recovery required" >&2; exit 1; }
  mkdir "$marker"
fi
exec anvil "${args[@]}"
