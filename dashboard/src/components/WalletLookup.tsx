import { useState } from 'react';
import { GatewayRead } from './GatewayRead';
export function WalletLookup() {
  const [address, setAddress] = useState(''), [lookup, setLookup] = useState('');
  return <><form className="panel" onSubmit={event => { event.preventDefault(); setLookup(address); }}>
    <label>Wallet address<input required pattern="0x[a-fA-F0-9]{40}" value={address} onChange={event => setAddress(event.target.value)} /></label><button>Inspect wallet</button>
  </form>{lookup && <div className="operation-grid"><GatewayRead title="Wallet registration" path={`/wallets/${encodeURIComponent(lookup)}`} /><GatewayRead title="Wallet balance" path={`/transfers/balance/${encodeURIComponent(lookup)}`} /></div>}</>;
}
