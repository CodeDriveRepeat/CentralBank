import { useAuth } from '../hooks/useAuth';
import { GatewayRead } from '../components/GatewayRead';
import { Link } from 'react-router-dom';
import { canAccess, hasPermission, workspaces } from '../lib/access';
interface SystemStatus {
  blockchain: { blockNumber: number };
  token: { totalSupply: string; isPaused: boolean };
}
export function Dashboard() {
  const { user, hasRole } = useAuth();
  const auditor = hasRole(['AUDITOR']);
  const title = auditor ? 'Audit workspace' : hasRole(['ECB_ADMIN']) ? 'Administrator workspace' : hasRole(['NCB_OPERATOR']) ? 'Issuance workspace' : hasRole(['BANK_OPERATOR']) ? 'Bank workspace' : hasRole(['PSP_OPERATOR']) ? 'PSP workspace' : 'Institutional workspace';
  const available = workspaces.filter(item => canAccess(user, item.key));
  return <><h1>{title}</h1><p>Authenticated institution: {user?.institutionName}. Your gateway roles and permissions determine the available workflows.</p>
    {auditor && <p className="notice">Read-only audit access. All writes are denied, including when this credential also carries an administrative role. Use a separately approved credential for operational duties.</p>}
    <div className="workflow-grid">{available.map(item => <Link className="workflow-card" key={item.key} to={item.path}><h2>{item.label}</h2><p>{item.description}</p><span>Open workspace →</span></Link>)}</div>
    {!available.length && <p className="panel">No operational workspace is granted to this credential. Ask your institution administrator to verify its approved roles and permissions.</p>}
    {(auditor ? hasPermission(user, 'read') : hasRole(['ECB_ADMIN', 'NCB_OPERATOR'])) ? <GatewayRead<SystemStatus> title="System status" path="/admin/system/status" render={status => <div className="status-grid">
      <article><h3>Total supply</h3><strong>{/^\d+$/.test(status.token.totalSupply) ? BigInt(status.token.totalSupply).toLocaleString() : 'Unavailable'}</strong><p>Minor units of the configured profile</p></article>
      <article><h3>Ledger controls</h3><strong>{status.token.isPaused === true ? 'Paused' : status.token.isPaused === false ? 'Active' : 'Unavailable'}</strong><p>Transfers, minting and burning</p></article>
      <article><h3>Latest block</h3><strong>{status.blockchain.blockNumber.toLocaleString()}</strong><p>Gateway chain observation</p></article>
      <article><h3>Protocol</h3><strong>Modular ledger</strong><p>Scoped controllers and composed policy</p></article>
    </div>} /> : <p className="panel">Global system status is restricted to administrative and authorized audit roles. Use your workspace to inspect permitted wallet data.</p>}
    <p className="notice">Reserve balances, HSM health and pending rotations are unavailable from the current API. No synthetic metrics are displayed.</p>
  </>;
}
