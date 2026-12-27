import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import { MainLayout } from '../layouts/MainLayout';
import { AuthProvider } from '../hooks/useAuth';
import { BrowserRouter } from 'react-router-dom';
function renderLayout() { render(<AuthProvider><BrowserRouter><MainLayout><div>Fixture</div></MainLayout></BrowserRouter></AuthProvider>); }
describe('Navigation internationalization', () => {
  it('renders the default language and cycles the maintained translations', () => {
    renderLayout();
    fireEvent.click(screen.getByRole('button', { name: /^en$/i }));
    expect(screen.getByRole('button', { name: /^fr$/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /^fr$/i }));
    expect(screen.getByRole('button', { name: /^de$/i })).toBeInTheDocument();
    expect(document.body.textContent).not.toContain('nav.');
  });
});
