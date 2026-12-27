# CentralBank modular contract architecture

CentralBank has one supported implementation: `TokenLedgerV2` with scoped controllers, composed policy, `WalletRegistry`, `ConditionalPayments` and institutional governance. The historical `V2` suffix is a source identifier, not a runtime choice. The all-in-one token deployment and its compatibility paths are retired. `/api/v1` is the unchanged HTTP API version.

The current cutover is a research deployment reset, not a live-data migration. Use fresh disposable deployments and new generated configuration. [Current acceptance evidence](modular-cutover-evidence-2026-12-27.md) remains pending until the coordinator records fresh tests and chain observations for the exact candidate. [Historical evidence](mvp-evidence-2026-12-27.md) is not proof of this implementation.

## Responsibilities and trust boundaries

```text
Permissioning / governed authority
              |
   WalletRegistry + gateway validation
              |
TokenLedgerV2 -- CompositeTransferPolicyV2
   |              |-- HoldingLimitPolicyV2
   |              |-- SanctionsPolicyV2
   |              `-- EmergencyPolicyV2
   |
   |-- MintBurnControllerV2
   |-- EscrowControllerV2
   |-- WaterfallControllerV2
   `-- ConditionalPayments (payer-authorized ledger custody)
```

The ledger owns balances, allowances, supply and normal payer-signed transfers. Privileged controllers receive explicit capabilities; they do not maintain parallel monetary balances. Permissioning controls institutional roles. The registry supplies wallet type, activation, linked settlement destination and holding-limit configuration. Registry/policy/ledger linkage is part of deployment wiring, not an alternative backend.

ConditionalPayments uses that same ledger for escrowed payment custody and preserves payer authorization through signed transaction relay. Condition completion gates release; it does not impose spending restrictions on released CBDT. Signatures must bind the payer, chain, contract, method and economic parameters. The shared gateway signer is not the economic payer.

## Issuance and redemption

MintBurnControllerV2 handles controlled issuance/redemption, separate authorities, operation references, pause controls, caps and ledger capabilities. Successful mint/burn must change intended balances and total supply by exactly the same minor-unit amount. A rejection must preserve state. The registry and holding policy remain independent of denomination: EUR/two decimals belongs to `eurosystem-reference`, not the asset identity.

## Escrow cases

EscrowControllerV2 stores immutable source, beneficiary, amount, expiry, case/document hashes and lifecycle state. Creation requires a beneficiary; release/burn require the returned `escrowId`. The gateway checks supplied source and release destination against that case. The beneficiary cannot be changed by the release request.

States are `None`, `Active`, `Released`, `Burned`, `Expired`, `Cancelled`. Release, burn, expiry and cancellation are mutually exclusive terminal outcomes; invalid/duplicate transitions must not move value. Only eligible authority/lifecycle paths may move funds through the controller's ledger capability. Account aggregates are read-only views, not substitutes for case IDs.

## Holding limits and waterfall

HoldingLimitPolicyV2 supplies capacity and exemptions. WaterfallControllerV2 routes excess to registered linked settlement destinations, and reverse waterfall is bounded by remaining capacity. Direct and waterfall routes must use consistent zero-limit/exemption semantics. Invalid linkage, insufficient capacity or failed policy enforcement must not leave partial balance mutations.

## Sanctions and emergency recovery

SanctionsPolicyV2 freezes transfer eligibility while preserving balances. Confiscation is a distinct legally authorized escrow/burn process, not a consequence of freezing.

EmergencyPolicyV2 governs transfer and issuance eligibility: the ledger issuance-policy hook blocks minting/burning while the global policy is paused, alongside transfer rejection. Recovery has two explicit steps: an authorized proposal, then confirmation by a different on-chain authority. Proposal success does not resume transfers, minting or burning. Missing distinct authority, premature/invalid confirmation and unauthorized calls fail closed. The operator UI/SDK exposes separate proposal/confirmation operations; there is no monolithic single-step unpause fallback. Controller-specific minting/burning pause controls remain independently governed; global recovery does not clear those separate controller flags. Both global and controller state require their own evidence.

## Deployment and gateway configuration

The sole deployment source is `contracts/script/DeployCentralBankV2.s.sol`; disposable lab deployment uses `DeployLabEnvironmentV2` through `scripts/lab-mvp-smoke.sh`. Old stack-specific wrapper scripts and the monolithic deployment are not supported. Do not infer a supported second stack from the retained deployment filename.

The gateway takes these ten canonical contract addresses:

```text
CONTRACT_PERMISSIONING
CONTRACT_WALLET_REGISTRY
CONTRACT_CONDITIONAL_PAYMENTS
CONTRACT_TOKEN_LEDGER
CONTRACT_MINT_BURN_CONTROLLER
CONTRACT_ESCROW_CONTROLLER
CONTRACT_WATERFALL_CONTROLLER
CONTRACT_SANCTIONS_POLICY
CONTRACT_EMERGENCY_POLICY
CONTRACT_HOLDING_LIMIT_POLICY
```

There is no `PROTOCOL_STACK` selector and no suffixed address fallback. Metadata reports `implementation: "modular"`. The local API operator/emergency signers must match the authorities deployed on-chain; `BLOCKCHAIN_EMERGENCY_PRIVATE_KEY` is a disposable development/test setting for the distinct recovery authority, not a production signing solution. Production configuration must reject raw-key signing as specified by the gateway's fail-closed validation.

A valid address string alone does not prove correct deployment: verify code, immutable references, controller capabilities, registry/system-wallet setup, composed policy, authority separation and actual success/rejection flows. Save reviewed plan/deployment results, chain ID, addresses and receipts without private keys. A source build is not a live deployment rehearsal.

## Evidence and production limits

The unchanged functional requirements **CB-MVP-01–14** and additional **CB-MOD criteria** are in [requirements](mvp-requirements.md), with [Given/When/Then acceptance](mvp-acceptance.md). They cover registry, mint/burn, payer-signed transfer, waterfall, conditional payment, case escrow, dual control, gateway security, truthful UI, SDK, profile coherence, reconciliation and audit.

Current-source testing must establish registry and ConditionalPayments functionality on this ledger; they are no longer excluded as future modular features. KMS/HSM signing, durable distributed state/append-only audit, full profile-driven configuration, hardened production deployment, full-system recovery/assurance and independent assessment remain production gates. No retained live-data migration is required or supplied for this research cutover.

The historical [ADR-001](architecture/adr-001-protocol-v2-contract-architecture.md) and [ADR-004](architecture/adr-004-centralbank-cbdt-naming.md) retain provenance; their old-stack coexistence/naming assumptions are superseded by this sole-modular decision. CentralBank/CBDT remain independent technical references without ECB/Eurosystem/national-central-bank endorsement or monetary value.
