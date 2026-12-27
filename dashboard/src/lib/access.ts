import type { Identity } from '../api/client';

const policies = {
  monetary: { roles: ['ECB_ADMIN', 'NCB_OPERATOR'], permissions: ['mint', 'burn'], readOnly: false },
  sanctions: { roles: ['ECB_ADMIN'], permissions: ['freeze'], readOnly: false },
  escrow: { roles: ['ECB_ADMIN'], permissions: ['escrow'], readOnly: false },
  security: { roles: ['ECB_ADMIN'], permissions: [], readOnly: false },
  audit: { roles: ['ECB_ADMIN', 'AUDITOR'], permissions: ['audit_read'], readOnly: true },
  bank: { roles: ['ECB_ADMIN', 'BANK_OPERATOR'], permissions: ['read', 'transfer', 'waterfall', 'conditional_payments'], readOnly: false },
  wallets: { roles: ['ECB_ADMIN', 'PSP_OPERATOR'], permissions: ['read', 'register_wallet'], readOnly: false },
  emergency: { roles: ['ECB_ADMIN'], permissions: [], readOnly: false },
};
export type Workspace = keyof typeof policies;
export function hasPermission(user: Identity | null, permission: string) {
  return !!user && (user.permissions.includes('*') || user.permissions.includes(permission));
}
export function canAccess(user: Identity | null, workspace: Workspace) {
  if (!user) return false;
  const policy = policies[workspace];
  if (user.roles.includes('AUDITOR') && !policy.readOnly) return false;
  return policy.roles.some(role => user.roles.includes(role)) &&
    (!policy.permissions.length || policy.permissions.some(permission => hasPermission(user, permission)));
}
export const workspaces: { key: Workspace; path: string; label: string; description: string }[] = [
  { key: 'monetary', path: '/monetary', label: 'Monetary Operations', description: 'Issue and redeem tokens with confirmed ledger receipts.' },
  { key: 'sanctions', path: '/sanctions', label: 'Sanctions Management', description: 'Freeze or unfreeze transfer eligibility.' },
  { key: 'escrow', path: '/escrow', label: 'Escrow Management', description: 'Inspect and administer fixed-beneficiary legal cases.' },
  { key: 'security', path: '/security', label: 'Security & Keys', description: 'Inspect registered keys and revoke approved targets.' },
  { key: 'audit', path: '/audit', label: 'Audit Log', description: 'Trace recorded actions and correlation IDs without submitting financial operations.' },
  { key: 'bank', path: '/bank', label: 'Bank Operations', description: 'Inspect wallets, relay payer-signed transfers and create conditional payments.' },
  { key: 'wallets', path: '/wallets', label: 'Wallet Onboarding', description: 'Register wallets and verify activation and settlement linkage.' },
];
