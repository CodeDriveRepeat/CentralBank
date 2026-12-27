import { ReactNode } from 'react';
import { NavLink } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../hooks/useAuth';
export function MainLayout({ children }: { children: ReactNode }) {
  const { t, i18n } = useTranslation();
  const { user, hasRole, logout } = useAuth();
  const items = [
    { to: '/', label: t('nav.dashboard'), allowed: true },
    { to: '/monetary', label: t('nav.monetaryOps'), allowed: hasRole(['ECB_ADMIN']) },
    { to: '/sanctions', label: t('nav.sanctions'), allowed: hasRole(['ECB_ADMIN']) },
    { to: '/escrow', label: t('nav.escrow'), allowed: hasRole(['ECB_ADMIN']) },
    { to: '/security', label: t('nav.security'), allowed: hasRole(['ECB_ADMIN']) },
    { to: '/audit', label: t('nav.audit'), allowed: hasRole(['ECB_ADMIN']) },
  ];
  function toggleLanguage() {
    const languages = ['en', 'fr', 'de'];
    const current = languages.indexOf(i18n.language.split('-')[0]);
    void i18n.changeLanguage(languages[(current + 1) % languages.length]);
  }
  return <div className="app-shell"><aside className="sidebar">
    <strong className="brand">CentralBank <small>REFERENCE MVP</small></strong>
    <nav aria-label="Operator navigation">{items.filter(item => item.allowed).map(item => <NavLink key={item.to} to={item.to} end={item.to === '/'}>{item.label}</NavLink>)}</nav>
    <div className="session"><p>{user?.institutionName}</p><small>{user?.roles.join(', ')}</small><button onClick={toggleLanguage}>{i18n.language.split('-')[0].toUpperCase()}</button><button onClick={logout}>{t('nav.logout')}</button></div>
  </aside><main className="content"><p className="notice">Isolated reference environment. No live monetary value. Gateway permissions apply to every request.</p>{children}</main></div>;
}
