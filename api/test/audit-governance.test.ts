import express from 'express';
import request from 'supertest';
import fs from 'fs';
import { Readable } from 'stream';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../src/utils/logger.js', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
  logAuditEvent: vi.fn(),
}));
vi.mock('../src/config/index.js', () => ({ config: { nodeEnv: 'test' } }));
// Exercise route handlers and validation without requiring a chain or institutional PKI.
vi.mock('../src/middleware/auth.js', () => ({
  authenticate: (req: any, res: any, next: any) => {
    if (!req.header('x-test-admin')) return res.sendStatus(401);
    req.auth = { institutionId: 'test', keyId: 'ecb-root-01' };
    next();
  },
  requireRole: () => (_req: any, _res: any, next: any) => next(),
  requirePermission: () => (_req: any, _res: any, next: any) => next(),
  validateKeyRole: () => (_req: any, _res: any, next: any) => next(),
}));
vi.mock('../src/middleware/common.js', () => ({
  strictRateLimiter: (_req: any, _res: any, next: any) => next(),
}));

import auditRouter from '../src/routes/audit.js';
import governanceRouter from '../src/routes/governance.js';
import { errorHandler } from '../src/middleware/errors.js';
import { auditService } from '../src/services/audit.js';
import { governanceService, KeyRole, KeyStatus } from '../src/services/governance.js';

const app = express();
app.use(express.json());
app.use('/audit', auditRouter);
app.use('/governance', governanceRouter);
app.use(errorHandler);
const now = Date.parse('2026-12-27T00:00:00Z');
const event = (hours: number, action: string, result = 'success', resourceId = 'tx-1') => ({
  timestamp: new Date(now - hours * 3600000).toISOString(), actor: 'operator', action, result, resourceId,
});

function logLines(lines: string[]) {
  vi.spyOn(fs.promises, 'access').mockResolvedValue(undefined);
  vi.spyOn(fs, 'createReadStream').mockImplementation(() => Readable.from(lines.map(line => line + '\n')) as any);
}

beforeEach(() => { vi.spyOn(Date, 'now').mockReturnValue(now); });
afterEach(() => vi.restoreAllMocks());

describe('audit reads real events', () => {
  beforeEach(() => logLines([
    JSON.stringify(event(0.5, 'TRANSACTION_COMPLETED')),
    JSON.stringify({ ...event(2, 'TRANSACTION_FAILED', 'failure', 'other'), correlationId: 'tx-1' }),
    JSON.stringify(event(30, 'TOKENS_MINTED', 'success', 'other')),
    JSON.stringify(event(200, 'WALLET_REGISTERED', 'success', 'other')),
  ]));

  it('returns only the requested transaction and exposes its real total', async () => {
    const res = await request(app).get('/audit/transactions/tx-1').set('x-test-admin', '1');
    expect(res.status).toBe(200);
    expect(res.body.data.events.map((entry: any) => entry.action)).toEqual(['TRANSACTION_COMPLETED', 'TRANSACTION_FAILED']);
    expect(res.body.data.pagination.total).toBe(2);
    const missing = await request(app).get('/audit/transactions/missing').set('x-test-admin', '1');
    expect(missing.body.data.events).toEqual([]);
  });

  it('aggregates type, result and time windows from the log', async () => {
    const res = await request(app).get('/audit/summary').set('x-test-admin', '1');
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({
      totalEvents: 4,
      eventsByType: { TRANSACTION_COMPLETED: 1, TRANSACTION_FAILED: 1, TOKENS_MINTED: 1, WALLET_REGISTERED: 1 },
      eventsByResult: { success: 3, failure: 1 },
      recentActivity: { lastHour: 1, lastDay: 2, lastWeek: 3 },
    });
  });

  it('validates and coerces Express 5 query parameters before paginating', async () => {
    const res = await request(app).get('/audit/logs?limit=1&offset=1&correlationId=tx-1').set('x-test-admin', '1');
    expect(res.status).toBe(200);
    expect(res.body.data.logs[0].action).toBe('TRANSACTION_FAILED');
    expect(res.body.data.pagination).toEqual({ limit: 1, offset: 1, total: 2 });
    for (const query of ['limit=1.5', 'offset=-1', 'startDate=invalid', 'unknown=value']) {
      const bad = await request(app).get(`/audit/logs?${query}`).set('x-test-admin', '1');
      expect(bad.status).toBe(400);
      expect(bad.body.error.details.length).toBeGreaterThan(0);
    }
  });

  it('does not bypass authentication on either audit or key listing', async () => {
    for (const route of ['/audit/logs', '/audit/summary', '/audit/transactions/tx-1', '/governance/keys']) {
      expect((await request(app).get(route)).status).toBe(401);
    }
  });
});

describe('audit failure handling', () => {
  it('returns empty results for a log that has not been created', async () => {
    vi.spyOn(fs.promises, 'access').mockRejectedValue(Object.assign(new Error('missing'), { code: 'ENOENT' }));
    expect(await auditService.queryLogs({ limit: 10, offset: 0 })).toEqual({ logs: [], total: 0 });
    expect((await auditService.getSummary()).totalEvents).toBe(0);
  });

  it('reports unreadable or corrupt audit data instead of inventing an empty result', async () => {
    vi.spyOn(fs.promises, 'access').mockRejectedValue(Object.assign(new Error('denied'), { code: 'EACCES' }));
    expect((await request(app).get('/audit/summary').set('x-test-admin', '1')).status).toBe(500);
    vi.restoreAllMocks();
    logLines(['{malformed']);
    expect((await request(app).get('/audit/transactions/tx-1').set('x-test-admin', '1')).status).toBe(500);
  });

  it('fails explicitly at the scan limit rather than returning a partial total', async () => {
    logLines(Array(100001).fill(''));
    await expect(auditService.getSummary()).rejects.toThrow('Audit scan limit reached');
  });
});

describe('key inventory', () => {
  it('lists registered and revoked metadata without exposing mutable store objects', async () => {
    governanceService.registerKey({ keyId: 'inventory-test', publicKey: '0x1234', role: KeyRole.WALLET, ownerId: 'test', expiresAt: now + 100000 }, 'ecb-root-01');
    governanceService.revokeKey('inventory-test', 'test revocation', 'ecb-root-01');
    const res = await request(app).get('/governance/keys').set('x-test-admin', '1');
    expect(res.status).toBe(200);
    expect(res.body.data).toContainEqual(expect.objectContaining({ keyId: 'inventory-test', status: KeyStatus.REVOKED, revocationReason: 'test revocation' }));
    const keys = governanceService.listKeys();
    keys.find(key => key.keyId === 'inventory-test')!.status = KeyStatus.ACTIVE;
    expect(governanceService.getKey('inventory-test')!.status).toBe(KeyStatus.REVOKED);
  });
});
