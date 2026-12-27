---
name: centralbank-gateway-review
description: Review CentralBank mounted API authentication, institutional mTLS, permissions, custody relay, replay state and audit behavior, separating demo routers from reachable routes.
---

Follow [AGENTS.md](../../../AGENTS.md), the [gateway role](../../roles/gateway-security-reviewer.md) and [review contract](../../review.md).

Map reachable routes from `api/src/index.ts` before inspecting handlers. Trace `middleware/auth.ts`, `mtls.ts`, `requestSignature.ts`, route-level permissions/key checks and production configuration. Treat `api/src/csp` as an unmounted demo unless the entrypoint changes. Do not equate caller-supplied certificate headers with a verified peer.

Trace signed economic requests through `services/signedTransaction.ts` and `blockchain.ts`; check payer binding, target/method/value validation and failure propagation. Inspect idempotency/signature nonce ownership, expiry, request binding, concurrency and process-local versus durable state. Review key lifecycle callers and authorization before mutations. Assess established signing-library integration and secret handling without attempting cryptanalysis.

For audit paths, follow emitters to storage to query/export callers. Check correlation, real versus simulated events, access restrictions, pagination, truncation, malformed input and I/O errors. Run the API build and affected tests with explicit environment prerequisites. Count skipped tests and note when identity/security middleware is mocked. Report demonstrated bypass/correctness issues separately from known production storage/signing gates.
