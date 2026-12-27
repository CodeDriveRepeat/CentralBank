import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { http, HttpResponse } from 'msw';
import { server } from './setup';
import { MonetaryOps } from '../pages/MonetaryOps';
import { Sanctions } from '../pages/Sanctions';
import { Escrow } from '../pages/Escrow';
import { Security } from '../pages/Security';
import { Audit } from '../pages/Audit';
import App from '../App';
import { Dashboard } from '../pages/Dashboard';
import { AuthProvider } from '../hooks/useAuth';
const address = `0x${'a'.repeat(40)}`;
function fields(title: string, values: Record<string, string>) {
  const section = screen.getByRole('heading', { name: title }).closest('section')!;
  for (const [label, value] of Object.entries(values)) fireEvent.change(within(section).getByLabelText(label), { target: { value } });
  fireEvent.click(within(section).getByRole('button', { name: title }));
}
function confirm() {
  fireEvent.change(screen.getByLabelText('Justification'), { target: { value: 'Isolated fixture legal authority' } });
  fireEvent.click(screen.getByRole('button', { name: /^Confirm$/ }));
}
describe('Mounted operator requests and error feedback', () => {
  it('sends authenticated mint fields and shows confirmation only after a real gateway response', async () => {
    sessionStorage.setItem('centralbank_admin_token', 'admin-fixture');
    let release!: () => void;
    let submitted: any;
    server.use(http.post('*/api/v1/transfers/mint', async ({ request }) => {
      submitted = await request.json();
      expect(request.headers.get('Authorization')).toBe('Bearer admin-fixture');
      await new Promise<void>(resolve => { release = resolve; });
      return HttpResponse.json({ success: true, data: { txHash: 'fixture-confirmed-hash' } }, { status: 201 });
    }));
    render(<MonetaryOps />);
    fields('Mint CBDT', { 'Recipient address': address, 'Amount in minor units': '100' }); confirm();
    await waitFor(() => expect(submitted?.amount).toBe(100));
    expect(submitted).toEqual({ to: address, amount: 100, justification: 'Isolated fixture legal authority', idempotencyKey: expect.any(String) });
    expect(submitted.idempotencyKey).toMatch(/^[0-9a-f-]{36}$/);
    expect(screen.getByRole('button', { name: 'Submitting…' })).toBeDisabled();
    expect(screen.queryByText(/Gateway acknowledged/)).not.toBeInTheDocument();
    release();
    expect(await screen.findByText('fixture-confirmed-hash', { exact: true })).toBeInTheDocument();
  });
  it('preserves the same operation ID on uncertain failure and never reports false success', async () => {
    const keys: string[] = [];
    server.use(http.post('*/api/v1/transfers/burn', async ({ request }) => {
      const body = await request.json() as any; keys.push(body.idempotencyKey);
      expect(body).toEqual({ from: address, amount: 200, idempotencyKey: expect.any(String) });
      return HttpResponse.json({ error: { message: 'Receipt unavailable' } }, { status: 502 });
    }));
    render(<MonetaryOps />);
    fields('Burn CBDT', { 'Source address': address, 'Amount in minor units': '200' }); confirm();
    expect(await screen.findByRole('alert')).toHaveTextContent('Receipt unavailable');
    expect(screen.queryByText(/Gateway acknowledged/)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /^Confirm$/ }));
    await waitFor(() => expect(keys.length).toBe(2)); expect(keys[0]).toBe(keys[1]);
  });
  it.each([
    { title: 'Pause transfers', path: '/admin/system/pause', body: {} },
    { title: 'Resume transfers', path: '/admin/system/unpause', body: {} },
  ])('maps $title to its real global transfer endpoint', async ({ title, path, body }) => {
    server.use(http.post(`*${path}`, async ({ request }) => { expect(await request.json()).toEqual(body); return HttpResponse.json({ success: true, data: { action: 'fixture-response' } }); }));
    render(<MonetaryOps />); fields(title, {}); confirm(); expect(await screen.findByText('fixture-response', { exact: true })).toBeInTheDocument();
  });
  it('maps freeze justification into the supported reason field', async () => {
    server.use(http.post('*/api/v1/transfers/freeze', async ({ request }) => { expect(await request.json()).toEqual({ account: address, reason: 'Isolated fixture legal authority' }); return HttpResponse.json({ success: true, data: { status: 'frozen-fixture' } }); }));
    render(<Sanctions />); fields('Freeze account', { 'Account address': address }); confirm(); expect(await screen.findByText('frozen-fixture', { exact: true })).toBeInTheDocument();
  });
  it('sends escrow placement with explicit integer expiry and legal basis', async () => {
    server.use(http.post('*/api/v1/transfers/escrow', async ({ request }) => { expect(await request.json()).toEqual({ account: address, amount: 50, expiry: 0, legalBasis: 'Isolated fixture legal authority', idempotencyKey: expect.any(String) }); return HttpResponse.json({ success: true, data: { escrowId: 'fixture-escrow' } }); }));
    render(<Escrow />); fields('Place escrow', { 'Account address': address, 'Amount in minor units': '50', 'Expiry (Unix seconds; 0 for no expiry)': '0' }); confirm(); expect(await screen.findByText('fixture-escrow', { exact: true })).toBeInTheDocument();
  });
  it.each(['Release escrow', 'Burn escrow'])('sends the explicit v2 case ID for %s', async title => {
    const escrowId = `0x${'b'.repeat(64)}`;
    const release = title === 'Release escrow';
    server.use(http.post(`*/api/v1/transfers/${release ? 'release-escrow' : 'burn-escrow'}`, async ({ request }) => {
      expect(await request.json()).toEqual({ account: address, ...(release ? { to: address } : {}), escrowId, idempotencyKey: expect.any(String) });
      return HttpResponse.json({ success: true, data: { txHash: 'case-fixture-confirmed' } });
    }));
    render(<Escrow />); fields(title, { 'Account address': address, ...(release ? { 'Beneficiary address': address } : {}), 'V2 escrow ID (required on v2) (optional)': escrowId }); confirm();
    expect(await screen.findByText('case-fixture-confirmed', { exact: true })).toBeInTheDocument();
  });
  it('sends unfreeze to the real endpoint with only supported fields', async () => {
    server.use(http.post('*/api/v1/transfers/unfreeze', async ({ request }) => {
      expect(await request.json()).toEqual({ account: address });
      return HttpResponse.json({ success: true, data: { txHash: 'unfreeze-fixture-confirmed' } });
    }));
    render(<Sanctions />); fields('Unfreeze account', { 'Account address': address }); confirm();
    expect(await screen.findByText('unfreeze-fixture-confirmed', { exact: true })).toBeInTheDocument();
  });
  it('reads registry metadata and revokes through the mounted governance path', async () => {
    server.use(http.get('*/api/v1/governance/keys', () => HttpResponse.json({ success: true, data: [{ keyId: 'fixture-key', status: 'ACTIVE' }] })), http.post('*/api/v1/governance/keys/fixture-key/revoke', async ({ request }) => { expect(await request.json()).toEqual({ keyId: 'fixture-key', reason: 'Isolated fixture legal authority' }); return HttpResponse.json({ success: true, message: 'Key fixture-key revoked successfully' }); }));
    render(<Security />); expect(await screen.findByText(/"keyId": "fixture-key"/)).toBeInTheDocument(); fields('Revoke key', { 'Key ID': 'fixture-key' }); confirm(); expect(await screen.findByText('Key fixture-key revoked successfully', { exact: true })).toBeInTheDocument();
  });
  it('queries audit filters and exposes server failures as unavailable', async () => {
    let action: string | null = null;
    server.use(http.get('*/api/v1/audit/logs', ({ request }) => { action = new URL(request.url).searchParams.get('action'); return HttpResponse.json({ error: { message: 'Audit file unreadable' } }, { status: 500 }); }), http.get('*/api/v1/audit/summary', () => HttpResponse.json({ success: true, data: { totalEvents: 0 } })));
    render(<Audit />); fireEvent.change(screen.getByLabelText('Action'), { target: { value: 'TOKENS_MINTED' } }); fireEvent.click(screen.getByRole('button', { name: 'Apply filters' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Unavailable: Audit file unreadable'); expect(action).toBe('TOKENS_MINTED');
  });
  it('guards direct admin routes against a verified participant identity', async () => {
    sessionStorage.setItem('centralbank_admin_token', 'participant-fixture');
    history.replaceState({}, '', '/monetary');
    render(<App />);
    expect(await screen.findByText(/System status requires an administrative role/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Mint CBDT' })).not.toBeInTheDocument();
  });
  it('renders observed status cards and keeps raw diagnostics collapsed', async () => {
    sessionStorage.setItem('centralbank_admin_token', 'admin-fixture');
    server.use(http.get('*/api/v1/admin/system/status', () => HttpResponse.json({ success: true, data: { protocolStack: 'v1', blockchain: { blockNumber: 42 }, token: { totalSupply: '12345', isPaused: true } } })));
    render(<AuthProvider><Dashboard /></AuthProvider>);
    expect(await screen.findByText('12,345')).toBeInTheDocument();
    expect(screen.getByText('Paused')).toBeInTheDocument();
    expect(screen.getByText('42')).toBeInTheDocument();
    expect(screen.getByText('v1')).toBeInTheDocument();
    expect(screen.getByText('Gateway diagnostics').closest('details')).not.toHaveAttribute('open');
  });
  it('requires gateway sign-in for direct protected routes and verifies submitted credentials', async () => {
    history.replaceState({}, '', '/monetary');
    render(<App />); expect(await screen.findByRole('button', { name: 'Sign in' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Mint CBDT' })).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Credential'), { target: { value: 'admin-fixture' } });
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByRole('button', { name: 'Mint CBDT' })).toBeInTheDocument();
  });
});
