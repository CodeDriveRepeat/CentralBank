# CentralBank role workflows

CentralBank is an isolated reference application for the CentralBank Digital Token Protocol. Use this guide with a fresh modular lab and disposable identities. CBDT has no inherent monetary value; CentralBank is not issued, endorsed or operated by the ECB, Eurosystem or any national central bank.

Languages: **English** · [Français](translations/fr/user-guide.md) · [Deutsch](translations/de/user-guide.md) · [Български](translations/bg/user-guide.md).

The screenshots show the English application against an isolated reference gateway. Documentation translations do not imply a fully translated interface: the language button cycles English, French and German navigation and selected labels; many operational fields remain English. Bulgarian is a documentation language. See [screenshot provenance](images/workflows/README.md).

## Choose your role

A job responsibility and a gateway role are different. Access also requires the credential's permissions, active governance key and applicable key level. An API permission alone does not override route role checks or on-chain authority.

| Responsibility / gateway role | Dashboard workspace | Granted workflows |
| --- | --- | --- |
| Reference administrator: `ECB_ADMIN` | **Administrator workspace** | Monetary Operations, Sanctions Management, Escrow Management, Security & Keys, Audit Log, Bank Operations and Wallet Onboarding, subject to each permission |
| Issuance operator: `NCB_OPERATOR` | **Issuance workspace** | Observed system status and Monetary Operations; mint/burn forms require the corresponding permission; emergency controls remain administrator-only |
| Bank integration: `BANK_OPERATOR` | **Bank workspace** | Bank Operations: wallet/balance lookup with `read`, payer-signed transfers with `transfer`, waterfall with `waterfall`, conditional creation with `conditional_payments` |
| PSP integration: `PSP_OPERATOR` | **PSP workspace** | Wallet Onboarding: wallet/balance lookup with `read`, registration with `register_wallet` |
| Audit reviewer: `AUDITOR` | **Audit workspace** | Observed system status with `read`, Audit Log with `audit_read`; all writes are denied |
| Compliance responsibility | Approved administrator workspace | Sanctions and legal case escrow require `ECB_ADMIN`; there is no separate `COMPLIANCE` entitlement |

Navigation, workspace cards and individual actions follow both roles and permissions. Read-only bank or PSP credentials see lookup tools without write forms. The gateway independently enforces authorization; hiding a form does not replace those checks. Bank and PSP sessions do not receive global system status.

`AUDITOR` is strictly read-only, even when the credential also includes an administrative role or wildcard permissions. Use a separately issued, approved operational credential for operational duties. Audit access does not grant key administration or financial operations.

The supplied demo identities use these roles only when the gateway explicitly enables disposable demo identities. Request an approved credential for your institution from its administrator. The dashboard does not create accounts, issue JWTs or sign payer transactions.

## Sign in and inspect the environment

1. Open the dashboard at the address supplied by the lab operator. For the local development setup, use `http://localhost:3001` after following the [lab checklist](mvp-demo-checklist.md).
2. Select **Bearer JWT**, or **Lab API key** only for an explicitly enabled disposable lab. Enter the existing credential and select **Sign in**. Never publish credentials or paste them into screenshots.
3. The gateway verifies identity before displaying controls. Check the institution and role shown in the sidebar. A rejected, expired or revoked credential is an error, not a partially authenticated session.
4. As an administrator, NCB operator or auditor with `read`, inspect **Total supply**, **Ledger controls**, **Latest block** and **Modular ledger**. Values are observations from the gateway. Unavailable status does not mean healthy status.
5. Select **Logout** when finished. Credentials remain in this tab's session storage until logout; do not leave an authenticated shared browser unattended. Institutional mTLS and request-signing requirements still apply at the configured gateway/ingress.

![Sign-in form with credential type selector and empty credential field](images/workflows/sign-in.png)

English sign-in screen; no credential is shown.

![Administrative overview showing observed supply and ledger controls](images/workflows/overview.png)

English overview from the isolated reference lab. Reserve, HSM and rotation metrics are unavailable.

![NCB issuance workspace with permitted monetary workflow](images/workflows/ncb-dashboard.png)

The NCB workspace exposes issuance duties without emergency controls.

![Bank workspace with its permitted operations card](images/workflows/bank-dashboard.png)

Bank sessions inspect permitted wallet data in Bank Operations rather than global administrative status.

![PSP workspace with wallet onboarding](images/workflows/psp-dashboard.png)

PSP access is scoped to its approved onboarding and read permissions.

![Read-only audit workspace with status and Audit Log navigation](images/workflows/auditor-dashboard.png)

Auditor sessions have no operational write controls, including mixed-role credentials.

## Administrator: issue or redeem tokens

Amounts are integer **minor units of the configured profile**. For `eurosystem-reference`, `100` means EUR 1.00; it does not mean 100 whole currency units. Check the profile rather than assuming every deployment uses EUR. Burning is a supply-reducing operation and has no automatic undo.

1. Open **Monetary Operations**. Check the target wallet registration, balance, holding capacity and current ledger controls before acting.
2. For **Mint CBDT**, enter **Recipient address** and **Amount in minor units**. For **Burn CBDT**, enter **Source address** and the minor-unit amount.
3. Select the operation button. Review the intended address and amount, enter a non-sensitive justification and select **Confirm**. Use **Cancel** or Escape before submission to abandon it. Do not close or resubmit while **Submitting…** is displayed.
4. Wait for gateway acknowledgement. Retain the transaction hash and confirmed block; expand **Receipt diagnostics** only when necessary. The dialog asks for justification, but the gateway records it only where that endpoint supports a reason, justification or legal basis.
5. Reopen the overview and read the affected wallet through the institutional client. Successful minting increases supply and balances by the requested amount; burning decreases both. A rejected request must not be treated as a successful issuance.

![Mint, burn and emergency-control panels](images/workflows/monetary-operations.png)

English monetary operations page; all actions use the same modular ledger.

![Explicit confirmation dialog requiring justification](images/workflows/confirmation.png)

Review the target and amount before confirming. A dialog is not a completed transaction.

NCB operators follow the same mint/burn steps in **Monetary Operations** when their credential grants `mint` and/or `burn`. Their page does not display emergency pause or recovery controls. A mint-only credential does not display a burn form.

![NCB mint and burn forms without emergency controls](images/workflows/ncb-operations.png)

The issuance workspace uses the same confirmed ledger operations with narrower access.

## Compliance responsibility: freeze or unfreeze

1. With approved `ECB_ADMIN` access, open **Sanctions Management**.
2. Under **Freeze account**, enter the exact **Account address**, select the action, supply the authorized reason and confirm.
3. Retain the acknowledgement/receipt and verify a transfer from the affected wallet is rejected through the institutional client. A freeze preserves balances; it does not confiscate funds.
4. To remove an authorized restriction, use **Unfreeze account**, review and confirm the target. Verify subsequent eligibility against the ledger and any other remaining controls.

![Freeze and unfreeze controls on the Sanctions page](images/workflows/sanctions.png)

The page does not provide an authoritative sanctions-status search. An entered address alone is not evidence that it is frozen or clear.

## Compliance responsibility: manage an escrow case

Legal case escrow is separate from a bank client's conditional payment. Placement fixes the source, beneficiary and amount. Release sends the case amount to that fixed beneficiary; burn reduces supply. Choose the authorized outcome before submitting.

1. Open **Escrow Management** with approved `ECB_ADMIN` access. Under **Place escrow**, enter **Account address**, **Beneficiary address**, **Amount in minor units** and **Expiry** as Unix seconds (`0` for no expiry).
2. Select **Place escrow**, supply the authorized legal basis in the confirmation dialog and confirm. Save the returned **Escrow ID**. It is required for the remaining case operations; the source address is not a substitute.
3. Enter that ID in **Case ID to inspect**, then select **Read escrow case**. Verify source, beneficiary, amount and active state. **Read escrow** instead displays the aggregate for an account.
4. For release, enter the original account, the original fixed beneficiary and the saved case ID under **Release escrow**. Review and confirm. A different beneficiary or source must be rejected.
5. For legally authorized destruction instead, use **Burn escrow** with the original account and case ID, then review and confirm. Do not attempt both outcomes. A terminal case cannot be paid or burned again.
6. Read the case again and verify the resulting state and balances. Release moves custody without changing total supply; burning reduces total supply by the case amount. Preserve the case ID and receipt in the approved case record.

![Case lookup and placement, release and burn controls](images/workflows/escrow.png)

English case workflow. Use opaque legal references rather than confidential case contents.

## Administrator: pause and recover the ledger

1. Open **Monetary Operations** and select **Pause transfers and issuance**. Review the action, provide justification and confirm. Reopen the overview to verify **Paused**.
2. Confirm that transfers, minting and burning are rejected while globally paused. Controller-specific issuance pauses remain separate controls.
3. After the incident is resolved and recovery is approved, select **Propose ledger resume** and confirm. The response action `unpause_proposed` records a proposal only. The ledger must remain **Paused**.
4. Select **Confirm ledger resume** only when authorized to complete recovery. The gateway uses its distinct configured on-chain recovery signer; changing browser users alone does not create a second authority.
5. Reopen the overview and verify **Active**, then verify an eligible operation. A missing or identical recovery authority must fail. Global recovery does not clear independent controller-specific pauses, sanctions or holding limits.

![Resume proposal acknowledged without completing recovery](images/workflows/recovery-proposed.png)

Proposal acknowledgement is not evidence of resumed transfers or issuance. The proposal and confirmation use distinct on-chain authorities even though the current UI exposes both controls to an administrator.

## Administrator: inspect and revoke a key

1. Open **Security & Keys** and inspect **Registered keys**. Check key ID, owner, role, activity and expiry in the returned records.
2. Before revoking, confirm the exact key and authorized reason and arrange replacement access through the institution's approved process. Revoking an active session's key can remove its access.
3. Enter **Key ID** under **Revoke key**, select the action, supply the reason and confirm.
4. Inspect the refreshed registry and verify that credentials bound to the revoked key are rejected. Retain the acknowledgement and corresponding audit evidence.

![Process-local key registry and revocation form](images/workflows/security.png)

The registry is process-local reference metadata. This page does not supply HSM telemetry, key rotation or durable distributed key administration.

## Audit responsibility: trace an operation

1. Sign in with an approved `AUDITOR` credential carrying `audit_read`, then open **Audit Log** from **Audit workspace**. Approved administrators with `audit_read` can also use this view.
2. Inspect **Audit events**. Enter an exact **Action** and/or **Correlation ID**, then select **Apply filters**. Leave either empty to omit that filter.
3. Use **Next page** / **Previous page** to inspect results in pages of 25. Review actor, action, resource, outcome and correlation fields alongside the financial receipt. A failed action is evidence of rejection, not settlement.
4. Inspect **Audit summary** when aggregate counts are needed. Record the query scope and review time with any approved extract.
5. Treat a log read error as incomplete evidence. This interface reads the current local gateway log; it does not search rotated archives or provide an immutable distributed archive.

![Audit filters, events, pagination and summary](images/workflows/audit.png)

English audit view of the isolated fixture. Screenshots are workflow examples, not compliance certification.

## PSP: onboard and inspect a wallet

1. From **PSP workspace**, open **Wallet Onboarding**. A credential with `read` can enter **Wallet address** and select **Inspect wallet** to read registry metadata and balance.
2. With `register_wallet`, enter **New wallet address**, choose **Wallet type**, enter the **KYC hash (bytes32)** and, when applicable, **Linked settlement address**. The available types are `INDIVIDUAL`, `MERCHANT`, `PSP`, `NCB` and `BANK`. Supply a hash, never raw personal documents.
3. Select **Register wallet**, review the target/type/linkage, supply the authorized justification and confirm. Retain the transaction receipt.
4. Inspect the new wallet and verify type, activation, holding limit and linkage before funding. Omitting the linked settlement address defaults to self-linkage; that alone does not establish a usable settlement route.

![Wallet lookup and approved registration fields](images/workflows/wallet-onboarding.png)

Only credentials with registration permission see the registration form. A read-only PSP session retains lookup access.

## Bank: inspect, transfer and create a conditional payment

Amounts remain integer minor units. Sign transactions in the authorized payer client, then supply the signed transaction to the dashboard. Never enter a private key or seed phrase. The institutional login is not the payer's spending authorization.

1. From **Bank workspace**, open **Bank Operations**. With `read`, enter **Wallet address** and select **Inspect wallet** to check source, destination, balance, activation and settlement linkage.
2. With `transfer`, complete **Relay signed transfer**: enter **Payer address**, **Recipient address**, **Amount in minor units** and **Payer-signed transaction**. The signed transaction must bind the actual chain, ledger, method, recipient and amount. Review and confirm the relay. Verify confirmed debit/credit and unchanged supply; holding-limit overflow may route to the registered settlement destination, so inspect all affected balances.
3. With `waterfall`, enter **Wallet to sweep** under **Execute waterfall**, review and confirm. Verify the eligible linked route and aggregate balance conservation. Invalid linkage or capacity must reject without partial movement.
4. With `conditional_payments`, obtain the required prior payer allowance to ConditionalPayments through the authorized SDK/client. The dashboard does not create that approval. Select a new operation ID (UUID) in the payer client before signing, and obtain the payer-signed creation transaction bound to that same UUID and the exact payment fields.
5. Complete **Create conditional payment** with **Payer address**, **Payee address**, **Amount in minor units**, **Condition type**, **Condition data hash (bytes32)**, **Expiry (future Unix seconds)**, optional **Arbiter address**, **Operation ID (UUID used when signing)** and **Payer-signed transaction**. Enter the exact UUID already bound by the payer signature; a different operation ID invalidates the request. Conditions are `DELIVERY`, `TIME_LOCK`, `MILESTONE`, `ORACLE` or `MULTI_SIG`; select the condition supported by your approved workflow. Review and confirm, then retain the returned payment ID and receipt.
6. With `read`, enter **Conditional payment ID** and select **Inspect payment** to verify payer, payee, amount and lifecycle. Delivery confirmation, release, cancellation/refund, dispute and resolution continue through the [SDK/API](../sdk/README.md) with their required signed actors. Verify final custody/payout and reject duplicate or unauthorized transitions. A conditional-payment ID is not a legal escrow case ID.
7. For a retry of the same intended write, retain the same payload and idempotency key. For conditional creation, reuse the same signed operation UUID and payment fields; a fresh payment needs a new UUID and newly authorized signature. After uncertain delivery, inspect the receipt/state before creating another operation. The reference replay/idempotency state is bounded and process-local; it does not guarantee restart or multi-replica safety.

![Bank lookup, signed transfer relay, waterfall and conditional creation](images/workflows/bank-operations.png)

Forms appear only for permitted operations; read-only bank sessions retain lookup tools. The dashboard relays payer authorization and does not sign on the payer's behalf. See the [API guidance](../api/README.md) and [executable demo checklist](mvp-demo-checklist.md) for institutional integration.

## Errors and completion checks

When an operation fails, retain its non-sensitive error and correlation ID, check the gateway/chain state and contact the lab operator. Authentication failures require valid active credentials; authorization failures require the approved role/permission/key level. A rate-limit response requires waiting for the window, not disabling the control. Correct invalid input before resubmitting. Do not infer success from a button click, a proposal or an unavailable status panel.

For a completed workflow, verify the receipt, intended balances/supply or case/control state, and audit evidence where provided. Logout and retain records in the approved location. [Role-workspace acceptance](dashboard-rbac-acceptance.md), [MVP requirements](mvp-requirements.md), [acceptance cases](mvp-acceptance.md) and [current acceptance evidence](modular-cutover-evidence-2026-12-27.md) define tested reference behavior. Production signing, distributed durability, institutional ingress and independent assurance require further qualification.
