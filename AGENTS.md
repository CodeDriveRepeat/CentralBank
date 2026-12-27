# CentralBank — agent instructions

CentralBank is the reference platform for the **CentralBank Digital Token Protocol**. The generic asset is **CBDT**, not a currency or a claim of central-bank issuance. This file is the shared repository authority for agents, skills and editor adapters. Read [README.md](README.md), [canonical naming](docs/canonical-naming.md) and [contract architecture](docs/smart-contracts-architecture.md) for the affected work.

## Project boundaries

- Keep the generic ledger currency-agnostic. Denomination, jurisdiction and scheme rules belong in [profiles](profiles/README.md), policy modules or scoped adapters. Do not reintroduce legacy token names as product names.
- Preserve payer-signed custody. Shared API signers relay economic operations; they do not become the payer. Controllers mutate balances only through scoped ledger capabilities.
- Fail closed at trust boundaries. Preserve authentication, authorization, validation, error handling and audit evidence. Do not return invented transactions, operational status or successful results for unimplemented operations.
- Keep the closed settlement plane independent of third-party services, public DNS and external reference-data APIs. The informational project website is outside that plane. Reference data must be mirrored internally before operational use.
- Settlement transitions must be deterministic and replayable. Logs use structured JSON; do not log secrets, personal data or raw sensitive payloads.
- Sanctions freeze transfers while preserving balances. Confiscation requires legal authority, escrow and the configured governance threshold.
- Terminal integrations are acquirer-mediated. Do not bypass processors, handle PAN/PIN/cardholder data, store value or execute settlement on terminals, or assume permanent connectivity. Validate offline limits and produce relevant payment/compliance evidence for integration changes.
- CentralBank is an isolated reference MVP with acceptance tracked in `docs/mvp-evidence-2026-12-27.md`. Never claim ECB/Eurosystem/national-central-bank issuance, endorsement or operation, production readiness, or regulatory compliance from a build or source review.

## Current integration paths

Verify these against source before changing them; do not duplicate this table in adapters or skills.

| Area | Repository wiring |
| --- | --- |
| Default v1 path | `DigitalToken`, `Permissioning`, `WalletRegistry`, `ConditionalPayments`; `DeployCentralBank.s.sol` / `DeployLabEnvironment` |
| Modular v2 | `TokenLedgerV2`, policies and controllers under `contracts/src/v2`; `DeployCentralBankV2.s.sol` / `DeployLabEnvironmentV2` |
| V2 gateway cutover | `PROTOCOL_STACK=v2` plus configured V2 addresses; mint/burn, freeze, escrow, waterfall and pause |
| V2 governance | `GovernedPermissioning` deployed when `SECOND_ADMIN_ADDRESS` is set; keyed V2 deployment requires `GOVERNANCE_ADDRESS` equal to deployer |
| V2 exclusions | ConditionalPayments and WalletRegistry registration remain v1-only and must be rejected on v2 |
| Migration | Balance Merkle claims; non-balance migration remains incomplete |
| Profiles | `eurosystem-reference` artifact and API coherence checks; deeper runtime/deploy loading remains open |
| CSP demo | `api/src/csp` is unmounted by `api/src/index.ts`; simulated actions are not gateway/ledger execution evidence |
| Operator dashboard | `dashboard/`; verify actual route/API wiring and distinguish simulated displays from authoritative state |
| Project website | Dependency-free informational source in `website/`; no settlement connection |

Prefer v2 extensions over growing the v1 monolith, except for scoped v1 compatibility work. Preserve existing interfaces and attribution.

## Work and validation

Confirm checkout, origin, branch and dirty state before editing. Trace callers, routes, ABIs, tests, configuration and docs for a change. Use existing helpers and the smallest complete diff. Do not install global agent configuration or import unrelated project rules for a repository task.

Run commands from the indicated directories. API engines declare Node >=20; verify each package's current engine constraints and CI configuration. Record the Node version actually used, and use locked installs where lockfiles exist.

| Scope | Checks |
| --- | --- |
| Agent guidance | `python3 scripts/validate-agent-guidance.py`; validate changed skill frontmatter with the available skill-creator validator |
| Contracts | From `contracts/`: `forge build` and `forge test -vvv`; inspect `foundry.toml` for invariant/fuzz profiles; initialize the declared forge-std submodule if missing |
| API | From `api/`: `npm ci`, `npm run build`, `npm test -- --run` |
| Dashboard | From `dashboard/`: `npm ci`, `npm test`, `npm run build` |
| SDK | From `sdk/`: install with its package metadata, then `npm test -- --run` and `npm run build`; do not imply a lockfile exists |
| Reconciliation | From `tools/reconciliation-ref/`: `npm ci`, `npm test` |
| Website | From root: `node website/build.mjs`, `node --check website/site.js`; check responsive layout and accessible interactions when browser preview is available |
| Lab integration | `scripts/lab-mvp-smoke.sh` or `scripts/lab-mvp-smoke-v2.sh`, then the applicable demo checklist; distinguish deploy evidence from executed flows |

Count skipped tests separately. Do not suppress configuration failures or call a skipped chain suite verified. A local pass does not establish hosted CI, package, live-chain or production evidence. State missing tools and unexecuted checks.

## Expert roles and skills

Use the role matching the task, and load its linked skill. Roles are review briefs; `.agents/skills/*/SKILL.md` are repository skill entrypoints. They do not grant permissions or manufacture independent human expertise.

| Role | Skill | Scope |
| --- | --- | --- |
| [Protocol reviewer](.agents/roles/protocol-reviewer.md) | [centralbank-protocol-review](.agents/skills/centralbank-protocol-review/SKILL.md) | Ledger/controllers, custody, conservation, migration and stack parity |
| [Gateway security reviewer](.agents/roles/gateway-security-reviewer.md) | [centralbank-gateway-review](.agents/skills/centralbank-gateway-review/SKILL.md) | Mounted routes, institutional identity, authorization, replay state and audit |
| [Release quality reviewer](.agents/roles/release-quality-reviewer.md) | [centralbank-release-review](.agents/skills/centralbank-release-review/SKILL.md) | Dashboard/SDK/API contracts, build/CI/deploy, site accuracy and readiness evidence |

| [Technical writer](.agents/roles/technical-writer.md) | [centralbank-mvp-requirements](.agents/skills/centralbank-mvp-requirements/SKILL.md) | Testable reference-MVP requirements, acceptance and evidence traceability |

For a requested multi-role review, assign independent bounded scopes and use the [shared review contract](.agents/review.md). Otherwise do the relevant focused review without automatically starting a team. Review output belongs in `docs/reviews/`; remediation requires an authorized implementation task.

## Production gates

Keep the [README readiness gates](README.md#production-readiness-status) and [MVP plan](docs/mvp-plan.md) explicit. They include KMS/HSM-backed signing; durable distributed idempotency, nonce, API-key and rate-limit state; append-only audit; deny-by-default route classification; hardened manifests; V2 registry/conditional payments; profile loading; non-balance migration; system-wide validation, gas/DoS analysis, rehearsals and independent assessment. A review can identify evidence gaps; it cannot certify legal or regulatory compliance.

Architecture decisions: [ADR-001](docs/architecture/adr-001-protocol-v2-contract-architecture.md), [ADR-004](docs/architecture/adr-004-centralbank-cbdt-naming.md). Profile mapping: [ECB-ALIGNMENT.md](ECB-ALIGNMENT.md).
