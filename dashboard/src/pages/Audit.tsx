import { useState } from 'react';
import { GatewayRead } from '../components/GatewayRead';
export function Audit() {
  const [action, setAction] = useState(''), [correlationId, setCorrelationId] = useState('');
  const [query, setQuery] = useState('limit=25&offset=0'), [offset, setOffset] = useState(0);
  function filter(nextOffset = 0) {
    const params = new URLSearchParams({ limit: '25', offset: String(nextOffset) });
    if (action.trim()) params.set('action', action.trim());
    if (correlationId.trim()) params.set('correlationId', correlationId.trim());
    setOffset(nextOffset); setQuery(params.toString());
  }
  return <><h1>Audit Log</h1><p>Reads the current local gateway log, not rotated archives or distributed audit storage.</p>
    <form className="panel" onSubmit={event => { event.preventDefault(); filter(); }}><label>Action<input value={action} onChange={event => setAction(event.target.value)} /></label><label>Correlation ID<input value={correlationId} onChange={event => setCorrelationId(event.target.value)} /></label><button>Apply filters</button></form>
    <GatewayRead title="Audit events" path={`/audit/logs?${query}`} /><div className="button-row"><button disabled={offset === 0} onClick={() => filter(Math.max(0, offset - 25))}>Previous page</button><span>Offset {offset}</span><button onClick={() => filter(offset + 25)}>Next page</button></div>
    <GatewayRead title="Audit summary" path="/audit/summary" />
  </>;
}
