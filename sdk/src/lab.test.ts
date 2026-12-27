import { describe, expect, it } from 'vitest';
import { Contract, Interface, JsonRpcProvider, Wallet, keccak256, toUtf8Bytes } from 'ethers';
import { randomUUID } from 'node:crypto';
import { setTimeout } from 'node:timers/promises';
import { CentralBankClient } from './client';
import { ConditionType, WalletType } from './types';

function assertLabUrl(value: string, port: string, pathname: string) {
  const url = new URL(value);
  if (url.protocol !== 'http:' || !['127.0.0.1', 'localhost'].includes(url.hostname) || url.port !== port || url.pathname !== pathname || url.username || url.password || url.search || url.hash) {
    throw new Error('SDK lab requires the expected loopback HTTP endpoint');
  }
}

function assertLabChain(chainId: bigint) {
  if (chainId !== 31337n) throw new Error('SDK lab requires chain ID 31337');
}

describe('lab isolation gates', () => {
  it('accepts expected loopback endpoints and rejects external or altered destinations', () => {
    expect(() => assertLabUrl('http://127.0.0.1:8545', '8545', '/')).not.toThrow();
    expect(() => assertLabUrl('http://localhost:3000/api/v1', '3000', '/api/v1')).not.toThrow();
    for (const value of ['https://localhost:8545', 'http://example.com:8545', 'http://127.0.0.1:8546', 'http://localhost:8545/remote', 'http://user@localhost:8545', 'http://localhost:8545?target=remote']) {
      expect(() => assertLabUrl(value, '8545', '/')).toThrow();
    }
    expect(() => assertLabUrl('http://example.com:3000/api/v1', '3000', '/api/v1')).toThrow();
  });
  it('rejects live chain IDs before transactions can be sent', () => {
    expect(() => assertLabChain(31337n)).not.toThrow();
    for (const chainId of [1n, 11155111n, 0n]) expect(() => assertLabChain(chainId)).toThrow('chain ID 31337');
  });
});

// Opt in only for a disposable lab; skipped tests are not runtime acceptance.
describe.skipIf(process.env.CENTRALBANK_SDK_INTEGRATION !== '1')('SDK against deployed modular lab gateway', () => {
  it('executes modular custody, immutable escrow and dual-authority global recovery', async () => {
    const rpcUrl = process.env.BLOCKCHAIN_RPC_URL || 'http://127.0.0.1:8545';
    const apiUrl = process.env.CENTRALBANK_SDK_API_URL || 'http://127.0.0.1:3000/api/v1';
    assertLabUrl(rpcUrl, '8545', '/');
    assertLabUrl(apiUrl, '3000', '/api/v1');
    const provider = new JsonRpcProvider(rpcUrl, undefined, { cacheTimeout: -1 });
    try {
      assertLabChain((await provider.getNetwork()).chainId);
      const tokenAddress = process.env.CONTRACT_TOKEN_LEDGER!;
      const paymentsAddress = process.env.CONTRACT_CONDITIONAL_PAYMENTS!;
      const emergencyAddress = process.env.CONTRACT_EMERGENCY_POLICY!;
      if (!tokenAddress || !paymentsAddress || !emergencyAddress) throw new Error('CONTRACT_TOKEN_LEDGER, CONTRACT_CONDITIONAL_PAYMENTS and CONTRACT_EMERGENCY_POLICY are required for the modular lab');
      expect(await provider.getCode(tokenAddress)).not.toBe('0x');
      expect(await provider.getCode(paymentsAddress)).not.toBe('0x');
      const issuer = new CentralBankClient({ apiUrl, apiKey: 'demo-ecb-key' });
      const registrar = new CentralBankClient({ apiUrl, apiKey: 'demo-psp-key' });
      const bankClient = new CentralBankClient({ apiUrl, apiKey: 'demo-bank-key' });
      const payer = Wallet.createRandom().connect(provider);
      const payee = Wallet.createRandom().address;
      const bank = Wallet.createRandom().address;
      const funding = await provider.getSigner(5);
      await (await funding.sendTransaction({ to: payer.address, value: 10n ** 18n })).wait();
      const kycHash = keccak256(toUtf8Bytes('disposable-sdk-lab'));
      await registrar.registerWallet({ address: bank, type: WalletType.BANK, kycHash });
      for (const address of [payer.address, payee]) await registrar.registerWallet({ address, type: WalletType.INDIVIDUAL, linkedBankAccount: bank, kycHash });
      const supplyBefore = BigInt((await issuer.getTotalSupply()).totalSupply);
      await issuer.mint({ to: payer.address, amount: 1000, justification: 'SDK disposable lab acceptance' });
      expect((await issuer.getWallet(payer.address)).balance).toBe('1000');
      const transferInterface = new Interface(['function transfer(address,uint256)']);
      const sign = async (to: string, data: string) => payer.signTransaction(await payer.populateTransaction({ to, data, gasLimit: 1500000n }));
      const raw = await sign(tokenAddress, transferInterface.encodeFunctionData('transfer', [payee, 100]));
      await bankClient.transfer({ from: payer.address, to: payee, amount: 100, signedTransaction: raw });
      expect((await issuer.getBalance(payer.address)).balance).toBe('900');
      expect((await issuer.getBalance(payee)).balance).toBe('100');
      await issuer.burn({ from: payer.address, amount: 50 });
      expect(BigInt((await issuer.getTotalSupply()).totalSupply)).toBe(supplyBefore + 950n);
      const token = new Contract(tokenAddress, ['function approve(address,uint256) returns(bool)'], payer);
      await (await token.getFunction('approve')(paymentsAddress, 200)).wait();
      const paymentInterface = new Interface(['function createConditionalPayment(address,uint256,uint8,bytes32,uint256,address,bytes32)', 'function confirmDelivery(bytes32,bytes32)']);
      const idempotencyKey = randomUUID();
      const proof = keccak256(toUtf8Bytes('SDK delivery proof'));
      const expiresAt = (await provider.getBlock('latest'))!.timestamp + 3600;
      const arbiter = await funding.getAddress();
      const creation = await sign(paymentsAddress, paymentInterface.encodeFunctionData('createConditionalPayment', [payee, 200, 1, proof, expiresAt, arbiter, keccak256(toUtf8Bytes(idempotencyKey))]));
      const created = await bankClient.createConditionalPayment({ payer: payer.address, payee, amount: 200, conditionType: ConditionType.DELIVERY, conditionData: proof, expiresAt, arbiter, idempotencyKey, signedTransaction: creation });
      expect((await bankClient.getPayment(created.paymentId)).payer.toLowerCase()).toBe(payer.address.toLowerCase());
      const confirmation = await sign(paymentsAddress, paymentInterface.encodeFunctionData('confirmDelivery', [created.paymentId, proof]));
      await bankClient.confirmDelivery(created.paymentId, proof, payer.address, confirmation);
      expect((await issuer.getBalance(payee)).balance).toBe('300');
      expect((await issuer.getBalance(payer.address)).balance).toBe('650');
      expect(BigInt((await issuer.getTotalSupply()).totalSupply)).toBe(supplyBefore + 950n);
      const placed = await issuer.placeEscrow({ account: payer.address, beneficiary: payee, amount: 50, expiry: 0, legalBasis: 'SDK lab release case', idempotencyKey: randomUUID() });
      const caseState = await issuer.getEscrowCase(placed.escrowId);
      expect(caseState.source.toLowerCase()).toBe(payer.address.toLowerCase());
      expect(caseState.beneficiary.toLowerCase()).toBe(payee.toLowerCase());
      expect(caseState.amount).toBe('50');
      expect(Number(caseState.state)).toBe(1);
      await expect(issuer.releaseEscrow({ account: bank, to: payee, escrowId: placed.escrowId, idempotencyKey: randomUUID() })).rejects.toThrow('Escrow source or beneficiary does not match the request');
      await expect(issuer.releaseEscrow({ account: payer.address, to: bank, escrowId: placed.escrowId, idempotencyKey: randomUUID() })).rejects.toThrow('Escrow source or beneficiary does not match the request');
      expect((await issuer.getBalance(payer.address)).balance).toBe('600');
      expect((await issuer.getBalance(payee)).balance).toBe('300');
      expect((await issuer.getBalance(bank)).balance).toBe('0');
      expect(BigInt((await issuer.getTotalSupply()).totalSupply)).toBe(supplyBefore + 950n);
      expect(Number((await issuer.getEscrowCase(placed.escrowId)).state)).toBe(1);
      await issuer.releaseEscrow({ account: payer.address, to: payee, escrowId: placed.escrowId, idempotencyKey: randomUUID() });
      expect(Number((await issuer.getEscrowCase(placed.escrowId)).state)).toBe(2);
      const burnCase = await issuer.placeEscrow({ account: payer.address, beneficiary: payee, amount: 30, expiry: 0, legalBasis: 'SDK lab burn case', idempotencyKey: randomUUID() });
      await issuer.burnEscrow({ account: payer.address, escrowId: burnCase.escrowId, idempotencyKey: randomUUID() });
      expect(Number((await issuer.getEscrowCase(burnCase.escrowId)).state)).toBe(3);
      expect((await issuer.getBalance(payer.address)).balance).toBe('570');
      expect((await issuer.getBalance(payee)).balance).toBe('350');
      expect(BigInt((await issuer.getTotalSupply()).totalSupply)).toBe(supplyBefore + 920n);
      const emergency = new Contract(emergencyAddress, ['function transfersPaused() view returns(bool)'], provider);
      // Respect the institutional mutation window before the recovery exercise.
      await setTimeout(61000);
      await issuer.pauseLedger();
      expect(await emergency.getFunction('transfersPaused')()).toBe(true);
      const proposed = await issuer.proposeLedgerResume();
      expect(proposed.action).toBe('unpause_proposed');
      expect(await emergency.getFunction('transfersPaused')()).toBe(true);
      await issuer.confirmLedgerResume();
      expect(await emergency.getFunction('transfersPaused')()).toBe(false);
      expect((await issuer.getBalance(payer.address)).balance).toBe('570');
      expect((await issuer.getBalance(payee)).balance).toBe('350');
      expect(BigInt((await issuer.getTotalSupply()).totalSupply)).toBe(supplyBefore + 920n);
      console.log(JSON.stringify({ sdkLab: 'passed', payer: payer.address, payee, bank, paymentId: created.paymentId, releasedEscrowId: placed.escrowId, burnedEscrowId: burnCase.escrowId, supplyDelta: '920', payerBalance: '570', payeeBalance: '350', ledgerPaused: false }));
    } finally { provider.destroy(); }
  }, 150000);
});
