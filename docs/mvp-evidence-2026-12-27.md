# Reference MVP acceptance evidence — 2026-12-27

> **Historical, superseded implementation evidence.** This records the isolated monolithic acceptance at its original commit only. The current code supports solely the modular implementation; use [current cutover evidence](modular-cutover-evidence-2026-12-27.md), which requires fresh acceptance. Original counts, receipts and decision text below are preserved as history, not an active compatibility promise.

Decision: **accepted as an isolated v1 institutional reference MVP** against [CB-MVP-01–14](mvp-requirements.md) and [the acceptance cases](mvp-acceptance.md). This is a local engineering acceptance decision, not production approval, an external security audit or regulatory certification.

Validated implementation: `c3a9deee4559deb5fe9c49b72b527a972118c313`. Implementing experts ran the checks in the working tree and the coordinator committed that implementation, verified a clean tree, inspected final results and consolidated this record. Later documentation/publication commits do not change application behavior. The initial source-review SHA `5424f57` is historical and is not the accepted implementation. Machine-readable results and non-secret deployment/receipt information are in [the evidence manifest](evidence/reference-mvp-2026-12-27.json).

Toolchain: Linux x86_64, Node **22.24.0**, npm **10.9.9**, Foundry **1.7.1**. The official Foundry archive SHA-256 matched GitHub's release-asset digest: `cf7e688ed0c4c48adffca788b496076e31060b67ac5afe1e43dbb5499c20c88b`. The declared forge-std submodule was initialized at its pinned commit. Initial SDK lock generation used already-installed npm 11.19.1 after npm 10's resolver failed; subsequent ordinary npm 10 clean installs passed without forcing peers.

## Acceptance matrix

All rows below pass within the explicitly isolated reference scope. Evidence combines executable contract/API tests, deployed-chain flows, actual SDK HTTP/chain calls and browser observations; these proof levels are not interchangeable. Temporary local logs are reproducibility aids, not permanent hosted artifacts. The requirements and maintained tests are committed; CI retains the sanitized lab logs when that workflow executes.

| ID | Decision and evidence |
| --- | --- |
| CB-MVP-01 | **PASS.** Locked installs passed for root development tooling, API, dashboard, SDK and reconciliation. Contract/API/dashboard/SDK/site builds passed. Contracts: **150 passed, 0 skipped**; API: **97 passed, 16 skipped**; dashboard: **27 passed** plus lint; SDK: **7 passed, 1 opt-in skipped**; reconciliation: **12 passed**. Mandatory gated chain/SDK cases executed separately below. |
| CB-MVP-02 | **PASS.** Latest v1 source built/deployed on loopback Anvil chain **31337**; all four configured contract addresses had nonempty deployed code. Gateway started with `API_HOST=127.0.0.1`, matching generated `.env.lab`, and health responded. Only disposable keys/valueless tokens were used. Owned-process cleanup is recorded below. |
| CB-MVP-03 | **PASS.** Latest-source checklist registered/read bank and individuals; **6 deployed ABI tests** passed with unique fixtures. SDK registered/read fresh wallets. `CentralBankIntegrationTest.test_UnauthorizedRegistrationPreservesRegistryBalancesAndSupply` and `WalletRegistryTest.test_RegisterWallet_RevertsIfNotRegistrar` verify rejection and unchanged registry/balances/supply. |
| CB-MVP-04 | **PASS.** Checklist mint/burn assertions reached payer **9,900** and supply **59,900** minor units before later fixtures. Actual SDK mint 1,000/burn 50 verified supply delta **+950**. `DigitalTokenTest.test_MintRejectsNonMinter` / `test_BurnRejectsNonBurner` assert no balance/supply delta; supplemental mounted API unauthorized mint returned **403** with unchanged funds. |
| CB-MVP-05 | **PASS.** Checklist, actual SDK and supplemental gateway script executed payer-signed transfers with exact debit/credit and conserved supply. `payer-custody.test.ts` rejects wrong wallet, changed payee/proof and absent authorization. Live missing/invalid credentials returned **401**, unsigned transfer **400**, changed replay **409**; correct replay returned the original receipt with no second transfer. |
| CB-MVP-06 | **PASS.** Latest checklist asserted wallet/bank excess routing and conserved balances. `CentralBankIntegrationTest.test_WaterfallRejectsMissingInvalidInactiveAndUnregisteredBankWithoutMutation` covers bad links with no state delta; `test_AutomaticWaterfallInvalidBankRevertsEntireTransfer` verifies atomic rollback. V2 finite/unset-capacity regressions and fuzz tests passed as the separate parallel-track checks. |
| CB-MVP-07 | **PASS.** Checklist and real SDK created/read/confirmed delivery payments; released custody reached the intended payee. Checklist asserts RELEASED and duplicate-release rejection. `ConditionalPaymentsGenericTest` checks unauthorized actor, premature time-lock, wrong condition type and duplicate confirmation with no payout or lifecycle corruption. Signed payload mismatches are rejected before broadcast by API custody tests. |
| CB-MVP-08 | **PASS.** Latest checklist and supplemental script verified real freeze/pause rejection, unchanged balances/supply and authorized recovery followed by successful transfer. Browser pause/resume returned real transaction receipts and the overview subsequently showed `isPaused=false`. |
| CB-MVP-09 | **PASS.** Mounted `gateway-security-regression.test.ts` uses real credential middleware and covers authentication/permissions before replay, caller/method/route/body binding, pending/conflicting retries, failed-outcome retention, status preservation, lifecycle uniqueness, revoked/expired authorizers and registered JWT identity. Signature regressions cover timestamp-window nonce retention, raw request binding and API-key/Bearer ambiguity. Live registered JWT access was accepted before revocation and **401** after; no middleware bypass was used. mTLS tests validate configured gate behavior; live institutional ingress is excluded. |
| CB-MVP-10 | **PASS.** **27** dashboard tests assert complete authenticated payloads, pending-state behavior, no false success on API failure, stable retries, role/direct-route guards, escrow case IDs, audit and unsupported data. Lint/build passed after a clean install. Browser observations verified real login, overview, pause/resume receipts, logout, confirmation focus and mobile **390px** document width without overflow. Final overview uses actual values/cards and collapsed diagnostics. |
| CB-MVP-11 | **PASS.** SDK HTTP tests invoke actual client methods against gateway schemas for transfers, issuance and conditional lifecycle payloads/errors. Final opt-in run: **3 passed, 0 skipped** (two isolation guards plus one actual gateway/chain flow). It registered/read wallets, minted, transferred, burned and settled delivery, asserting final payer **650**, payee **300**, supply delta **+950**. Cancellation/dispute/resolution payloads have HTTP/schema evidence, not additional live condition-mode claims. |
| CB-MVP-12 | **PASS.** Profile-coherence tests accept the matching profile and reject inconsistent policy flags. Reconciliation **12 tests** include real child-server HTTP valid totals (**120 + -20 = 100**), sequential/concurrent duplicate rejection without double processing, invalid batch/null/malformed input and storage-error recovery. A delayed-storage fixture reproduced the race before serialization fixed it. Child cleanup verifies normal SIGTERM exit. Signatures remain opaque lab references, not authenticated offline-money evidence. |
| CB-MVP-13 | **PASS.** Audit query tests verify actual correlation/summary totals, pagination, permissions, missing files and explicit corrupt/I/O/scan-cap failures. Three middleware regressions verify bounded correlation and correct success/failure outcomes. Final live script queried its actual correlated **401 failure**, rejected nonadmin reads with **403**, and replaced an oversized correlation header with a UUID. Audit remains a local file, not distributed append-only retention. |
| CB-MVP-14 | **PASS for local reference acceptance.** Stable SHALL requirements, Given/When/Then cases, this matrix, exact implementation SHA, sanitized receipt/deployment manifest, skip accounting and remaining production gates are retained. Hosted CI is a separate proof level and was not assumed green from these local results. Public status must retain this qualification. |

## Release hardening follow-up

A fresh isolated SDK checkout exposed an undeclared test-runner dependency masked by the full repository install. The SDK now declares Vite 8.4.6 explicitly and uses supported tsup 9 / ESLint 10 / TypeScript ESLint 8 parents. This resolves esbuild 0.28.2 and minimatch 11.0.28 without transitive overrides, removing the four development advisories surfaced by the new lockfile. Truly isolated clean installs, lint, CJS/ESM/declaration builds and consumers, and seven normal tests passed with the live case explicitly gated. SDK registry audit reported zero vulnerabilities; this is not a project-wide external audit. Package workflows use committed lockfiles and install the gateway schema-test prerequisite.

The API runtime dependency `semver` was updated from 7.8.5 to patched 7.8.6 for the remaining moderate range-parser ReDoS advisory (Dependabot alert 445). The compatible three-field lockfile update passed a clean install, TypeScript build and 97 API tests (16 skips accounted for above). These release/build follow-ups are distinguished from the original behavior-implementation SHA; hosted validation is attached to PR #89 for the final revision.

## Commands and artifact ledger

Use the documented toolchain on PATH. From the indicated directory, the final commands returned exit 0:

```bash
# contracts/
forge build --sizes
forge test -vvv
FOUNDRY_PROFILE=ci forge test --match-contract DigitalTokenInvariantTest -vvv

# api/
npm ci --no-audit --no-fund
npm run build
npm test -- --run
CENTRALBANK_INTEGRATION_RPC_URL=http://127.0.0.1:8545 \
  node --env-file=.env.lab node_modules/vitest/vitest.mjs run test/chain-integration.test.ts

# dashboard/
npm ci --no-audit --no-fund
npm run build
npm run lint
npm test

# sdk/
npm ci --no-audit --no-fund
npm run build
npm test -- --run
CENTRALBANK_SDK_INTEGRATION=1 \
  node --env-file=../api/.env.lab node_modules/vitest/vitest.mjs run src/lab.test.ts

# tools/reconciliation-ref/
npm ci --no-audit --no-fund
env -u CENTRALBANK_ENV npm test

# root, against the disposable v1 gateway
./scripts/lab-mvp-demo-checklist.sh
node scripts/mvp-security-acceptance.mjs
python3 scripts/validate-agent-guidance.py
python3 scripts/validate-agent-guidance.py --self-test
node website/build.mjs
node --check website/site.js
```

The core checklist uses `ENV_FILE=api/.env.lab` when the default `.env` has not been prepared. The SDK and security suites run serially after it. Respect the mutation limiter's window between suites. Direct ABI fixture transactions from the operator require restarting the API before further operator-signed SDK/API actions; the gateway must reload the pending nonce. No signature, mTLS, role or rate control was disabled to obtain a pass.

Local final logs: `/tmp/centralbank-contract-build-final.log`, `/tmp/centralbank-contract-tests-final.log`, `/tmp/centralbank-invariants-ci-final.log`, `/tmp/centralbank-chain-integration-final.log`, `/tmp/centralbank-checklist-final.log`, `/tmp/centralbank-api-final.log`, `/tmp/centralbank-dashboard-final.log`, `/tmp/centralbank-sdk-final.log`, `/tmp/centralbank-sdk-live-final.log`, `/tmp/centralbank-security-acceptance-final.log`, and `/tmp/recon-concurrent-after.out`. They are temporary and not external assurance. The machine-readable committed manifest retains the non-secret final results and sample transaction/correlation. Generated `.env.lab`, signing keys and tokens are excluded from Git and published artifacts.

## Skip accounting and exclusions

The ordinary API run's **16 skips** are six opt-in deployed ABI tests plus ten legacy emergency/availability simulation cases. The six ABI cases ran separately and passed. Mandatory custody, freeze/pause recovery, authorization, revocation and audit scenarios are covered by the active contract/API regressions, enhanced checklist and live security script listed above. The ten historical simulation cases remain deferred and were not counted as passes or substituted for new acceptance evidence. They are not the release gate; the explicit CB-MVP cases are.

The ordinary SDK run's one skipped live case ran separately with opt-in enabled, along with two isolation checks. Production KMS/HSM signing, restart/multi-replica replay safety, durable distributed audit/reconciliation, hardened sovereign deployment, native Windows runtime, live institutional ingress/PKI, V2 registry/conditional payments and non-balance migration remain unverified or out of scope. Generic rejected signed chain transactions currently surface as HTTP 500; acceptance verifies rejection and unchanged state, not a richer public revert taxonomy.

## Cleanup and publication

The local preview and gateway were stopped through their owned execution sessions. The protocol reviewer stopped its owned Anvil session and confirmed PID 3077293 no longer exists. No unrelated chain or gateway process was targeted. Hosted CI/publication remains separate from this source acceptance. Publishing the informational GitHub Pages site does not deploy a payment network or API.
