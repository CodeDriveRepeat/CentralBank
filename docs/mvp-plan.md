# CentralBank modular reference MVP plan

Status: **accepted isolated modular-only reference MVP**. [CB-MVP-01–14 and CB-MOD-01–06](mvp-requirements.md) own scope; [acceptance cases](mvp-acceptance.md) own proof and [current evidence](modular-cutover-evidence-2026-12-27.md) owns the decision. Historical monolithic acceptance is not current acceptance.

| Workstream | Requirements | Required closure |
| --- | --- | --- |
| Sole implementation | MOD-01, MOD-03 | No old-stack selector/fallback/deploy wrapper; ten canonical addresses, fresh modular metadata/config |
| Complete protocol/gateway | MVP-02–09, MOD-02 | Registry, mint/burn, signed transfer, waterfall, conditional custody/lifecycle and policy rejection on one ledger |
| Case escrow and dual control | MOD-04–05 | Immutable beneficiary/case IDs and distinct-authority recovery, with negative state/balance assertions |
| UI/SDK and clean builds | MVP-01, MVP-10–11 | Real modular payloads, failure states, no fake recovery, reproducible component builds/tests |
| Profile, reconciliation and audit | MVP-12–13 | Coherence failure, deterministic batch outcomes and actual protected/correlated audit evidence |
| Fresh acceptance | MVP-14, MOD-06 | Exact current commit, fresh-chain/browser/SDK evidence, skip accounting, owned-resource cleanup |

The owners are in the requirements matrix. The technical writer maintains traceability; the release reviewer checks completeness. Do not remove a core flow or repurpose earlier receipts to obtain a green decision. The sole lab command is `scripts/lab-mvp-smoke.sh`, deploying `DeployLabEnvironmentV2`; old stack-specific wrappers are retired.

This research cutover recreates disposable labs; it requires no retained monetary data migration and has no compatibility obligation to the old monolith. Production signing, distributed durability, full profile-driven configuration, hardened deployment, independent assessment and separately qualified Windows runtime remain beyond local reference acceptance.
