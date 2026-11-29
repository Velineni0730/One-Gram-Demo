import React, { useEffect, useMemo, useState } from 'react';
import { Search, ReceiptText, RotateCcw, Users, ChevronRight } from 'lucide-react';
import { Segmented, Badge, Empty, Avatar } from '../components/ui.jsx';
import { useStore, useCustomers } from '../store.jsx';
import { useUI } from '../ui-context.jsx';
import { canReturn, statusLabel } from '../lib/calc.js';
import { inr, inrShort, dayKey, dayLabel, timeOnly, dateTimeSec, digits, dateShort } from '../lib/format.js';

const tone = { PAID: 'ok', PARTIAL_RETURN: 'warn', RETURNED: 'muted', VOID: 'bad' };

function group(items, getDate) {
  const g = []; let cur = null;
  items.forEach((it) => { const k = dayKey(getDate(it)); if (!cur || cur.key !== k) { cur = { key: k, items: [] }; g.push(cur); } cur.items.push(it); });
  return g;
}

export default function Bills() {
  const ui = useUI();
  const [sub, setSub] = useState(ui.nav.sub || 'invoices');
  useEffect(() => { if (ui.nav.sub) setSub(ui.nav.sub); }, [ui.nav.nonce]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="page">
      <div className="page-head"><div><small className="eyebrow">Sales records</small><h1>Bills</h1></div></div>
      <Segmented value={sub} onChange={setSub} options={[{ value: 'invoices', label: 'Invoices', icon: <ReceiptText size={15} /> }, { value: 'returns', label: 'Returns', icon: <RotateCcw size={15} /> }, { value: 'customers', label: 'Customers', icon: <Users size={15} /> }]} />
      <div className="gap" />
      {sub === 'invoices' && <Invoices />}
      {sub === 'returns' && <Returns />}
      {sub === 'customers' && <Customers />}
    </div>
  );
}

function Invoices() {
  const { state } = useStore();
  const ui = useUI();
  const [q, setQ] = useState('');
  const [f, setF] = useState('all');
  const [limit, setLimit] = useState(40);
  const today = dayKey(new Date());
  const all = useMemo(() => [...state.invoices].reverse(), [state.invoices]);
  const list = useMemo(() => {
    const s = q.trim().toLowerCase(); const d = digits(s);
    return all.filter((i) => (f === 'all' || (f === 'today' && dayKey(i.date) === today) || (f === 'returned' && (i.status === 'RETURNED' || i.status === 'PARTIAL_RETURN')) || (f === 'void' && i.status === 'VOID')) &&
      (!s || i.id.toLowerCase().includes(s) || i.customer.name.toLowerCase().includes(s) || (d && i.customer.phone.includes(d))));
  }, [all, q, f, today]);
  const shown = list.slice(0, limit);
  return (
    <>
      <div className="search"><Search size={18} /><input placeholder="Invoice no., customer or phone" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      <div className="chips scroll">{[['all', 'All'], ['today', 'Today'], ['returned', 'Returned'], ['void', 'Void']].map(([v, l]) => <button key={v} className={`chip ${f === v ? 'on' : ''}`} onClick={() => setF(v)}>{l}</button>)}</div>
      {group(shown, (i) => i.date).map((g) => (
        <section key={g.key} className="dgroup">
          <h4 className="dgroup-h"><span>{dayLabel(g.key)}</span><small>{g.items.filter((i) => i.status !== 'VOID').length} bills · {inrShort(g.items.filter((i) => i.status !== 'VOID').reduce((s, i) => s + i.total, 0))}</small></h4>
          <div className="card list pad">{g.items.map((i) => (
            <button key={i.id} className="row tap" onClick={() => ui.openInvoice(i.id)}>
              <div className="row-main"><b>{i.id} {i.status !== 'PAID' && <Badge tone={tone[i.status]}>{statusLabel[i.status]}</Badge>}</b><small>{timeOnly(i.date)} · {i.customer.name || 'Walk-in'} · {i.items.length} item{i.items.length > 1 ? 's' : ''}</small></div>
              <div className={`row-end ${i.status === 'VOID' ? 'strike' : ''}`}><b>{inr(i.total)}</b><small>{i.payment}</small></div>
            </button>))}</div>
        </section>
      ))}
      {!list.length && <Empty icon={ReceiptText} title="No invoices found" text="Try a different search or filter." />}
      {list.length > limit && <button className="btn block" onClick={() => setLimit(limit + 40)}>Show more ({list.length - limit} left)</button>}
    </>
  );
}

function Returns() {
  const { state } = useStore();
  const ui = useUI();
  const [q, setQ] = useState('');
  const results = useMemo(() => {
    const s = q.trim().toLowerCase(); const d = digits(s);
    const base = [...state.invoices].reverse().filter(canReturn);
    return (s ? base.filter((i) => i.id.toLowerCase().includes(s) || i.customer.name.toLowerCase().includes(s) || (d && i.customer.phone.includes(d))) : base).slice(0, 8);
  }, [state.invoices, q]);
  const rets = useMemo(() => [...state.returns].reverse().slice(0, 40), [state.returns]);
  return (
    <>
      <div className="card"><div className="card-body">
        <h3 className="mb">Start a return</h3>
        <div className="search"><Search size={18} /><input placeholder="Find the invoice — number, name or phone" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <div className="list">{results.map((i) => (
          <button key={i.id} className="row tap" onClick={() => ui.openReturn(i.id)}>
            <div className="row-main"><b>{i.id}</b><small>{dateTimeSec(i.date)} · {i.customer.name || 'Walk-in'}</small></div>
            <div className="row-end"><b>{inr(i.total)}</b><ChevronRight size={16} /></div>
          </button>))}
          {!results.length && <p className="muted center pad">No returnable invoice found.</p>}
        </div>
      </div></div>
      <h4 className="sec-title">Recent returns</h4>
      {group(rets, (r) => r.date).map((g) => (
        <section key={g.key} className="dgroup"><h4 className="dgroup-h"><span>{dayLabel(g.key)}</span></h4>
          <div className="card list pad">{g.items.map((r) => (
            <button key={r.id} className="row tap" onClick={() => ui.openInvoice(r.invoiceId)}>
              <div className="row-main"><b>{r.items.map((x) => `${x.name} × ${x.qty}`).join(', ')}</b><small>{timeOnly(r.date, true)} · {r.invoiceId} · {r.reason}</small></div>
              <div className="row-end"><b className="neg">-{inr(r.refund)}</b><small>{r.method}</small></div>
            </button>))}</div></section>
      ))}
      {!rets.length && <Empty icon={RotateCcw} title="No returns yet" />}
    </>
  );
}

function Customers() {
  const customers = useCustomers();
  const ui = useUI();
  const [q, setQ] = useState('');
  const list = useMemo(() => {
    const s = q.trim().toLowerCase(); const d = digits(s);
    return [...customers.values()].filter((c) => !s || c.name.toLowerCase().includes(s) || (d && c.phone.includes(d))).sort((a, b) => b.spent - a.spent).slice(0, 60);
  }, [customers, q]);
  return (
    <>
      <div className="search"><Search size={18} /><input placeholder="Search customers" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      <div className="card list pad">{list.map((c) => (
        <button key={c.phone} className="row tap" onClick={() => ui.openCustomer(c.phone)}>
          <Avatar name={c.name} />
          <div className="row-main"><b>{c.name || c.phone}</b><small>{c.phone} · {c.visits} visit{c.visits > 1 ? 's' : ''} · last {dateShort(c.last)}</small></div>
          <div className="row-end"><b>{inrShort(c.spent)}</b></div>
        </button>))}
        {!list.length && <p className="muted center pad">No customers yet. Add a mobile number while billing and they’ll appear here.</p>}
      </div>
    </>
  );
}
