import request from 'supertest';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { randomUUID } from 'node:crypto';

vi.mock('../src/middleware/common.js', async importOriginal => ({
  ...await importOriginal<typeof import('../src/middleware/common.js')>(),
  strictRateLimiter: (_req: unknown, _res: unknown, next: () => void) => next(),
}));

let app: any, blockchain: any, governance: any, auth: any;
let KeyRole: any;
const mint = { to: `0x${'a'.repeat(40)}`, amount: 100, justification: 'isolated test issuance' };
const post = (key: string, data: any, apiKey = 'demo-ecb-key') => request(app).post('/api/v1/transfers/mint').set('X-API-Key', apiKey).send({ ...mint, idempotencyKey: key, ...data });

beforeAll(async () => {
  process.env.NODE_ENV = 'test';
  process.env.MTLS_ENABLED = 'false';
  process.env.ALLOW_DEMO_IDENTITIES = 'true';
  const mod = await import('../src/services/governance.js');
  governance = mod.governanceService; KeyRole = mod.KeyRole;
  auth = await import('../src/middleware/auth.js');
  ({ blockchainService: blockchain } = await import('../src/services/blockchain.js'));
  vi.spyOn(blockchain, 'mint').mockResolvedValue({ txHash: 'fixture-confirmed', blockNumber: 1 });
  ({ app } = await import('../src/index.js'));
});

function token(keyId: string | undefined, institutionId: string, permissions = ['*']) {
  return auth.generateToken({ sub: 'fixture operator', institutionId, roles: ['ECB_ADMIN'], permissions, keyId });
}
function register(id = randomUUID(), institution = 'fixture-inst', expiresAt = Date.now() + 60000) {
  governance.registerKey({ keyId: id, publicKey: '0x11', role: KeyRole.ISSUING, ownerId: institution, expiresAt }, 'ecb-root-01');
  return id;
}

describe('CB-MVP-09 mounted authenticated idempotency', () => {
  it('replays only after authentication, authorization and validation, preserving 201', async () => {
    const key = randomUUID();
    const first = await post(key, {});
    expect(first.status).toBe(201);
    expect((await post(key, {})).status).toBe(201);
    const replay = await post(key, {});
    expect(replay.headers['x-idempotency-replayed']).toBe('true');
    expect(replay.body).toEqual(first.body);
    expect((await request(app).post('/api/v1/transfers/mint').send({ ...mint, idempotencyKey: key })).status).toBe(401);
    expect((await request(app).post('/api/v1/transfers/mint').set('Authorization', 'Bearer invalid').send({ ...mint, idempotencyKey: key })).status).toBe(401);
    expect((await post(key, {}, 'demo-bank-key')).status).toBe(403);
    expect((await post(key, { unexpected: 'field' })).status).toBe(400);
    expect((await post(key, { amount: 101 })).status).toBe(409);
  });

  it('separates institutions and HTTP method/route, and canonicalizes object ordering', async () => {
    const key = randomUUID();
    const a = await post(key, {});
    const before = blockchain.mint.mock.calls.length;
    expect((await post(key, {}, 'demo-ncb-de-key')).status).toBe(201);
    expect(blockchain.mint.mock.calls.length).toBe(before + 1);
    const reordered = await request(app).post('/api/v1/transfers/mint').set('X-API-Key', 'demo-ecb-key').send({ idempotencyKey: key, justification: mint.justification, amount: mint.amount, to: mint.to });
    expect(reordered.status).toBe(201); expect(reordered.body).toEqual(a.body);
    vi.spyOn(blockchain, 'burn').mockResolvedValue({ txHash: 'burn-fixture', blockNumber: 1 });
    const burn = await request(app).post('/api/v1/transfers/burn').set('X-API-Key', 'demo-ecb-key').send({ from: mint.to, amount: 100, idempotencyKey: key });
    expect(burn.status).toBe(200); expect(burn.body.data.txHash).toBe('burn-fixture');
  });

  it('reserves pending operations before execution and replays their failures', async () => {
    const key = randomUUID();
    let release!: () => void;
    let began!: () => void;
    const started = new Promise<void>(resolve => { began = resolve; });
    blockchain.mint.mockImplementationOnce(async () => { began(); await new Promise<void>(resolve => { release = resolve; }); return { txHash: 'pending-fixture' }; });
    const first = post(key, {}).then(result => result);
    await started;
    expect((await post(key, {})).status).toBe(409);
    release(); expect((await first).status).toBe(201);
    expect((await post(key, {})).body.data.txHash).toBe('pending-fixture');
    const failedKey = randomUUID();
    blockchain.mint.mockRejectedValueOnce(new Error('fixture uncertain outcome'));
    expect((await post(failedKey, {})).status).toBe(500);
    const calls = blockchain.mint.mock.calls.length;
    expect((await post(failedKey, {})).status).toBe(500);
    expect(blockchain.mint.mock.calls.length).toBe(calls);
  });
});

describe('CB-MVP-09 credential lifecycle and key uniqueness', () => {
  it('exposes sanitized identity and rejects absent, unknown or mismatched JWT key IDs', async () => {
    const result = await request(app).get('/api/v1/auth/me').set('X-API-Key', 'demo-ecb-key');
    expect(result.status).toBe(200); expect(result.body.data.institutionId).toBe('ecb-core');
    expect(result.body.data).not.toHaveProperty('token'); expect(result.body.data).not.toHaveProperty('publicKey');
    expect((await request(app).get('/api/v1/auth/me')).status).toBe(401);
    for (const bearer of [token(undefined, 'fixture-inst'), token('missing-key', 'fixture-inst'), token('demo-ecb-key', 'wrong-owner')]) {
      expect((await request(app).get('/api/v1/auth/me').set('Authorization', `Bearer ${bearer}`)).status).toBe(401);
    }
  });

  it('rejects revoked and expired JWTs centrally on routes with no key-role middleware', async () => {
    const id = register(); const bearer = token(id, 'fixture-inst');
    expect((await request(app).get('/api/v1/auth/me').set('Authorization', `Bearer ${bearer}`)).status).toBe(200);
    governance.revokeKey(id, 'fixture revocation', 'ecb-root-01');
    expect((await request(app).get('/api/v1/auth/me').set('Authorization', `Bearer ${bearer}`)).status).toBe(401);
    const expiry = Date.now() + 1000, expiring = register(randomUUID(), 'expiry-inst', expiry);
    const expiringToken = token(expiring, 'expiry-inst');
    const clock = vi.spyOn(Date, 'now').mockReturnValue(expiry);
    expect((await request(app).get('/api/v1/auth/me').set('Authorization', `Bearer ${expiringToken}`)).status).toBe(401);
    clock.mockRestore();
  });

  it('does not resurrect lifecycle records through registration or mutable reads', () => {
    const id = register(); governance.revokeKey(id, 'fixture revocation', 'ecb-root-01');
    const original = governance.getKey(id);
    expect(() => register(id)).toThrow('Key ID already exists');
    const copy = governance.getKey(id); copy.status = 'ACTIVE';
    expect(governance.getKey(id)).toEqual(original);
    expect(() => governance.rotateKey(id, '0x22', 'ecb-root-01')).toThrow();
    const manager = register(); governance.revokeKey(manager, 'fixture', 'ecb-root-01');
    expect(() => governance.revokeKey(register(), 'unauthorized fixture', manager)).toThrow();
  });

  it('rejects revoked or expired authorizers for register, rotate and revoke', () => {
    for (const state of ['revoked', 'expired']) {
      const expiry = Date.now() + 1000;
      const manager = register(randomUUID(), 'manager', expiry);
      const target = register();
      if (state === 'revoked') governance.revokeKey(manager, 'fixture', 'ecb-root-01');
      const clock = state === 'expired' ? vi.spyOn(Date, 'now').mockReturnValue(expiry) : undefined;
      const input = { keyId: randomUUID(), publicKey: '0x22', role: KeyRole.WALLET, ownerId: 'manager', expiresAt: expiry + 60000 };
      expect(() => governance.registerKey(input, manager)).toThrow();
      expect(() => governance.rotateKey(target, '0x22', manager)).toThrow();
      expect(() => governance.revokeKey(target, 'fixture', manager)).toThrow();
      clock?.mockRestore();
    }
  });

  it('rejects revoked API keys even when the route has no explicit key-role check', async () => {
    governance.revokeKey('demo-psp-key', 'fixture revocation', 'ecb-root-01');
    expect((await request(app).get('/api/v1/auth/me').set('X-API-Key', 'demo-psp-key')).status).toBe(401);
  });
});
