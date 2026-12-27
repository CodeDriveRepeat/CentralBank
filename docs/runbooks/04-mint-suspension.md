# Runbook 04: Emergency issuance suspension and transfer recovery

This runbook applies to the sole modular implementation. Use only an approved disposable lab unless deployment-specific legal authority, incident ownership and operational controls have been independently established. CentralBank supplies no sovereign authority or production certification.

## Select the control

MintBurnControllerV2 has separate governance-authorized `setMintingPaused(bool)` and `setBurningPaused(bool)` controls. Their scope is issuance/redemption. Record the authorized controller transaction and read its state before announcing a capability suspended. The current gateway does not expose an invented mint-only pause endpoint.

`POST /api/v1/admin/system/pause` invokes the governed EmergencyPolicyV2 global pause. The ledger issuance-policy hook blocks minting and burning while the same policy rejects transfers. Verify all three rejection paths and unchanged balances/supply. This is a global control, not a mint-only suspension. Controller-specific pause flags and the incident investigation remain separate controls/evidence.

## Preserve evidence

Record the incident/legal authority, acting institution, exact deployed controller/policy, receipt/block, last known valid supply and issuance/redemption reconciliation. Preserve gateway/signature/authority logs without disclosing keys or sensitive payloads. Do not normalize unexplained supply drift as a bookkeeping correction. Notify participants through independently verified operational channels; the software does not imply automatic incident notification.

## Recover

Resolve or contain the cause, reconcile supply, verify/rotate compromised authorities and obtain the deployment's required approvals. Restore issuance only through its governance-authorized controller control and verify a small approved operation where appropriate.

Global ledger recovery always has two explicit steps:

```text
POST /api/v1/admin/system/propose-unpause  {}
POST /api/v1/admin/system/confirm-unpause  {}
```

Both calls require the configured institutional authentication, authorization and request-signature controls. Confirmation must use the distinct on-chain recovery authority configured by the gateway; a proposal receipt alone leaves transfers, minting and burning paused. Missing/same-authority/invalid confirmation must fail closed. Verify actual policy state and authorized transfer/issuance eligibility after successful confirmation, with expected balances and supply, before announcing restoration. No legacy single-step unpause or alternate stack exists.

If state cannot be reconciled, authority is uncertain or recovery validation fails, retain the affected suspension and escalate. Record the failure rather than retrying through an untrusted public fallback. Any production remediation/redeployment requires its own rehearsal and approvals; this research cutover is not a live-data migration procedure.

CentralBank/CBDT are not issued, endorsed, sponsored, approved or operated by the ECB, Eurosystem or any national central bank.
