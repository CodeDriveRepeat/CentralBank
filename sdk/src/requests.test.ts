import { createServer, type Server } from 'node:http';
import { once } from 'node:events';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { CentralBankClient } from './client';
import { ConditionType, WalletType } from './types';
import {
  registerWalletSchema, transferSchema, mintSchema, burnSchema, executeWaterfallSchema,
  executeReverseWaterfallSchema, createConditionalPaymentSchema, confirmDeliverySchema,
  releasePaymentSchema, refundPaymentSchema, disputePaymentSchema, resolveDisputeSchema,
} from '../../api/src/schemas/index';

const address = '0x' + '1'.repeat(40);
const hash = '0x' + '2'.repeat(64);
const signedTransaction = '0x1234'; // Schema fixture only; no chain execution implied.
const idempotencyKey = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const schemas = new Map([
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
    const schema = schemas.get(req.url!);
    const parsed = schema?.safeParse(body);
    res.setHeader('content-type', 'application/json');
    if (!parsed?.success) {
      res.writeHead(400).end(JSON.stringify({ error: { code: 'VALIDATION_ERROR', message: 'Invalid request' } }));
    } else {
      res.end(JSON.stringify({ success: true, data: { txHash: hash, blockNumber: 1 } }));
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

  it('propagates gateway validation failures instead of synthesizing a result', async () => {
    await expect(client.transfer({ from: address, to: address, amount: 2 } as any)).rejects.toThrow('[VALIDATION_ERROR] Invalid request');
    await expect(client.mint({ to: address, amount: 2 } as any)).rejects.toThrow('[VALIDATION_ERROR] Invalid request');
  });
});
