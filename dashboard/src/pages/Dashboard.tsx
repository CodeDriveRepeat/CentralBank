import { useAuth } from '../hooks/useAuth';
import { GatewayRead } from '../components/GatewayRead';
interface SystemStatus {
  protocolStack: string;
  blockchain: { blockNumber: number };
  token: { totalSupply: string; isPaused: boolean };
}
export function Dashboard() {
  const { user, hasRole } = useAuth();
  return <><h1>CentralBank reference dashboard</h1><p>Authenticated institution: {user?.institutionName}. Status is read from the gateway; unavailable data is never shown as healthy.</p>
    {hasRole(['ECB_ADMIN', 'NCB_OPERATOR']) ? <GatewayRead<SystemStatus> title="System status" path="/admin/system/status" render={status => <div className="status-grid">
      <article><h3>Total supply</h3><strong>{/^\d+$/.test(status.token.totalSupply) ? BigInt(status.token.totalSupply).toLocaleString() : 'Unavailable'}</strong><p>Minor units of the configured profile</p></article>
      <article><h3>Transfer controls</h3><strong>{status.token.isPaused === true ? 'Paused' : status.token.isPaused === false ? 'Active' : 'Unavailable'}</strong><p>Reported ledger pause state</p></article>
      <article><h3>Latest block</h3><strong>{status.blockchain.blockNumber.toLocaleString()}</strong><p>Gateway chain observation</p></article>
      <article><h3>Protocol stack</h3><strong>{status.protocolStack}</strong><p>Selected gateway integration</p></article>
    </div>} /> : <p className="panel">System status requires an administrative role. Your signed-in session does not grant that permission.</p>}
    <p className="notice">Reserve balances, HSM health and pending rotations are unavailable from the current API. No synthetic metrics are displayed.</p>
  </>;
}
