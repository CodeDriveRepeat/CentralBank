import { ReactNode } from 'react';
import { NavLink } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../hooks/useAuth';
import { canAccess, workspaces } from '../lib/access';
export function MainLayout({ children }: { children: ReactNode }) {
  const { t, i18n } = useTranslation();
  const { user, logout } = useAuth();
  const navigationKeys: Record<string, string> = { monetary: 'monetaryOps', sanctions: 'sanctions', escrow: 'escrow', security: 'security', audit: 'audit', bank: 'bank', wallets: 'wallets' };
  function toggleLanguage() {
    const languages = ['en', 'fr', 'de'];
    const current = languages.indexOf(i18n.language.split('-')[0]);
    void i18n.changeLanguage(languages[(current + 1) % languages.length]);
  }
  return <div className="app-shell"><aside className="sidebar">
    <strong className="brand">CentralBank <small>REFERENCE MVP</small></strong>
    <nav aria-label="Operator navigation"><NavLink to="/" end>{t('nav.dashboard')}</NavLink>{workspaces.filter(item => canAccess(user, item.key)).map(item => <NavLink key={item.path} to={item.path}>{t(`nav.${navigationKeys[item.key]}`, item.label)}</NavLink>)}</nav>
    <div className="session"><p>{user?.institutionName}</p><small>{user?.roles.join(', ')}</small><button onClick={toggleLanguage}>{i18n.language.split('-')[0].toUpperCase()}</button><button onClick={logout}>{t('nav.logout')}</button></div>
  </aside><main className="content"><p className="notice">Isolated reference environment. No live monetary value. Gateway permissions apply to every request.</p>{children}</main></div>;
}
