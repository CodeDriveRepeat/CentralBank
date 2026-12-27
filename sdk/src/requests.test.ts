import { createServer, type Server } from 'node:http';
import { once } from 'node:events';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { CentralBankClient } from './client';
import { ConditionType, WalletType } from './types';
import {
  registerWalletSchema, transferSchema, mintSchema, burnSchema, executeWaterfallSchema,
  executeReverseWaterfallSchema, createConditionalPaymentSchema, confirmDeliverySchema,
  releasePaymentSchema, refundPaymentSchema, disputePaymentSchema, resolveDisputeSchema,
  escrowFundsSchema, releaseEscrowedFundsSchema, burnEscrowedFundsSchema,
} from '../../api/src/schemas/index';

const address = '0x' + '1'.repeat(40);
const hash = '0x' + '2'.repeat(64);
const signedTransaction = '0x1234'; // Schema fixture only; no chain execution implied.
const idempotencyKey = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const schemas = new Map([
  ['/transfers/escrow', escrowFundsSchema], ['/transfers/release-escrow', releaseEscrowedFundsSchema], ['/transfers/burn-escrow', burnEscrowedFundsSchema],
  ['/admin/system/pause', z.object({}).strict()], ['/admin/system/propose-unpause', z.object({}).strict()], ['/admin/system/confirm-unpause', z.object({}).strict()],
  ['/wallets', registerWalletSchema], ['/transfers', transferSchema],
  ['/transfers/mint', mintSchema], ['/transfers/burn', burnSchema],
  ['/transfers/waterfall', executeWaterfallSchema], ['/transfers/reverse-waterfall', executeReverseWaterfallSchema],
  ['/payments', createConditionalPaymentSchema], [`/payments/${hash}/confirm-delivery`, confirmDeliverySchema],
  [`/payments/${hash}/release`, releasePaymentSchema], [`/payments/${hash}/cancel`, refundPaymentSchema],
  [`/payments/${hash}/dispute`, disputePaymentSchema], [`/payments/${hash}/resolve`, resolveDisputeSchema],
] as const);
let server: Server;
let client: CentralBankClient;
const requests: { path: string; body: any; apiKey: string | undefined }[] = [];

beforeAll(async () => {
  server = createServer(async (req, res) => {
    let raw = '';
    for await (const chunk of req) raw += chunk;
    const body = JSON.parse(raw || '{}');
    requests.push({ path: req.url!, body, apiKey: req.headers['x-api-key'] as string });
    if (req.method === 'GET' && req.url === `/transfers/escrow/cases/${hash}`) {
      res.setHeader('content-type', 'application/json');
      res.end(JSON.stringify({ success: true, data: { escrowId: hash, source: address, beneficiary: address, amount: '20', expiry: '0', state: 1 } }));
      return;
    }
    const schema = schemas.get(req.url!);
    const parsed = schema?.safeParse(body);
    res.setHeader('content-type', 'application/json');
    if (!parsed?.success) {
      res.writeHead(400).end(JSON.stringify({ error: { code: 'VALIDATION_ERROR', message: 'Invalid request' } }));
    } else {
      const data: Record<string, unknown> = { txHash: hash, blockNumber: 1 };
      if (req.url === '/admin/system/propose-unpause') data.action = 'unpause_proposed';
      if (req.url === '/transfers/escrow') data.escrowId = hash;
      res.end(JSON.stringify({ success: true, data }));
    }
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const port = (server.address() as { port: number }).port;
  client = new CentralBankClient({ apiUrl: `http://127.0.0.1:${port}`, apiKey: 'fixture-key' });
});
afterAll(async () => { if (server) await new Promise<void>((resolve) => server.close(() => resolve())); });

describe('actual SDK HTTP payloads against mounted gateway schemas', () => {
  it('sends complete wallet, issuance and signed-transfer requests and unwraps results', async () => {
    await client.registerWallet({ address, type: WalletType.BANK, kycHash: hash, idempotencyKey });
    expect(requests.at(-1)!.body.idempotencyKey).toBe(idempotencyKey);
    await client.mint({ to: address, amount: 100, justification: 'lab issuance', idempotencyKey });
    await client.burn({ from: address, amount: 1 });
    const result = await client.transfer({ from: address, to: address, amount: 2, signedTransaction, idempotencyKey });
    expect(result).toEqual({ txHash: hash, blockNumber: 1 });
    expect(requests.at(-1)).toMatchObject({ apiKey: 'fixture-key', body: { signedTransaction, idempotencyKey } });
    await client.executeWaterfall(address);
    await client.executeReverseWaterfall({ wallet: address, amount: 2 });
  });

  it('sends complete conditional-payment lifecycle requests', async () => {
    await client.createConditionalPayment({ payer: address, payee: address, amount: 2, conditionType: ConditionType.DELIVERY, conditionData: hash, expiresAt: 2000000000, signedTransaction });
    await client.confirmDelivery(hash, hash, address, signedTransaction);
    await client.releasePayment(hash, hash);
    await client.cancelPayment(hash, 'lab cancellation', address, signedTransaction);
    await client.disputePayment(hash, 'lab dispute reason', address, signedTransaction);
    await client.resolveDispute(hash, true, address, signedTransaction);
    expect(requests.at(-1)!.body).toEqual({ paymentId: hash, releaseToPayee: true, arbiter: address, signedTransaction });
  });

  it('uses immutable escrow case IDs and separate emergency proposal/confirmation calls', async () => {
    const placed = await client.placeEscrow({ account: address, beneficiary: address, amount: 20, expiry: 0, legalBasis: 'Lab case authority', idempotencyKey });
    expect(placed.escrowId).toBe(hash);
    expect(requests.at(-1)!.body.beneficiary).toBe(address);
    expect(await client.getEscrowCase(hash)).toMatchObject({ escrowId: hash, state: 1 });
    await client.releaseEscrow({ account: address, to: address, escrowId: hash, idempotencyKey });
    await client.burnEscrow({ account: address, escrowId: hash, idempotencyKey });
    await client.pauseLedger();
    expect((await client.proposeLedgerResume()).action).toBe('unpause_proposed');
    expect(requests.at(-1)!.path).toBe('/admin/system/propose-unpause');
    await client.confirmLedgerResume();
    expect(requests.at(-1)!.path).toBe('/admin/system/confirm-unpause');
    await expect(client.releaseEscrow({ account: address, to: address } as any)).rejects.toThrow('[VALIDATION_ERROR]');
  });

  it('propagates gateway validation failures instead of synthesizing a result', async () => {
    await expect(client.transfer({ from: address, to: address, amount: 2 } as any)).rejects.toThrow('[VALIDATION_ERROR] Invalid request');
    await expect(client.mint({ to: address, amount: 2 } as any)).rejects.toThrow('[VALIDATION_ERROR] Invalid request');
  });
});
