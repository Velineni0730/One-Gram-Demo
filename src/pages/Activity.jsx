import React, { useMemo, useState } from 'react';
import { Search, ShoppingBag, RotateCcw, Package, PackagePlus, Tag, ClipboardCheck, Ban, History } from 'lucide-react';
import { Empty } from '../components/ui.jsx';
import { useStore } from '../store.jsx';
import { useUI } from '../ui-context.jsx';
import { dayKey, dayLabel, timeOnly, inr, longDay } from '../lib/format.js';

const META = {
  sale: { icon: ShoppingBag, cls: 'ok', label: 'Sales' },
  return: { icon: RotateCcw, cls: 'warn', label: 'Returns' },
  void: { icon: Ban, cls: 'bad', label: 'Voids' },
  stock: { icon: PackagePlus, cls: 'info', label: 'Stock' },
  product: { icon: Package, cls: 'info', label: 'Products' },
  price: { icon: Tag, cls: 'info', label: 'Prices' },
  close: { icon: ClipboardCheck, cls: 'violet', label: 'Day close' },
};
const FILTERS = [['all', 'All'], ['sale', 'Sales'], ['return', 'Returns'], ['void', 'Voids'], ['stock', 'Stock'], ['product', 'Products'], ['price', 'Prices'], ['close', 'Day close']];

export default function Activity() {
  const { state } = useStore();
  const ui = useUI();
  const [f, setF] = useState('all');
  const [q, setQ] = useState('');
  const [limit, setLimit] = useState(60);
  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return state.logs.filter((l) => (f === 'all' || l.type === f) && (!s || l.title.toLowerCase().includes(s) || (l.detail || '').toLowerCase().includes(s)));
  }, [state.logs, f, q]);
  const shown = list.slice(0, limit);
  const groups = useMemo(() => { const g = []; let c = null; shown.forEach((l) => { const k = dayKey(l.ts); if (!c || c.key !== k) { c = { key: k, items: [] }; g.push(c); } c.items.push(l); }); return g; }, [shown]);

  const open = (l) => {
    if (l.ref?.invoiceId) ui.openInvoice(l.ref.invoiceId);
    else if (l.ref?.productId && state.products.some((p) => p.id === l.ref.productId)) ui.openProduct(l.ref.productId);
    else if (l.ref?.day) ui.go('reports', { sub: 'closeout', date: l.ref.day });
  };

  return (
    <>
      <div className="note info"><History size={16} /><span>Every completed action, with the exact time it happened. Latest first.</span></div>
      <div className="search"><Search size={18} /><input placeholder="Search activity" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      <div className="chips scroll">{FILTERS.map(([v, l]) => <button key={v} className={`chip ${f === v ? 'on' : ''}`} onClick={() => setF(v)}>{l}</button>)}</div>
      {groups.map((g) => (
        <section key={g.key} className="dgroup">
          <h4 className="dgroup-h"><span>{dayLabel(g.key)}</span><small>{longDay(g.key).split(',').slice(0, 1)}</small></h4>
          <ol className="timeline">{g.items.map((l) => {
            const M = META[l.type] || META.product; const Icon = M.icon;
            const clickable = l.ref && (l.ref.invoiceId || l.ref.productId || l.ref.day);
            return (
              <li key={l.id} className={`tl ${M.cls}`}>
                <span className="tl-dot"><Icon size={15} /></span>
                <button className="tl-body" disabled={!clickable} onClick={() => open(l)}>
                  <div className="tl-top"><b>{l.title}</b>{l.amount != null && <span className={l.amount < 0 ? 'neg' : 'pos'}>{l.amount < 0 ? '-' : ''}{inr(Math.abs(l.amount))}</span>}</div>
                  <small>{l.detail}</small>
                  <time>{timeOnly(l.ts, true)}</time>
                </button>
              </li>);
          })}</ol>
        </section>
      ))}
      {!list.length && <Empty icon={History} title="No activity" text="Nothing matches this filter." />}
      {list.length > limit && <button className="btn block" onClick={() => setLimit(limit + 60)}>Show older activity</button>}
    </>
  );
}
