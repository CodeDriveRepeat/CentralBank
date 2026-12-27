# CentralBank reference MVP plan

Status: **accepted for the isolated v1 reference MVP**; see [dated evidence](mvp-evidence-2026-12-27.md). The authoritative scope is [CB-MVP-01–14](mvp-requirements.md), with pass/fail cases and evidence in [mvp-acceptance.md](mvp-acceptance.md). Existing source or CI wiring is implementation progress, not completed acceptance.

| Workstream | Requirements | Required closure |
| --- | --- | --- |
| Reproducible components | 01, 11 | Supported dependencies, clean builds and typed SDK requests aligned to mounted API |
| Isolated institutional lab | 02–08 | Real v1 deploy and all wallet, issuance/redemption, signed-transfer, waterfall, conditional-payment and freeze/pause state assertions |
| Gateway correctness | 09, 13 | Active authorizers, caller/request-bound replay protection, real authorized audit evidence and negative-path regressions |
| Truthful operator experience | 10 | Real supported actions and unknown/error handling; clearly unavailable unsupported controls, no invented success or operational state |
| Profile and reconciliation | 12 | Coherence rejection and deterministic valid/invalid batch tests |
| Acceptance and claims | 14 | Exact candidate evidence, mandatory suites executed, explicit remaining production gates |

Owners are defined in the requirements matrix. Experts implement their assigned components, preserve the existing core flows and close review findings with regression evidence. The technical writer maintains traceability; the release reviewer checks completeness. Follow [the demo procedure](mvp-demo-checklist.md) and record proof rather than marking whole phases Done from source inspection.

Protocol v2 remains a parallel deployable track. Its API cutover does not complete the v1 institutional acceptance or remove production gates. KMS/HSM, durable distributed state/append-only audit, hardened production deployment, independent assessment, V2 registry/conditional payments and non-balance migration remain post-MVP work.

CentralBank/CBDT are independent research infrastructure, not sovereign money or an ECB/Eurosystem-endorsed system.
