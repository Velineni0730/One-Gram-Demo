import React, { useEffect, useMemo, useState } from 'react';
import { MessageCircle, Mail, Printer, RotateCcw, Ban, Phone } from 'lucide-react';
import { Sheet, Badge, Stepper, Segmented, Avatar, Empty } from './ui.jsx';
import { useStore, useCustomers } from '../store.jsx';
import { useUI } from '../ui-context.jsx';
import { canReturn, remainingQty, returnLines, statusLabel } from '../lib/calc.js';
import { inr, dateTime, dateTimeSec, dateOnly, timeOnly } from '../lib/format.js';
import { invoiceText, whatsappUrl, openUrl, printHtml, invoiceHtml } from '../lib/share.js';

const tone = { PAID: 'ok', PARTIAL_RETURN: 'warn', RETURNED: 'muted', VOID: 'bad' };

export function InvoiceSheet({ id, onClose }) {
  const { state, api } = useStore();
  const ui = useUI();
  const inv = state.invoices.find((i) => i.id === id);
  const owner = state.settings.role === 'owner';
  const shop = state.settings.shop;
  const [voiding, setVoiding] = useState(false);
  const [reason, setReason] = useState('Entered by mistake');
  useEffect(() => { setVoiding(false); }, [id]);

  return (
    <Sheet open={!!id && !!inv} onClose={onClose} title={inv?.id || 'Invoice'} subtitle={inv ? dateTimeSec(inv.date) : ''} size="md">
      {inv && (
        <>
          <div className="inv-head">
            <Badge tone={tone[inv.status]}>{statusLabel[inv.status]}</Badge>
            <button className="linkish" onClick={() => inv.customer.phone && ui.openCustomer(inv.customer.phone)}>{inv.customer.name || (inv.customer.phone ? 'Customer' : 'Walk-in customer')}{inv.customer.phone ? ` · ${inv.customer.phone}` : ''}</button>
          </div>
          <div className="table-wrap"><table className="tbl">
            <thead><tr><th>Item</th><th className="r">Qty</th><th className="r">Amount</th></tr></thead>
            <tbody>{inv.items.map((it) => {
              const back = it.qty - remainingQty(inv, it);
              return <tr key={it.productId}><td><b>{it.name}</b><small>{inr(it.price)} each{back ? ` · ${back} returned` : ''}</small></td><td className="r">{it.qty}</td><td className="r">{inr(it.qty * it.price)}</td></tr>;
            })}</tbody>
          </table></div>
          <div className="summary">
            <div><span>Subtotal</span><b>{inr(inv.subtotal)}</b></div>
            {inv.discountAmount > 0 && <div className="neg"><span>Discount</span><b>-{inr(inv.discountAmount)}</b></div>}
            <div><span>GST</span><b>{inr(inv.gstAmount)}</b></div>
            <div className="sub"><span>CGST {inr(inv.cgst ?? inv.gstAmount / 2)} · SGST {inr(inv.sgst ?? inv.gstAmount / 2)}</span></div>
            {inv.roundOff ? <div className="sub"><span>Round off</span><span>{inv.roundOff > 0 ? '+' : ''}{inv.roundOff.toFixed(2)}</span></div> : null}
            <div className="grand"><span>Total</span><b>{inr(inv.total)}</b></div>
            <div><span>Paid via</span><b>{inv.payments.map((p) => `${p.method} ${inr(p.amount)}`).join(' + ')}</b></div>
            {inv.change > 0 && <div className="sub"><span>Change returned</span><span>{inr(inv.change)}</span></div>}
          </div>
          {(inv.returnedItems || []).length > 0 && (
            <div className="subcard"><h4>Returns on this invoice</h4>
              {state.returns.filter((r) => r.invoiceId === inv.id).map((r) => <div className="mini-row" key={r.id}><span>{r.items.map((x) => `${x.name} × ${x.qty}`).join(', ')}<small>{dateTimeSec(r.date)} · {r.reason}</small></span><b>-{inr(r.refund)}</b></div>)}
            </div>
          )}
          {inv.status === 'VOID' && <div className="note bad"><Ban size={16} /><span>Voided {inv.voidedAt ? dateTime(inv.voidedAt) : ''} · {inv.voidReason}</span></div>}

          <div className="action-grid">
            <button className="btn" disabled={!inv.customer.phone} onClick={() => openUrl(whatsappUrl(inv.customer.phone, invoiceText(inv, shop)))}><MessageCircle size={17} /> WhatsApp</button>
            <button className="btn" onClick={() => ui.email(inv)}><Mail size={17} /> Email</button>
            <button className="btn" onClick={() => printHtml(invoiceHtml(inv, shop))}><Printer size={17} /> Print / PDF</button>
            <button className="btn" disabled={!canReturn(inv)} onClick={() => { onClose(); ui.openReturn(inv.id); }}><RotateCcw size={17} /> Return items</button>
          </div>
          {owner && inv.status === 'PAID' && (
            voiding ? (
              <div className="subcard bad">
                <h4>Void this invoice?</h4><p className="muted">Stock is restored and the sale is removed from reports. You can undo right after.</p>
                <div className="chips">{['Entered by mistake', 'Duplicate bill', 'Customer cancelled'].map((r) => <button key={r} className={`chip ${reason === r ? 'on' : ''}`} onClick={() => setReason(r)}>{r}</button>)}</div>
                <div className="two"><button className="btn" onClick={() => setVoiding(false)}>Keep invoice</button><button className="btn danger" onClick={() => { api.voidInvoice(inv.id, reason); setVoiding(false); }}>Void invoice</button></div>
              </div>
            ) : <button className="btn ghost danger block" onClick={() => setVoiding(true)}><Ban size={16} /> Void invoice</button>
          )}
        </>
      )}
    </Sheet>
  );
}

const REASONS = ['Defect', 'Size / fit', 'Changed mind', 'Wrong item', 'Other'];
export function ReturnSheet({ id, onClose }) {
  const { state, api } = useStore();
  const inv = state.invoices.find((i) => i.id === id);
  const [picks, setPicks] = useState({});
  const [reason, setReason] = useState('Changed mind');
  const [method, setMethod] = useState('Cash');
  useEffect(() => { if (inv) { setPicks({}); setMethod(inv.payments[0].method); setReason('Changed mind'); } }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  const list = useMemo(() => (inv ? returnLines(inv, Object.entries(picks).map(([productId, qty]) => ({ productId, qty }))) : []), [inv, picks]);
  const refund = list.reduce((s, l) => s + l.refund, 0);
  const sel = list.reduce((s, l) => s + l.qty, 0);

  return (
    <Sheet open={!!id && !!inv} onClose={onClose} title="Return items" subtitle={inv ? `${inv.id} · ${dateOnly(inv.date)} ${timeOnly(inv.date)}` : ''} size="md"
      footer={<button className="btn primary block lg" disabled={!sel} onClick={() => { api.processReturn({ invoiceId: inv.id, picks: Object.entries(picks).map(([productId, qty]) => ({ productId, qty })), reason, method }); onClose(); }}>{sel ? `Refund ${inr(refund)} · ${sel} item${sel > 1 ? 's' : ''}` : 'Select items to return'}</button>}>
      {inv && (
        <>
          <ul className="lines">
            {inv.items.map((it) => {
              const rem = remainingQty(inv, it); const q = picks[it.productId] || 0;
              return (
                <li key={it.productId} className={`line ${rem === 0 ? 'dim' : ''}`}>
                  <div className="line-main"><b>{it.name}</b><small>{inr(it.price)} · bought {it.qty}{rem !== it.qty ? ` · ${it.qty - rem} already returned` : ''}</small></div>
                  {rem > 0 ? <Stepper min={0} max={rem} value={q} size="sm" onChange={(v) => setPicks((p) => ({ ...p, [it.productId]: v }))} /> : <Badge>Returned</Badge>}
                </li>
              );
            })}
          </ul>
          <div className="field"><span className="field-label">Reason</span><div className="chips">{REASONS.map((r) => <button key={r} className={`chip ${reason === r ? 'on' : ''}`} onClick={() => setReason(r)}>{r}</button>)}</div></div>
          <div className="field"><span className="field-label">Refund via</span><Segmented value={method} onChange={setMethod} options={['Cash', 'UPI', 'Card']} /></div>
          <div className="note info"><span>Returned items go back into stock automatically. Discount and GST are refunded proportionally.</span></div>
        </>
      )}
    </Sheet>
  );
}

export function CustomerSheet({ phone, onClose }) {
  const customers = useCustomers();
  const { state } = useStore();
  const ui = useUI();
  const c = customers.get(phone);
  const shop = state.settings.shop;
  return (
    <Sheet open={!!phone && !!c} onClose={onClose} title={c?.name || 'Customer'} subtitle={phone} size="md">
      {c && (
        <>
          <div className="stats3"><div><small>Visits</small><b>{c.visits}</b></div><div><small>Lifetime</small><b>{inr(c.spent)}</b></div><div><small>Avg bill</small><b>{inr(c.spent / c.visits)}</b></div></div>
          <div className="action-grid">
            <button className="btn" onClick={() => openUrl(whatsappUrl(phone, `Hi ${c.name || ''}, thank you for shopping at ${shop.name}!`))}><MessageCircle size={17} /> WhatsApp</button>
            <button className="btn" onClick={() => { window.location.href = `tel:${phone}`; }}><Phone size={17} /> Call</button>
          </div>
          <h4 className="sec-title">Purchase history</h4>
          <div className="list">{[...c.invoices].sort((a, b) => b.date.localeCompare(a.date)).map((i) => (
            <button key={i.id} className="row tap" onClick={() => { onClose(); ui.openInvoice(i.id); }}>
              <div className="row-main"><b>{i.id}</b><small>{dateTimeSec(i.date)} · {i.items.length} item{i.items.length > 1 ? 's' : ''}</small></div>
              <div className="row-end"><b>{inr(i.total)}</b></div>
            </button>))}</div>
        </>
      )}
    </Sheet>
  );
}
