import React, { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { Sheet, Empty } from './ui.jsx';
import { useStore } from '../store.jsx';
import { inr } from '../lib/format.js';

export default function ProductPicker({ open, onClose, onPick, title = 'Select product', showCost = false }) {
  const { state } = useStore();
  const [q, setQ] = useState('');
  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return state.products.filter((p) => !s || p.name.toLowerCase().includes(s) || p.sku.toLowerCase().includes(s) || p.category.toLowerCase().includes(s)).slice(0, 80);
  }, [state.products, q]);
  return (
    <Sheet open={open} onClose={onClose} title={title} size="md">
      <div className="search sticky"><Search size={18} /><input autoFocus placeholder="Search name, SKU or category" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      <div className="list">
        {list.map((p) => (
          <button key={p.id} className="row tap" onClick={() => { onPick(p); setQ(''); onClose(); }}>
            <div className="row-main"><b>{p.name}</b><small>{p.sku} · {p.category}</small></div>
            <div className="row-end"><b>{p.stock} in stock</b>{showCost && <small>cost {inr(p.cost)}</small>}</div>
          </button>
        ))}
        {!list.length && <Empty icon={Search} title="No products found" text="Try a different name or SKU." />}
      </div>
    </Sheet>
  );
}
