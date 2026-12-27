import { useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { MainLayout } from './layouts/MainLayout';
import { AuthProvider, useAuth } from './hooks/useAuth';
import { Dashboard } from './pages/Dashboard';
import { MonetaryOps } from './pages/MonetaryOps';
import { Sanctions } from './pages/Sanctions';
import { Escrow } from './pages/Escrow';
import { Security } from './pages/Security';
import { Audit } from './pages/Audit';
import './i18n';

function Session() {
  const { user, loading, error, signIn, hasRole } = useAuth();
  const [credential, setCredential] = useState(''), [kind, setKind] = useState('bearer');
  if (loading) return <main className="login"><p role="status">Verifying gateway identity…</p></main>;
  if (!user) return <main className="login"><form className="panel" onSubmit={event => { event.preventDefault(); void signIn(credential, kind).then(() => setCredential('')).catch(() => {}); }}><h1>CentralBank</h1><p>Sign in to the isolated reference gateway with an existing institutional credential. No account or token is issued here.</p>
    <label>Credential type<select value={kind} onChange={event => setKind(event.target.value)}><option value="bearer">Bearer JWT</option><option value="api-key">Lab API key</option></select></label>
    <label>Credential<input type="password" autoComplete="off" required value={credential} onChange={event => setCredential(event.target.value)} /></label><button>Sign in</button>
    {error && <p role="alert">{error}</p>}<p>Credentials stay in this browser tab’s session storage until logout. Production request signing and institutional mTLS require the configured gateway and ingress; this UI does not bypass them.</p>
  </form></main>;
  const admin = (page: JSX.Element) => hasRole(['ECB_ADMIN']) ? page : <Navigate to="/" replace />;
  return <MainLayout><Routes>
    <Route path="/" element={<Dashboard />} />
    <Route path="/monetary" element={admin(<MonetaryOps />)} />
    <Route path="/sanctions" element={admin(<Sanctions />)} />
    <Route path="/escrow" element={admin(<Escrow />)} />
    <Route path="/security" element={admin(<Security />)} />
    <Route path="/audit" element={admin(<Audit />)} />
    <Route path="*" element={<Navigate to="/" replace />} />
  </Routes></MainLayout>;
}
export default function App() { return <AuthProvider><BrowserRouter><Session /></BrowserRouter></AuthProvider>; }
