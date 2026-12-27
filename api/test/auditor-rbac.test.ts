import request from 'supertest';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { randomUUID } from 'node:crypto';
let app: any, auth: any, governance: any, KeyRole: any;
beforeAll(async () => {
  process.env.NODE_ENV = 'test'; process.env.MTLS_ENABLED = 'false'; process.env.ALLOW_DEMO_IDENTITIES = 'true';
  ({ governanceService: governance, KeyRole } = await import('../src/services/governance.js'));
  auth = await import('../src/middleware/auth.js');
  const { blockchainService: chain } = await import('../src/services/blockchain.js');
  vi.spyOn(chain, 'getBlockNumber').mockResolvedValue(1);
  vi.spyOn(chain, 'totalSupply').mockResolvedValue('100');
  vi.spyOn(chain, 'isPaused').mockResolvedValue(false);
  vi.spyOn(chain, 'getGasPrice').mockResolvedValue('1');
  vi.spyOn(chain, 'getOperatorAddress').mockReturnValue(`0x${'1'.repeat(40)}`);
  const { auditService } = await import('../src/services/audit.js');
  vi.spyOn(auditService, 'queryLogs').mockResolvedValue({ logs: [], total: 0 });
  ({ app } = await import('../src/index.js'));
});
function token(roles: string[], permissions: string[]) {
  const id = randomUUID();
  governance.registerKey({ keyId: id, publicKey: '0x11', role: KeyRole.WALLET, ownerId: id, expiresAt: Date.now() + 60000 }, 'ecb-root-01');
  return { id, bearer: auth.generateToken({ sub: 'isolated reviewer', institutionId: id, roles, permissions, keyId: id }) };
}
describe('auditor read-only boundary', () => {
  it('authenticates demo identity and permits status and audit reads with a WALLET key', async () => {
    const result = await request(app).get('/api/v1/auth/me').set('X-API-Key', 'demo-auditor-key');
    expect(result.status).toBe(200); expect(result.body.data.roles).toEqual(['AUDITOR']);
    expect(result.body.data.permissions).toEqual(['read', 'audit_read']);
    expect(governance.getKey('demo-auditor-key').role).toBe(KeyRole.WALLET);
    for (const path of ['/admin/system/status', '/audit/logs']) {
      expect((await request(app).get(`/api/v1${path}`).set('X-API-Key', 'demo-auditor-key')).status).toBe(200);
    }
  });
  it('requires read permissions and denies other institutional roles global status or audit access', async () => {
    const { bearer } = token(['AUDITOR'], []);
    for (const path of ['/admin/system/status', '/audit/logs', '/audit/summary']) {
      expect((await request(app).get(`/api/v1${path}`).set('Authorization', `Bearer ${bearer}`)).status).toBe(403);
    }
    for (const role of ['BANK_OPERATOR', 'PSP_OPERATOR']) {
      const identity = token([role], ['*']);
      for (const path of ['/admin/system/status', '/audit/logs']) {
        expect((await request(app).get(`/api/v1${path}`).set('Authorization', `Bearer ${identity.bearer}`)).status).toBe(403);
      }
    }
    expect((await request(app).get('/api/v1/audit/logs').set('X-API-Key', 'demo-ncb-de-key')).status).toBe(403);
  });
  it('rejects all writes even for wildcard permissions and mixed administrative roles', async () => {
    const { bearer } = token(['AUDITOR', 'ECB_ADMIN'], ['*']);
    for (const path of ['/transfers/mint', '/transfers/burn', '/transfers', '/transfers/freeze', '/transfers/unfreeze', '/transfers/escrow', '/transfers/release-escrow', '/transfers/burn-escrow', '/transfers/waterfall', '/admin/system/pause', '/admin/system/propose-unpause', '/admin/system/confirm-unpause', '/admin/roles/grant', '/governance/keys', '/wallets', '/payments', '/fraud/analyze', '/fraud/alerts/fixture/override']) {
      const response = await request(app).post(`/api/v1${path}`).set('Authorization', `Bearer ${bearer}`).send({});
      expect(response.status, path).toBe(403); expect(response.body.error.message).toContain('read-only');
    }
    expect((await request(app).post('/api/v1/wallets').set('X-API-Key', 'demo-auditor-key').send({})).status).toBe(403);
  });
  it('enforces institutional write roles even with wildcard permissions', async () => {
    const walletRoutes = ['/wallets', '/wallets/0x1111111111111111111111111111111111111111/deactivate', '/wallets/0x1111111111111111111111111111111111111111/reactivate'];
    const bankRoutes = ['/transfers', '/payments', '/payments/0x' + '1'.repeat(64) + '/confirm-delivery', '/payments/0x' + '1'.repeat(64) + '/release', '/payments/0x' + '1'.repeat(64) + '/cancel', '/payments/0x' + '1'.repeat(64) + '/dispute', '/payments/0x' + '1'.repeat(64) + '/resolve'];
    for (const role of ['BANK_OPERATOR', 'NCB_OPERATOR', 'PSP_OPERATOR']) {
      const { bearer } = token([role], ['*']);
      const paths = role === 'BANK_OPERATOR' ? walletRoutes : role === 'PSP_OPERATOR' ? [...bankRoutes, '/transfers/waterfall', '/transfers/reverse-waterfall'] : [...walletRoutes, ...bankRoutes];
      for (const path of paths) {
        const response = await request(app).post(`/api/v1${path}`).set('Authorization', `Bearer ${bearer}`).send({});
        expect(response.status, `${role} ${path}`).toBe(403);
        expect(response.body.error.message).toContain('Required roles');
      }
      if (role !== 'PSP_OPERATOR') {
        expect((await request(app).put('/api/v1/wallets/0x1111111111111111111111111111111111111111/linked-bank').set('Authorization', `Bearer ${bearer}`).send({})).status).toBe(403);
      }
    }
  });
  it('rejects invalid JWT signatures and revoked auditor keys', async () => {
    const { id, bearer } = token(['AUDITOR'], ['read', 'audit_read']);
    expect((await request(app).get('/api/v1/auth/me').set('Authorization', `Bearer ${bearer}invalid`)).status).toBe(401);
    governance.revokeKey(id, 'fixture revocation', 'ecb-root-01');
    expect((await request(app).get('/api/v1/admin/system/status').set('Authorization', `Bearer ${bearer}`)).status).toBe(401);
  });
});
