import React, { useMemo } from 'react';
import { Pause, Trash2, ShoppingBag, UserRound, Banknote, Smartphone, CreditCard, Split, Check } from 'lucide-react';
import { Stepper, Segmented, Field, NumInput, TextInput } from './ui.jsx';
import { useStore, useCart, useCustomers } from '../store.jsx';
import { buildInvoice, r2 } from '../lib/calc.js';
import { inr, inrShort } from '../lib/format.js';

const PAY = [
  { value: 'Cash', label: 'Cash', icon: <Banknote size={16} /> },
  { value: 'UPI', label: 'UPI', icon: <Smartphone size={16} /> },
  { value: 'Card', label: 'Card', icon: <CreditCard size={16} /> },
  { value: 'Split', label: 'Split', icon: <Split size={16} /> },
];

export default function CartPanel({ onDone }) {
  const { state, api } = useStore();
  const { cart, lines, totals: t, count } = useCart();
  const customers = useCustomers();
  const built = useMemo(() => buildInvoice(state), [state.cart, state.products, state.invoices]); // eslint-disable-line react-hooks/exhaustive-deps
  const match = customers.get(cart.customer.phone);

  const onPhone = (v) => {
    const m = customers.get(v);
    if (v.length === 10 && m) api.patchCustomer({ phone: v, name: cart.customer.name || m.name, email: cart.customer.email || m.email });
    else api.patchCustomer({ phone: v });
  };

  const received = cart.received === '' ? t.total : Number(cart.received) || 0;
  const change = r2(received - t.total);
  const quick = [...new Set([t.total, Math.ceil(t.total / 100) * 100, Math.ceil(t.total / 500) * 500, Math.ceil(t.total / 1000) * 1000, Math.ceil(t.total / 2000) * 2000])].filter((v) => v >= t.total).slice(0, 4);
  const splitSum = r2(['Cash', 'UPI', 'Card'].reduce((s, m) => s + (Number(cart.split[m]) || 0), 0));
  const remaining = r2(t.total - splitSum);

  function complete() {
    const res = api.completeSale();
    if (!res.ok) { api.notify(res.error, 'warn'); return; }
    onDone?.(res.invoice);
  }

  if (!lines.length) {
    return (
      <div className="cartp">
        <div className="cartp-empty"><div className="empty-ico"><ShoppingBag size={28} /></div><b>Your bill is empty</b><p>Tap any product to add it. Quantities can be changed right on the product card.</p>
          {state.held.length > 0 && <small>{state.held.length} held bill{state.held.length > 1 ? 's' : ''} waiting</small>}
        </div>
      </div>
    );
  }

  return (
    <div className="cartp">
      <div className="cartp-scroll">
        <div className="cartp-bar">
          <b>{count} item{count > 1 ? 's' : ''}</b>
          <div className="cartp-actions">
            <button className="chip-btn" onClick={api.hold}><Pause size={14} /> Hold</button>
            <button className="chip-btn danger" onClick={api.clearCart}><Trash2 size={14} /> Clear</button>
          </div>
        </div>

        <ul className="lines">
          {lines.map((l) => (
            <li key={l.productId} className="line">
              <div className="line-main">
                <b>{l.p.name}</b>
                <small>{inr(l.p.price)} each{l.qty >= l.max ? <em className="maxtag"> · max {l.max}</em> : l.max - l.qty <= 3 ? <em className="lowtag"> · {l.max - l.qty} more available</em> : null}</small>
              </div>
              <Stepper value={l.qty} min={1} max={l.max} size="sm" onChange={(q) => api.setQty(l.productId, q)} onRemove={() => api.removeLine(l.productId)} label={`Quantity of ${l.p.name}`} />
              <b className="line-total">{inr(l.lineTotal)}</b>
            </li>
          ))}
        </ul>

        <div className="block-title"><UserRound size={16} /> Customer <small>optional</small></div>
        <div className="form-grid">
          <Field label="Mobile number"><NumInput decimal={false} maxLength={10} placeholder="10-digit number" value={cart.customer.phone} onChange={onPhone} /></Field>
          <Field label="Name"><TextInput placeholder="Walk-in customer" value={cart.customer.name} onChange={(e) => api.patchCustomer({ name: e.target.value })} /></Field>
          <Field label="Email (for e-invoice)" className="span2"><TextInput type="email" inputMode="email" placeholder="optional" value={cart.customer.email} onChange={(e) => api.patchCustomer({ email: e.target.value })} /></Field>
        </div>
        {match && <div className="note ok"><Check size={16} /><span><b>{match.name || 'Returning customer'}</b> · {match.visits} visits · {inrShort(match.spent)} lifetime</span></div>}

        <div className="block-title">Discount &amp; GST</div>
        <div className="two">
          <div className="field"><span className="field-label">Discount</span>
            <Segmented size="xs" value={cart.discountMode} onChange={(v) => api.patchCart({ discountMode: v, discount: '' })} options={[{ value: 'amount', label: '₹' }, { value: 'percent', label: '%' }]} />
            <NumInput value={cart.discount} onChange={(v) => api.patchCart({ discount: v })} placeholder="0" suffix={cart.discountMode === 'percent' ? '%' : undefined} prefix={cart.discountMode === 'amount' ? '₹' : undefined} />
          </div>
          <div className="field"><span className="field-label">GST</span>
            <Segmented size="xs" value={cart.gstMode} onChange={(v) => api.patchCart({ gstMode: v, gst: v === 'percent' ? String(state.settings.gstRate) : '0' })} options={[{ value: 'percent', label: '%' }, { value: 'amount', label: '₹' }]} />
            <NumInput value={cart.gst} onChange={(v) => api.patchCart({ gst: v })} placeholder="0" suffix={cart.gstMode === 'percent' ? '%' : undefined} prefix={cart.gstMode === 'amount' ? '₹' : undefined} />
          </div>
        </div>

        <div className="summary">
          <div><span>Subtotal</span><b>{inr(t.subtotal)}</b></div>
          {t.discountAmount > 0 && <div className="neg"><span>Discount</span><b>-{inr(t.discountAmount)}</b></div>}
          <div><span>CGST + SGST</span><b>{inr(t.gstAmount)}</b></div>
          {t.gstAmount > 0 && <div className="sub"><span>CGST {inr(t.cgst)} · SGST {inr(t.sgst)}</span></div>}
          {t.roundOff !== 0 && <div className="sub"><span>Round off</span><span>{t.roundOff > 0 ? '+' : ''}{t.roundOff.toFixed(2)}</span></div>}
          <div className="grand"><span>Total</span><b>{inr(t.total)}</b></div>
        </div>

        <div className="block-title">Payment</div>
        <Segmented value={cart.payMode} onChange={(v) => api.patchCart({ payMode: v, received: '' })} options={PAY} />
        {cart.payMode === 'Cash' && (
          <div className="pay-box">
            <Field label="Cash received" hint={cart.received === '' ? 'Leave empty for exact amount' : undefined}>
              <NumInput prefix="₹" value={cart.received} onChange={(v) => api.patchCart({ received: v })} placeholder={String(t.total)} />
            </Field>
            <div className="chips">{quick.map((v) => <button key={v} className={`chip ${Number(cart.received) === v ? 'on' : ''}`} onClick={() => api.patchCart({ received: v === t.total ? '' : String(v) })}>{v === t.total ? 'Exact' : inr(v)}</button>)}</div>
            {change > 0 && <div className="change">Return change <b>{inr(change)}</b></div>}
          </div>
        )}
        {cart.payMode === 'Split' && (
          <div className="pay-box">
            {['Cash', 'UPI', 'Card'].map((m) => (
              <div className="split-row" key={m}>
                <span>{m}</span>
                <NumInput prefix="₹" value={cart.split[m]} onChange={(v) => api.patchSplit({ [m]: v })} placeholder="0" />
                <button className="chip-btn" disabled={remaining <= 0 && !cart.split[m]} onClick={() => api.patchSplit({ [m]: String(Math.max(0, r2((Number(cart.split[m]) || 0) + remaining))) })}>Rest</button>
              </div>
            ))}
            <div className={`change ${remaining === 0 ? 'ok' : ''}`}>{remaining === 0 ? 'Split matches the bill ✓' : remaining > 0 ? <>Still to collect <b>{inr(remaining)}</b></> : <>Over by <b>{inr(-remaining)}</b></>}</div>
          </div>
        )}
      </div>

      <div className="cartp-foot">
        {!built.ok && <small className="cta-hint">{built.error}</small>}
        <button className="btn primary block lg" disabled={!built.ok} onClick={complete}>Complete sale · {inr(t.total)}</button>
      </div>
    </div>
  );
}
