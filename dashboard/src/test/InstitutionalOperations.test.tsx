import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { http, HttpResponse } from 'msw';
import { server } from './setup';
import App from '../App';
const address = `0x${'a'.repeat(40)}`, other = `0x${'b'.repeat(40)}`, hash = `0x${'c'.repeat(64)}`;
async function open(credential: string, path: string, title: string) {
  sessionStorage.setItem('centralbank_admin_token', credential); history.replaceState({}, '', path); render(<App />);
  await screen.findByRole('heading', { name: title });
}
function submit(title: string, values: Record<string, string>) {
  const panel = within(screen.getByRole('heading', { name: title }).closest('section')!);
  for (const [label, value] of Object.entries(values)) fireEvent.change(panel.getByLabelText(label), { target: { value } });
  fireEvent.click(panel.getByRole('button', { name: title }));
  fireEvent.change(screen.getByLabelText('Justification'), { target: { value: 'Disposable reference request' } });
  fireEvent.click(screen.getByRole('button', { name: /^Confirm$/ }));
}
describe('Institutional workspace requests', () => {
  it('registers a selected wallet type using the gateway schema and reads the resulting wallet', async () => {
    server.use(http.post('*/api/v1/wallets', async ({ request }) => {
      expect(request.headers.get('Authorization')).toBe('Bearer psp-fixture');
      expect(await request.json()).toEqual({ wallet: address, walletType: 'INDIVIDUAL', linkedBankAccount: other, kycHash: hash, idempotencyKey: expect.any(String) });
      return HttpResponse.json({ success: true, data: { txHash: 'registration-confirmed' } }, { status: 201 });
    }), http.get(`*/api/v1/wallets/${address}`, () => HttpResponse.json({ success: true, data: { wallet: address, isActive: true } })), http.get(`*/api/v1/transfers/balance/${address}`, () => HttpResponse.json({ success: true, data: { balance: '0' } })));
    await open('psp-fixture', '/wallets', 'Wallet Onboarding');
    submit('Register wallet', { 'New wallet address': address, 'Wallet type': 'INDIVIDUAL', 'Linked settlement address (optional)': other, 'KYC hash (bytes32)': hash });
    expect(await screen.findByText('registration-confirmed', { exact: true })).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Wallet address'), { target: { value: address } }); fireEvent.click(screen.getByRole('button', { name: 'Inspect wallet' }));
    expect(await screen.findByLabelText('Wallet registration')).toHaveTextContent('"isActive": true');
    expect(await screen.findByLabelText('Wallet balance')).toHaveTextContent('"balance": "0"');
  });
  it('relays the provided payer signature and exposes rejected custody without success', async () => {
    server.use(http.post('*/api/v1/transfers', async ({ request }) => {
      expect(await request.json()).toEqual({ from: address, to: other, amount: 100, signedTransaction: '0x1234', idempotencyKey: expect.any(String) });
      return HttpResponse.json({ success: false, error: { message: 'Declared payer does not match signer' } }, { status: 400 });
    }));
    await open('participant-fixture', '/bank', 'Bank Operations');
    submit('Relay signed transfer', { 'Payer address': address, 'Recipient address': other, 'Amount in minor units': '100', 'Payer-signed transaction': '0x1234' });
    expect(await screen.findByRole('alert')).toHaveTextContent('Declared payer does not match signer');
    expect(screen.queryByText(/Gateway acknowledged/)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/private key/i)).not.toBeInTheDocument();
  });
  it('submits conditional creation with required condition, expiry and authorized transaction', async () => {
    server.use(http.post('*/api/v1/payments', async ({ request }) => {
      expect(await request.json()).toEqual({ payer: address, payee: other, amount: 50, conditionType: 'DELIVERY', conditionData: hash, expiresAt: 2000000000, signedTransaction: '0x1234', idempotencyKey: '12345678-1234-4234-8234-123456789abc' });
      return HttpResponse.json({ success: true, data: { paymentId: hash, txHash: 'conditional-confirmed' } }, { status: 201 });
    }));
    await open('participant-fixture', '/bank', 'Bank Operations');
    submit('Create conditional payment', { 'Payer address': address, 'Payee address': other, 'Amount in minor units': '50', 'Operation ID (UUID used when signing)': '12345678-1234-4234-8234-123456789abc', 'Condition type': 'DELIVERY', 'Condition data hash (bytes32)': hash, 'Expiry (future Unix seconds)': '2000000000', 'Payer-signed transaction': '0x1234' });
    expect(await screen.findByText('conditional-confirmed', { exact: true })).toBeInTheDocument();
  });
});
