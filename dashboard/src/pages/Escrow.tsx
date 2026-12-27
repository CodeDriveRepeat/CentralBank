import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { OperationPanel, addressField } from '../components/OperationPanel';
import { GatewayRead } from '../components/GatewayRead';
export function Escrow() {
  const { t } = useTranslation();
  const [account, setAccount] = useState(''), [lookup, setLookup] = useState('');
  const [caseId, setCaseId] = useState(''), [caseLookup, setCaseLookup] = useState('');
  const [revision, setRevision] = useState(0);
  const id = { name: 'escrowId', label: 'Escrow case ID', pattern: '0x[a-fA-F0-9]{64}' };
  return <><h1>{t('escrow.title')}</h1><p>Every escrow is an immutable case. Placement fixes its beneficiary; release and burn require the returned case ID. Release must use that same beneficiary.</p>
    <form className="panel" onSubmit={event => { event.preventDefault(); setLookup(account); }}><label>Escrow account<input required pattern="0x[a-fA-F0-9]{40}" value={account} onChange={event => setAccount(event.target.value)} /></label><button>Read escrow</button></form>
    {lookup && <GatewayRead title="Account escrow" path={`/transfers/escrow/${encodeURIComponent(lookup)}`} revision={revision} />}
    <form className="panel" onSubmit={event => { event.preventDefault(); setCaseLookup(caseId); }}><label>Case ID to inspect<input required pattern="0x[a-fA-F0-9]{64}" value={caseId} onChange={event => setCaseId(event.target.value)} /></label><button>Read escrow case</button></form>
    {caseLookup && <GatewayRead title="Escrow case" path={`/transfers/escrow/cases/${encodeURIComponent(caseLookup)}`} revision={revision} />}
    <div className="operation-grid">
      <OperationPanel title="Place escrow" path="/transfers/escrow" destructive fields={[addressField('account', 'Account address'), addressField('beneficiary', 'Beneficiary address'), { name: 'amount', label: 'Amount in minor units', numeric: true }, { name: 'expiry', label: 'Expiry (Unix seconds; 0 for no expiry)', numeric: true }]} payload={(v, reason) => ({ account: v.account, beneficiary: v.beneficiary, amount: Number(v.amount), expiry: Number(v.expiry), legalBasis: reason, idempotencyKey: '' })} onSuccess={() => setRevision(revision + 1)} />
      <OperationPanel title="Release escrow" path="/transfers/release-escrow" fields={[addressField('account', 'Account address'), addressField('to', 'Beneficiary address'), id]} payload={v => ({ account: v.account, to: v.to, escrowId: v.escrowId, idempotencyKey: '' })} onSuccess={() => setRevision(revision + 1)} />
      <OperationPanel title="Burn escrow" path="/transfers/burn-escrow" destructive fields={[addressField('account', 'Account address'), id]} payload={v => ({ account: v.account, escrowId: v.escrowId, idempotencyKey: '' })} onSuccess={() => setRevision(revision + 1)} />
    </div></>;
}
