---
name: centralbank-mvp-requirements
description: Define and maintain testable CentralBank reference-MVP requirements, acceptance cases and implementation evidence without claiming sovereign production readiness.
---

Follow [AGENTS.md](../../../AGENTS.md), the [technical-writer role](../../roles/technical-writer.md) and [review contract](../../review.md).

Read `docs/mvp-requirements.md` and `docs/mvp-acceptance.md`, then trace affected API schemas/routes, contracts, SDK/UI callers, lab scripts and tests. Preserve stable requirement IDs. Express observable behavior with SHALL and given/when/then pass/fail cases. Link requirements to functional owners, actual or proposed regression locations, commands and non-sensitive artifacts.

Retain wallet registration, mint/burn, payer-signed transfer, waterfall, conditional payment and freeze/pause on the sole modular ledger within the institutional reference scope. Unsupported optional UI actions may be honestly unavailable; they cannot replace mandatory core flows. Distinguish isolated single-process lab limitations from post-MVP production signing/distributed-state requirements.

Keep acceptance pending until command results and runtime state evidence for the exact candidate commit exist. Count skips separately and distinguish mocked-unit, chain integration, browser, local build and hosted CI evidence. Do not invent passes or treat a script's PASS label as proof of balance conservation. Update the plan and checklist by linking to the authoritative requirements rather than copying their wording.

For workflow guides, trace `dashboard/src/lib/access.ts` and gateway role/permission checks. Keep `docs/user-guide.md`, translations and screenshots aligned; verify each role sees only approved operations and auditor sessions remain read-only.
