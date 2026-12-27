# Modular-only cutover evidence — 2026-12-27

Decision: **candidate; fresh acceptance pending**. This record is the current acceptance authority for the sole modular implementation. It supersedes the active applicability of [historical monolithic-lab acceptance](mvp-evidence-2026-12-27.md) without rewriting that record's receipts, commit identity or counts.

Candidate implementation commit: **not yet recorded**. Tool versions, test commands/results, deploy identity, chain receipts/state and cleanup are **pending coordinating review**. Source changes and unit-test reports alone do not establish this cutover's acceptance. No native Windows or production validation is claimed.

## Functional acceptance

Each stable ID retains its complete behavior requirement from [CB-MVP-01–14](mvp-requirements.md). The coordinator must fill the exact command/artifact and final PASS/FAIL/NOT RUN outcome from the fresh candidate, not from prior receipts.

| ID | Required current proof | Current decision |
| --- | --- | --- |
| CB-MVP-01 | Locked clean installs; current contract/API/dashboard/SDK/site builds and tests with failures/skips counted separately | NOT RUN / pending consolidation |
| CB-MVP-02 | Fresh loopback31337 modular deployment, matching canonical config/code, API health and owned-process cleanup | NOT RUN / pending consolidation |
| CB-MVP-03 | Bank/individual registration/read and unauthorized no-mutation rejection on sole registry/ledger | NOT RUN / pending consolidation |
| CB-MVP-04 | Mint/burn balance and supply deltas, invalid/unauthorized no-mutation cases | NOT RUN / pending consolidation |
| CB-MVP-05 | Signed payer transfer with exact economic effects and wrong-chain/target/method/actor/replay rejection | NOT RUN / pending consolidation |
| CB-MVP-06 | Waterfall capacity/linkage/conservation and invalid-path atomic rejection | NOT RUN / pending consolidation |
| CB-MVP-07 | Modular conditional create/read/condition/release with authorized custody and no invalid/duplicate payout | NOT RUN / pending consolidation |
| CB-MVP-08 | Freeze/pause blocks transfers and global pause blocks mint/burn without balance/supply changes; proposal remains paused; distinct authority confirms recovery | NOT RUN / pending consolidation |
| CB-MVP-09 | Real mounted credential/role/key lifecycle and caller/request-bound replay/idempotency checks | NOT RUN / pending consolidation |
| CB-MVP-10 | Real modular UI payloads, case IDs, proposal/confirmation outcomes, accessible loading/error/unavailable states | NOT RUN / pending consolidation |
| CB-MVP-11 | Actual SDK methods/strict schemas plus fresh modular ledger/payment/escrow/emergency integration evidence | NOT RUN / pending consolidation |
| CB-MVP-12 | Coherent/mismatch profile cases and actual reconciliation totals/invalid/duplicate/concurrency checks | NOT RUN / pending consolidation |
| CB-MVP-13 | Real accepted/rejected correlated audit events, protected reads and corruption/I/O/scan-limit failures | NOT RUN / pending consolidation |
| CB-MVP-14 | Exact final source, command/artifact identity, proof levels, skip mapping and qualified public claims | NOT RUN / pending consolidation |

## Cutover acceptance

| ID | Required current proof | Current decision |
| --- | --- | --- |
| CB-MOD-01 | Sole supported implementation; no retired runtime selectors/aliases/deploy wrappers; HTTP `/api/v1` retained | NOT RUN / pending consolidation |
| CB-MOD-02 | All core functionality including registry and ConditionalPayments runs against the same deployed modular ledger | NOT RUN / pending consolidation |
| CB-MOD-03 | All ten canonical addresses have code/config agreement; metadata `implementation: "modular"`; missing config fails closed | NOT RUN / pending consolidation |
| CB-MOD-04 | Immutable source/beneficiary case creation/read/release/burn, explicit IDs and invalid/duplicate transition no-mutation evidence | NOT RUN / pending consolidation |
| CB-MOD-05 | Global transfer/issuance pause, separate proposal and distinct-authority confirmation; same/missing-authority rejection; truthful UI/SDK outcomes | NOT RUN / pending consolidation |
| CB-MOD-06 | Fresh disposable lab, current candidate provenance, retained old VM/data untouched, cleanup and platform limits recorded | NOT RUN / pending consolidation |

## Evidence boundaries

Use the [acceptance command baseline](mvp-acceptance.md) and [current demo procedure](mvp-demo-checklist.md). Record exact component passed/failed/skipped counts, source identity and sanitized addresses/receipt state. Gated integration tests must actually execute against this candidate's newly deployed addresses. Unit mocks, generated environments, historical data and OpenTofu validation do not replace runtime proof. A local pass is not hosted CI or package/native-platform evidence.

The cutover is a research reset. Old monolithic deployment support and retained-data migration are not acceptance requirements, and no live monetary migration process is supplied. Existing `/api/v1` routes retain their HTTP version. Production signing, distributed durability/append-only retention, complete profile loading, hardened sovereign deployment, full-system operational assurance and independent external assessment remain separate gates. Institutional ingress/PKI and native Windows require their own qualification.
