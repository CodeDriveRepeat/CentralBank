# CentralBank operator dashboard

A responsive reference operator interface for the mounted institutional gateway. It does not issue credentials, sign payer transactions, operate a production settlement network or provide HSM telemetry.

See the [illustrated multilingual role guide](../docs/user-guide.md) for sign-in, permissions and operational workflows.

## Local reference setup

Use a Node version satisfying the installed Vite/package engines (validated with Node 22.24.0). From this directory:

```sh
npm ci
npm run dev
```

The development server listens on port 3001 and proxies `/api` to the gateway on port 3000. Bring up the isolated lab/API using the repository's [MVP checklist](../docs/mvp-demo-checklist.md). For another deployment, set `VITE_API_BASE_URL` to the authorized gateway base URL before building; do not embed credentials in build-time variables.

Choose an existing Bearer JWT or a lab API key on the sign-in screen. The dashboard verifies it with `GET /api/v1/auth/me` before exposing controls. JWTs require a registered, active, unexpired `keyId` belonging to the credential's institution. Lab demo identities are available only when explicitly enabled in the gateway; `demo-ecb-key` is the isolated administrative fixture, not a production secret. Never use real funds or production credentials in a disposable lab.

Credentials are held in the current browser tab's session storage. Logout clears them. The UI does not supply an HMAC shared secret or bypass institutional mTLS. API-key operations requiring HMAC will fail without an appropriately configured institutional client; deployed operator access must use the supported authenticated gateway/ingress arrangement. Role visibility is convenience only: the gateway independently authenticates and authorizes every request.

## Role workspaces

Roles and permissions jointly determine navigation, workspace cards and individual forms. `ECB_ADMIN` receives the approved administrative workspaces; `NCB_OPERATOR` receives permitted mint/burn controls without emergency operations. `BANK_OPERATOR` uses Bank Operations for permitted wallet reads, payer-signed transfer relay, waterfall and conditional creation/inspection. `PSP_OPERATOR` uses Wallet Onboarding for permitted reads and registration. Read-only bank/PSP credentials receive lookup tools without write forms.

`AUDITOR` receives read-only status (`read`) and Audit Log (`audit_read`). Auditor sessions cannot submit any write, even with another administrative role or wildcard permissions; use a separately issued operational credential for operational duties. Bank/PSP sessions cannot read global system status. The API independently enforces role, permission, credential lifecycle and governance key boundaries.

Bank operations accept a transaction already signed in the authorized payer client; never enter private keys or seed phrases. Conditional creation requires prior payer allowance through that client/SDK and a preselected operation UUID bound by the payer signature. Enter that same UUID in the form; reuse it only for a retry of the same signed payload. Delivery, release and dispute lifecycle actions remain SDK/API workflows.

## Operations and evidence

Administrative pages call the mounted mint/burn, pause/resume, sanctions, escrow, governance and audit endpoints. Amounts are integer minor units. Global pause blocks transfers, minting and burning through the ledger policy hook. Ledger recovery uses explicit propose and confirm operations with distinct on-chain authorities; a successful proposal does not mean transfers or issuance resumed. Every escrow release/burn requires the case ID returned by placement and the beneficiary is fixed at creation.

Operations require an explicit confirmation and justification. Reasons are persisted only where the API schema supports justification, reason or legal basis; the modal does not claim universal audit-reason support. A pending request cannot be confirmed twice. Failed requests retain their idempotency key for a retry of the same payload; confirmed requests permit a new deliberate operation. Gateway errors remain errors and never produce synthetic success.

Authorized administrator, NCB and audit overviews display observed supply, pause state, block and modular implementation. Receipt and overview diagnostics are collapsed. Unsupported reserve/HSM/rotation metrics are marked unavailable. Audit queries cover the current local log, not a durable distributed archive. Key inventory is process-local reference metadata, and the UI offers revocation but not an invented rotation endpoint.

## Checks

```sh
npm test
npm run lint
npm run build
```

Tests exercise request payloads and UI pending/error/access states with fixture HTTP responses. They do not replace real-chain, ingress/mTLS, browser accessibility or production assurance checks. The role guide is available in English, French, German and Bulgarian. Existing navigation language controls retain English, French and German translations; operational fields remain partly English.


The dashboard targets only the modular ledger through `/api/v1`, the unchanged HTTP API version. Legacy contract-stack selection and monolithic deployments are unsupported. Recreate disposable research labs with the modular deployment; no live-data migration is provided. Status comes from the sole gateway; the frontend never selects or falls back to a previous contract stack.
