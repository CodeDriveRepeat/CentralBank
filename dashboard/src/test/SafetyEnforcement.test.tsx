import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import { MonetaryOps } from '../pages/MonetaryOps';
import { BrowserRouter } from 'react-router-dom';
import { AuthProvider } from '../hooks/useAuth';

const renderWithProviders = async (ui: React.ReactElement) => {
  sessionStorage.setItem('centralbank_admin_token', 'admin-fixture');
  render(
    <BrowserRouter>
      <AuthProvider>{ui}</AuthProvider>
    </BrowserRouter>
  );
  await screen.findByRole('button', { name: /pause transfers and issuance/i });
};

describe('ECB Safety Enforcement', () => {
  it('requires confirmation and justification for destructive actions', async () => {
    await renderWithProviders(<MonetaryOps />);

    fireEvent.click(screen.getByRole('button', { name: /pause transfers and issuance/i }));

    const dialog = screen.getByRole('dialog', { name: /confirm pause transfers and issuance/i });
    const confirmButton = screen.getByRole('button', { name: /^confirm$/i });

    expect(dialog).toBeInTheDocument();
    expect(confirmButton).toBeDisabled();

    fireEvent.change(screen.getByPlaceholderText(/required/i), {
      target: { value: 'Emergency suspension' },
    });

    expect(confirmButton).toBeEnabled();
  });

  it('does not submit an empty justification and allows the operator to cancel', async () => {
    await renderWithProviders(<MonetaryOps />);

    fireEvent.click(screen.getByRole('button', { name: /pause transfers and issuance/i }));

    const dialog = screen.getByRole('dialog', { name: /confirm pause transfers and issuance/i });
    const confirmButton = screen.getByRole('button', { name: /^confirm$/i });

    fireEvent.click(confirmButton);
    expect(dialog).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /cancel/i }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
