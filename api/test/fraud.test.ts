import request from 'supertest';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

let app: any, fraud: any;
const tx = { amount: 200001, from: `0x${'a'.repeat(40)}`, to: `0x${'b'.repeat(40)}` };
const analyze = (body = tx, key = 'demo-ecb-key') => request(app).post('/api/v1/fraud/analyze').set('X-API-Key', key).send(body);

beforeAll(async () => {
  process.env.NODE_ENV = 'test';
  process.env.ALLOW_DEMO_IDENTITIES = 'true';
  process.env.MTLS_ENABLED = 'false';
  ({ fraudService: fraud } = await import('../src/services/fraud.js'));
  vi.spyOn(fraud, 'createAlert').mockResolvedValue('isolated-alert');
  vi.spyOn(fraud, 'overrideAlert').mockResolvedValue(true);
  ({ app } = await import('../src/index.js'));
});
beforeEach(() => vi.clearAllMocks());

describe('authenticated fraud endpoints', () => {
  it('creates a high-amount alert through the actual authenticated route', async () => {
    const response = await analyze();
    expect(response.status).toBe(201);
    expect(response.body).toEqual({ id: 'isolated-alert' });
    expect(fraud.createAlert).toHaveBeenCalledExactlyOnceWith(tx.amount, tx.from, tx.to);
  });
  it('returns no alert at the threshold without calling storage', async () => {
    expect((await analyze({ ...tx, amount: 200000 })).status).toBe(204);
    expect(fraud.createAlert).not.toHaveBeenCalled();
  });
  it('rejects anonymous and unpermitted callers before creating alerts', async () => {
    expect((await request(app).post('/api/v1/fraud/analyze').send(tx)).status).toBe(401);
    expect((await analyze(tx, 'demo-psp-key')).status).toBe(403);
    expect(fraud.createAlert).not.toHaveBeenCalled();
  });
  it('overrides with an authorized credential and the mounted response schema', async () => {
    const response = await request(app).post('/api/v1/fraud/alerts/isolated-alert/override')
      .set('X-API-Key', 'demo-ecb-key').send({ agent_id: 'fixture-reviewer', reason: 'authorized reference override' });
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ success: true, data: { id: 'isolated-alert', status: 'overridden', overridden_by: 'fixture-reviewer', overridden_at: expect.any(String) } });
    expect(fraud.overrideAlert).toHaveBeenCalledExactlyOnceWith('isolated-alert', 'fixture-reviewer', 'authorized reference override');
  });
  it('preserves validation and storage failure errors', async () => {
    expect((await analyze({ ...tx, amount: -1 })).status).toBe(400);
    expect(fraud.createAlert).not.toHaveBeenCalled();
    fraud.createAlert.mockRejectedValueOnce(new Error('isolated persistence failure'));
    expect((await analyze()).status).toBe(500);
  });
});
