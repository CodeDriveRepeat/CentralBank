---
name: centralbank-protocol-review
description: Review CentralBank Solidity ledger, controller, policy and migration correctness, including v1/v2 gateway parity and protocol regression evidence.
---

Follow [AGENTS.md](../../../AGENTS.md), the [protocol role](../../roles/protocol-reviewer.md) and [review contract](../../review.md).

Read the relevant architecture ADR and actual deployment wiring before assessing a contract. Start with `contracts/src/DigitalToken.sol` or `contracts/src/v2/TokenLedgerV2.sol`, then trace the affected controller/policy, deploy script and `api/src/services/blockchain.ts` ABI/callers. Inspect `contracts/test/` and `contracts/foundry.toml` for existing coverage and assumptions.

Check authorized mint/burn and supply accounting; payer custody and allowances; controller capability scoping; freeze versus confiscation; escrow terminal states/expiry; waterfall capacity; governance rotation/dual control; and migration snapshot totals, duplicate claims and finalization. Trace only the relevant paths; do not claim full invariant coverage from a few examples. Use established cryptographic libraries and functional/interoperability tests; no cryptanalysis.

Run affected Foundry unit/fuzz/invariant suites when tooling and the declared forge-std submodule are available. Missing tooling is a limit, not a pass. Relate API stack selection to the contracts actually deployed. Report protocol findings with preconditions, economic effect and the smallest regression that would establish the required invariant.
