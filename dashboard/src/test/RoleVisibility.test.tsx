import { render, screen, waitFor } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import { MainLayout } from '../layouts/MainLayout';
import { AuthProvider } from '../hooks/useAuth';
import { BrowserRouter } from 'react-router-dom';
function renderRole(credential: string) {
  sessionStorage.setItem('centralbank_admin_token', credential);
  render(<AuthProvider><BrowserRouter><MainLayout><div>Fixture content</div></MainLayout></BrowserRouter></AuthProvider>);
}
describe('Gateway role visibility', () => {
  it('uses the authenticated admin identity to expose admin navigation', async () => {
    renderRole('admin-fixture');
    expect(await screen.findByRole('link', { name: 'Monetary Operations' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Audit Log' })).toBeInTheDocument();
  });
  it.each(['participant-fixture', 'auditor-fixture'])('keeps admin routes hidden from %s', async credential => {
    renderRole(credential);
    await waitFor(() => expect(screen.getByText('Fixture Institution')).toBeInTheDocument());
    expect(screen.queryByRole('link', { name: 'Monetary Operations' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Audit Log' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Dashboard' })).toBeInTheDocument();
  });
});
