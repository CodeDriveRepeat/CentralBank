# CentralBank Bank SDK

TypeScript/JavaScript SDK for institutions integrating with the **CentralBank Digital Token Protocol** (generic token: **CBDT**). For the `eurosystem-reference` profile, amounts use EUR minor units (cents).

## Installation

```bash
npm install @centralbank/bank-sdk
```

## Quick Start

```typescript
import { CentralBankClient, WalletType } from '@centralbank/bank-sdk';

// Bank operations require BANK_OPERATOR and the operation permission.
const client = new CentralBankClient({
  apiUrl: 'https://centralbank.local',
  apiKey: 'your-bank-api-key',
});

// Onboarding requires a separate PSP_OPERATOR credential with register_wallet.
const onboardingClient = new CentralBankClient({
  apiUrl: 'https://centralbank.local',
  apiKey: 'your-psp-api-key',
});
const wallet = await onboardingClient.registerWallet({
  address: '0x1234...',
  type: WalletType.INDIVIDUAL,
  kycHash: '0xabcd...', // SHA256 hash of KYC data
});

// Transfer CBDT
const transfer = await client.transfer({
  from: '0x1234...',
  to: '0x5678...',
  amount: CentralBankClient.eurosToCents(100), // €100.00
  signedTransaction: payerSignedTransaction,
});

console.log(`Transfer completed: ${transfer.txHash}`);
```

## Features

- ✅ **Full TypeScript support** with type definitions
- ✅ **Idempotency** built-in for all write operations
- ✅ **Reference policy controls** - holding limits, waterfall, conditional payments
- ✅ **Error handling** with detailed error messages
- ✅ **Auto-retry** for network failures
- ✅ **Wallet management** - register, activate, deactivate
- ✅ **Transfers** - send CBDT with holding limit enforcement
- ✅ **Conditional payments** - escrow with delivery confirmation
- ✅ **Waterfall operations** - automatic excess sweeping

See the [illustrated role guide](../docs/user-guide.md) for gateway roles and permissions. Wallet writes require `PSP_OPERATOR` or `ECB_ADMIN`; payer-signed transfers and conditional-payment writes require `BANK_OPERATOR` or `ECB_ADMIN`. Operation permissions remain required. `AUDITOR` is strictly read-only, even with mixed roles or wildcard permissions.

## API Reference

### Client Initialization

```typescript
const client = new CentralBankClient({
  apiUrl: 'https://centralbank.local', // API endpoint
  apiKey: 'your-bank-api-key',   // Your institution's API key
  timeout: 30000,                 // Request timeout (optional)
});
```

### Wallet Operations

#### Register Wallet
```typescript
await client.registerWallet({
  address: '0x...',
  type: WalletType.INDIVIDUAL, // or MERCHANT, PSP, NCB, BANK
  linkedBankAccount: '0x...', // optional
  kycHash: '0x...', // SHA256 hash of KYC documents
});
```

#### Get Wallet Info
```typescript
const wallet = await client.getWallet('0x...');
console.log(wallet.balance); // balance in cents
console.log(wallet.balanceFormatted); // "€1,234.56"
```

### Transfer Operations

#### Transfer CBDT
```typescript
await client.transfer({
  from: '0x...',
  to: '0x...',
  amount: 10000,
  signedTransaction: payerSignedTransaction,
  idempotencyKey: CentralBankClient.generateIdempotencyKey(), // retain this value for retries
});
```

#### Mint CBDT (NCB/ECB only)
```typescript
await client.mint({
  to: '0x...',
  amount: 100000,
  justification: 'Reference lab issuance',
});
```

#### Execute Waterfall
```typescript
// Sweep excess balance to linked bank account
await client.executeWaterfall('0x...');
```

### Conditional Payments

#### Create Escrow Payment
```typescript
const payment = await client.createConditionalPayment({
  payer: payerAddress,
  signedTransaction: payerSignedCreationTransaction,
  payee: '0x...',
  amount: 50000, // €500.00
  conditionType: ConditionType.DELIVERY,
  conditionData: '0x...', // delivery confirmation hash
  expiresAt: Math.floor(Date.now() / 1000) + 86400, // 24 hours
});

console.log(`Payment ID: ${payment.paymentId}`);
```

#### Release Payment
```typescript
await client.releasePayment(paymentId, proof);
```

### Utility Methods

```typescript
// Convert euros to cents
const cents = CentralBankClient.eurosToCents(123.45); // 12345

// Convert cents to euros
const euros = CentralBankClient.centsToEuros(12345); // 123.45

// Format as currency
const formatted = CentralBankClient.formatEuro(12345); // "€123.45"

// Generate idempotency key
const key = CentralBankClient.generateIdempotencyKey(); // UUID v4
```

## Error Handling

```typescript
try {
  await client.transfer({
    from: '0x...',
    to: '0x...',
    amount: 10000,
    signedTransaction: payerSignedTransaction,
  });
} catch (error) {
  if (error.message.includes('BLOCKCHAIN_ERROR')) {
    // Handle blockchain errors
  } else if (error.message.includes('VALIDATION_ERROR')) {
    // Handle validation errors
  }
  console.error('Transfer failed:', error.message);
}
```

## Holding Limits

Per ECB Digital Euro requirements:
- **Individual wallets**: €3,000 maximum
- **Merchant wallets**: €30,000 maximum
- Excess automatically swept to linked bank account (waterfall)

## Security

- All API calls require authentication via API key
- Idempotency keys prevent duplicate transactions
- KYC data is hashed (never sent in plaintext)
- TLS 1.3 encryption for all communications

## License

MIT

## Gateway request compatibility

Use an API base URL including `/api/v1`. Economic payer operations require a serialized payer-signed transaction; the SDK relays this value and never substitutes the API operator as payer. `transfer` requires `signedTransaction`; `mint` requires `justification`; conditional creation requires `payer` and `signedTransaction`.

Delivery confirmation takes `(paymentId, proof, payer, signedTransaction)`. Cancellation takes `(paymentId, reason, payer, signedTransaction)`; dispute takes `(paymentId, reason, actor, signedTransaction)`; resolution takes `(paymentId, releaseToPayee, arbiter, signedTransaction)`. These required arguments correct earlier signatures that could not satisfy the gateway. Existing callers must supply them. Release remains `(paymentId, proof)`.

Preserve explicit idempotency keys across retries. Wallet registration also accepts an explicit `idempotencyKey`; omitting a key creates a new request identity. Local HTTP fixture tests invoke real SDK methods against gateway validation schemas, but do not establish chain execution or institutional mTLS. Run `npm ci`, `npm test -- --run` and `npm run build` for the SDK checks.

### Disposable lab integration test

After a modular lab deploy and gateway startup, load the generated `api/.env.lab` into a disposable shell, then run from `sdk/`:

```bash
CENTRALBANK_SDK_INTEGRATION=1 npm test -- --run src/lab.test.ts
```

This creates random registered wallets, funds the payer using unlocked Anvil account 5, invokes actual SDK issuance/read/signed-transfer/burn/conditional-payment and case escrow methods, and checks balances and supply deltas. It rejects wrong-source/beneficiary escrow releases without state mutation, releases one case and burns another, then verifies global pause, still-paused proposal and distinct-authority confirmation. Run serially with other lab scripts that assert global supply. Without the opt-in this test is skipped, which is not runtime acceptance evidence. Fresh full-checklist reruns require a fresh deployment and restarted API configuration.


The request-contract tests import the actual gateway schemas, so install `api/` dependencies before running the full SDK test suite from a fresh checkout (`npm ci --prefix api`). Building or consuming the SDK package itself does not require the API package. CI installs this test prerequisite explicitly.

### SDK development toolchain

Use Node 22.24.0 for the validated tsup 9 build toolchain, with `npm ci`, `npm run lint`, `npm run build` and `npm test -- --run`. ESLint uses the repository's flat TypeScript configuration pattern. Build/lint parent packages supply patched esbuild/minimatch dependencies without transitive major-version overrides; this is a development-tool update, not a change to payer custody or runtime client requests.


### Modular-only protocol

The client targets the sole modular ledger through the unchanged `/api/v1` HTTP API. The HTTP version is not a selectable contract stack. Previous monolithic contract deployments/configuration are unsupported; recreate disposable research labs. This cutover provides no live-data migration or compatibility fallback.

The live fixture requires `CONTRACT_TOKEN_LEDGER`, `CONTRACT_CONDITIONAL_PAYMENTS` and `CONTRACT_EMERGENCY_POLICY` from the modular deployment. Payer-signed transfers and token approval target the ledger; payment creation/confirmation target ConditionalPayments. Never reuse a signature from another deployment/chain/address/calldata. Registry and policy/controller addresses are gateway configuration, not SDK stack selectors.

`placeEscrow` requires an immutable beneficiary, amount, expiry and legal basis; preserve the returned case ID. `getEscrowCase`, `releaseEscrow` and `burnEscrow` use that ID. Release must match the case's source and fixed beneficiary. Supply the same explicit idempotency key when retrying an unchanged mutation.

`pauseLedger`, `proposeLedgerResume` and `confirmLedgerResume` use separate administrative endpoints. Proposal success leaves transfers, minting and burning paused until a distinct on-chain recovery authority confirms. A missing authority or rejected confirmation is an error, never automatic recovery.
