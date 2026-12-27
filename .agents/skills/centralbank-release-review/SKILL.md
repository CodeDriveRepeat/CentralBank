---
name: centralbank-release-review
description: Review CentralBank dashboard and SDK integration, CI and deployment reproducibility, website accuracy and production-readiness evidence.
---

Follow [AGENTS.md](../../../AGENTS.md), the [release role](../../roles/release-quality-reviewer.md) and [review contract](../../review.md).

Start at `dashboard/src/App.tsx`, its actual layout/auth hooks and API clients, then trace visible actions to mounted gateway routes and response shapes. Check role visibility, destructive confirmation, real completion/error states, accessibility and whether displayed balances/security/audit data are simulated. Do not call a console log or toast an executed operation.

Compare `sdk/src/client.ts`, exported types, API routes and signed-payer requirements. Inspect package engines/lockfiles and `.github/workflows/` before choosing build/test commands. Check deployment manifests against `api/src/config/index.ts` fail-closed prerequisites, public/closed-plane isolation and documented runtime requirements. Do not deploy infrastructure during a review.

Run applicable dashboard/SDK/reconciliation checks and build `website/` when tooling permits; distinguish missing dependencies or tools from application failures. Verify site/readme claims against implemented paths and the open gates, including profile/migration limits and single-implementation deployment wiring. Report exact commands and separate local, browser, hosted CI and live-chain evidence. Compliance mappings are evidence indexes, not certification.
