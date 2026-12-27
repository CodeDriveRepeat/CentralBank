// Supplemental reference-MVP acceptance against the isolated, deployed modular gateway.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { randomUUID } from 'node:crypto';
import { setTimeout } from 'node:timers/promises';
const require = createRequire(new URL('../api/package.json', import.meta.url));
const { JsonRpcProvider, Wallet, Interface, parseEther, keccak256, toUtf8Bytes } = require('ethers');
const jwt = require('jsonwebtoken');
const env = require('dotenv').parse(await readFile(new URL('../api/.env.lab', import.meta.url)));
const base = process.env.API_URL || 'http://127.0.0.1:3000';
for (const endpoint of [base, env.BLOCKCHAIN_RPC_URL]) {
  const url = new URL(endpoint);
  assert.equal(url.protocol, 'http:');
  assert.ok(['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname), 'Acceptance requires loopback endpoints');
}
assert.equal(env.NODE_ENV, 'development');
// Query fresh nonces between rapidly mined successful and reverted lab transactions.
const provider = new JsonRpcProvider(env.BLOCKCHAIN_RPC_URL, undefined, { cacheTimeout: -1 });
assert.equal((await provider.getNetwork()).chainId, 31337n);
const payer = Wallet.createRandom().connect(provider);
const payee = Wallet.createRandom().connect(provider);
const bank = Wallet.createRandom().address;
const funder = await provider.getSigner(5);
await (await funder.sendTransaction({ to: payer.address, value: parseEther('1') })).wait();
const token = new Interface(['function transfer(address,uint256) returns (bool)']);
async function api(path, key, body, expected = 200, bearer) {
  const response = await fetch(base + '/api/v1' + path, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { 'Content-Type': 'application/json', ...(key ? { 'X-API-Key': key } : {}), ...(bearer ? { Authorization: 'Bearer ' + bearer } : {}) },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const result = await response.json();
  assert.equal(response.status, expected, path + ': ' + JSON.stringify(result));
  return result.data;
}
const balance = async address => BigInt((await api('/transfers/balance/' + address, 'demo-bank-key')).balance);
const supply = async () => BigInt((await api('/transfers/total-supply', 'demo-bank-key')).totalSupply);
async function signedTransfer(amount) {
  return payer.signTransaction(await payer.populateTransaction({ to: env.CONTRACT_TOKEN_LEDGER, data: token.encodeFunctionData('transfer', [payee.address, amount]), gasLimit: 300000n }));
}
for (const [wallet, walletType, linkedBankAccount] of [[bank, 'BANK'], [payer.address, 'INDIVIDUAL', bank], [payee.address, 'INDIVIDUAL', bank]]) {
  await api('/wallets', 'demo-psp-key', { wallet, walletType, ...(linkedBankAccount ? { linkedBankAccount } : {}), kycHash: keccak256(toUtf8Bytes(randomUUID())), idempotencyKey: randomUUID() }, 201);
}
await api('/transfers/mint', 'demo-ecb-key', { to: payer.address, amount: 5000, justification: 'Isolated MVP security acceptance', idempotencyKey: randomUUID() }, 201);
const initialSupply = await supply();
const payload = { from: payer.address, to: payee.address, amount: 100, idempotencyKey: randomUUID(), signedTransaction: await signedTransfer(100) };
const receipt = await api('/transfers', 'demo-bank-key', payload, 201);
assert.ok(receipt.txHash);
assert.equal(await balance(payer.address), 4900n);
assert.equal(await balance(payee.address), 100n);
assert.equal(await supply(), initialSupply);
assert.equal((await api('/transfers', 'demo-bank-key', payload, 201)).txHash, receipt.txHash);
await api('/transfers', null, payload, 401);
await api('/transfers', null, payload, 401, 'invalid');
await api('/transfers', 'demo-bank-key', { ...payload, amount: 101 }, 409);
const { signedTransaction: _signed, ...unsigned } = payload;
await api('/transfers', 'demo-bank-key', { ...unsigned, idempotencyKey: randomUUID() }, 400);
await api('/transfers/mint', 'demo-bank-key', { to: payer.address, amount: 1, justification: 'Unauthorized acceptance attempt', idempotencyKey: randomUUID() }, 403);
assert.equal(await balance(payer.address), 4900n);
assert.equal(await balance(payee.address), 100n);
console.log('PASS CB-MVP-03/04/05/09: registered fixtures, payer custody, supply conservation, authenticated replay and rejection');
await api('/transfers/freeze', 'demo-ecb-key', { account: payer.address, reason: 'Isolated MVP freeze acceptance' });
assert.equal((await api('/transfers/frozen/' + payer.address, 'demo-bank-key')).isFrozen, true);
await api('/transfers', 'demo-bank-key', { ...payload, idempotencyKey: randomUUID(), signedTransaction: await signedTransfer(100) }, 500);
assert.equal(await balance(payer.address), 4900n);
await api('/transfers/unfreeze', 'demo-ecb-key', { account: payer.address });
await api('/admin/system/pause', 'demo-ecb-key', {});
assert.equal((await api('/admin/system/status', 'demo-ecb-key')).token.isPaused, true);
await api('/transfers', 'demo-bank-key', { ...payload, idempotencyKey: randomUUID(), signedTransaction: await signedTransfer(100) }, 500);
assert.equal(await balance(payer.address), 4900n);
assert.equal(await supply(), initialSupply);
await api('/transfers/mint', 'demo-ecb-key', { to: payer.address, amount: 1, justification: 'Paused issuance rejection', idempotencyKey: randomUUID() }, 500);
await api('/transfers/burn', 'demo-ecb-key', { from: payer.address, amount: 1, idempotencyKey: randomUUID() }, 500);
assert.equal(await balance(payer.address), 4900n);
assert.equal(await supply(), initialSupply);
await api('/admin/system/propose-unpause', 'demo-ecb-key', {});
await api('/admin/system/confirm-unpause', 'demo-ecb-key', {});
await api('/transfers', 'demo-bank-key', { ...payload, idempotencyKey: randomUUID(), signedTransaction: await signedTransfer(100) }, 201);
assert.equal(await balance(payer.address), 4800n);
assert.equal(await balance(payee.address), 200n);
console.log('PASS CB-MVP-08: freeze/pause rejection preserves balances and recovery restores transfer');
const keyId = 'mvp-fixture-' + randomUUID();
await api('/governance/keys', 'demo-ecb-key', { keyId, publicKey: '0x11', role: 'PARTICIPANT', ownerId: 'mvp-fixture', expiresAt: Date.now() + 3600000 }, 201);
const bearer = jwt.sign({ sub: 'MVP fixture', institutionId: 'mvp-fixture', roles: ['BANK_OPERATOR'], permissions: ['read'], keyId }, env.JWT_SECRET, { algorithm: 'HS256', issuer: env.JWT_ISSUER, audience: env.JWT_AUDIENCE, expiresIn: '5m' });
await api('/transfers/balance/' + payer.address, null, undefined, 200, bearer);
await api('/governance/keys/' + keyId + '/revoke', 'demo-ecb-key', { keyId, reason: 'MVP fixture cleanup' });
await api('/transfers/balance/' + payer.address, null, undefined, 401, bearer);
const correlation = 'mvp-audit-' + randomUUID();
const rejected = await fetch(base + '/api/v1/transfers/total-supply', { headers: { 'X-Correlation-Id': correlation } });
assert.equal(rejected.status, 401);
await rejected.text();
let audit;
for (let attempt = 0; attempt < 10; attempt++) {
  audit = await api('/audit/transactions/' + correlation, 'demo-ecb-key');
  if (audit.events.some(event => event.action === 'API_REQUEST_COMPLETED' && event.result === 'failure' && event.details.statusCode === 401)) break;
  await setTimeout(50);
}
assert.ok(audit.events.some(event => event.action === 'API_REQUEST_COMPLETED' && event.result === 'failure' && event.details.statusCode === 401));
const oversized = await fetch(base + '/api/v1/transfers/total-supply', { headers: { 'X-Correlation-Id': 'x'.repeat(129) } });
assert.equal(oversized.status, 401);
assert.match(oversized.headers.get('X-Correlation-Id'), /^[0-9a-f-]{36}$/);
await oversized.text();
await api('/audit/transactions/' + correlation, 'demo-bank-key', undefined, 403);
console.log('PASS CB-MVP-09/13: registered JWT revocation and correlated real rejection audit');
console.log(JSON.stringify({ status: 'PASS', chainId: '31337', token: env.CONTRACT_TOKEN_LEDGER, registeredWallets: [bank, payer.address, payee.address], transferTx: receipt.txHash, correlation, timestamp: new Date().toISOString() }));
provider.destroy();
