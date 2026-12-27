import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import cspRouter from '../src/csp/routes/ecb.routes.js';
import { governanceService } from '../src/services/governance.js';

const app = express();
app.use(cspRouter);

describe('CSP demonstration key inventory', () => {
  it('returns registry keys rather than audit events for authorized demo identities', async () => {
    for (const role of ['SYSTEM_ADMIN', 'AUDITOR']) {
      const res = await request(app).get('/ecb/keys')
        .set('X-SSL-Client-Subject', `test:${role}:demo`)
        .set('X-SSL-Client-Fingerprint', 'test-fingerprint');
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ keys: governanceService.listKeys(), total: governanceService.listKeys().length });
      expect(res.body.events).toBeUndefined();
    }
  });

  it('preserves missing identity and insufficient role rejection', async () => {
    expect((await request(app).get('/ecb/keys')).status).toBe(401);
    const res = await request(app).get('/ecb/keys')
      .set('X-SSL-Client-Subject', 'test:ECB_OPERATOR:demo')
      .set('X-SSL-Client-Fingerprint', 'test-fingerprint');
    expect(res.status).toBe(403);
  });
});
