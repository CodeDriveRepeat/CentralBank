#!/usr/bin/env bash
# Walks docs/mvp-demo-checklist.md against a running lab API + .env from lab-mvp-smoke.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
API_URL="${API_URL:-http://127.0.0.1:3000}"
ENV_FILE="${ENV_FILE:-$ROOT/api/.env.lab}"
RESULTS=()

need_cmd() {
  command -v "$1" >/dev/null 2>&1 || {
    echo "Missing required command: $1" >&2
    exit 1
  }
}

need_cmd curl
need_cmd cast

if [[ -z "${NODE_BIN:-}" ]]; then
  if command -v node >/dev/null 2>&1; then
    NODE_BIN="$(command -v node)"
  elif [[ -x "/mnt/c/Program Files/nodejs/node.exe" ]]; then
    NODE_BIN="/mnt/c/Program Files/nodejs/node.exe"
  else
    echo "Missing required command: node" >&2
    exit 1
  fi
fi
node() { "$NODE_BIN" "$@"; }

if [[ ! -f "$ENV_FILE" ]]; then
  echo "Missing $ENV_FILE — run scripts/lab-mvp-smoke.sh first" >&2
  exit 1
fi

# shellcheck disable=SC1090
set -a
# shellcheck source=/dev/null
source <(grep -E '^[A-Z0-9_]+=' "$ENV_FILE" | sed 's/\r$//')
set +a

RPC_URL="${BLOCKCHAIN_RPC_URL:-http://127.0.0.1:8545}"
case "$RPC_URL" in http://127.0.0.1:8545|http://localhost:8545) ;; *) echo "Checklist requires local Anvil RPC" >&2; exit 1 ;; esac
case "$API_URL" in http://127.0.0.1:*|http://localhost:*) ;; *) echo "Checklist requires local API" >&2; exit 1 ;; esac
[[ "$(cast chain-id --rpc-url "$RPC_URL")" == 31337 ]] || { echo "Expected Anvil chain 31337" >&2; exit 1; }
OPERATOR_KEY="${BLOCKCHAIN_OPERATOR_PRIVATE_KEY:?BLOCKCHAIN_OPERATOR_PRIVATE_KEY required}"
TOKEN="${CONTRACT_TOKEN_LEDGER:?}"
REGISTRY="${CONTRACT_WALLET_REGISTRY:?}"
PAYMENTS="${CONTRACT_CONDITIONAL_PAYMENTS:?}"
PERMISSIONING="${CONTRACT_PERMISSIONING:?}"
INITIAL_SUPPLY="$(cast call "$TOKEN" 'totalSupply()(uint256)' --rpc-url "$RPC_URL" | cut -d' ' -f1)"

pass() {
  RESULTS+=("PASS|$1|$2")
  echo "PASS  $1 — $2"
}

fail() {
  RESULTS+=("FAIL|$1|$2")
  echo "FAIL  $1 — $2" >&2
  exit 1
}

assert_balance() {
  local actual
  actual="$(cast call "$TOKEN" 'balanceOf(address)(uint256)' "$1" --rpc-url "$RPC_URL" | cut -d' ' -f1)"
  [[ "$actual" == "$2" ]] || fail "Balance assertion" "$1: expected $2, got $actual"
}

uuid() {
  node -e "console.log(require('crypto').randomUUID())"
}

api() {
  local method="$1"
  local path="$2"
  local key="$3"
  local body="${4:-}"
  local tmp
  tmp="$(mktemp)"
  local code
  if [[ -n "$body" ]]; then
    code="$(curl -sS -o "$tmp" -w '%{http_code}' -X "$method" "$API_URL$path" \
      -H "Content-Type: application/json" \
      -H "X-API-Key: $key" \
      --data "$body" || true)"
  else
    code="$(curl -sS -o "$tmp" -w '%{http_code}' -X "$method" "$API_URL$path" \
      -H "X-API-Key: $key" || true)"
  fi
  if [[ "$code" != 200 && "$code" != 201 ]]; then
    echo "HTTP $code for $method $path: $(cat "$tmp")" >&2
    rm -f "$tmp"
    return 22
  fi
  cat "$tmp"
  rm -f "$tmp"
}

# Anvil account #2 / #3 for payer and payee (funded by Anvil defaults).
PAYER_KEY="0x5de4111afa1a4b94908f83103eb1f1706367c2e68ca870fc3fb9a804cdab365a"
PAYEE_KEY="0x7c852118294e51e653712a81e05800f419141751be58f605c371e15141b007a6"
PAYER="$(cast wallet address --private-key "$PAYER_KEY")"
PAYEE="$(cast wallet address --private-key "$PAYEE_KEY")"
BANK="0x00000000000000000000000000000000000000b1"
# Give lab policy setup its own signer before the API submits any operator transaction.
REGISTRAR_KEY="$(cast wallet private-key 'test test test test test test test test test test test junk' 4)"
REGISTRAR="$(cast wallet address --private-key "$REGISTRAR_KEY")"
cast send "$PERMISSIONING" 'grantRole(bytes32,address)' "$(cast keccak 'REGISTRAR_ROLE')" "$REGISTRAR" \
  --rpc-url "$RPC_URL" --private-key "$OPERATOR_KEY" >/tmp/mvp-registrar-role.txt
KYC_BANK="$(cast keccak "kyc-bank-mvp")"
KYC_PAYER="$(cast keccak "kyc-payer-mvp")"
KYC_PAYEE="$(cast keccak "kyc-payee-mvp")"

echo "=== Reference MVP demo checklist ==="
echo "API=$API_URL TOKEN=$TOKEN"
echo ""

# 1. API live
LIVE="$(curl -sf "$API_URL/api/v1/health/live" || true)"
echo "$LIVE" | grep -q '"status":"alive"' && pass "1 API live" "$LIVE" || fail "1 API live" "$LIVE"

# 2. Wallet register (bank + payer + payee)
api POST /api/v1/wallets demo-psp-key "$(cat <<JSON
{"wallet":"$BANK","walletType":"BANK","kycHash":"$KYC_BANK","idempotencyKey":"$(uuid)"}
JSON
)" >/tmp/mvp-wallet-bank.json
api POST /api/v1/wallets demo-psp-key "$(cat <<JSON
{"wallet":"$PAYER","walletType":"INDIVIDUAL","linkedBankAccount":"$BANK","kycHash":"$KYC_PAYER","idempotencyKey":"$(uuid)"}
JSON
)" >/tmp/mvp-wallet-payer.json
api POST /api/v1/wallets demo-psp-key "$(cat <<JSON
{"wallet":"$PAYEE","walletType":"INDIVIDUAL","linkedBankAccount":"$BANK","kycHash":"$KYC_PAYEE","idempotencyKey":"$(uuid)"}
JSON
)" >/tmp/mvp-wallet-payee.json
pass "2 Wallet register" "bank+payer+payee registered"

# 3. Mint
MINT_AMOUNT=50000
api POST /api/v1/transfers/mint demo-ecb-key "$(cat <<JSON
{"to":"$PAYER","amount":$MINT_AMOUNT,"justification":"mvp-demo-mint","idempotencyKey":"$(uuid)"}
JSON
)" >/tmp/mvp-mint.json
BAL="$(curl -sf -H "X-API-Key: demo-ecb-key" "$API_URL/api/v1/transfers/balance/$PAYER")"
echo "$BAL" | grep -q "\"balance\":\"$MINT_AMOUNT\"" && pass "3 Mint" "$BAL" || fail "3 Mint" "$BAL"

# 4. Payer-signed transfer
TRANSFER_AMOUNT=2500
sign_transaction() {
  (cd "$ROOT/api" && node --input-type=module - "$RPC_URL" "$PAYER_KEY" "$1" "$2" <<'NODE'
import { Wallet, JsonRpcProvider } from 'ethers';
const [rpc, key, to, data] = process.argv.slice(2);
const provider = new JsonRpcProvider(rpc);
const payer = new Wallet(key, provider);
const fee = await provider.getFeeData();
process.stdout.write(await payer.signTransaction({
  to, data, chainId: (await provider.getNetwork()).chainId,
  nonce: await provider.getTransactionCount(payer.address, 'pending'),
  gasLimit: 700000n, value: 0n, type: 2,
  maxFeePerGas: fee.maxFeePerGas ?? 1000000000n,
  maxPriorityFeePerGas: fee.maxPriorityFeePerGas ?? 1000000000n,
}));
NODE
  )
}
SIGNED_TRANSFER="$(sign_transaction "$TOKEN" "$(cast calldata 'transfer(address,uint256)' "$PAYEE" "$TRANSFER_AMOUNT")")"
api POST /api/v1/transfers demo-bank-key "$(cat <<JSON
{"from":"$PAYER","to":"$PAYEE","amount":$TRANSFER_AMOUNT,"idempotencyKey":"$(uuid)","signedTransaction":"$SIGNED_TRANSFER"}
JSON
)" >/tmp/mvp-transfer.json
assert_balance "$PAYER" 47500
assert_balance "$PAYEE" 2500
pass "4 Payer-signed transfer" "amount=$TRANSFER_AMOUNT"

# 5. Waterfall — lower holding limit below balance, then sweep
cast send "$REGISTRY" "setCustomLimit(address,uint256)" "$PAYER" 1000 \
  --rpc-url "$RPC_URL" --private-key "$REGISTRAR_KEY" >/tmp/mvp-limit.txt
api POST /api/v1/transfers/waterfall demo-ecb-key "$(cat <<JSON
{"wallet":"$PAYER"}
JSON
)" >/tmp/mvp-waterfall.json
assert_balance "$PAYER" 1000
assert_balance "$BANK" 46500
pass "5 Waterfall" "$(cat /tmp/mvp-waterfall.json)"

# 6. Conditional payment create + confirm delivery
# Re-raise limit so remaining balance can escrow; mint a bit more if needed.
cast send "$REGISTRY" "setCustomLimit(address,uint256)" "$PAYER" 300000 \
  --rpc-url "$RPC_URL" --private-key "$REGISTRAR_KEY" >/tmp/mvp-limit2.txt
api POST /api/v1/transfers/mint demo-ecb-key "$(cat <<JSON
{"to":"$PAYER","amount":10000,"justification":"mvp-demo-cp-fund","idempotencyKey":"$(uuid)"}
JSON
)" >/tmp/mvp-mint2.json

CP_AMOUNT=1000
CP_IDEM="$(uuid)"
EXPIRES_AT=$(( $(date +%s) + 7200 ))
CONDITION_DATA="$(cast keccak "mvp-delivery")"
PROOF="$(cast keccak "mvp-delivery-proof")"
ARBITER="$(cast wallet address --private-key "$OPERATOR_KEY")"

# Approve ConditionalPayments to pull from payer
cast send "$TOKEN" "approve(address,uint256)" "$PAYMENTS" "$CP_AMOUNT" \
  --rpc-url "$RPC_URL" --private-key "$PAYER_KEY" >/tmp/mvp-approve.txt

SIGNED_CP="$(sign_transaction "$PAYMENTS" "$(cast calldata 'createConditionalPayment(address,uint256,uint8,bytes32,uint256,address,bytes32)' "$PAYEE" "$CP_AMOUNT" 1 "$CONDITION_DATA" "$EXPIRES_AT" "$ARBITER" "$(cast keccak "$CP_IDEM")")")"

CP_CREATE="$(api POST /api/v1/payments demo-bank-key "$(cat <<JSON
{"payer":"$PAYER","payee":"$PAYEE","amount":$CP_AMOUNT,"conditionType":"DELIVERY","conditionData":"$CONDITION_DATA","expiresAt":$EXPIRES_AT,"arbiter":"$ARBITER","idempotencyKey":"$CP_IDEM","signedTransaction":"$SIGNED_CP"}
JSON
)")"
PAYMENT_ID="$(node -e "const j=JSON.parse(process.argv[1]); if(!j?.data?.paymentId) process.exit(2); process.stdout.write(j.data.paymentId)" "$CP_CREATE")"

SIGNED_CONFIRM="$(sign_transaction "$PAYMENTS" "$(cast calldata 'confirmDelivery(bytes32,bytes32)' "$PAYMENT_ID" "$PROOF")")"

api POST "/api/v1/payments/$PAYMENT_ID/confirm-delivery" demo-bank-key "$(cat <<JSON
{"paymentId":"$PAYMENT_ID","proof":"$PROOF","payer":"$PAYER","signedTransaction":"$SIGNED_CONFIRM"}
JSON
)" >/tmp/mvp-cp-confirm.json
assert_balance "$PAYER" 10000
assert_balance "$PAYEE" 3500
assert_balance "$PAYMENTS" 0
PAYMENT_STATE="$(api GET "/api/v1/payments/$PAYMENT_ID" demo-ecb-key)"
node -e 'const j=JSON.parse(process.argv[1]); if(j.data.statusName!=="RELEASED") process.exit(1)' "$PAYMENT_STATE"
if cast call "$PAYMENTS" 'confirmDelivery(bytes32,bytes32)' "$PAYMENT_ID" "$PROOF" --from "$PAYER" --rpc-url "$RPC_URL" >/tmp/mvp-cp-duplicate.txt 2>&1; then fail "Conditional payment" "duplicate release accepted"; fi
pass "6 Conditional payment" "paymentId=$PAYMENT_ID"

api POST /api/v1/transfers/burn demo-ecb-key "{\"from\":\"$PAYER\",\"amount\":100,\"idempotencyKey\":\"$(uuid)\"}" >/tmp/mvp-burn.json
assert_balance "$PAYER" 9900
[[ "$(cast call "$TOKEN" 'totalSupply()(uint256)' --rpc-url "$RPC_URL" | cut -d' ' -f1)" == "$((INITIAL_SUPPLY + 59900))" ]] || fail "Burn" "unexpected total supply"
pass "Burn" "payer=9900, supply increase=59900"

# 7. Freeze / pause
api POST /api/v1/transfers/freeze demo-ecb-key "$(cat <<JSON
{"account":"$PAYEE","reason":"mvp-demo-freeze"}
JSON
)" >/tmp/mvp-freeze.json
if cast call "$TOKEN" 'transfer(address,uint256)' "$PAYEE" 1 --from "$PAYER" --rpc-url "$RPC_URL" >/tmp/mvp-freeze-reject.txt 2>&1; then fail "Freeze" "transfer unexpectedly accepted"; fi
api POST /api/v1/admin/system/pause demo-ecb-key >/tmp/mvp-pause.json
if cast call "$TOKEN" 'transfer(address,uint256)' "$BANK" 1 --from "$PAYER" --rpc-url "$RPC_URL" >/tmp/mvp-pause-reject.txt 2>&1; then fail "Pause" "transfer unexpectedly accepted"; fi
api POST /api/v1/admin/system/propose-unpause demo-ecb-key >/tmp/mvp-propose-unpause.json
api POST /api/v1/admin/system/confirm-unpause demo-ecb-key >/tmp/mvp-confirm-unpause.json
api POST /api/v1/transfers/unfreeze demo-ecb-key "$(cat <<JSON
{"account":"$PAYEE"}
JSON
)" >/tmp/mvp-unfreeze.json
cast call "$TOKEN" 'transfer(address,uint256)' "$PAYEE" 1 --from "$PAYER" --rpc-url "$RPC_URL" >/tmp/mvp-recovered.txt
assert_balance "$PAYER" 9900
assert_balance "$PAYEE" 3500
pass "7 Freeze / pause" "freeze+pause+unpause+unfreeze"

# 8. Profile coherence — good pair loads; bad pair fails closed
(
  cd "$ROOT/api"
  npx vitest run test/profile-coherence.test.ts >/tmp/mvp-profile.out 2>&1
)
pass "8 Profile coherence" "profile-coherence.test.ts"

# 9. Reconciliation lab unit tests
(
  cd "$ROOT/tools/reconciliation-ref"
  npm ci --silent
  env -u CENTRALBANK_ENV npm test
) >/tmp/mvp-recon.out 2>&1
pass "9 Reconciliation lab" "npm test (isolated environment)"

echo ""
echo "=== All checklist items passed ==="
for row in "${RESULTS[@]}"; do
  echo "$row"
done
