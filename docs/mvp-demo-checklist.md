# Reference MVP demo procedure (v1)

This procedure supports [the requirements](mvp-requirements.md) and [acceptance matrix](mvp-acceptance.md). Each new candidate requires its own recorded results; the [2026-12-27 reference-MVP acceptance](mvp-evidence-2026-12-27.md) identifies the accepted implementation. Do not mark every requirement passed after one script returns zero.

Use an isolated disposable loopback lab, not production credentials or funds. Prerequisites: compatible Node/npm, Foundry (`forge`, `cast`, `anvil`), curl, declared contract submodule and installed API dependencies. Record versions, candidate SHA and dirty state. Keep generated environments and keys untracked.

From repository root:

```bash
git submodule update --init --recursive
KEEP_ANVIL=1 ./scripts/lab-mvp-smoke.sh
```

The smoke deploys v1 and writes `api/.env.lab`. In `api/`, copy that file to `.env` only in the disposable checkout, install/build as specified in acceptance, then start `npm run dev` in a retained session. `ALLOW_DEMO_IDENTITIES=true` is permitted only for this isolated lab. Keep the chain alive for the complete run.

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
| Freeze, pause, recovery | 08 | Transfers actually blocked while restricted with balances unchanged, then permitted after authorized recovery |
| Identity, lifecycle and replay | 09 | Real route rejection plus focused inactive-authorizer and conflicting/concurrent request regressions |
| Dashboard and SDK | 10, 11 | Mounted UI real success/error/unavailable behavior and actual SDK request execution; console logs/schema-only examples are insufficient |
| Profile, reconciliation, audit | 12, 13 | Coherence and batch reports; actual operation-correlated audit events and failure/access tests |
| Clean builds and evidence review | 01, 14 | All component commands, failures/skips, same-candidate artifacts and reviewed acceptance decision |

The existing script exercises a useful subset; extend tests/state assertions for uncovered matrix cases. Do not remove a segment because the harness lacks it. Capture sanitized responses, transaction hashes/receipts and chain reads; exclude raw signed credentials/secrets from shared artifacts. Run gated chain-integration tests with the actual lab RPC and addresses and verify they were not skipped.

Stop the API and chain processes owned by this lab after evidence collection. Remove disposable generated secret files as normal local cleanup; never overwrite an existing developer environment without preserving it. Fill the acceptance record with PASS/FAIL/NOT RUN per case.

V2 smoke is a separate validation track and cannot stand in for these v1 reference-MVP cases. No run constitutes production readiness or central-bank affiliation.
