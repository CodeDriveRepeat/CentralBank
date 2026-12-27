import { render, screen, waitFor, within } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import { http, HttpResponse } from 'msw';
import { server } from './setup';
import App from '../App';
function renderRole(credential: string, path = '/') {
  sessionStorage.setItem('centralbank_admin_token', credential);
  history.replaceState({}, '', path);
  render(<App />);
}
function status() {
  server.use(http.get('*/api/v1/admin/system/status', () => HttpResponse.json({ success: true, data: { blockchain: { blockNumber: 7 }, token: { totalSupply: '100', isPaused: false } } })));
}
describe('Role workspaces and direct route boundaries', () => {
  it.each([
    ['admin-fixture', 'Administrator workspace', ['Monetary Operations', 'Sanctions Management', 'Escrow Management', 'Security & Keys', 'Audit Log', 'Bank Operations', 'Wallet Onboarding']],
    ['ncb-fixture', 'Issuance workspace', ['Monetary Operations']],
    ['participant-fixture', 'Bank workspace', ['Bank Operations']],
    ['psp-fixture', 'PSP workspace', ['Wallet Onboarding']],
    ['auditor-fixture', 'Audit workspace', ['Audit Log']],
  ] as const)('shows only granted navigation for %s', async (credential, heading, links) => {
    status(); renderRole(credential);
    expect(await screen.findByRole('heading', { name: heading })).toBeInTheDocument();
    expect(within(screen.getByRole('navigation')).getAllByRole('link').map(link => link.textContent)).toEqual(['Dashboard', ...links]);
  });
  it('gives NCB operators issuance without emergency powers', async () => {
    renderRole('ncb-fixture', '/monetary');
    expect(await screen.findByRole('button', { name: 'Mint CBDT' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Burn CBDT' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Pause transfers and issuance' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Confirm ledger resume' })).not.toBeInTheDocument();
  });
  it.each([
    ['participant-fixture', '/monetary', 'Bank workspace'],
    ['psp-fixture', '/bank', 'PSP workspace'],
    ['ncb-fixture', '/security', 'Issuance workspace'],
    ['auditor-fixture', '/wallets', 'Audit workspace'],
  ])('rejects direct route %s %s', async (credential, path, heading) => {
    status(); renderRole(credential, path);
    expect(await screen.findByRole('heading', { name: heading })).toBeInTheDocument();
    await waitFor(() => expect(location.pathname).toBe('/'));
  });
  it('keeps mixed-role auditors read-only even with wildcard permissions', async () => {
    server.use(http.get('*/api/v1/auth/me', () => HttpResponse.json({ success: true, data: { institutionId: 'fixture', institutionName: 'Fixture', roles: ['AUDITOR', 'ECB_ADMIN'], permissions: ['*'], keyId: 'fixture' } })));
    status(); renderRole('admin-fixture', '/monetary');
    expect(await screen.findByRole('heading', { name: 'Audit workspace' })).toBeInTheDocument();
    expect(screen.getByText(/All writes are denied/)).toBeInTheDocument();
    expect(within(screen.getByRole('navigation')).getAllByRole('link').map(link => link.textContent)).toEqual(['Dashboard', 'Audit Log']);
  });
  it('does not fetch status or expose operations without their permissions', async () => {
    let statusReads = 0;
    server.use(http.get('*/api/v1/auth/me', () => HttpResponse.json({ success: true, data: { institutionId: 'fixture', institutionName: 'Fixture', roles: ['BANK_OPERATOR'], permissions: ['read'], keyId: 'fixture' } })), http.get('*/api/v1/admin/system/status', () => { statusReads++; return HttpResponse.json({}); }));
    renderRole('participant-fixture', '/bank');
    expect(await screen.findByRole('button', { name: 'Inspect wallet' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Relay signed transfer' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Create conditional payment' })).not.toBeInTheDocument();
    expect(statusReads).toBe(0);
  });
  it('does not turn wildcard permissions into an unrelated gateway role', async () => {
    server.use(http.get('*/api/v1/auth/me', () => HttpResponse.json({ success: true, data: { institutionId: 'fixture', institutionName: 'Fixture', roles: ['PSP_OPERATOR'], permissions: ['*'], keyId: 'fixture' } })));
    renderRole('psp-fixture', '/audit');
    expect(await screen.findByRole('heading', { name: 'PSP workspace' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Audit Log' })).not.toBeInTheDocument();
  });
});
