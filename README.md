# CentralBank

**Open-source reference infrastructure for central-bank digital tokens.**

CentralBank is a modular reference platform for issuing, governing, transferring, settling, reconciling and auditing digital tokens. The protocol keeps ledger accounting currency-agnostic; deployment profiles supply denomination, jurisdictional policy and scheme parameters.

The generic asset is the **Central Bank Digital Token (CBDT)**. CBDT is a technical protocol asset, not a currency, stablecoin or claim of central-bank issuance.

> **Current status: accepted isolated modular-only reference MVP.** The sole supported implementation is the modular ledger and controllers. [Requirements](docs/mvp-requirements.md), [acceptance cases](docs/mvp-acceptance.md) and [current cutover evidence](docs/modular-cutover-evidence-2026-12-27.md) define the release gate. Current acceptance is based on fresh modular evidence; the prior research record remains historical. CentralBank is not production financial infrastructure.

## One modular implementation

The gateway has one ledger path. There is no contract-stack selector, monolithic fallback or compatibility deployment. `/api/v1` remains the HTTP API version; it does not select a contract generation. Recreate disposable labs using the current deployment instead of connecting them to old contracts. This research cutover requires no retained-data migration, and supplies no migration procedure for a live monetary system.

```text
Institutional identity / Permissioning
                  |
       Gateway + payer-signed relay
                  |
        TokenLedgerV2 (CBDT balances)
          |           |            |
     Controllers   Policies    WalletRegistry
     mint / burn   holding     ConditionalPayments
     escrow        sanctions
     waterfall     emergency
```

`TokenLedgerV2` and the existing controller filenames retain historical implementation identifiers. They are the sole supported protocol implementation, not a second selectable stack.

- **Ledger:** balances, allowances, ordinary payer-authorized transfers and scoped controller mutations.
- **Mint/burn:** separate issuance/redemption authority, caps and operation references; accounting stays in the ledger.
- **Policies:** composed holding limits, freeze-only sanctions and emergency transfer controls.
- **Escrow:** immutable cases with source, beneficiary, amount, expiry and legal/document references. Release/burn require a case ID; release preserves the beneficiary fixed at placement.
- **Waterfall:** linked settlement destinations and wallet capacity, with atomic balance accounting.
- **WalletRegistry:** participant metadata, activation, linkage and holding-policy integration on the modular ledger path.
- **ConditionalPayments:** payer-authorized conditional custody and release on that same ledger, retaining supported condition and dispute lifecycles.
- **Emergency recovery:** global pause blocks transfers, minting and burning through the governed ledger issuance-policy hook. Resume requires explicit proposal and confirmation by a distinct on-chain authority. Proposal success leaves transfers and issuance paused.
- **Governance/audit:** institutional authorization, key lifecycle, request signing, bounded process-local replay/idempotency controls and real local audit reads.

Follow the [illustrated role guide](docs/user-guide.md) in English, French, German or Bulgarian for role-based dashboard workflows.

See [contract architecture](docs/smart-contracts-architecture.md) for wiring and [the dashboard](dashboard/README.md) and [SDK](sdk/README.md) for operator/client behavior.

## Deployment profiles

The initial [`eurosystem-reference`](profiles/eurosystem-reference.json) profile uses EUR denomination, two decimal places and cent minor units. It enables holding-limit, waterfall, sanctions/emergency and conditional-payment policy concepts. These are reference-profile settings, not the identity of CBDT.

The API checks profile/parameter coherence and fails closed on disagreement. Numeric rulebook parameters remain separate; full runtime/deployment configuration from profiles remains future work. Other denominations and jurisdictions belong in profiles or policy modules rather than the core ledger.

## Run a disposable reference lab

Use Node 22.24.0/npm 10.9.9, Foundry 1.7.1 and the pinned forge-std submodule as the current verification baseline. New source changes require their own results. Start only an isolated loopback chain with disposable identities and valueless tokens:

```sh
anvil --host 127.0.0.1 --chain-id 31337
```

In another terminal, from the repository root:

```sh
git submodule update --init --recursive
./scripts/lab-mvp-smoke.sh
cd api
npm ci
node --env-file=.env.lab --import tsx src/index.ts
```

The smoke uses `DeployCentralBankV2.s.sol:DeployLabEnvironmentV2` as the only lab deployment and writes canonical modular addresses into `api/.env.lab`. Existing generated monolithic environments cannot be reused. Follow [the full demo procedure](docs/mvp-demo-checklist.md), including mint/burn, registry, signed transfer, waterfall, conditional settlement, case escrow and dual-control recovery. A generated environment or a 2xx response alone does not establish acceptance.

Start the operator UI with `cd dashboard && npm ci && npm run dev`. Its sign-in verifies a gateway identity. Use the [acceptance matrix](docs/mvp-acceptance.md) for SDK, security/audit and component checks. Do not run acceptance scripts against a retained VM or real funds; stop only owned lab processes when finished.

## MVP vs production

The reference MVP requires the complete institutional functionality in **CB-MVP-01–14**, retained across the modular cutover, plus [CB-MOD cutover criteria](docs/mvp-requirements.md#modular-cutover-criteria). The current candidate remains pending until fresh chain, gateway, UI/SDK and negative-path evidence is attached to its exact commit.

Production/sovereign readiness is a separate bar. No local build, test count, hosted site or reference acceptance authorizes financial operation.

## Production-readiness status

Production gates remain explicit:

- production KMS/HSM-backed signing
- durable distributed idempotency, nonce, API-key and rate-limit state
- append-only durable audit retention
- deny-by-default institutional route classification and hardened manifests
- deeper profile-driven deployment/runtime configuration
- full-system validation, gas/contract-size/denial-of-service analysis and recovery rehearsals
- independent security assessment and deployment-specific legal/regulatory evidence

The single-process lab does not claim restart/multi-replica replay safety. The reconciliation reference uses opaque lab signature strings; it is not authenticated offline-money settlement. Institutional mTLS supplements, rather than replaces, identity, permission, request-signature and transaction-custody controls. Native Windows, production infrastructure and external assessment require independent evidence.

## Repository layout

```text
contracts/   Sole modular ledger, controllers, policies, registry and payments
api/         Institutional gateway; unchanged HTTP /api/v1
sdk/         TypeScript institutional client
dashboard/   Gateway-backed operator interface
profiles/    Deployment denomination and policy intent
tools/       Reconciliation and integrity references
deploy/      Infrastructure and disposable VM integration
scripts/     Current lab and acceptance workflows
website/     Dependency-free informational project site
docs/        Architecture, requirements, evidence and runbooks
```

Build the [project website](website/README.md) with `node website/build.mjs`; publish `website/dist` on a static host. It does not connect to a settlement system or deploy the API.

## Naming and non-affiliation

Platform: **CentralBank**. Protocol: **CentralBank Digital Token Protocol**. Generic asset: **Central Bank Digital Token**, symbol **CBDT**. Current ledger implementation: `TokenLedgerV2`. Historical naming decisions remain in [ADR-004](docs/architecture/adr-004-centralbank-cbdt-naming.md); current authority is [canonical naming](docs/canonical-naming.md).

CentralBank is not a central bank, currency, stablecoin, live payment network or authorization to issue sovereign money. Deploying it does not create central-bank money or a claim against a government.

**CentralBank and CBDT are not issued, endorsed, sponsored, approved or operated by the European Central Bank, the Eurosystem or any national central bank.** The Eurosystem profile is an independent technical reference informed by public concepts; references to EUR or digital-euro requirements do not imply affiliation.

## Contributing and license

Read [AGENTS.md](AGENTS.md), the [Copilot adapter](.github/copilot-instructions.md) and the relevant repository skill. Preserve currency/profile separation, payer custody, scoped capabilities and attribution. Include affected unit, fuzz, invariant and integration evidence for security/accounting changes; no old-stack compatibility path is required by this research cutover.

See [LICENSE](LICENSE) for license terms. [View this repository on GitDiagram](https://gitdiagram.com/CodeDriveRepeat/CentralBank).
