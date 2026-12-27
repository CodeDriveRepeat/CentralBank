import { createContext, createElement, useContext, useEffect, useState, ReactNode } from 'react';
import { Identity, readData } from '../api/client';
interface AuthState {
  user: Identity | null; loading: boolean; error: string;
  signIn: (token: string, kind: string) => Promise<void>;
  logout: () => void; hasRole: (roles: string[]) => boolean;
}
const AuthContext = createContext<AuthState | null>(null);
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<Identity | null>(null);
  const [loading, setLoading] = useState(() => !!sessionStorage.getItem('centralbank_admin_token'));
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    if (!sessionStorage.getItem('centralbank_admin_token')) return;
    readData<Identity>('/auth/me').then(identity => { if (active) setUser(identity); })
      .catch(reason => { if (active) setError(reason.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);
  async function signIn(token: string, kind: string) {
    setError(''); setLoading(true);
    sessionStorage.setItem('centralbank_admin_token', token);
    sessionStorage.setItem('centralbank_credential_kind', kind);
    try { setUser(await readData<Identity>('/auth/me')); }
    catch (reason) {
      sessionStorage.removeItem('centralbank_admin_token'); setUser(null);
      setError(reason instanceof Error ? reason.message : 'Authentication failed'); throw reason;
    } finally { setLoading(false); }
  }
  function logout() {
    sessionStorage.removeItem('centralbank_admin_token'); sessionStorage.removeItem('centralbank_credential_kind'); setUser(null); setError('');
  }
  return createElement(AuthContext.Provider, { value: { user, loading, error, signIn, logout, hasRole: roles => !!user && roles.some(role => user.roles.includes(role)) } }, children);
}
export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('AuthProvider is required');
  return context;
}
