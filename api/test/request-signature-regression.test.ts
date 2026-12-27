import { createHash, createHmac } from 'node:crypto';
import { afterEach, beforeAll, expect, it, vi } from 'vitest';
let middleware: any;
beforeAll(async () => {
  process.env.NODE_ENV = 'test'; process.env.MTLS_ENABLED = 'false';
  process.env.REQUIRE_HMAC_SIGNATURES = 'true';
  process.env.HMAC_SHARED_SECRET = 'fixture-shared-request-secret-32-characters';
  ({ requestSignature: middleware } = await import('../src/middleware/requestSignature.js'));
});
afterEach(() => vi.restoreAllMocks());
const now = Date.parse('2026-12-27T00:00:00Z');
function req(timestamp: number, nonce: string) {
  const rawBody = Buffer.from('{"fixture":true}');
  const canonical = ['v1', 'fixture-key', String(timestamp), nonce, 'POST', '/api/v1/transfers', createHash('sha256').update(rawBody).digest('hex')].join('\n');
  return { method: 'POST', path: '/transfers', originalUrl: '/api/v1/transfers', rawBody, headers: {
    'x-api-key': 'fixture-key', 'x-centralbank-timestamp': String(timestamp), 'x-centralbank-nonce': nonce,
    'x-centralbank-signature': `v1=${createHmac('sha256', process.env.HMAC_SHARED_SECRET!).update(canonical).digest('hex')}`,
  } };
}
const invoke = (request: any) => { let error: any; middleware(request, {}, (e: any) => { error = e; }); return error; };
it('retains future-dated request nonces for their complete acceptable timestamp window', () => {
  const clock = vi.spyOn(Date, 'now').mockReturnValue(now);
  const request = req(now + 299000, 'fixture-future-nonce-1234');
  expect(invoke(request)).toBeUndefined();
  clock.mockReturnValue(now + 301000);
  expect(invoke(request)?.message).toContain('nonce has already been used');
  clock.mockReturnValue(now + 599000);
  expect(invoke(request)?.message).toContain('nonce has already been used');
});
it('does not allow an extra Bearer header to bypass API-key request signing', () => {
  vi.spyOn(Date, 'now').mockReturnValue(now);
  const request = req(now, 'fixture-bearer-nonce-1234');
  (request.headers as any).authorization = 'Bearer invalid';
  request.headers['x-centralbank-signature'] = `v1=${'0'.repeat(64)}`;
  expect(invoke(request)?.message).toBe('Invalid request signature');
});
it('binds the request signature to its original URL and raw body', () => {
  vi.spyOn(Date, 'now').mockReturnValue(now);
  const request = req(now, 'fixture-body-nonce-1234');
  request.rawBody = Buffer.from('{"fixture":false}');
  expect(invoke(request)?.message).toBe('Invalid request signature');
  request.rawBody = Buffer.from('{"fixture":true}'); request.originalUrl += '?other=1';
  expect(invoke(request)?.message).toBe('Invalid request signature');
});
