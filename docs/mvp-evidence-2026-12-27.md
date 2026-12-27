# Reference MVP candidate evidence — 2026-12-27

Decision: **candidate; final acceptance pending**. This record maps observed/reported evidence to [CB-MVP-01–14](mvp-requirements.md) and [the acceptance cases](mvp-acceptance.md). It is not a sovereign production approval or independent audit.

Candidate commit: **pending final implementation commit and clean-tree verification by the coordinating reviewer**. The expert review started at `5424f57007bc66f0d7203a6295da4c449eb81080`; the implementation evidence below includes subsequent working-tree changes. That source-review SHA is not the final tested release SHA. UTC run date: 2026-12-27. SDK commands used Node 22.24.0; final evidence must retain exact component tool/runtime versions.

## Evidence matrix

“Observed” identifies commands run by the technical-writer/SDK implementer. “Reported” identifies results delivered by another implementing expert or coordinating reviewer; final raw artifacts and commit association still require consolidation. No row is declared accepted while that work remains pending.

| ID | Evidence available | Limit / remaining acceptance check |
| --- | --- | --- |
| CB-MVP-01 | Reported contracts: 146 tests and CI invariant profile with two invariants at 1,000 runs. Reported dashboard: 26 tests, lint and build. Observed SDK: normal `npm ci`, CJS/ESM/declaration build and five HTTP/helper tests passed; lockfile committed in candidate changes. API earlier 93 passed/16 skipped; coordinating reviewer is running final/additional checks. | Final API counts, all component clean-build outputs, exact versions and candidate SHA remain pending. Skipped suites must be mapped, not counted as passes. |
| CB-MVP-02 | Protocol expert reports successful fresh loopback v1 deploy, refreshed API configuration/startup and final full lab checklist. SDK live fixture reached deployed contracts and API. | Attach sanitized deploy addresses, chain ID/code checks and process-cleanup record for final candidate. |
| CB-MVP-03 | Final checklist reports bank/payer/payee registration; six deployed-contract ABI cases passed. Observed SDK registered fresh random bank and individuals and read the payer wallet. | Coordinate unauthorized-registration evidence from final API/negative suites; positive registration alone is insufficient. |
| CB-MVP-04 | Final checklist includes mint and burn with exact final supply 59,900 minor units. Observed SDK minted 1,000 and burned 50 with exact supply delta +950. | Attach unauthorized/invalid mutation and unchanged-state evidence; do not infer it from positive flows. |
| CB-MVP-05 | Checklist reports payer-signed transfer and state assertions. Observed SDK payer signed the intended token transfer, SDK relayed it, and reads verified payer 900/payee 100 before burn/payment. | Final negative unsigned/mismatch/replay evidence and its executed, non-skipped test identifiers remain to be linked. |
| CB-MVP-06 | Protocol expert reports waterfall state/conservation checks in the final checklist and contract regressions within 146 passing tests. | Attach specific invalid-link/capacity rejection cases and state assertions required by the matrix. |
| CB-MVP-07 | Checklist reports delivery payment RELEASED and no duplicate payout. Observed SDK created/read a payer-signed 200-unit delivery payment and signed delivery confirmation; final payer 650/payee 300 with unchanged post-burn supply. | Final wrong-actor/invalid-condition lifecycle regression evidence remains to be linked by the coordinator. SDK live case verifies delivery completion, not every conditional mode. |
| CB-MVP-08 | Final checklist reports actual transfer rejection during freeze and pause, balance preservation and authorized recovery. Browser check reportedly exercised API-backed pause/resume. | Attach the negative/recovery response/state artifacts; a displayed success is not the sole proof. |
| CB-MVP-09 | Gateway implementation and regression additions reported; final API run is ongoing. SDK fixture uses lab demo roles only. | **Pending:** final active/revoked/expired-authorizer, caller/body-bound idempotency, conflicting/concurrent retry and mounted identity rejection results. Demo credentials and mocked middleware do not establish real institutional mTLS. |
| CB-MVP-10 | Coordinator reports 26 dashboard tests, successful lint/build, browser login, pause/resume, logout and 390-pixel mobile layout without overflow. | Attach request/error/unavailable-state coverage and browser notes for final UI; verify no unsupported control or operational value presents fabricated success/state. |
| CB-MVP-11 | Observed actual SDK HTTP methods satisfy strict gateway schemas; errors propagate (five unit/HTTP tests). Live lab test passed with SDK registration, mint/read/signed transfer/burn/payment lifecycle and exact balance/supply assertions. | Live fixture is explicit opt-in; normal runs skip it. SDK cancellation/dispute/resolution payloads are exercised by HTTP schema tests, not the live delivery-only fixture. Final requirement review must preserve that distinction. |
| CB-MVP-12 | Protocol expert reports profile coherence and reconciliation step passing in final checklist; reconciliation separately eight tests passed. | Attach coherent/mismatch and invalid/duplicate batch case names/results; do not replace local deterministic lab evidence with a production reconciliation claim. |
| CB-MVP-13 | Real audit service/query implementation exists with earlier regression coverage; coordinator is executing additional API/runtime evidence checks. | **Pending:** final counts and sanitized real accepted/rejected operation correlation/read artifacts plus permission/I/O/corruption/scan-cap evidence. |
| CB-MVP-14 | Requirements, acceptance matrix, technical-writer role/skill and this traceability record exist; source, fixture, chain and browser evidence are distinguished. | **Pending:** final candidate SHA/dirty state, exact final command outcomes/artifacts and per-case decision. Keep public status candidate until reviewed completeness. |

## Observed SDK commands and artifacts

From `sdk/`, normal locked installation and build succeeded with Node 22.24.0/npm 10.9.9:

```bash
npm ci --no-audit --no-fund
npm run build
npm test -- --run
```

At the initial implementation point, HTTP/helper tests were five passed. Adding `src/lab.test.ts` produced five passed/one explicitly skipped in a normal run. Later isolation-gate checks added two passing tests; their targeted run was two passed/one skipped. Preserve the final combined totals from the coordinating run rather than adding historical runs together.

Initial lock generation encountered npm 10 Arborist `edgesOut` failures. The already installed npm 11.19.1 CLI resolved the lockfile on Node 22, without peer bypass or global installation. Subsequent ordinary npm 10 `npm ci` passed. This is provenance for dependency resolution, not an unresolved install failure.

The explicit live SDK run loaded generated `api/.env.lab` in an isolated shell and executed:

```bash
CENTRALBANK_SDK_INTEGRATION=1 npm test -- --run src/lab.test.ts
```

Result: one live test passed in about two seconds, no skipped live case. Local stdout artifact: `/tmp/centralbank-sdk-live.out` (temporary, not a durable CI artifact). It used random wallet addresses and unlocked Anvil account 1 only for payer gas funding; it did not send direct transactions from the shared API operator. It ran serially after the final protocol checklist, so its +950 supply delta must not be confused with the checklist's earlier absolute 59,900 supply assertion.

The fixture now checks expected loopback HTTP RPC/API endpoints before connecting and requires actual chain ID 31337 before funding or any economic send. Pure local gate regressions reject external/HTTPS/altered endpoints and non-lab chain IDs; these checks are separate from the earlier successful live run. The opt-in does not permit external networks. Fresh full-checklist reruns require a fresh deployment and API restart; the SDK test itself uses fresh wallets and relative supply deltas.

## Closure still required

The coordinating reviewer must attach the final component/chain/browser artifacts, resolve each remaining row against the exact acceptance cases, record final commit and clean-tree state, and explicitly decide accept or retain candidate. Neither a broad test total nor a successful smoke/checklist alone fills missing cases. Failure or non-execution of a mandatory acceptance case retains candidate status.

Production signing, durable distributed state and append-only retention, hardened sovereign deployments, independent security assessment, V2 registry/conditional-payment support and non-balance migration remain outside this reference-MVP acceptance. CentralBank/CBDT have no central-bank affiliation or inherent monetary value.
