# CentralBank API Gateway

REST API gateway for the CentralBank Digital Token Protocol. By default the gateway uses the v1 `DigitalToken` / `WalletRegistry` / `ConditionalPayments` stack. Set `PROTOCOL_STACK=v2` and the `CONTRACT_*_V2` addresses (see `scripts/lab-mvp-smoke-v2`) to route mint/burn/freeze/escrow/waterfall/pause through `TokenLedgerV2` and V2 controllers. ConditionalPayments and WalletRegistry stay v1-only. Jurisdictional denomination and policy belong to the selected deployment profile (the `eurosystem-reference` JSON is documentation/reference today; runtime parameters still come from environment/config files).

## Features

- **Wallet Management**: Register, activate/deactivate wallets with KYC compliance
- **Token Operations**: Mint, burn, and transfer CBDT with configured holding-limit enforcement
- **Waterfall/Reverse-Waterfall**: Automatic excess sweeping to linked settlement accounts
- **Conditional Payments**: Escrow with delivery confirmation, time-locks, disputes
- **Role-Based Access Control**: Central-bank, registrar, issuer, PSP, bank, and merchant permissions
- **Audit Logging**: Regulatory and operational audit events
- **Rate Limiting**: Per-institution rate limiting
- **Idempotency**: Duplicate request handling for financial safety

## Quick Start

### Prerequisites

- Node.js 20+
- npm
- Running Besu node (or use Docker Compose)
- Deployed CentralBank smart contracts

### Installation

```bash
npm ci
cp .env.example .env
# Edit .env with your contract addresses and configuration
```

### Development

```bash
npm run dev
```

### Production

```bash
npm run build
npm start
```

### Docker

```bash
docker-compose up -d
docker-compose logs -f api
```

## API Documentation

Interactive API documentation is available at `http://localhost:3000/api/docs`.

## API Endpoints

### Health

- `GET /api/v1/health` - Full health check
- `GET /api/v1/health/ready` - Readiness probe
- `GET /api/v1/health/live` - Liveness probe

### Wallets

- `POST /api/v1/wallets` - Register new wallet
- `GET /api/v1/wallets/:address` - Get wallet info
- `GET /api/v1/wallets/:address/balance` - Get balance
- `POST /api/v1/wallets/:address/deactivate` - Deactivate wallet
- `POST /api/v1/wallets/:address/reactivate` - Reactivate wallet
- `PUT /api/v1/wallets/:address/linked-bank` - Update linked settlement account

### Transfers

- `POST /api/v1/transfers` - Transfer CBDT using payer-signed authorization
- `POST /api/v1/transfers/mint` - Request authorized CBDT issuance
- `POST /api/v1/transfers/burn` - Request authorized CBDT redemption/burn
- `POST /api/v1/transfers/waterfall` - Execute waterfall
- `POST /api/v1/transfers/reverse-waterfall` - Execute reverse waterfall
- `GET /api/v1/transfers/balance/:address` - Get balance
- `GET /api/v1/transfers/total-supply` - Get total supply

### Conditional Payments

- `POST /api/v1/payments` - Create conditional payment
- `GET /api/v1/payments/:paymentId` - Get payment details
- `POST /api/v1/payments/:paymentId/confirm-delivery` - Confirm delivery
- `POST /api/v1/payments/:paymentId/release` - Release payment
- `POST /api/v1/payments/:paymentId/cancel` - Cancel payment
- `POST /api/v1/payments/:paymentId/dispute` - Dispute payment
- `POST /api/v1/payments/:paymentId/resolve` - Resolve dispute

### Admin

- `GET /api/v1/admin/system/status` - System status
- `POST /api/v1/admin/system/pause` - Pause operations
- `POST /api/v1/admin/system/unpause` - Resume operations
- `POST /api/v1/admin/roles/grant` - Grant role
- `POST /api/v1/admin/roles/revoke` - Revoke role
- `GET /api/v1/admin/roles/check` - Check role
- `GET /api/v1/admin/roles/available` - List roles

## Authentication

### API Key

```bash
curl -X GET "http://localhost:3000/api/v1/wallets/0x..." \
  -H "X-API-Key: demo-bank-key"
```

### Bearer Token (JWT)

```bash
curl -X GET "http://localhost:3000/api/v1/wallets/0x..." \
  -H "Authorization: Bearer eyJhbGciOiJIUzI1NiIs..."
```

## Demo API Keys

Development fixtures include representative institutional keys. They are test-only credentials and must not be used in production.

## Environment Variables

| Variable                          | Description                          | Default               |
| --------------------------------- | ------------------------------------ | --------------------- |
| `PORT`                            | Server port                          | 3000                  |
| `NODE_ENV`                        | Environment                          | development           |
| `BLOCKCHAIN_RPC_URL`              | Besu RPC endpoint                    | http://localhost:8545 |
| `BLOCKCHAIN_CHAIN_ID`             | Chain ID                             | 31337                 |
| `BLOCKCHAIN_OPERATOR_PRIVATE_KEY` | Development/test operator signing key | -                    |
| `CONTRACT_PERMISSIONING`          | Permissioning contract address       | -                     |
| `CONTRACT_WALLET_REGISTRY`        | WalletRegistry contract address      | -                     |
| `CONTRACT_DIGITAL_TOKEN`          | DigitalToken contract address        | -                     |
| `CONTRACT_CONDITIONAL_PAYMENTS`   | ConditionalPayments contract address | -                     |
| `JWT_SECRET`                      | JWT signing secret                   | -                     |
| `RATE_LIMIT_WINDOW_MS`            | Rate limit window                    | 60000                 |
| `RATE_LIMIT_MAX`                  | Max requests per window              | 100                   |
| `CORS_ORIGIN`                     | Allowed CORS origins                 | `*`                   |
| `LOG_LEVEL`                       | Logging level                        | info                  |

## Amounts

Amounts use the token's configured minor-unit precision. For the `eurosystem-reference` profile, CBDT is denominated in EUR with two decimal places, so `100` represents EUR 1.00.

Holding limits and other numeric monetary-policy values are profile/policy configuration, not properties of the generic CBDT identity.

## Idempotency

Write operations support idempotency keys where defined by the route and contract operation.

```json
{
  "to": "0x...",
  "amount": 100000,
  "idempotencyKey": "550e8400-e29b-41d4-a716-446655440000"
}
```

## Error Responses

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request validation failed",
    "details": [],
    "requestId": "abc-123"
  }
}
```

| Code                   | HTTP | Description                        |
| ---------------------- | ---- | ---------------------------------- |
| `VALIDATION_ERROR`     | 400  | Invalid request data               |
| `AUTHENTICATION_ERROR` | 401  | Missing/invalid credentials        |
| `AUTHORIZATION_ERROR`  | 403  | Insufficient permissions           |
| `NOT_FOUND`            | 404  | Resource not found                 |
| `CONFLICT`             | 409  | Duplicate or conflicting operation |
| `RATE_LIMIT_EXCEEDED`  | 429  | Too many requests                  |
| `BLOCKCHAIN_ERROR`     | 502  | Smart contract error               |
| `INTERNAL_ERROR`       | 500  | Unexpected server error            |

## Audit Logging

Operations are recorded with actor/institution identity, action, resource, timestamp, outcome, and relevant request metadata. Production-grade durable append-only audit persistence remains a separate hardening requirement.

## Security

- Authenticated protected endpoints
- Per-institution authorization
- Rate limiting
- Zod request validation
- Helmet security headers
- CORS configuration
- Non-root Docker user
- Payer-signed transaction relay for economic-custody operations
- Production local-key signing is rejected pending KMS/HSM integration

## Positioning

CentralBank is an independent open-source reference implementation. The `eurosystem-reference` profile is informed by published Eurosystem concepts; the project is not issued, endorsed, sponsored, or operated by the ECB, Eurosystem, or any national central bank.


## Key inventory and audit queries

The mounted institutional gateway provides these authenticated admin reads:

- `GET /api/v1/governance/keys` returns `{ success: true, data: KeyMetadata[] }` from the existing in-memory governance registry, including rotated and revoked records. It retains the admin and issuing-key checks. This is reference-process metadata, not a durable KMS/HSM inventory.
- `GET /api/v1/audit/logs` reads `logs/audit.log` with validated filters and integer pagination (`limit` 1–1000, `offset` >= 0). Dates must be ISO timestamps with a timezone.
- `GET /api/v1/audit/transactions/:correlationId` reads actual matching events, matching the log's `correlationId` or legacy `resourceId`. It returns `events` and `pagination` with the real total; at most 1,000 events are returned. Use `/audit/logs?correlationId=...&offset=...` for further pages.
- `GET /api/v1/audit/summary` derives totals, action/result counts, and recent-hour/day/week counts from the current log file. It no longer returns illustrative statistics.

Audit reads require admin role and `audit_read`. A log that has not been created yields empty results. Permission errors, malformed records, invalid timestamps, stream errors, or scans exceeding 100,000 lines fail explicitly rather than report partial or fabricated evidence. Counts cover only the current file, not rotated archives or other gateway replicas. Append-only durable audit storage remains a production gate.

The separate `src/csp` demonstration router is **not mounted by `src/index.ts`**. Its `/ecb/keys` read now lists governance-registry metadata for its existing admin/auditor demo roles. Its monetary operations, audit read, identity-header handling and rotation are still demonstrations; do not expose that router as a production gateway or treat it as ledger execution evidence.


## Reference MVP identity, retries and audit

`GET /api/v1/auth/me` validates the current credential and returns its institution, roles, permissions and key identifier. JWTs must contain a registered `keyId` bound to `institutionId`; missing, revoked or expired records are rejected centrally. API-key identity is checked against governance lifecycle state. The operator UI does not issue tokens.

Idempotency runs after authentication, permissions and schema validation. Entries bind institution, method, URL, key and canonical payload. Conflicting or pending reuse returns 409; completed replays retain the original status/body, including failed outcomes. Completed entries expire after one hour. Pending/unknown outcomes remain reserved until process restart or manual resolution. State is process-local and restart loses it; this is not distributed crash-safe replay protection.

Mounted requests emit correlated request/outcome audit records, including authentication failures. `X-Correlation-Id` must be one ASCII token of 1–128 characters; invalid/multiple values are replaced by a UUID. The response returns the effective identifier. HTTP errors are recorded as failures; queries use real records.
