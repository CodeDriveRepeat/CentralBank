import '@testing-library/jest-dom/vitest';
import { beforeAll, afterEach, afterAll } from 'vitest';
import { setupServer } from 'msw/node';
import { http, HttpResponse } from 'msw';
import i18n from '../i18n';
export const server = setupServer(http.get('*/api/v1/auth/me', ({ request }) => {
  const token = request.headers.get('Authorization');
  const fixtures: Record<string, { role: string; permissions: string[] }> = {
    'Bearer admin-fixture': { role: 'ECB_ADMIN', permissions: ['*'] },
    'Bearer ncb-fixture': { role: 'NCB_OPERATOR', permissions: ['mint', 'burn', 'waterfall', 'read'] },
    'Bearer participant-fixture': { role: 'BANK_OPERATOR', permissions: ['transfer', 'waterfall', 'conditional_payments', 'read'] },
    'Bearer psp-fixture': { role: 'PSP_OPERATOR', permissions: ['register_wallet', 'read'] },
    'Bearer auditor-fixture': { role: 'AUDITOR', permissions: ['read', 'audit_read'] },
  };
  const fixture = token ? fixtures[token] : undefined;
  const role = fixture?.role;
  if (!role) return HttpResponse.json({ error: { message: 'Invalid fixture credential' } }, { status: 401 });
  return HttpResponse.json({ success: true, data: { institutionId: 'fixture-institution', institutionName: 'Fixture Institution', roles: [role], permissions: fixture!.permissions, keyId: 'fixture-key' } });
}));
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => { history.replaceState({}, '', '/'); server.resetHandlers(); sessionStorage.clear(); void i18n.changeLanguage('en'); });
afterAll(() => server.close());
