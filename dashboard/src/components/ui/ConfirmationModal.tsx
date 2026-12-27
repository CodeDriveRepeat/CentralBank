import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
interface ConfirmationModalProps {
  isOpen: boolean; title: string; description: string;
  onConfirm: (justification: string) => void | Promise<void>; onCancel: () => void;
  isDestructive?: boolean; pending?: boolean; error?: string;
}
export function ConfirmationModal({ isOpen, title, description, onConfirm, onCancel, isDestructive = false, pending = false, error = '' }: ConfirmationModalProps) {
  const { t } = useTranslation();
  const [justification, setJustification] = useState('');
  const textarea = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    if (!isOpen) return;
    const previous = document.activeElement as HTMLElement | null;
    textarea.current?.focus();
    return () => { previous?.focus(); };
  }, [isOpen]);
  if (!isOpen) return null;
  return <div className="modal-backdrop"><div className="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" aria-describedby="modal-description" onKeyDown={event => {
    if (event.key === 'Escape' && !pending) onCancel();
    if (event.key === 'Tab') {
      const controls = Array.from(event.currentTarget.querySelectorAll<HTMLElement>('textarea:not(:disabled),button:not(:disabled)'));
      if (!controls.length) { event.preventDefault(); return; }
      const first = controls[0], last = controls[controls.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
      if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    }
  }}>
    <h2 id="modal-title">{isDestructive ? 'Review destructive action: ' : ''}{title}</h2><p id="modal-description">{description}</p>
    <p>Justification is recorded only where the endpoint supports a reason or legal basis.</p>
    <label htmlFor="confirmation-reason">{t('common.justification')}</label><textarea ref={textarea} id="confirmation-reason" rows={3} value={justification} onChange={event => setJustification(event.target.value)} placeholder={t('common.required')} disabled={pending} />
    {error && <p role="alert">{error}</p>}
    <div className="button-row"><button disabled={pending} onClick={onCancel}>{t('common.cancel')}</button><button className={isDestructive ? 'danger' : ''} disabled={pending || !justification.trim()} onClick={() => void onConfirm(justification.trim())}>{pending ? 'Submitting…' : t('common.confirm')}</button></div>
  </div></div>;
}
