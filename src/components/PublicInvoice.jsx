import React from 'react';
import { Download } from 'lucide-react';
import { inr, dateTime } from '../lib/format.js';
import { printHtml, invoiceHtml, envShop } from '../lib/share.js';

export default function PublicInvoice({ invoice }) {
  const shop = { ...envShop, ...(invoice.shop || {}) };
  const status = invoice.status || 'PAID';
  const half = (invoice.gstAmount || 0) / 2;
  return (
    <main className="pub">
      <header className="pub-top"><div className="brand-mark">D</div><div><b>{shop.name}</b><small>OFFICIAL INVOICE</small></div><span className="badge muted">CUSTOMER COPY</span></header>
      <section className="pub-card">
        <div className="pub-head"><div><small className="eyebrow">INVOICE DETAILS</small><h1>Thank you for your purchase</h1><p className="muted">Your invoice is ready to view and download.</p></div><span className={`badge ${status === 'PAID' ? 'ok' : status === 'VOID' ? 'bad' : 'warn'}`}>{status.replace('_', ' ')}</span></div>
        <div className="pub-meta"><div><small>INVOICE NUMBER</small><b>{invoice.id}</b></div><div><small>DATE ISSUED</small><b>{dateTime(invoice.date)}</b></div><div><small>BILLED TO</small><b>{invoice.customer?.name || 'Customer'}</b></div></div>
        <div className="table-wrap"><table className="tbl"><thead><tr><th>Item</th><th className="r">Qty</th><th className="r">Rate</th><th className="r">Amount</th></tr></thead>
          <tbody>{invoice.items.map((it, i) => <tr key={`${it.productId || it.name}-${i}`}><td><b>{it.name}</b></td><td className="r">{it.qty}</td><td className="r">{inr(it.price)}</td><td className="r">{inr(it.qty * it.price)}</td></tr>)}</tbody></table></div>
        <div className="summary">
          <div><span>Subtotal</span><b>{inr(invoice.subtotal)}</b></div>
          {invoice.discountAmount > 0 && <div className="neg"><span>Discount</span><b>-{inr(invoice.discountAmount)}</b></div>}
          <div><span>CGST</span><b>{inr(half)}</b></div><div><span>SGST</span><b>{inr(invoice.gstAmount - half)}</b></div>
          <div className="grand"><span>Total paid</span><b>{inr(invoice.total)}</b></div>
          <div><span>Payment method</span><b>{invoice.payment || '—'}</b></div>
        </div>
        {(invoice.returnedItems || []).length > 0 && <div className="note warn">This invoice includes recorded return adjustments.</div>}
        <button className="btn primary block lg" onClick={() => printHtml(invoiceHtml(invoice, shop))}><Download size={18} /> Download / Print invoice</button>
      </section>
      <footer className="pub-foot">{shop.address} · {shop.phone}<br />This is a customer invoice view. No account access is available here.</footer>
    </main>
  );
}
