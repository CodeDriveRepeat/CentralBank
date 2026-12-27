# Reference MVP acceptance

Status: **accepted for the isolated v1 reference MVP**; see [dated evidence](mvp-evidence-2026-12-27.md). This is the acceptance contract for [CB-MVP requirements](mvp-requirements.md). Fill an evidence record for the exact candidate commit after running checks. Source availability and previous test counts do not populate PASS automatically.

## Required evidence record

Record commit SHA and dirty state; UTC date; OS, Node/npm and Foundry versions; local chain ID, deployed addresses and non-secret configuration; exact commands/exit codes; component test passed/failed/skipped counts; chain transaction receipts and before/after balance/supply/control state; UI request/error assertions or browser observations; and links to hosted CI artifacts where executed. Never publish keys, tokens, personal data or raw sensitive payloads. Mark each row PASS, FAIL or NOT RUN with artifact location and reviewer owner. Any FAIL/NOT RUN or skipped mandatory scenario prevents acceptance.

## Given / when / then matrix

| Requirement | Given / when | Required then (pass); otherwise fail | Evidence / regression ownership |
| --- | --- | --- | --- |
| CB-MVP-01 | Fresh checkout and documented tools; execute component install/build/test commands below | Clean install without `--force`/peer bypass; all required builds/tests succeed. Mandatory skipped suites are NOT RUN. | Release: dependency/build logs and test reports; CI workflows, package/lock changes |
| CB-MVP-02 | Disposable loopback lab; run smoke with chain retained, start configured API | Contract addresses have deployed code; chain/config agree; health endpoint responds; cleanup stops only owned processes. | Release/protocol: smoke output, chain ID/code reads, API health response and cleanup record |
| CB-MVP-03 | New bank/individual addresses; register using registrar and read state, then repeat unauthorized | Correct types, activation, linkage and limit; unauthorized attempt has no receipt/state change. | Protocol/gateway: wallet API responses, registry reads, chain-integration assertions |
| CB-MVP-04 | Known initial supply/balances and issuer; mint then burn, try invalid/unauthorized mutation | Exact minor-unit supply/balance deltas on confirmed receipts; rejected attempts preserve both. | Protocol/gateway: receipts, pre/post state; API/Foundry issuance regressions |
| CB-MVP-05 | Funded payer and payee; submit correct signed transfer, unsigned/mismatched/replayed variants | One valid debit/credit; unchanged supply; negative requests never produce another economic effect. | Gateway/protocol: payer-custody tests plus local chain receipts/state assertions |
| CB-MVP-06 | Linked eligible wallet with excess and known capacity; execute waterfall and invalid-link variant | Expected excess reaches linked wallet; aggregate balances conserved; no partial effect on rejection. | Protocol: explicit balance/capacity assertions in integration/checklist tests |
| CB-MVP-07 | Funded registered payer; create/read/confirm/release payment, then try wrong actor/condition/recompletion | Correct payer, amount, payee and lifecycle; exact custody/payout deltas; no invalid or duplicate payout. | Protocol/gateway: payment state, receipts/balances, lifecycle integration tests |
| CB-MVP-08 | Funded transferable wallet; freeze/pause, attempt transfer, recover and transfer | Attempts while restricted fail without balance changes; authorized recovery restores eligibility. | Protocol/gateway: negative and recovery receipts/state, emergency integration tests |
| CB-MVP-09 | Mounted routes with valid/invalid/expired/revoked identities and repeated/conflicting/concurrent requests | Authorization precedes mutation; inactive authorizers fail each lifecycle method; at most one bound mutation per retained request; different caller/body cannot reuse cached authority. | Gateway: middleware/lifecycle/replay regression reports plus representative real-route rejection evidence. Mocked identity tests alone do not prove mTLS. |
| CB-MVP-10 | API success, failure, delayed and unavailable states; use mounted pages and destructive controls | Actual requests carry required fields; no success before real response; failed/no-op operations never toast success; unavailable data and simulation visibly identified; keyboard confirmation works. | Release/UI: integration tests with request assertions and responsive/keyboard browser notes |
| CB-MVP-11 | Typed SDK requests/examples pointed at mounted lab API; execute reads and core request methods | Payloads satisfy current schemas; expected results/errors propagate; missing payer authorization is rejected. | Release/gateway: SDK transport contract tests and live lab SDK smoke; no schema-only substitute for method invocation |
| CB-MVP-12 | Matching and mismatching profile/config, valid and invalid/duplicate recon batches | Matching config loads, mismatch fails startup; correct deterministic batch totals and explicit rejection evidence. | Gateway/release: profile-coherence reports and reconciliation suite output |
| CB-MVP-13 | Actual accepted/rejected operations and local audit file, then authorized/unauthorized queries and bad-file cases | Correlated real events and accurate counts; access rejected as configured; corruption/I/O/scan-cap failures explicit. | Gateway: audit tests and selected sanitized runtime event/query artifacts |
| CB-MVP-14 | All above evidence and docs/site for same candidate | Every mandatory row passes with evidence; claims match proof level and limitations. Missing evidence keeps status candidate. | Technical writer/release: completed dated evidence record, review and CI artifact links |

## Command baseline

Use isolated shell sessions and the documented tool versions. Run each block from the directory shown and preserve its exit code. These commands are required starting points, not proof that every matrix case is implemented in today's tests.

```bash
# Repository root: record identity and validate guidance/site
 git rev-parse HEAD
 git status --short
 node --version
 npm --version
 forge --version
 python3 scripts/validate-agent-guidance.py
 node website/build.mjs
 node --check website/site.js

# contracts/: declared submodule must be initialized
 forge build
 forge test -vvv

# api/
 npm ci
 npm run build
 npm test -- --run

# dashboard/
 npm ci
 npm test
 npm run build

# sdk/: committed lockfile
 npm ci
 npm test -- --run
 npm run build

# tools/reconciliation-ref/
 npm ci
 env -u CENTRALBANK_ENV npm test
```

From root, initialize the declared submodule with `git submodule update --init --recursive` if needed. A dependency failure is a FAIL, not permission to force an unsupported install. The SDK now supplies a committed lockfile and uses `npm ci`.

For chain runtime acceptance, use the [demo procedure](mvp-demo-checklist.md). Run `CENTRALBANK_INTEGRATION_RPC_URL`-gated API tests with the real lab RPC and deployed addresses; record that those suites actually ran. Save the smoke/checklist outputs, but inspect their assertions: a 2xx response or script PASS line alone does not prove the pre/post-state requirements. Add missing regression assertions before accepting the related requirement. The current checklist is a starting harness, not the whole acceptance matrix.

## Acceptance decision

An accepted reference MVP requires all CB-MVP-01–14 cases to PASS for one identified candidate, with no unaccounted mandatory skips, reviewed evidence and documented lab limits. An external audit, production authorization or production deployment is neither performed nor implied by this decision. Record incomplete rows as NOT RUN or FAIL and continue implementation; never narrow the core scope to manufacture acceptance.
