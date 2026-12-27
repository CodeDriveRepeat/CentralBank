import { FormEvent, useRef, useState } from 'react';
import { writeData } from '../api/client';
import { ConfirmationModal } from './ui/ConfirmationModal';

export interface OperationField { name: string; label: string; numeric?: boolean; optional?: boolean; pattern?: string; options?: string[]; }
export function OperationPanel({ title, path, fields = [], payload, destructive = false, onSuccess }: {
  title: string; path: string | ((values: Record<string, string>) => string); fields?: OperationField[];
  payload: (values: Record<string, string>, reason: string) => Record<string, unknown>;
  destructive?: boolean; onSuccess?: () => void;
}) {
  const [values, setValues] = useState<Record<string, string>>({});
  const [open, setOpen] = useState(false), [pending, setPending] = useState(false);
  const [error, setError] = useState(''), [result, setResult] = useState<unknown>();
  const lastRequest = useRef({ signature: '', key: '' });
  function submit(event: FormEvent) { event.preventDefault(); setError(''); setResult(undefined); setOpen(true); }
  async function confirm(reason: string) {
    setPending(true); setError('');
    try {
      const body = payload(values, reason);
      if ('idempotencyKey' in body && !body.idempotencyKey) {
        const signature = JSON.stringify(body);
        if (signature !== lastRequest.current.signature) lastRequest.current = { signature, key: crypto.randomUUID() };
        body.idempotencyKey = lastRequest.current.key;
      }
      const response = await writeData(typeof path === 'string' ? path : path(values), body);
      setResult(response); setOpen(false); lastRequest.current = { signature: '', key: '' }; onSuccess?.();
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Gateway unavailable'); }
    finally { setPending(false); }
  }
  const receipt = result && typeof result === 'object' ? result as Record<string, unknown> : {};
  return <section className="panel"><h2>{title}</h2><form onSubmit={submit}>
    {fields.map(field => <label key={field.name}>{field.label}{field.optional ? ' (optional)' : ''}
      {field.options ? <select aria-label={field.label} name={field.name} value={values[field.name] || ''} required={!field.optional} onChange={event => setValues({ ...values, [field.name]: event.target.value })}><option value="">Choose…</option>{field.options.map(option => <option key={option}>{option}</option>)}</select> : <input name={field.name} value={values[field.name] || ''} required={!field.optional} type={field.numeric ? 'number' : 'text'} min={field.numeric ? 0 : undefined} step={field.numeric ? 1 : undefined} pattern={field.pattern} onChange={event => setValues({ ...values, [field.name]: event.target.value })} />}
    </label>)}
    <button type="submit" disabled={pending}>{title}</button>
  </form>{result !== undefined && <div role="status" className="operation-result"><p>Gateway acknowledged {title}.</p><dl>
    {['txHash', 'blockNumber', 'action', 'status', 'escrowId', 'paymentId', 'message'].filter(key => typeof receipt[key] === 'string' || typeof receipt[key] === 'number').map(key => <div key={key}><dt>{{ txHash: 'Transaction', blockNumber: 'Confirmed block', action: 'Action', status: 'State', escrowId: 'Escrow ID', paymentId: 'Payment ID', message: 'Message' }[key]}</dt><dd>{String(receipt[key])}</dd></div>)}
    </dl><details><summary>Receipt diagnostics</summary><pre>{JSON.stringify(result, null, 2)}</pre></details></div>}
    {open && <ConfirmationModal isOpen={open} title={`Confirm ${title}`} description="Review the target and amounts before submitting to the authenticated gateway." onConfirm={confirm} onCancel={() => setOpen(false)} isDestructive={destructive} pending={pending} error={error} />}
  </section>;
}
export const addressField = (name: string, label: string): OperationField => ({ name, label, pattern: '0x[a-fA-F0-9]{40}' });
