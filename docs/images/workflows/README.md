# Illustrated role workflows

These are unedited browser captures of the working CentralBank dashboard, authenticated gateway and a freshly deployed disposable modular ledger. They illustrate the [user guide](../../user-guide.md); they are not mockups or production/compliance evidence.

Captured **2026-12-27**, from runtime commit **`7ad92339e3257ca3746fd54da9514b18d0d6f7a3`**, on Linux x86_64 with Node 22.24.0, local Anvil chain 31337 and Chromium through the existing Playwright installation. The gateway used explicitly enabled reference identities and a fresh isolated audit log. All economic operations used valueless test units. Existing VM/data fixtures were not used.

A subsequent API-only correction, **`9e8acdab2bbf7e052962a1a85967f61549f135db`**, places fraud analysis behind authentication and its explicit permission. The audit screenshot was refreshed after this follow-up to show the completed filtered event response. Its live HTTP checks passed for anonymous/auditor/unrelated-role denials and authorized alert creation/override. The UI, contracts and other role workflow paths are byte-for-byte unchanged from the screenshot revision.

The [machine-readable evidence](../../evidence/role-workflows-2026-12-27.json) records confirmed receipts, assertions, capture time, dimensions and SHA256 for every PNG. The five browser sessions authenticated through the actual sign-in form and gateway; no HTTP responses, balances or successful operations were fabricated. The capture respected existing gateway rate limits, including waiting for the normal rate window before further reads.

| Screenshot | Role and observed workflow |
| --- | --- |
| [sign-in.png](sign-in.png) | Empty credential field before sign-in |
| [overview.png](overview.png) | Administrator workspace, permitted tools and observed supply/control state |
| [monetary-operations.png](monetary-operations.png) | Administrator mint receipt, burn and emergency forms |
| [confirmation.png](confirmation.png) | Explicit review and justification before mint submission |
| [sanctions.png](sanctions.png) | Confirmed freeze; transfer rejection checked before unfreeze |
| [escrow.png](escrow.png) | Created immutable case and actual case lookup, then fixed-beneficiary release |
| [recovery-proposed.png](recovery-proposed.png) | Proposal acknowledged while ledger still paused; distinct-authority confirmation subsequently resumed it |
| [security.png](security.png) | Actual registry and revocation of a disposable documentation key |
| [ncb-dashboard.png](ncb-dashboard.png) | NCB issuance workspace and observed status |
| [ncb-operations.png](ncb-operations.png) | Confirmed NCB mint/burn, without emergency controls |
| [bank-dashboard.png](bank-dashboard.png) | Bank workspace without global administrative status |
| [bank-operations.png](bank-operations.png) | Payer-signed transfer, conditional creation using the signed UUID, prior allowance and actual payment read |
| [psp-dashboard.png](psp-dashboard.png) | PSP onboarding workspace |
| [wallet-onboarding.png](wallet-onboarding.png) | Confirmed PSP registration and actual wallet/balance lookup |
| [auditor-dashboard.png](auditor-dashboard.png) | Read-only audit workspace and permitted observed status |
| [audit.png](audit.png) | Actual audit reads and action filter using the auditor credential |

The final asserted ledger state was supply **1,000**, payer **750**, payee **200**, conditional custody **50** minor units. The conditional payment intentionally remains pending; its subsequent condition/release/dispute workflow uses the institutional client. Legal case custody was released. Administrator pause, proposal-still-paused and successful distinct-authority recovery were observed. The auditor's attempted mint returned **403** with supply unchanged. Forbidden direct auditor/PSP URLs returned to their own allowed workspace. All five role home pages fit a 390px viewport, and logout removed the tab credential.

Screenshots use a 1440px desktop viewport and full-page capture. Public wallet addresses, hashes, receipts and demo registry key IDs identify disposable fixtures. No JWT, private key, seed phrase, shared secret, real personal record or production credential is included. Payer-signed transaction inputs were cleared before capture after confirmed submission; the sign-in image has an empty input.

The screenshots are English so that click targets match the guides. The [French](../../translations/fr/user-guide.md), [German](../../translations/de/user-guide.md) and [Bulgarian](../../translations/bg/user-guide.md) guides reuse them with translated descriptions and alt text. The application currently translates navigation and selected labels in English/French/German; Bulgarian documentation does not imply Bulgarian UI support. Translations have not had independent native-language human review.

To refresh: use a fresh isolated lab from the [checklist](../../mvp-demo-checklist.md), verify each role's credential, execute the documented workflow, retain actual receipt/state checks, clear sensitive form inputs, capture the corresponding page, and update the evidence manifest together with all language guides. Never use production identities, funds or retained research-chain data for documentation captures. See [role acceptance](../../dashboard-rbac-acceptance.md) for required pass/fail outcomes.
