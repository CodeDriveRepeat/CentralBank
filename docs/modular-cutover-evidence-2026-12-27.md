# Modular-only cutover evidence — 2026-12-27

Decision: **accepted isolated modular-only reference MVP**. This record is the current acceptance authority for the sole modular implementation. It supersedes the active applicability of [historical monolithic-lab acceptance](mvp-evidence-2026-12-27.md) without rewriting that record's receipts, commit identity or counts.

Accepted runtime commit: **`358b890238c707d35a602f909115be65d53f04b0`**. Clean hosted acceptance: **`e8644b74de95c0d51b327e898880855aa864acb3`**, with **28 successful checks**. The follow-up changes only CI deployment wiring and retirement-guard coverage, not application/runtime source. A subsequent evidence-only commit records this decision. [Machine-readable evidence](evidence/modular-cutover-2026-12-27.json) carries versions, counts, canonical deployment identity and qualification limits.

- Contracts: **135 passed**, 0 failed/skipped; CI accounting invariants **2 passed at1,000 runs each**; build with sizes passed.
- API: **103 passed,1 explicitly gated suite skipped** in the ordinary run; that deployed ABI lifecycle suite was separately executed and **passed1/1** against the fresh modular contracts. Build passed.
- Dashboard: build/lint and **30 tests passed**. Browser login against the actual gateway, observed modular status, distinct recovery controls, escrow fields, mobile layout and logout passed.
- SDK: build/lint and **8 ordinary tests passed,1 live case skipped**; the opt-in deployed run **passed3/3** (two isolation guards and one complete financial/escrow/recovery lifecycle). Its final asserted payer/payee balances are570/350 and supply delta+920. Wrong-source/beneficiary case releases failed without mutation. An explicit rate-window wait preserves the ten-sensitive-operations-per-minute control.
- Reconciliation: **12 tests passed** including deterministic totals, invalid/duplicate/concurrent handling. Profile agreement/mismatch tests passed.
- Runtime guards: **9 passed**, including rejection of retained research-only environments; layout guard and five positive/negative subcases passed; OpenTofu mocked plan checks **2 passed**. Guidance/self-checks, four skill validators, Helm rendering, workflow actionlint and responsive site checks passed.
- Actual fresh loopback acceptance completed registration, mint/burn, signed transfer, automatic/explicit waterfall, conditional release, freeze, global transfer/issuance pause and distinct-authority resume. Real security/replay, revoked JWT and correlated rejected-operation audit acceptance passed. Local API/Anvil/preview processes were stopped after verification.
- Native Hearthplane/OpenTofu on Linux x86_64, QEMU8.2.2 TCG: a new official Ubuntu26.04.1 amd64 `release-20261215` image (SHA256`6276f470cea9c21de7398fddc0bc4fece670cded8b054792a797e5f80586fd2b`) built this exact runtime pin. Real Cloud Shell init/plan/apply, dashboard/auth/network/user boundaries, complete MVP checklist, restart supply59900, no-change second plan, state credential exclusions and destroy protection passed. Its owned VM and network worker are stopped; state/disk remain retained. Existing research guests were not altered.

Clean hosted proof: [contracts/invariants](https://github.com/CodeDriveRepeat/CentralBank/actions/runs/52115168507), [deployed ABI](https://github.com/CodeDriveRepeat/CentralBank/actions/runs/52115168529), [component builds/tests](https://github.com/CodeDriveRepeat/CentralBank/actions/runs/52115168542), [complete demo/SDK/security lab](https://github.com/CodeDriveRepeat/CentralBank/actions/runs/52115168551). The lab workflow retains sanitized acceptance logs as artifacts. Local command logs use the `/tmp/centralbank-modular-*` prefix; the private native fixture record is `/tmp/hearthplane-centralbank-modular-20261227-1/acceptance.json`.

Hearthplane's private hosted jobs did **not start** because GitHub reported account payment/spending-limit restrictions. That is a hosted-validation gap, independently distinguished from the passed native Linux runtime. No native Windows, packaged installer, host-loss recovery, production or external-audit qualification is claimed.

## Functional acceptance

Each stable ID retains its complete behavior requirement from [CB-MVP-01–14](mvp-requirements.md). The current outcomes use the fresh source/runtime/hosted evidence above; prior research receipts are not reused as acceptance.

| ID | Required current proof | Current decision |
| --- | --- | --- |
| CB-MVP-01 | Locked clean installs; current contract/API/dashboard/SDK/site builds and tests with failures/skips counted separately | PASS — current source, live and hosted evidence above |
| CB-MVP-02 | Fresh loopback31337 modular deployment, matching canonical config/code, API health and owned-process cleanup | PASS — current source, live and hosted evidence above |
| CB-MVP-03 | Bank/individual registration/read and unauthorized no-mutation rejection on sole registry/ledger | PASS — current source, live and hosted evidence above |
| CB-MVP-04 | Mint/burn balance and supply deltas, invalid/unauthorized no-mutation cases | PASS — current source, live and hosted evidence above |
| CB-MVP-05 | Signed payer transfer with exact economic effects and wrong-chain/target/method/actor/replay rejection | PASS — current source, live and hosted evidence above |
| CB-MVP-06 | Waterfall capacity/linkage/conservation and invalid-path atomic rejection | PASS — current source, live and hosted evidence above |
| CB-MVP-07 | Modular conditional create/read/condition/release with authorized custody and no invalid/duplicate payout | PASS — current source, live and hosted evidence above |
| CB-MVP-08 | Freeze/pause blocks transfers and global pause blocks mint/burn without balance/supply changes; proposal remains paused; distinct authority confirms recovery | PASS — current source, live and hosted evidence above |
| CB-MVP-09 | Real mounted credential/role/key lifecycle and caller/request-bound replay/idempotency checks | PASS — current source, live and hosted evidence above |
| CB-MVP-10 | Real modular UI payloads, case IDs, proposal/confirmation outcomes, accessible loading/error/unavailable states | PASS — current source, live and hosted evidence above |
| CB-MVP-11 | Actual SDK methods/strict schemas plus fresh modular ledger/payment/escrow/emergency integration evidence | PASS — current source, live and hosted evidence above |
| CB-MVP-12 | Coherent/mismatch profile cases and actual reconciliation totals/invalid/duplicate/concurrency checks | PASS — current source, live and hosted evidence above |
| CB-MVP-13 | Real accepted/rejected correlated audit events, protected reads and corruption/I/O/scan-limit failures | PASS — current source, live and hosted evidence above |
| CB-MVP-14 | Exact final source, command/artifact identity, proof levels, skip mapping and qualified public claims | PASS — current source, live and hosted evidence above |

## Cutover acceptance

| ID | Required current proof | Current decision |
| --- | --- | --- |
| CB-MOD-01 | Sole supported implementation; no retired runtime selectors/aliases/deploy wrappers; HTTP `/api/v1` retained | PASS — current source, live and hosted evidence above |
| CB-MOD-02 | All core functionality including registry and ConditionalPayments runs against the same deployed modular ledger | PASS — current source, live and hosted evidence above |
| CB-MOD-03 | All ten canonical addresses have code/config agreement; metadata `implementation: "modular"`; missing config fails closed | PASS — current source, live and hosted evidence above |
| CB-MOD-04 | Immutable source/beneficiary case creation/read/release/burn, explicit IDs and invalid/duplicate transition no-mutation evidence | PASS — current source, live and hosted evidence above |
| CB-MOD-05 | Global transfer/issuance pause, separate proposal and distinct-authority confirmation; same/missing-authority rejection; truthful UI/SDK outcomes | PASS — current source, live and hosted evidence above |
| CB-MOD-06 | Fresh disposable lab, current candidate provenance, retained old VM/data untouched, cleanup and platform limits recorded | PASS — current source, live and hosted evidence above |

## Evidence boundaries

Use the [acceptance command baseline](mvp-acceptance.md) and [current demo procedure](mvp-demo-checklist.md). Record exact component passed/failed/skipped counts, source identity and sanitized addresses/receipt state. Gated integration tests must actually execute against this candidate's newly deployed addresses. Unit mocks, generated environments, historical data and OpenTofu validation do not replace runtime proof. A local pass is not hosted CI or package/native-platform evidence.

The cutover is a research reset. Old monolithic deployment support and retained-data migration are not acceptance requirements, and no live monetary migration process is supplied. Existing `/api/v1` routes retain their HTTP version. Production signing, distributed durability/append-only retention, complete profile loading, hardened sovereign deployment, full-system operational assurance and independent external assessment remain separate gates. Institutional ingress/PKI and native Windows require their own qualification.
