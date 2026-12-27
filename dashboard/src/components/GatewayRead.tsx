import { ReactNode, useEffect, useState } from 'react';
import { readData } from '../api/client';
export function GatewayRead<T = unknown>({ title, path, revision = 0, render }: { title: string; path: string; revision?: number; render?: (result: T) => ReactNode }) {
  const [resource, setResource] = useState<{ key: string; result?: T; error?: string }>({ key: '' });
  const [refresh, setRefresh] = useState(0);
  const key = JSON.stringify([path, revision, refresh]);
  useEffect(() => {
    let active = true;
    readData<T>(path).then(result => { if (active) setResource({ key, result }); }).catch(reason => { if (active) setResource({ key, error: reason.message }); });
    return () => { active = false; };
  }, [path, key]);
  return <section className="panel"><div className="panel-heading"><h2>{title}</h2><button onClick={() => setRefresh(refresh + 1)}>Refresh</button></div>
    {resource.key !== key ? <p role="status">Loading gateway data…</p> : resource.error ? <p role="alert">Unavailable: {resource.error}</p> : <>{render && resource.result !== undefined && render(resource.result)}{render ? <details><summary>Gateway diagnostics</summary><pre aria-label={`${title} diagnostics`}>{JSON.stringify(resource.result, null, 2)}</pre></details> : <pre aria-label={title}>{JSON.stringify(resource.result, null, 2)}</pre>}</>}
  </section>;
}
