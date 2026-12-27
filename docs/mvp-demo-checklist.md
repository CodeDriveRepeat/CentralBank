# Reference MVP demo procedure (sole modular ledger)

This procedure supports [CB-MVP and CB-MOD requirements](mvp-requirements.md) and [acceptance](mvp-acceptance.md). The [current modular evidence](modular-cutover-evidence-2026-12-27.md) records acceptance of the modular cutover; historical monolithic acceptance does not populate these results. Do not mark all requirements passed from a script's exit code alone.

Use an isolated disposable loopback lab, not production credentials or funds. Prerequisites: compatible Node/npm, Foundry (`forge`, `cast`, `anvil`), curl, declared contract submodule and installed API dependencies. Record versions, candidate SHA and dirty state. Keep generated environments and keys untracked.

From repository root:

```bash
git submodule update --init --recursive
KEEP_ANVIL=1 ./scripts/lab-mvp-smoke.sh
```

The sole smoke deploys `DeployCentralBankV2.s.sol:DeployLabEnvironmentV2` and writes `api/.env.lab`. In `api/`, copy that file to `.env` only in the disposable checkout, install/build as specified in acceptance, then start `npm run dev` in a retained session. `ALLOW_DEMO_IDENTITIES=true` is permitted only for this isolated lab. Keep the chain alive for the complete run.

In another root shell:

```bash
./scripts/lab-mvp-demo-checklist.sh
```

Use the `.ps1` equivalents for a Windows lab and record that platform separately. `.github/workflows/lab-mvp-ci.yml` is the hosted smoke/checklist entrypoint; a local run does not establish that workflow's result.

| Demo segment | Requirement IDs | Evidence still required beyond successful command return |
| --- | --- | --- |
| Deploy, API health, wallet registration/read | 02, 03 | On-chain code/config agreement, correct wallet type/limits; unauthorized registration rejection |
| Mint **and burn** | 04 | Before/after wallet/supply deltas and unauthorized/invalid rejection; add burn assertions if absent from the current harness |
| Payer-signed transfer | 05 | Exact debit/credit and unchanged supply; unsigned/mismatch/replay rejection |
| Waterfall | 06 | Linked destination and capacity/value conservation, invalid-link rejection |
| Conditional payment | 07 | Create/read/condition-confirm/release lifecycle and exact custody/payout; invalid actor/condition and duplicate-completion rejection |
| Freeze, pause, proposal and distinct-authority confirmation | 08, MOD-05 | Transfers blocked while restricted; global pause also blocks mint/burn with balances/supply unchanged; proposal stays paused; same/missing second authority fails; valid distinct authority restores transfer |
| Identity, lifecycle and replay | 09 | Real route rejection plus focused inactive-authorizer and conflicting/concurrent request regressions |
| Dashboard and SDK | 10, 11 | Mounted UI real success/error/unavailable behavior and actual SDK request execution; console logs/schema-only examples are insufficient |
| Profile, reconciliation, audit | 12, 13 | Coherence and batch reports; actual operation-correlated audit events and failure/access tests |
| Clean builds and evidence review | 01, 14 | All component commands, failures/skips, same-candidate artifacts and reviewed acceptance decision |

The existing script exercises a useful subset; extend tests/state assertions for uncovered matrix cases. Do not remove a segment because the harness lacks it. Capture sanitized responses, transaction hashes/receipts and chain reads; exclude raw signed credentials/secrets from shared artifacts. Run gated chain-integration tests with the actual lab RPC and addresses and verify they were not skipped.

Stop the API and chain processes owned by this lab after evidence collection. Remove disposable generated secret files as normal local cleanup; never overwrite an existing developer environment without preserving it. Fill the acceptance record with PASS/FAIL/NOT RUN per case.

There is no separate old-stack smoke or fallback. HTTP `/api/v1` is retained as the API version. Case escrow must additionally satisfy CB-MOD-04 with immutable beneficiary, explicit case IDs and no duplicate payout. Fresh environments must contain all ten canonical addresses and no stack selector; verify `implementation: "modular"`. No run constitutes production readiness, Windows qualification or central-bank affiliation.
