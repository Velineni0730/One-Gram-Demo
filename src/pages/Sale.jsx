import React, { useEffect, useMemo, useState } from 'react';
import { Search, ScanLine, Star, ChevronRight, Pause, Play, Trash2, X, Plus } from 'lucide-react';
import { Stepper, Sheet, Empty } from '../components/ui.jsx';
import { useMedia } from '../components/ui.jsx';
import CartPanel from '../components/CartPanel.jsx';
import SaleDone from '../components/SaleDone.jsx';
import ScanSheet from '../components/ScanSheet.jsx';
import { useStore, useCart } from '../store.jsx';
import { useUI } from '../ui-context.jsx';
import { inr, timeAgo } from '../lib/format.js';

function ProductCard({ p, qty, api }) {
  const out = p.stock <= 0;
  const low = !out && p.stock <= p.reorder;
  const add = () => { if (api.addToCart(p.id)) navigator.vibrate?.(8); };
  return (
    <div className={`pcard ${out ? 'out' : ''} ${qty ? 'incart' : ''}`}>
      <button className="pcard-tap" disabled={out} onClick={add} aria-label={`Add ${p.name}`}>
        <span className="pcard-cat">{p.category}</span>
        <b className="pcard-name">{p.name}</b>
        <span className="pcard-price">{inr(p.price)}</span>
        <span className={`pcard-stock ${out ? 'bad' : low ? 'warn' : ''}`}>{out ? 'Out of stock' : low ? `Only ${p.stock} left` : `${p.stock} in stock`}</span>
      </button>
      <button className={`star ${p.pinned ? 'on' : ''}`} onClick={() => api.togglePin(p.id)} aria-label={p.pinned ? 'Remove from favourites' : 'Add to favourites'}><Star size={16} fill={p.pinned ? 'currentColor' : 'none'} /></button>
      <div className="pcard-foot">
        {qty > 0
          ? <Stepper value={qty} min={1} max={p.stock} size="sm" onChange={(q) => api.setQty(p.id, q)} onRemove={() => api.removeLine(p.id)} label={`Quantity of ${p.name}`} />
          : <button className="add-btn" disabled={out} onClick={add}><Plus size={16} /> Add</button>}
      </div>
    </div>
  );
}

export default function Sale() {
  const { state, api } = useStore();
  const ui = useUI();
  const { lines, totals, count } = useCart();
  const desktop = useMedia('(min-width: 1024px)');
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('All');
  const [cartOpen, setCartOpen] = useState(false);
  const [done, setDone] = useState(null);
  const [heldOpen, setHeldOpen] = useState(!!ui.nav.held);
  const [scan, setScan] = useState(false);

  useEffect(() => { if (ui.nav.held) setHeldOpen(true); }, [ui.nav.nonce]); // eslint-disable-line react-hooks/exhaustive-deps

  const cats = useMemo(() => ['All', ...[...new Set(state.products.map((p) => p.category))].sort()], [state.products]);
  const qty = useMemo(() => Object.fromEntries(lines.map((l) => [l.productId, l.qty])), [lines]);
  const favs = useMemo(() => state.products.filter((p) => p.pinned && p.stock > 0), [state.products]);
  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return state.products.filter((p) => (cat === 'All' || p.category === cat) && (!s || p.name.toLowerCase().includes(s) || p.sku.toLowerCase().includes(s) || p.barcode === s || p.category.toLowerCase().includes(s)))
      .sort((a, b) => (a.stock <= 0) - (b.stock <= 0) || a.name.localeCompare(b.name));
  }, [state.products, q, cat]);

  const onEnter = (e) => {
    if (e.key !== 'Enter') return;
    const s = q.trim().toLowerCase();
    const hit = state.products.find((p) => p.sku.toLowerCase() === s || p.barcode === s) || (list.length === 1 ? list[0] : null);
    if (hit && api.addToCart(hit.id)) { setQ(''); navigator.vibrate?.(8); }
  };

  const finished = (inv) => { setCartOpen(false); setDone(inv); };

  return (
    <div className="page sale">
      <div className="sale-main">
        <div className="sale-tools">
          <div className="search"><Search size={18} /><input value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={onEnter} placeholder="Search name, SKU or scan…" enterKeyHint="search" />{q && <button className="icon-btn sm" onClick={() => setQ('')} aria-label="Clear"><X size={16} /></button>}</div>
          <button className="btn scan" onClick={() => setScan(true)} aria-label="Scan barcode"><ScanLine size={20} /><span>Scan</span></button>
          {state.held.length > 0 && <button className="btn" onClick={() => setHeldOpen(true)}><Pause size={16} /><span>Held ({state.held.length})</span></button>}
        </div>

        {!q && cat === 'All' && (
          <div className="favs">
            <div className="favs-head"><b><Star size={14} fill="currentColor" /> Quick add</b><small>{favs.length ? 'Your favourites' : 'Star products to pin them here'}</small></div>
            {favs.length > 0 && <div className="favs-row">{favs.map((p) => <button key={p.id} className={`fav ${qty[p.id] ? 'on' : ''}`} onClick={() => api.addToCart(p.id) && navigator.vibrate?.(8)}><b>{p.name}</b><span>{inr(p.price)}</span>{qty[p.id] ? <i>{qty[p.id]}</i> : null}</button>)}</div>}
          </div>
        )}

        <div className="chips scroll">{cats.map((c) => <button key={c} className={`chip ${cat === c ? 'on' : ''}`} onClick={() => setCat(c)}>{c}</button>)}</div>

        <div className="pgrid">{list.map((p) => <ProductCard key={p.id} p={p} qty={qty[p.id] || 0} api={api} />)}</div>
        {!list.length && <Empty icon={Search} title="No products match" text="Try another name, SKU or category." />}
      </div>

      {desktop && (
        <aside className="cart-aside"><div className="card cart-card"><header className="card-head"><div><h3>Current bill</h3></div></header><CartPanel onDone={finished} /></div></aside>
      )}

      {!desktop && count > 0 && (
        <button className="cartbar" onClick={() => setCartOpen(true)}>
          <span className="cartbar-count">{count}</span>
          <span className="cartbar-mid"><b>{inr(totals.total)}</b><small>incl. GST · View bill</small></span>
          <ChevronRight size={20} />
        </button>
      )}

      <Sheet open={cartOpen && !desktop} onClose={() => setCartOpen(false)} title="Current bill" size="full" flush>
        <CartPanel onDone={finished} />
      </Sheet>

      <Sheet open={heldOpen} onClose={() => setHeldOpen(false)} title="Held bills" subtitle="Parked while you serve someone else" size="sm">
        {!state.held.length && <Empty icon={Pause} title="Nothing on hold" text="Use Hold in the bill to park it for later." />}
        <div className="list">{state.held.map((h) => {
          const n = h.cart.lines.reduce((s, l) => s + l.qty, 0);
          return (
            <div className="row" key={h.id}>
              <div className="row-main"><b>{n} item{n > 1 ? 's' : ''}{h.cart.customer.name ? ` · ${h.cart.customer.name}` : ''}</b><small>Held {timeAgo(h.ts)}</small></div>
              <div className="row-end inline"><button className="btn sm primary" onClick={() => { api.resume(h.id); setHeldOpen(false); }}><Play size={14} /> Resume</button><button className="icon-btn sm" aria-label="Delete held bill" onClick={() => api.deleteHeld(h.id)}><Trash2 size={16} /></button></div>
            </div>);
        })}</div>
      </Sheet>

      <SaleDone invoice={done} onClose={() => setDone(null)} />
      <ScanSheet open={scan} onClose={() => setScan(false)} onScan={(p) => api.addToCart(p.id)} />
    </div>
  );
}
