import React from 'react';
import { CheckCircle2, MessageCircle, Mail, Printer, FileText, Plus } from 'lucide-react';
import { Sheet } from './ui.jsx';
import { useStore } from '../store.jsx';
import { useUI } from '../ui-context.jsx';
import { inr, dateTime } from '../lib/format.js';
import { invoiceText, whatsappUrl, openUrl, printHtml, invoiceHtml } from '../lib/share.js';

export default function SaleDone({ invoice, onClose }) {
  const { state } = useStore();
  const ui = useUI();
  const shop = state.settings.shop;
  return (
    <Sheet open={!!invoice} onClose={onClose} title="Sale completed" size="sm"
      footer={<button className="btn primary block lg" onClick={onClose}><Plus size={18} /> New sale</button>}>
      {invoice && (
        <div className="done-state">
          <CheckCircle2 size={52} />
          <b className="done-amt">{inr(invoice.total)}</b>
          <p>{invoice.id} · {dateTime(invoice.date)}</p>
          <div className="done-grid">
            <button className="btn" disabled={!invoice.customer.phone} onClick={() => openUrl(whatsappUrl(invoice.customer.phone, invoiceText(invoice, shop)))}><MessageCircle size={18} /> WhatsApp</button>
            <button className="btn" onClick={() => ui.email(invoice)}><Mail size={18} /> Email</button>
            <button className="btn" onClick={() => printHtml(invoiceHtml(invoice, shop))}><Printer size={18} /> Print / PDF</button>
            <button className="btn" onClick={() => { onClose(); ui.openInvoice(invoice.id); }}><FileText size={18} /> View invoice</button>
          </div>
          {!invoice.customer.phone && <small className="muted">Add a mobile number on the next bill to share via WhatsApp.</small>}
        </div>
      )}
    </Sheet>
  );
}
