import { useState } from 'react';
import { OperationPanel, addressField } from '../components/OperationPanel';
import { WalletLookup } from '../components/WalletLookup';
import { GatewayRead } from '../components/GatewayRead';
import { useAuth } from '../hooks/useAuth';
import { hasPermission } from '../lib/access';
const signature = { name: 'signedTransaction', label: 'Payer-signed transaction', pattern: '0x[a-fA-F0-9]+' };
export function Bank() {
  const { user } = useAuth();
  const [paymentId, setPaymentId] = useState(''), [lookup, setLookup] = useState('');
  return <><h1>Bank Operations</h1><p>Amounts are integer minor units of the configured profile. Sign transactions in the authorized payer client, then relay them here. Never enter a private key or seed phrase. The gateway verifies the signer, chain, target, method and economic parameters. For conditional creation, choose the operation UUID before signing and enter that exact ID below; the payer must first approve the payment contract allowance.</p>
    {hasPermission(user, 'read') && <WalletLookup />}
    <div className="operation-grid">
      {hasPermission(user, 'transfer') && <OperationPanel title="Relay signed transfer" path="/transfers" fields={[addressField('from', 'Payer address'), addressField('to', 'Recipient address'), { name: 'amount', label: 'Amount in minor units', numeric: true }, signature]} payload={v => ({ from: v.from, to: v.to, amount: Number(v.amount), signedTransaction: v.signedTransaction, idempotencyKey: '' })} />}
      {hasPermission(user, 'waterfall') && <OperationPanel title="Execute waterfall" path="/transfers/waterfall" fields={[addressField('wallet', 'Wallet to sweep')]} payload={v => ({ wallet: v.wallet, idempotencyKey: '' })} />}
      {hasPermission(user, 'conditional_payments') && <OperationPanel title="Create conditional payment" path="/payments" fields={[addressField('payer', 'Payer address'), addressField('payee', 'Payee address'), { name: 'amount', label: 'Amount in minor units', numeric: true }, { name: 'idempotencyKey', label: 'Operation ID (UUID used when signing)', pattern: '[a-fA-F0-9]{8}-[a-fA-F0-9]{4}-[a-fA-F0-9]{4}-[a-fA-F0-9]{4}-[a-fA-F0-9]{12}' }, { name: 'conditionType', label: 'Condition type', options: ['DELIVERY', 'TIME_LOCK', 'MILESTONE', 'ORACLE', 'MULTI_SIG'] }, { name: 'conditionData', label: 'Condition data hash (bytes32)', pattern: '0x[a-fA-F0-9]{64}' }, { name: 'expiresAt', label: 'Expiry (future Unix seconds)', numeric: true }, { ...addressField('arbiter', 'Arbiter address'), optional: true }, signature]} payload={v => ({ payer: v.payer, payee: v.payee, amount: Number(v.amount), conditionType: v.conditionType, conditionData: v.conditionData, expiresAt: Number(v.expiresAt), ...(v.arbiter ? { arbiter: v.arbiter } : {}), signedTransaction: v.signedTransaction, idempotencyKey: v.idempotencyKey })} />}
    </div>
    {hasPermission(user, 'read') && <><form className="panel" onSubmit={event => { event.preventDefault(); setLookup(paymentId); }}><label>Conditional payment ID<input required pattern="0x[a-fA-F0-9]{64}" value={paymentId} onChange={event => setPaymentId(event.target.value)} /></label><button>Inspect payment</button></form>{lookup && <GatewayRead title="Conditional payment" path={`/payments/${encodeURIComponent(lookup)}`} />}</>}
    <p>Retain the confirmed transaction and payment ID. Conditional delivery, release, refund and dispute actions use the institutional SDK/API with the required actor authorization. This workspace does not sign for the payer or turn a conditional payment into a legal escrow case.</p>
  </>;
}
