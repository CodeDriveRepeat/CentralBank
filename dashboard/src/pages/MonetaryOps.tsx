import { useTranslation } from 'react-i18next';
import { OperationPanel, addressField } from '../components/OperationPanel';
import { useAuth } from '../hooks/useAuth';
import { canAccess, hasPermission } from '../lib/access';
export function MonetaryOps() {
  const { t } = useTranslation();
  const { user } = useAuth();
  return <><h1>{t('monetary.title')}</h1><p>Amounts are integer minor units of the configured profile. Global pause blocks transfers, minting and burning. Controller-specific issuance controls remain separate.</p><div className="operation-grid">
    {hasPermission(user, 'mint') && <OperationPanel title={t('monetary.mint')} path="/transfers/mint" fields={[addressField('to', 'Recipient address'), { name: 'amount', label: 'Amount in minor units', numeric: true }]} payload={(v, reason) => ({ to: v.to, amount: Number(v.amount), justification: reason, idempotencyKey: '' })} />}
    {hasPermission(user, 'burn') && <OperationPanel title={t('monetary.burn')} path="/transfers/burn" destructive fields={[addressField('from', 'Source address'), { name: 'amount', label: 'Amount in minor units', numeric: true }]} payload={v => ({ from: v.from, amount: Number(v.amount), idempotencyKey: '' })} />}
    {canAccess(user, 'emergency') && <>
    <OperationPanel title="Pause transfers and issuance" path="/admin/system/pause" destructive payload={() => ({})} />
    <OperationPanel title="Propose ledger resume" path="/admin/system/propose-unpause" payload={() => ({})} />
    <OperationPanel title="Confirm ledger resume" path="/admin/system/confirm-unpause" payload={() => ({})} />
    </>}
  </div><p>Resume requires two on-chain authorities: propose first, then confirm with the distinct configured recovery signer. Proposal success is not a resumed ledger; transfers and issuance remain paused until confirmation succeeds.</p></>;
}
