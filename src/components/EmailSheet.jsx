import React, { useEffect, useState } from 'react';
import { Mail, CheckCircle2, Loader2, AlertCircle } from 'lucide-react';
import { Sheet, Field, TextInput } from './ui.jsx';
import { emailConfig, sendEmailJs } from '../lib/share.js';
import { validEmail } from '../lib/format.js';

/** In-app email composer (EmailJS). No prompts, no console. */
export default function EmailSheet({ open, onClose, title = 'Send by email', subtitle, defaultEmail = '', buildParams, kind = 'invoice', label = 'Recipient email' }) {
  const [to, setTo] = useState(defaultEmail);
  const [status, setStatus] = useState('idle');
  const [err, setErr] = useState('');
  useEffect(() => { if (open) { setTo(defaultEmail || ''); setStatus('idle'); setErr(''); } }, [open, defaultEmail]);
  const configured = !!emailConfig(kind);

  async function send() {
    if (!validEmail(to)) { setErr('Enter a valid email address.'); return; }
    setStatus('sending'); setErr('');
    try { await sendEmailJs(buildParams(to.trim().toLowerCase()), kind); setStatus('sent'); }
    catch (e) { setStatus('idle'); setErr(e.message || 'Could not send the email. Please try again.'); }
  }

  return (
    <Sheet open={open} onClose={onClose} title={title} subtitle={subtitle} size="sm"
      footer={status === 'sent'
        ? <button className="btn primary block" onClick={onClose}>Done</button>
        : <button className="btn primary block" disabled={status === 'sending' || !configured} onClick={send}>{status === 'sending' ? <><Loader2 size={18} className="spin" /> Sending…</> : <><Mail size={18} /> Send email</>}</button>}>
      {status === 'sent' ? (
        <div className="done-state"><CheckCircle2 size={44} /><b>Email sent</b><p>Delivered to {to}</p></div>
      ) : (
        <>
          {!configured && <div className="note warn"><AlertCircle size={18} /><span>Email isn’t configured for this deployment. Add the <code>VITE_EMAILJS_*</code> variables and redeploy.</span></div>}
          <Field label={label} error={err}>
            <TextInput type="email" inputMode="email" autoComplete="email" autoFocus placeholder="name@example.com" value={to} onChange={(e) => { setTo(e.target.value); setErr(''); }} onKeyDown={(e) => e.key === 'Enter' && send()} />
          </Field>
        </>
      )}
    </Sheet>
  );
}
