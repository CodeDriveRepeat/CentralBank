import { useState } from 'react';
import { GatewayRead } from '../components/GatewayRead';
import { OperationPanel } from '../components/OperationPanel';
export function Security() {
  const [revision, setRevision] = useState(0);
  return <><h1>Security &amp; Keys</h1><p>Process-local reference registry. HSM status and key rotation are unavailable in the mounted API.</p>
    <GatewayRead title="Registered keys" path="/governance/keys" revision={revision} />
    <OperationPanel title="Revoke key" destructive path={v => `/governance/keys/${encodeURIComponent(v.keyId)}/revoke`} fields={[{ name: 'keyId', label: 'Key ID' }]} payload={(v, reason) => ({ keyId: v.keyId, reason })} onSuccess={() => setRevision(revision + 1)} />
  </>;
}
