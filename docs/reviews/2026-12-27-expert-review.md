# CentralBank expert-role review — 2026-12-27

Follow-up: this document preserves the original review findings. Their implementation and regression closure are recorded in [the reference-MVP acceptance](../mvp-evidence-2026-12-27.md); the historical “open” labels below describe the reviewed baseline, not the accepted implementation.

## Scope and result

Reviewed source commit `5424f57007bc66f0d7203a6295da4c449eb81080` on `codex/feature-gaps-project-site`, origin `https://github.com/CodeDriveRepeat/CentralBank.git`, with agent-guidance changes in the working tree. Three independent AI reviewers explicitly loaded the repository's [protocol](../../.agents/roles/protocol-reviewer.md), [gateway security](../../.agents/roles/gateway-security-reviewer.md), and [release quality](../../.agents/roles/release-quality-reviewer.md) roles and linked skills. The coordinating agent checked implementation references and consolidated results. This is an engineering review, not an external audit, production exploitation assessment or compliance certification.

Eight findings remain **open**: three high and five medium. A deployment-order observation needs validation. No application, contract or deployment remediation was performed in this guidance/review change. Owners below identify responsible disciplines, not named assignees or accepted assignments.

| ID | Severity | Finding | Functional owner | Evidence status |
| --- | --- | --- | --- | --- |
| GW-01 | High | Cache replay can bypass downstream authentication | Gateway security | Middleware fixture confirmed; route reachability source-confirmed |
| GW-02 | High | Governance revocation does not consistently disable credentials | Gateway security | Demo API-key fixture confirmed; JWT/mounted-operation consequence source-confirmed |
| RQ-01 | High | Operator UI reports success without executing operations | Release/UI | Source-confirmed, runtime untested |
| GW-03 | Medium | Duplicate registration overwrites key lifecycle history | Gateway security | Isolated fixture confirmed |
| PRO-01 | Medium | Zero holding limit conflicts with waterfall capacity | Protocol | Source-confirmed, runtime untested |
| PRO-02 | Medium | Default keyed V2 deploy lacks distinct recovery authority | Protocol/deployment | Source-confirmed, runtime untested |
| RQ-02 | Medium | SDK request types omit required gateway fields | SDK/API integration | Schema rejection confirmed; full SDK round trip untested |
| RQ-03 | Medium | Dashboard dependencies fail locked installation | Release/build | Installation failure confirmed |

## Findings and closure requirements

### GW-01 — cache replay bypasses later authentication

Evidence: [API middleware ordering](../../api/src/index.ts), lines 211–222; [idempotency](../../api/src/middleware/common.ts), lines 117–134; [signature middleware](../../api/src/middleware/requestSignature.ts), lines 54–56; [mTLS classification](../../api/src/middleware/mtls.ts), lines 95–113.

Global idempotency runs before router authentication. Routes outside privileged mTLS classification, including ordinary transfer and merchant-payment paths, can reach the cache without `req.auth` and share its `anon` namespace. After a successful request populates an entry, another request with the same path/key can receive its response without reaching authentication, permissions or body validation. A Bearer-prefixed header skips HMAC before router JWT validation. This is separate from the durable-state production gate. Entries also lack body binding and response status: a fixture replayed an original 201 as 200. No mounted HTTP exploit or live production exploitation was exercised.

Correction: authenticate and authorize before cache access; bind entries to authenticated institution, method, canonical route and request digest; reject mismatched reuse and preserve status. Verify mounted-route requests from institution A versus B, missing/invalid credentials, changed payloads and concurrent pending operations. **Owner: gateway security. Status: open.**

### GW-02 — credential revocation is inconsistently enforced

Evidence: [authentication](../../api/src/middleware/auth.ts), lines 151–160, 163–195 and 206–229; [revocation](../../api/src/services/governance.ts), lines 141–152; [unfreeze route](../../api/src/routes/transfers.ts), lines 88–95.

`revokeKey` changes governance metadata, while API-key authentication checks separate `apiKeys.isActive` state. JWT authentication accepts claims without checking the referenced key lifecycle. Only routes invoking `validateKeyRole` consult revocation/expiry. An isolated fixture confirmed that a governance-revoked demo key still authenticates. Source indicates that privileged routes such as unfreeze need not honor this revocation; institutional mTLS does not replace application-credential lifecycle checks. Live ingress and production credential provisioning were not exercised.

Correction: enforce active/unexpired credential lifecycle centrally for applicable credentials and define policy for JWTs lacking `keyId`. Verify revoked/expired credentials across protected reads and mutations, including routes without key-role middleware. **Owner: gateway security. Status: open.**

### RQ-01 — operator actions claim success without an API operation

Evidence: [mounted routes](../../dashboard/src/App.tsx), lines 18–22; handlers in [MonetaryOps](../../dashboard/src/pages/MonetaryOps.tsx), lines 14–18, [Sanctions](../../dashboard/src/pages/Sanctions.tsx), lines 16–20, [Escrow](../../dashboard/src/pages/Escrow.tsx), lines 15–18, and [Security](../../dashboard/src/pages/Security.tsx), lines 15–18. Displays include [Dashboard](../../dashboard/src/pages/Dashboard.tsx), lines 17–23, and HSM `ONLINE` in Security, lines 33–34.

Confirmation of mint suspension, freeze, escrow or key actions produces success without an API request. Hard-coded balances/security data appear authoritative. README pre-MVP status qualifies impact but does not label in-app results as simulation. An operator could believe a protective or monetary action occurred. Dashboard runtime testing was blocked by RQ-03.

Correction: connect supported operations to authenticated mounted endpoints and show completion only on the required response. Disable or label unsupported simulation actions/displays. Verify request payloads, API rejection propagation, no success on error, and unknown/offline state through UI integration tests. **Owner: release/UI. Status: open; runtime untested.**

### GW-03 — duplicate registration overwrites key history

Evidence: [registerKey](../../api/src/services/governance.ts), lines 75–92; [mounted caller](../../api/src/routes/governance.ts), lines 35–48.

Registration checks the submitted role hierarchy but does not reject an existing ID before `Map.set`. Authorized registration can replace a revoked record with ACTIVE metadata, erasing revocation fields, without checking ownership/role of the overwritten record. An isolated fixture confirmed duplicate registration reactivation, independently of the persistence gap.

Correction: reject duplicate IDs; use explicit rotation/reactivation semantics where supported and retain history. Verify duplicates against active, revoked, rotated and higher-authority IDs fail without modifying original metadata. **Owner: gateway security. Status: open.**

### PRO-01 — unset holding limit conflicts with waterfall capacity

Evidence: [HoldingLimitPolicyV2](../../contracts/src/v2/HoldingLimitPolicyV2.sol), lines 64–77; [WaterfallControllerV2](../../contracts/src/v2/WaterfallControllerV2.sol), lines 92–97 and 113–115; [API prevalidation](../../api/src/services/blockchain.ts), lines 940–941.

For a non-exempt wallet with the default zero limit, transfer validation and API prevalidation treat zero as unlimited while `availableCapacity` returns zero. With a linked settlement account, incoming waterfall routes the entire amount to settlement; reverse-waterfall rejects `NoAvailableCapacity`, although direct transfers remain allowed. Existing HoldingWaterfallV2 setup always configures a finite limit.

Correction: define consistent zero-limit semantics; current transfer semantics imply unrestricted capacity. Verify default-limit direct transfer, incoming waterfall, reverse-waterfall and overflow sweep, retaining finite-limit and exempt-account coverage. **Owner: protocol. Status: open; Foundry validation unexecuted.**

### PRO-02 — keyed deploy defaults both recovery authorities to one address

Evidence: [keyed V2 deployment](../../contracts/script/DeployCentralBankV2.s.sol), lines 92–94; [EmergencyPolicyV2](../../contracts/src/v2/EmergencyPolicyV2.sol), lines 43–45 and 74–77.

Without a distinct emergency/central-bank address, the keyed deploy defaults emergency authority to governance. Recovery permits only these authorities and rejects self-confirmation, so the single authorized address can propose unpause but cannot confirm. Governance must first change authority. This is recoverable, not permanent fund loss. Lab deployment already enforces a distinct peer.

Correction: require a distinct recovery peer when emergency policy is enabled. Verify duplicate-authority rejection, distinct-authority pause/propose/confirm, and disabled-policy deployment without unnecessary peer requirements. **Owner: protocol/deployment. Status: open; rehearsal unexecuted.**

### RQ-02 — SDK requests do not match gateway schemas

Evidence: [SDK types](../../sdk/src/types.ts), lines 29–50; [payment methods](../../sdk/src/client.ts), lines 215–249; [gateway schemas](../../api/src/schemas/index.ts), lines 18–26 and 59–68.

SDK transfer lacks `signedTransaction`, mint lacks `justification`, and conditional-payment creation lacks `payer` and `signedTransaction`. Additional payment methods omit required payer/signature/cancellation fields. Direct API-schema checks rejected representative SDK-shaped payloads for missing fields; no full SDK/network flow ran.

Correction: align exported types, methods and examples with custody-preserving gateway schemas. Verify outgoing SDK requests against mounted handlers while retaining rejection of unsigned economic operations. **Owner: SDK/API integration. Status: open.**

### RQ-03 — dashboard locked install fails dependency resolution

Evidence: [dashboard package](../../dashboard/package.json), lines 46–47; [dashboard CI](../../.github/workflows/dashboard-safety-ci.yml), lines 31–49.

On Node 22.24.0, `npm ci --no-audit --no-fund` fails `ERESOLVE`: ESLint `^10.16.0` conflicts with resolved `eslint-plugin-react-hooks` 4.6.2's peer range ending at ESLint 8. CI uses ordinary `npm install` before tests/build, so normal dependency resolution is blocked. No forced peer flags were used; dashboard tests/build/browser checks did not run.

Correction: choose compatible lint packages, regenerate the lockfile, use locked CI installation, and verify clean install, safety tests, lint and build without forcing peer resolution. **Owner: release/build. Status: open.**

## Additional deployment observation

**RQ-04 — needs validation; owner: release/deployment.** [deploy.yml](../../.github/workflows/deploy.yml), lines 84–97, checks for non-main production deployment after deployment and credential/secret injection. Move branch/environment validation before credentials and mutation. This is source-confirmed ordering, not an exercised production bypass: only the lab Terraform environment currently exists, and [deploy.sh](../../deploy/deploy.sh), line 193, fails on the absent production environment before Terraform apply at line 205. Confirm intended environment layout and add a workflow regression before introducing production configuration. **Status: open observation; excluded from the eight findings.**

## Verification evidence

- Gateway: API build passed on Node 22.24.0. Targeted `mtls.test.ts`, `payer-custody.test.ts`, `config-fail-closed.test.ts`: **25 passed, no skips**. An isolated fixture process used existing `api/dist` middleware/services with `NODE_ENV=test ALLOW_DEMO_IDENTITIES=true` from `/tmp`. Assertions confirmed replay short-circuit/status loss, duplicate key reactivation and acceptance of a governance-revoked demo key. Its synthetic middleware path did not send a mounted HTTP request; route reachability was inspected separately in source. No real identities, funds or production system were used.
- Release: from `dashboard/`, `PATH=/home/tom/.nvm/versions/node/v22.24.0/bin:$PATH npm ci --no-audit --no-fund` failed as above. `node website/build.mjs` and `node --check website/site.js` passed. The fixture `/tmp/centralbank-sdk-schema-review.ts` ran from root with `/home/tom/.nvm/versions/node/v22.24.0/bin/node --import ./api/node_modules/tsx/dist/loader.mjs /tmp/centralbank-sdk-schema-review.ts`; exit 0 confirmed expected schema rejection. This constructs payloads directly; it does not invoke SDK methods or HTTP routes. The fixture is temporary and is not a maintained regression test.
- Protocol: inspected ledger/controllers/policies/migration, keyed/lab deployments, relevant tests and API parity. `forge --version` failed (`command not found`); forge-std is uninitialized according to `git submodule status`. No executable contract, fuzz/invariant or deployment checks ran.
- Coordinator: guidance links/entrypoints and validator failure-case self-checks passed; all three skills passed skill-creator frontmatter validation. All three independent reviewers explicitly used their role and skill successfully. Automatic skill discovery in a fresh editor session is untested.
- Prior feature-change evidence at the reviewed source commit: 83 API tests passed and 16 skipped. This review did not repeat that full run; targeted evidence above is separate. Hosted CI, application packages, live ingress/PKI, live chain and independent assessment were not validated.

Known production gates remain open: KMS/HSM signing, durable distributed request state and append-only audit, V2 registry/payments, profile loading, non-balance migration and full-system assurance. These were not counted again as newly discovered defects.

## Remediation order and closure

1. Gateway security: GW-01 and GW-02 before relying on replay responses or revocation.
2. Release/UI: remove false success (RQ-01) and repair clean dashboard installation (RQ-03) to restore regression evidence.
3. Gateway/protocol/SDK: reject duplicate keys (GW-03), repair holding/recovery edge cases (PRO-01/02), align SDK requests (RQ-02).
4. Release/deployment: move RQ-04 validation before mutation and rehearse in an isolated authorized environment.

Record implementation commits and regression outcomes against each ID before closure. None is fixed by this review.


## Reference-MVP remediation closure

Implementation `c3a9deee4559deb5fe9c49b72b527a972118c313` addresses all eight findings within the isolated reference scope:

| Finding | Closure evidence |
| --- | --- |
| GW-01 | Mounted replay/authorization/concurrency/status regressions and live authenticated replay/conflict rejection |
| GW-02 | Central lifecycle validation plus revoked/expired JWT/API-key/authorizer tests and live revoked JWT rejection |
| GW-03 | Duplicate registration and inactive-authorizer regressions preserving lifecycle metadata |
| PRO-01 | Unset/finite-limit transfer/waterfall tests within the 150 passing contracts |
| PRO-02 | Keyed deploy rejects duplicate recovery authority; emergency-policy dual-control regressions pass |
| RQ-01 | 27 dashboard tests, real request/receipt/error states and browser pause/resume/logout checks |
| RQ-02 | SDK transport/schema tests and actual signed gateway/chain flow |
| RQ-03 | Clean locked dashboard install, lint and production build |

RQ-04's branch/confirmation rejection now runs in the prerequisite validation job before credentials and deployment. Local preflight tests reject production from a feature branch and missing confirmation, accept permitted inputs, and verify `deploy` depends on validation. No production deployment was exercised.

Closure applies to the reference implementation and its stated evidence. It does not close the separate production gates or replace independent assessment.
