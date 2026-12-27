import { useTranslation } from 'react-i18next';
import { OperationPanel, addressField } from '../components/OperationPanel';
export function MonetaryOps() {
  const { t } = useTranslation();
  return <><h1>{t('monetary.title')}</h1><p>Amounts are integer minor units of the configured profile. Global pause controls transfers; it is not a separate mint-only suspension.</p><div className="operation-grid">
    <OperationPanel title={t('monetary.mint')} path="/transfers/mint" fields={[addressField('to', 'Recipient address'), { name: 'amount', label: 'Amount in minor units', numeric: true }]} payload={(v, reason) => ({ to: v.to, amount: Number(v.amount), justification: reason, idempotencyKey: '' })} />
    <OperationPanel title={t('monetary.burn')} path="/transfers/burn" destructive fields={[addressField('from', 'Source address'), { name: 'amount', label: 'Amount in minor units', numeric: true }]} payload={v => ({ from: v.from, amount: Number(v.amount), idempotencyKey: '' })} />
    <OperationPanel title="Pause transfers" path="/admin/system/pause" destructive payload={() => ({})} />
    <OperationPanel title="Resume transfers" path="/admin/system/unpause" payload={() => ({})} />
  </div><p>V2 resume can return a proposal awaiting confirmation by a distinct authorized signer; the gateway response identifies that state.</p></>;
}
