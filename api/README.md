# CentralBank institutional gateway

The gateway runs the sole modular ledger implementation: `TokenLedgerV2` with scoped mint/burn, escrow, waterfall and policy contracts, plus the shared `Permissioning`, `WalletRegistry` and `ConditionalPayments` contracts. There is no stack selector, legacy token address alias or alternate accounting backend. `/api/v1` is the HTTP API version and does not select a ledger implementation.

## Configure and run

Use a supported Node version satisfying the locked package engines (validated on Node 22.24.0), then:

```sh
npm ci
npm run build
npm test -- --run
npm run dev
```

For the isolated deployed lab, use the repository's `scripts/lab-mvp-smoke.sh`, then load the generated `api/.env.lab` as directed by the MVP checklist. Never copy public Anvil fixture keys into a real deployment. `.env.example` describes fields, not usable contract addresses or credentials.

These ten deployed addresses are mandatory: `CONTRACT_PERMISSIONING`, `CONTRACT_WALLET_REGISTRY`, `CONTRACT_CONDITIONAL_PAYMENTS`, `CONTRACT_TOKEN_LEDGER`, `CONTRACT_MINT_BURN_CONTROLLER`, `CONTRACT_ESCROW_CONTROLLER`, `CONTRACT_WATERFALL_CONTROLLER`, `CONTRACT_SANCTIONS_POLICY`, `CONTRACT_EMERGENCY_POLICY`, and `CONTRACT_HOLDING_LIMIT_POLICY`. Initialization verifies deployed code and the configured chain ID before reporting readiness.

The ordinary transaction signer uses `BLOCKCHAIN_OPERATOR_PRIVATE_KEY` only in development/test; nonlocal configurations require `SIGNER_BACKEND=kms` and `SIGNER_KMS_KEY_ID`. An optional distinct `BLOCKCHAIN_EMERGENCY_PRIVATE_KEY` enables the isolated lab emergency authority; raw emergency keys are rejected outside development/test. Unsupported signing capabilities fail explicitly instead of borrowing another authority. Independent institutional signer approval infrastructure remains a production gate.

`NODE_ENV=test` enables explicit unit fixtures. Development can opt into non-deployed fixture configuration with `CENTRALBANK_DEV_FIXTURES=true`; it cannot successfully initialize against missing contract code. Development without that opt-in requires actual configuration. Staging/production rejects demo identities, wildcard CORS, missing institutional mTLS or invalid signer configuration. These gates do not establish production readiness.

## Authenticated HTTP operations

All ordinary institution routes authenticate the configured API-key or Bearer credential. `GET /api/v1/auth/me` returns current sanitized identity, roles, permissions and key ID. JWTs require a registered active/unexpired key belonging to their institution. Revoked, rotated, disabled, expired or unknown keys cannot retain access through an otherwise valid credential. Institution mTLS, role/permission checks and request signing remain additional configured controls.

- Wallet registration/read/update continues through `/wallets`; registration is available against the modular ledger's registry/policy integration.
- Mint/burn invoke scoped controllers through `/transfers/mint` and `/transfers/burn`.
- Transfers require payer-signed ledger calldata; `/transfers` never treats the shared gateway signer as payer. Approval and signed conditional-payment calldata target the configured ledger/payment contracts.
- Freeze/unfreeze call sanctions policy; paused/frozen behavior comes from ledger policy enforcement. Emergency pause blocks transfers, minting and burning through the shared emergency policy hook.
- Waterfall and reverse-waterfall use their controller and registry-linked settlement destinations.
- Conditional-payment creation, delivery, release, refund, dispute and reads use the single ledger-backed `ConditionalPayments` deployment.

### Escrow cases

`POST /transfers/escrow` requires `account`, integer `amount`, `legalBasis`, integer Unix `expiry`, immutable `beneficiary` and UUID `idempotencyKey`; `documentHash` is optional. The confirmed receipt returns the `escrowId`.

`POST /transfers/release-escrow` requires `account`, `to`, `escrowId` and `idempotencyKey`. Source and beneficiary must match the immutable case. `POST /transfers/burn-escrow` requires `account`, `escrowId` and `idempotencyKey`, and verifies source binding. Unknown or mismatched cases fail rather than target an unrelated escrow.

`GET /transfers/escrow/cases/:escrowId` returns `escrowId`, `source`, `beneficiary`, decimal-string `amount` and `expiry`, `caseReferenceHash`, `documentHash` and numeric state (`None=0`, `Active=1`, `Released=2`, `Burned=3`, `Expired=4`, `Cancelled=5`). `/transfers/escrow/:account` returns the aggregate `escrowTotal`; an aggregate is not represented as a fabricated individual case or legal basis.

### Emergency pause and dual control

`POST /admin/system/pause` invokes the emergency authority and blocks ledger transfers, minting and burning. The issuance hook consults the same emergency policy; the gateway does not gain additional controller authority or make separate issuance-pause calls. Resume uses **two explicit operations**: `/admin/system/propose-unpause` by the operator authority, then `/admin/system/confirm-unpause` by the distinct configured emergency authority. Proposal alone leaves transfers and issuance paused. There is no single request that silently proposes and confirms resume. The lab holds both fixture signers for functional testing; that does not imply independent human approval.

### Key inventory and audit

`GET /governance/keys` returns actual process-local metadata including lifecycle records. Duplicate IDs are rejected; they do not overwrite history. Registration/rotation/revocation require an active, unexpired authorized actor.

Authorized `ECB_ADMIN`/`AUDITOR` audit reads are `/audit/logs`, `/audit/transactions/:correlationId` and `/audit/summary`, with `audit_read` permission. They query actual `logs/audit.log` records and preserve correlation with the emitted transaction/request events. Filters validate ISO timestamps and integer pagination; transaction responses include the real total and at most 1,000 events. Further pages are available through `/audit/logs?correlationId=...&offset=...`.

A never-created log is empty. Permission errors, malformed records, invalid timestamps, stream errors or scans over 100,000 lines fail explicitly instead of returning partial evidence. Queries cover the current local file, not rotated archives or other replicas.

## Reference-state limits and validation

Idempotency is applied after authentication, route authorization and schema validation. Entries bind institution, HTTP method, route and request content, preserve status/body, reject conflicting reuse and reserve pending operations. Completed responses are retained for one hour; pending or unknown outcomes require explicit investigation rather than a new operation. Failed HTTP outcomes are retained so an uncertain transaction is not silently retried. Nonces, registry credentials, rate limits and replay state remain process-local; restart loses that state. Durable atomic distributed state and append-only audit remain production gates.

Unit tests include actual mounted HTTP middleware with fixture identities and mocked chain mutations; they do not prove live chain/PKI behavior. The deployed-contract suite requires `CENTRALBANK_INTEGRATION_RPC_URL` plus the canonical environment and is skipped otherwise. Run it only against a disposable loopback chain 31337. The direct-contract suite sends transactions as controller authorities; run it separately from a cached-signing API process, or restart that process afterwards before further mutations. The old unmounted CSP simulation, monolithic ABI and retired fake/skipped emergency suites are removed; current contract, mounted-route and lab acceptance tests cover their real replacements.

### Institutional workspace authorization

Write routes require both the operation permission and an approved gateway role. Wallet registration, activation/deactivation and settlement-link updates require `ECB_ADMIN` or `PSP_OPERATOR`; payer-signed transfers and conditional-payment writes require `ECB_ADMIN` or `BANK_OPERATOR`. Waterfall/reverse-waterfall writes permit `ECB_ADMIN`, `NCB_OPERATOR` or `BANK_OPERATOR`. Existing mint/burn, governance and emergency role/key checks remain in force. Wildcard permissions do not confer a missing role. `AUDITOR` remains read-only even when combined with another role.

Fraud analysis (`POST /fraud/analyze`) requires authentication and `fraud_analyze`; alert override requires `admin_override`. Scoped clients must be explicitly granted the needed permission. Auditor credentials cannot use either write endpoint.

`AUDITOR` credentials with `read` may read `/admin/system/status`; `audit_read` permits audit queries. Every non-safe HTTP method is denied for an auditor credential, including one combined with other roles or wildcard permissions. The dashboard role guide describes the resulting views and limits.
