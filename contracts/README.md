# CentralBank modular contracts

`TokenLedgerV2` is the sole balance and supply implementation. The former monolithic token and its deployment path have been removed; this reference project has no compatibility or live-data migration requirement.

The modular deployment wires:

- `Permissioning` and `WalletRegistry` for institutional roles, wallet metadata, active status, linked BANK settlement accounts and denomination-profile limits.
- `MintBurnControllerV2` for issuance/redemption with scoped capabilities, operation digests and limits.
- `EscrowControllerV2` for legal case custody and explicit terminal states. Sanctions remain freezes, not confiscation.
- `ConditionalPayments` against `ITokenLedgerV2`: payer allowance funds custody, condition-specific authorized actions release fungible tokens, and duplicate completion cannot pay twice.
- `HoldingLimitPolicyV2` reads limits/active status from the registry. Its setters delegate to that registry rather than maintain a second wallet policy store.
- `WaterfallControllerV2` reads links from the registry. Ordinary and conditional transfers use its read-only routing result; the ledger performs every balance mutation and validates all resulting movements. Fully swept payments still validate the intended recipient's sanctions state.
- `SanctionsPolicyV2`, `EmergencyPolicyV2` and `CompositeTransferPolicyV2` apply transfer controls; the ledger’s governed issuance-policy hook also binds mint/burn (including legal escrow burning) to the emergency policy. Holding caps are not applied to privileged issuance. Emergency recovery requires two distinct authorized actors.

All core modules are mandatory. Disabling an `ENABLE_*` core flag fails before broadcast. Profile limits are registry parameters, not properties of CBDT. Privileged minting may establish an over-limit balance; explicit overflow sweep reconciles it. Ordinary transfers split incoming overflow automatically. Raw controller moves stay subject to transfer policies and holding capacity.

## Build and test

Use the declared forge-std submodule and the repository's Foundry toolchain:

```sh
forge build --sizes
forge test -vvv
FOUNDRY_PROFILE=ci forge test --match-contract TokenLedgerInvariantTest -vvv
```

`ModularIntegrationTest` covers registry-driven limits, automatic overflow, allowance custody, conditional release, invalid link rollback, active-state rejection, sanctions, emergency dual control, legal escrow accounting and fuzz conservation. `TokenLedgerInvariantTest` accounts for actor balances plus escrow contract custody and reconciles active case totals. Dedicated controller, migration, registry, permissioning and conditional-payment suites retain their focused regressions.

## Deployment

`make deploy-local` uses `script/DeployCentralBankV2.s.sol:DeployLabEnvironmentV2`. Keyed environments use `DeployCentralBankV2` with explicit `DEPLOYER_PRIVATE_KEY`, matching `GOVERNANCE_ADDRESS`, and a distinct `EMERGENCY_AUTHORITY_ADDRESS`.

Lab operator/governance defaults to the broadcaster. Emergency authority defaults to Anvil account1. These public local keys are reference fixtures, never production identities. The deployment prints canonical `*_ADDRESS` exports for the ledger, all controllers/policies, permissioning, wallet registry and conditional payments. Existing V2 suffixes identify implementation contracts; there is no alternate protocol stack selector.

The optional balance-snapshot migration controller remains a separate protocol feature; it is not a prerequisite for replacing the former research implementation. Deployment and tests do not establish production readiness or independent security assessment.
