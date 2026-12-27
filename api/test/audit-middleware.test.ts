import { EventEmitter } from 'node:events';
import { describe, expect, it, vi } from 'vitest';
vi.mock('../src/utils/logger.js', () => ({ logAuditEvent: vi.fn() }));
import { logAuditEvent } from '../src/utils/logger.js';
import { auditMiddleware, getCorrelationId } from '../src/middleware/audit.js';

function request(header: unknown) {
  const req = { headers: { 'x-correlation-id': header }, method: 'GET', path: '/transfers/total-supply' } as any;
  const res = Object.assign(new EventEmitter(), { statusCode: 401, setHeader: vi.fn() });
  const next = vi.fn();
  auditMiddleware(req, res as any, next);
  return { req, res, next };
}

describe('bounded request audit correlation', () => {
  it('retains a valid correlation through the real rejected completion outcome', () => {
    vi.clearAllMocks();
    const { req, res, next } = request('mvp-audit:fixture.1');
    expect(next).toHaveBeenCalledOnce();
    expect(res.setHeader).toHaveBeenCalledWith('X-Correlation-Id', 'mvp-audit:fixture.1');
    res.emit('finish');
    expect(getCorrelationId(req)).toBe('mvp-audit:fixture.1');
    expect(logAuditEvent).toHaveBeenLastCalledWith(expect.objectContaining({
      action: 'API_REQUEST_COMPLETED', resourceId: 'mvp-audit:fixture.1', result: 'failure',
      details: expect.objectContaining({ statusCode: 401 }),
    }), { correlationId: 'mvp-audit:fixture.1' });
  });

  it('replaces oversized, malformed, multiple or absent headers with a UUID', () => {
    for (const header of ['a'.repeat(129), 'space value', 'line\nbreak', ['one', 'two'], undefined, '']) {
      const { req, res } = request(header);
      const correlation = getCorrelationId(req);
      expect(correlation).toMatch(/^[0-9a-f-]{36}$/);
      expect(res.setHeader).toHaveBeenCalledWith('X-Correlation-Id', correlation);
    }
    expect(getCorrelationId(request('a'.repeat(128)).req)).toBe('a'.repeat(128));
  });

  it('records success and transport errors with matching correlation', () => {
    vi.clearAllMocks();
    const { res } = request('transport-error');
    res.statusCode = 200;
    res.emit('finish');
    expect(logAuditEvent).toHaveBeenLastCalledWith(expect.objectContaining({ result: 'success' }), { correlationId: 'transport-error' });
    res.emit('error', new Error('connection failed'));
    expect(logAuditEvent).toHaveBeenLastCalledWith(expect.objectContaining({ action: 'API_REQUEST_ERROR', result: 'failure' }), { correlationId: 'transport-error' });
  });
});
