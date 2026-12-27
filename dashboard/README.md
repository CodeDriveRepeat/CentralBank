# CentralBank operator dashboard

A responsive reference operator interface for the mounted institutional gateway. It does not issue credentials, sign payer transactions, operate a production settlement network or provide HSM telemetry.

## Local reference setup

Use a Node version satisfying the installed Vite/package engines (validated with Node 22.24.0). From this directory:

```sh
npm ci
npm run dev
```

The development server listens on port 3001 and proxies `/api` to the gateway on port 3000. Bring up the isolated lab/API using the repository's [MVP checklist](../docs/mvp-demo-checklist.md). For another deployment, set `VITE_API_BASE_URL` to the authorized gateway base URL before building; do not embed credentials in build-time variables.

Choose an existing Bearer JWT or a lab API key on the sign-in screen. The dashboard verifies it with `GET /api/v1/auth/me` before exposing controls. JWTs require a registered, active, unexpired `keyId` belonging to the credential's institution. Lab demo identities are available only when explicitly enabled in the gateway; `demo-ecb-key` is the isolated administrative fixture, not a production secret. Never use real funds or production credentials in a disposable lab.

Credentials are held in the current browser tab's session storage. Logout clears them. The UI does not supply an HMAC shared secret or bypass institutional mTLS. API-key operations requiring HMAC will fail without an appropriately configured institutional client; deployed operator access must use the supported authenticated gateway/ingress arrangement. Role visibility is convenience only: the gateway independently authenticates and authorizes every request.

## Operations and evidence

Administrative pages call the mounted mint/burn, pause/resume, sanctions, escrow, governance and audit endpoints. Amounts are integer minor units. Global pause is a transfer control, not a separate mint-only suspension. V2 resume may return a proposal that requires a second authorized signer. V2 escrow release/burn requires the case ID returned by placement.

Operations require an explicit confirmation and justification. Reasons are persisted only where the API schema supports justification, reason or legal basis; the modal does not claim universal audit-reason support. A pending request cannot be confirmed twice. Failed requests retain their idempotency key for a retry of the same payload; confirmed requests permit a new deliberate operation. Gateway errors remain errors and never produce synthetic success.

The overview displays observed supply, pause state, block and stack. Receipt and overview diagnostics are collapsed. Unsupported reserve/HSM/rotation metrics are marked unavailable. Audit queries cover the current local log, not a durable distributed archive. Key inventory is process-local reference metadata, and the UI offers revocation but not an invented rotation endpoint.

## Checks

```sh
npm test
npm run lint
npm run build
```

Tests exercise request payloads and UI pending/error/access states with fixture HTTP responses. They do not replace real-chain, ingress/mTLS, browser accessibility or production assurance checks. New operation guidance is English; the existing navigation language controls retain English, French and German translations.
