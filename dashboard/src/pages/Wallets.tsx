import { OperationPanel, addressField } from '../components/OperationPanel';
import { WalletLookup } from '../components/WalletLookup';
import { useAuth } from '../hooks/useAuth';
import { hasPermission } from '../lib/access';
export function Wallets() {
  const { user } = useAuth();
  return <><h1>Wallet Onboarding</h1><p>Register approved wallets and verify their activation and settlement linkage. Supply only a KYC hash; never upload personal documents here.</p>
    {hasPermission(user, 'read') && <WalletLookup />}
    {hasPermission(user, 'register_wallet') && <OperationPanel title="Register wallet" path="/wallets" fields={[addressField('wallet', 'New wallet address'), { name: 'walletType', label: 'Wallet type', options: ['INDIVIDUAL', 'MERCHANT', 'PSP', 'NCB', 'BANK'] }, { ...addressField('linkedBankAccount', 'Linked settlement address'), optional: true }, { name: 'kycHash', label: 'KYC hash (bytes32)', pattern: '0x[a-fA-F0-9]{64}' }]} payload={v => ({ wallet: v.wallet, walletType: v.walletType, ...(v.linkedBankAccount ? { linkedBankAccount: v.linkedBankAccount } : {}), kycHash: v.kycHash, idempotencyKey: '' })} />}
    <p>After acknowledgement, inspect the wallet and verify type, activation, holding limit and linkage before funding. Omitting the linked address uses the wallet itself; that alone does not establish a valid settlement route.</p>
  </>;
}
