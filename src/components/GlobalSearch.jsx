import React, { useMemo, useState } from 'react';
import { Search, Package, ReceiptText, UserRound } from 'lucide-react';
import { Sheet, Empty } from './ui.jsx';
import { useStore, useCustomers } from '../store.jsx';
import { useUI } from '../ui-context.jsx';
import { inr, dateShort, digits } from '../lib/format.js';

export default function GlobalSearch({ open, onClose }) {
  const { state } = useStore();
  const customers = useCustomers();
  const ui = useUI();
  const [q, setQ] = useState('');
  const res = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (s.length < 2) return null;
    const d = digits(s);
    return {
      products: state.products.filter((p) => p.name.toLowerCase().includes(s) || p.sku.toLowerCase().includes(s)).slice(0, 5),
      invoices: [...state.invoices].reverse().filter((i) => i.id.toLowerCase().includes(s) || i.customer.name.toLowerCase().includes(s) || (d && i.customer.phone.includes(d))).slice(0, 5),
      customers: [...customers.values()].filter((c) => c.name.toLowerCase().includes(s) || (d && c.phone.includes(d))).slice(0, 4),
    };
  }, [q, state.products, state.invoices, customers]);
  const go = (fn) => { onClose(); setQ(''); fn(); };
  const none = res && !res.products.length && !res.invoices.length && !res.customers.length;
  return (
    <Sheet open={open} onClose={onClose} title="Search" size="md">
      <div className="search sticky"><Search size={18} /><input autoFocus placeholder="Products, invoices, customers…" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      {!res && <Empty icon={Search} title="Find anything fast" text="Type a product name, SKU, invoice number, customer name or phone." />}
      {none && <Empty icon={Search} title="No matches" text="Check the spelling or try fewer letters." />}
      {res?.products.length > 0 && <><h4 className="sec-title">Products</h4><div className="list">{res.products.map((p) => <button key={p.id} className="row tap" onClick={() => go(() => ui.openProduct(p.id))}><span className="row-ico"><Package size={17} /></span><div className="row-main"><b>{p.name}</b><small>{p.sku} · {p.stock} in stock</small></div><div className="row-end"><b>{inr(p.price)}</b></div></button>)}</div></>}
      {res?.invoices.length > 0 && <><h4 className="sec-title">Invoices</h4><div className="list">{res.invoices.map((i) => <button key={i.id} className="row tap" onClick={() => go(() => ui.openInvoice(i.id))}><span className="row-ico"><ReceiptText size={17} /></span><div className="row-main"><b>{i.id}</b><small>{i.customer.name || 'Walk-in'} · {dateShort(i.date)}</small></div><div className="row-end"><b>{inr(i.total)}</b></div></button>)}</div></>}
      {res?.customers.length > 0 && <><h4 className="sec-title">Customers</h4><div className="list">{res.customers.map((c) => <button key={c.phone} className="row tap" onClick={() => go(() => ui.openCustomer(c.phone))}><span className="row-ico"><UserRound size={17} /></span><div className="row-main"><b>{c.name || c.phone}</b><small>{c.phone} · {c.visits} visits</small></div><div className="row-end"><b>{inr(c.spent)}</b></div></button>)}</div></>}
    </Sheet>
  );
}
