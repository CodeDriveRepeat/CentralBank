import { afterEach, describe, expect, it, vi } from 'vitest';
import { blockchainService } from '../src/services/blockchain.js';
import { escrowFundsSchema, releaseEscrowedFundsSchema, burnEscrowedFundsSchema } from '../src/schemas/index.js';
import { randomUUID } from 'node:crypto';
const source = `0x${'a'.repeat(40)}`, beneficiary = `0x${'b'.repeat(40)}`, wrong = `0x${'c'.repeat(40)}`, id = `0x${'d'.repeat(64)}`;
const record = { source, beneficiary, amount: 100n, expiry: 0n, caseReferenceHash: id, documentHash: id, state: 1 };
afterEach(() => vi.restoreAllMocks());
describe('sole modular escrow input and immutable case binding', () => {
  it('requires placement beneficiary and retained request key', () => {
    const body = { account: source, amount: 100, legalBasis: 'Fixture case authority', expiry: 0, beneficiary, idempotencyKey: randomUUID() };
    expect(escrowFundsSchema.safeParse(body).success).toBe(true);
    for (const missing of ['beneficiary', 'idempotencyKey']) {
      const request = { ...body } as Record<string, unknown>; delete request[missing];
      expect(escrowFundsSchema.safeParse(request).success).toBe(false);
    }
  });
  it('requires escrow ID and retained request key on release and burn', () => {
    const body = { account: source, escrowId: id, idempotencyKey: randomUUID() };
    expect(burnEscrowedFundsSchema.safeParse(body).success).toBe(true);
    expect(releaseEscrowedFundsSchema.safeParse({ ...body, to: beneficiary }).success).toBe(true);
    for (const missing of ['escrowId', 'idempotencyKey']) {
      const request = { ...body } as Record<string, unknown>; delete request[missing];
      expect(burnEscrowedFundsSchema.safeParse(request).success).toBe(false);
      expect(releaseEscrowedFundsSchema.safeParse({ ...request, to: beneficiary }).success).toBe(false);
    }
  });
  it('blocks mismatched source and release beneficiary before contract submission', async () => {
    vi.spyOn(blockchainService, 'getEscrow').mockResolvedValue(record);
    const options = { escrowId: id, idempotencyKey: randomUUID() };
    await expect(blockchainService.releaseEscrowedFunds(wrong, beneficiary, undefined, undefined, options)).rejects.toThrow('does not match');
    await expect(blockchainService.releaseEscrowedFunds(source, wrong, undefined, undefined, options)).rejects.toThrow('does not match');
    await expect(blockchainService.burnEscrowedFunds(wrong, undefined, undefined, options)).rejects.toThrow('does not match');
  });
});
