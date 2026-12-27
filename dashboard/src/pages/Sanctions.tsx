import { useTranslation } from 'react-i18next';
import { OperationPanel, addressField } from '../components/OperationPanel';
export function Sanctions() {
  const { t } = useTranslation();
  return <><h1>{t('sanctions.title')}</h1><p>Freezes block transfers and preserve balances. No sanctions status is assumed from an address search.</p><div className="operation-grid">
    <OperationPanel title="Freeze account" path="/transfers/freeze" destructive fields={[addressField('account', 'Account address')]} payload={(v, reason) => ({ account: v.account, reason })} />
    <OperationPanel title="Unfreeze account" path="/transfers/unfreeze" fields={[addressField('account', 'Account address')]} payload={v => ({ account: v.account })} />
  </div></>;
}
