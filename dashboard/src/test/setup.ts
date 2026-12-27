import '@testing-library/jest-dom/vitest';
import { beforeAll, afterEach, afterAll } from 'vitest';
import { setupServer } from 'msw/node';
import { http, HttpResponse } from 'msw';
import i18n from '../i18n';
export const server = setupServer(http.get('*/api/v1/auth/me', ({ request }) => {
  const token = request.headers.get('Authorization');
  const role = token === 'Bearer admin-fixture' ? 'ECB_ADMIN' : token === 'Bearer participant-fixture' ? 'BANK_OPERATOR' : token === 'Bearer auditor-fixture' ? 'AUDITOR' : null;
  if (!role) return HttpResponse.json({ error: { message: 'Invalid fixture credential' } }, { status: 401 });
  return HttpResponse.json({ success: true, data: { institutionId: 'fixture-institution', institutionName: 'Fixture Institution', roles: [role], permissions: role === 'ECB_ADMIN' ? ['*'] : ['read'], keyId: 'fixture-key' } });
}));
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => { server.resetHandlers(); sessionStorage.clear(); void i18n.changeLanguage('en'); });
afterAll(() => server.close());
