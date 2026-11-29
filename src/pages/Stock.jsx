import React, { useEffect, useMemo, useState } from 'react';
import { Search, Plus, Package, PackagePlus, ListChecks, Tag, ChevronRight, ChevronDown, MessageCircle, Copy, Percent, AlertTriangle, Star } from 'lucide-react';
import { Segmented, Badge, Empty, Stepper, NumInput, Field, Stat } from '../components/ui.jsx';
import ProductPicker from '../components/ProductPicker.jsx';
import { useStore } from '../store.jsx';
import { useUI } from '../ui-context.jsx';
import { inr, inrShort, num, dateTimeSec } from '../lib/format.js';
import { whatsappUrl, openUrl } from '../lib/share.js';

export default function Stock() {
  const { state } = useStore();
  const ui = useUI();
  const owner = state.settings.role === 'owner';
  const [sub, setSub] = useState(ui.nav.sub || 'products');
  useEffect(() => { if (ui.nav.sub) setSub(ui.nav.sub); }, [ui.nav.nonce]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!owner && (sub === 'receive' || sub === 'pricing')) setSub('products'); }, [owner, sub]);
  const low = state.products.filter((p) => p.stock <= p.reorder).length;
  const opts = [
    { value: 'products', label: 'Products', icon: <Package size={15} /> },
    ...(owner ? [{ value: 'receive', label: 'Receive', icon: <PackagePlus size={15} /> }] : []),
    { value: 'reorder', label: 'Reorder', icon: <ListChecks size={15} />, badge: low || null },
    ...(owner ? [{ value: 'pricing', label: 'Pricing', icon: <Tag size={15} /> }] : []),
  ];
  return (
    <div className="page">
      <div className="page-head"><div><small className="eyebrow">Catalogue &amp; stock</small><h1>Inventory</h1></div>
        {owner && <button className="btn primary" onClick={() => ui.openProduct('new')}><Plus size={18} /><span>Add product</span></button>}</div>
      <Segmented value={sub} onChange={setSub} options={opts} size="scroll" />
      <div className="gap" />
      {sub === 'products' && <Products />}
      {sub === 'receive' && <Receive />}
      {sub === 'reorder' && <Reorder />}
      {sub === 'pricing' && <Pricing />}
    </div>
  );
}

function StockBadge({ p }) {
  if (p.stock <= 0) return <Badge tone="bad">Out of stock</Badge>;
  if (p.stock <= p.reorder) return <Badge tone="warn">Low · {p.stock}</Badge>;
  return <Badge tone="ok">{p.stock} in stock</Badge>;
}

function Products() {
  const { state } = useStore();
  const ui = useUI();
  const owner = state.settings.role === 'owner';
  const [q, setQ] = useState('');
  const [f, setF] = useState('All');
  const cats = useMemo(() => [...new Set(state.products.map((p) => p.category))].sort(), [state.products]);
  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return state.products.filter((p) => (f === 'All' || (f === 'Low' ? p.stock > 0 && p.stock <= p.reorder : f === 'Out' ? p.stock <= 0 : p.category === f)) && (!s || p.name.toLowerCase().includes(s) || p.sku.toLowerCase().includes(s))).sort((a, b) => a.name.localeCompare(b.name));
  }, [state.products, q, f]);
  const units = state.products.reduce((s, p) => s + p.stock, 0);
  const value = state.products.reduce((s, p) => s + p.stock * p.cost, 0);
  return (
    <>
      <div className="stat-row">
        <Stat label="Products" value={state.products.length} />
        <Stat label="Units" value={num(units)} />
        {owner ? <Stat label="Stock value" value={inrShort(value)} /> : <Stat label="Categories" value={cats.length} />}
        <Stat label="Low / out" value={state.products.filter((p) => p.stock <= p.reorder).length} tone="warn" />
      </div>
      <div className="search"><Search size={18} /><input placeholder="Search by name or SKU" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      <div className="chips scroll">{['All', 'Low', 'Out', ...cats].map((c) => <button key={c} className={`chip ${f === c ? 'on' : ''}`} onClick={() => setF(c)}>{c === 'Low' ? 'Low stock' : c === 'Out' ? 'Out of stock' : c}</button>)}</div>
      <div className="card list pad">{list.map((p) => (
        <button key={p.id} className="row tap" onClick={() => ui.openProduct(p.id)}>
          <div className="row-main"><b>{p.pinned && <Star size={12} fill="currentColor" className="pinned" />} {p.name}</b><small>{p.sku} · {p.category}</small></div>
          <div className="row-end"><b>{inr(p.price)}</b><StockBadge p={p} /></div>
        </button>))}
        {!list.length && <Empty icon={Package} title="No products found" />}
      </div>
    </>
  );
}

function Receive() {
  const { state, api } = useStore();
  const ui = useUI();
  const [pid, setPid] = useState(ui.nav.productId || '');
  const [qty, setQty] = useState(1);
  const [cost, setCost] = useState('');
  const [picker, setPicker] = useState(false);
  useEffect(() => { if (ui.nav.productId) setPid(ui.nav.productId); }, [ui.nav.nonce]); // eslint-disable-line react-hooks/exhaustive-deps
  const p = state.products.find((x) => x.id === pid);
  const total = Number(cost) || 0;
  const unit = qty > 0 && total > 0 ? total / qty : 0;
  const newAvg = p && total > 0 ? ((p.stock * p.cost + total) / (p.stock + qty)) : p?.cost;
  const recent = useMemo(() => state.logs.filter((l) => l.type === 'stock' && l.meta?.kind === 'receive').slice(0, 8), [state.logs]);

  function submit() { api.receiveStock({ productId: pid, qty, totalCost: total }); setPid(''); setQty(1); setCost(''); }

  return (
    <>
      <div className="card"><div className="card-body">
        <h3 className="mb">Receive stock</h3><p className="muted mb">Increase available quantity for an existing product.</p>
        <Field label="Product">
          <button className="select-btn" onClick={() => setPicker(true)}>{p ? <span><b>{p.name}</b><small>{p.stock} in stock now</small></span> : <span className="muted">Tap to choose a product</span>}<ChevronDown size={18} /></button>
        </Field>
        <Field label="Quantity received"><Stepper min={1} max={9999} value={qty} onChange={setQty} /></Field>
        <Field label="Total purchase cost" hint={unit ? `${inr(unit)} per unit${p ? ` · average cost becomes ${inr(newAvg)}` : ''}` : 'Optional — keeps current cost if empty'}>
          <NumInput prefix="₹" value={cost} onChange={setCost} placeholder="0" />
        </Field>
        <button className="btn primary block lg" disabled={!p} onClick={submit}><PackagePlus size={18} /> {p ? `Receive ${qty} × ${p.name}` : 'Receive stock'}</button>
      </div></div>
      <ProductPicker open={picker} onClose={() => setPicker(false)} onPick={(x) => setPid(x.id)} showCost />
      <h4 className="sec-title">Recent receipts</h4>
      <div className="card list pad">{recent.map((l) => <div className="row" key={l.id}><div className="row-main"><b>{l.title.replace('Stock received: ', '')}</b><small>{dateTimeSec(l.ts)}</small></div><div className="row-end"><b className="pos">+{l.meta.qty}</b><small>{inr(l.meta.cost)}</small></div></div>)}</div>
    </>
  );
}

function Reorder() {
  const { state } = useStore();
  const ui = useUI();
  const owner = state.settings.role === 'owner';
  const items = useMemo(() => state.products.filter((p) => p.stock <= p.reorder).sort((a, b) => a.stock / Math.max(1, a.reorder) - b.stock / Math.max(1, b.reorder)), [state.products]);
  const [qtys, setQtys] = useState({});
  const [off, setOff] = useState({});
  const sugg = (p) => Math.max(1, p.reorder * 2 - p.stock);
  const qOf = (p) => qtys[p.id] ?? sugg(p);
  const picked = items.filter((p) => !off[p.id]);
  const est = picked.reduce((s, p) => s + qOf(p) * p.cost, 0);
  const text = () => `*Reorder list — ${state.settings.shop.name}*\n${picked.map((p) => `• ${p.name} (${p.sku}) × ${qOf(p)}   [now ${p.stock}]`).join('\n')}`;
  return (
    <>
      <div className="card"><div className="card-body">
        <h3>Reorder list</h3><p className="muted">Everything at or below its reorder level. Untick what you don’t need.</p>
        {owner && <div className="est">Estimated cost <b>{inr(est)}</b></div>}
        <div className="two">
          <button className="btn" disabled={!picked.length} onClick={() => openUrl(whatsappUrl('', text()))}><MessageCircle size={16} /> Share</button>
          <button className="btn" disabled={!picked.length} onClick={async () => { try { await navigator.clipboard.writeText(text().replace(/\*/g, '')); ui.notify('List copied'); } catch { ui.notify('Copy isn’t available in this browser', 'warn'); } }}><Copy size={16} /> Copy</button>
        </div>
      </div></div>
      <div className="card list pad gapt">{items.map((p) => (
        <div className={`row reorder ${off[p.id] ? 'dim' : ''}`} key={p.id}>
          <label className="check"><input type="checkbox" checked={!off[p.id]} onChange={() => setOff((o) => ({ ...o, [p.id]: !o[p.id] }))} /><span /></label>
          <div className="row-main"><b>{p.name}</b><small>{p.sku} · {p.stock} left · level {p.reorder}</small></div>
          <Stepper size="sm" min={1} max={999} value={qOf(p)} onChange={(v) => setQtys((q) => ({ ...q, [p.id]: v }))} />
          {owner && <button className="icon-btn sm" aria-label="Receive now" onClick={() => ui.go('stock', { sub: 'receive', productId: p.id })}><ChevronRight size={18} /></button>}
        </div>))}
        {!items.length && <Empty icon={ListChecks} title="All stocked up" text="Nothing is below its reorder level." />}
      </div>
    </>
  );
}

function PriceRow({ p, api }) {
  const [v, setV] = useState(String(p.price));
  useEffect(() => setV(String(p.price)), [p.price]);
  const commit = () => { const n = Number(v); if (n > 0 && n !== p.price) api.updateProduct(p.id, { price: n }); else setV(String(p.price)); };
  const m = p.price - p.cost; const pct = p.price ? Math.round((m / p.price) * 100) : 0;
  return (
    <div className="row price-row">
      <div className="row-main"><b>{p.name}</b><small>Cost {inr(p.cost)} · margin {inr(m)} ({pct}%)</small></div>
      <div className="price-in"><NumInput prefix="₹" value={v} onChange={setV} onBlur={commit} onKeyDown={(e) => e.key === 'Enter' && e.target.blur()} aria-label={`Selling price of ${p.name}`} /></div>
    </div>
  );
}

function Pricing() {
  const { state, api } = useStore();
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('All');
  const [pct, setPct] = useState('');
  const [dir, setDir] = useState('up');
  const cats = useMemo(() => ['All', ...[...new Set(state.products.map((p) => p.category))].sort()], [state.products]);
  const list = useMemo(() => { const s = q.trim().toLowerCase(); return state.products.filter((p) => (cat === 'All' || p.category === cat) && (!s || p.name.toLowerCase().includes(s) || p.sku.toLowerCase().includes(s))).sort((a, b) => a.name.localeCompare(b.name)); }, [state.products, q, cat]);
  const n = (Number(pct) || 0) * (dir === 'up' ? 1 : -1);
  const affected = state.products.filter((p) => cat === 'All' || p.category === cat).length;
  return (
    <>
      <div className="card"><div className="card-body">
        <h3>Bulk price change</h3><p className="muted mb">Move prices with the market — rounded to the nearest ₹10. Applies to “{cat}”.</p>
        <div className="two"><Segmented value={dir} onChange={setDir} options={[{ value: 'up', label: 'Increase' }, { value: 'down', label: 'Decrease' }]} /><NumInput suffix="%" value={pct} onChange={setPct} placeholder="0" /></div>
        <button className="btn primary block" disabled={!n} onClick={() => { api.bulkPrice({ category: cat, pct: n }); setPct(''); }}><Percent size={16} /> {n ? `${dir === 'up' ? 'Increase' : 'Decrease'} ${affected} prices by ${Math.abs(n)}%` : 'Enter a percentage'}</button>
      </div></div>
      <div className="gap" />
      <div className="search"><Search size={18} /><input placeholder="Search products" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      <div className="chips scroll">{cats.map((c) => <button key={c} className={`chip ${cat === c ? 'on' : ''}`} onClick={() => setCat(c)}>{c}</button>)}</div>
      <p className="muted small">Tap a price, type the new one and press Enter or tap away. Changes are logged and can be undone.</p>
      <div className="card list pad">{list.map((p) => <PriceRow key={p.id} p={p} api={api} />)}</div>
    </>
  );
}
