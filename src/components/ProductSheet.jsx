import React, { useEffect, useMemo, useState } from 'react';
import { Star, PackagePlus, Save } from 'lucide-react';
import { Sheet, Field, NumInput, TextInput, Stepper, Badge } from './ui.jsx';
import { useStore } from '../store.jsx';
import { useUI } from '../ui-context.jsx';
import { inr } from '../lib/format.js';

const blank = { name: '', category: '', sku: '', hsn: '7117', cost: '', price: '', stock: '0', reorder: '5' };

export default function ProductSheet({ id, onClose }) {
  const { state, api } = useStore();
  const ui = useUI();
  const isNew = id === 'new';
  const p = isNew ? null : state.products.find((x) => x.id === id);
  const owner = state.settings.role === 'owner';
  const editable = isNew || owner;
  const [f, setF] = useState(blank);
  const [count, setCount] = useState(0);
  const [reason, setReason] = useState('Stock count');
  const [err, setErr] = useState('');
  const cats = useMemo(() => [...new Set(state.products.map((x) => x.category))].sort(), [state.products]);

  useEffect(() => {
    if (!id) return;
    setErr('');
    if (isNew) { setF(blank); return; }
    if (p) { setF({ name: p.name, category: p.category, sku: p.sku, hsn: p.hsn || '', cost: String(p.cost), price: String(p.price), stock: String(p.stock), reorder: String(p.reorder) }); setCount(p.stock); }
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v?.target ? v.target.value : v }));
  const margin = (Number(f.price) || 0) - (Number(f.cost) || 0);
  const marginPct = Number(f.price) ? Math.round((margin / Number(f.price)) * 100) : 0;

  function save() {
    if (!f.name.trim()) return setErr('Enter a product name.');
    if (!f.category.trim()) return setErr('Choose or type a category.');
    if (!(Number(f.price) > 0)) return setErr('Enter a selling price.');
    const dup = state.products.some((x) => x.id !== id && f.sku.trim() && x.sku.toLowerCase() === f.sku.trim().toLowerCase());
    if (dup) return setErr('That SKU already exists.');
    if (isNew) { api.addProduct(f); onClose(); return; }
    api.updateProduct(id, { name: f.name.trim(), category: f.category.trim(), sku: f.sku.trim().toUpperCase() || p.sku, hsn: f.hsn.trim(), cost: Number(f.cost) || 0, price: Number(f.price), reorder: Math.max(0, parseInt(f.reorder, 10) || 0) });
    onClose();
  }

  return (
    <Sheet open={!!id} onClose={onClose} title={isNew ? 'Add product' : (p?.name || 'Product')} subtitle={isNew ? 'New item for your catalogue' : `${p?.sku} · ${p?.category}`} size="md"
      footer={editable ? <button className="btn primary block" onClick={save}><Save size={18} /> {isNew ? 'Add product' : 'Save changes'}</button> : <button className="btn block" onClick={onClose}>Close</button>}>
      {!isNew && p && (
        <div className="prod-top">
          <div><small>In stock</small><b className={p.stock <= 0 ? 'bad' : p.stock <= p.reorder ? 'warn' : ''}>{p.stock}</b></div>
          <div><small>Price</small><b>{inr(p.price)}</b></div>
          <button className={`pin-btn ${p.pinned ? 'on' : ''}`} onClick={() => api.togglePin(p.id)}><Star size={16} fill={p.pinned ? 'currentColor' : 'none'} />{p.pinned ? 'Favourite' : 'Add to favourites'}</button>
        </div>
      )}
      <div className="form-grid">
        <Field label="Product name" className="span2"><TextInput value={f.name} disabled={!editable} onChange={set('name')} placeholder="e.g. Rope Chain" /></Field>
        <Field label="Category">
          <TextInput list="cat-list" value={f.category} disabled={!editable} onChange={set('category')} placeholder="Chains" />
          <datalist id="cat-list">{cats.map((c) => <option key={c} value={c} />)}</datalist>
        </Field>
        <Field label="SKU" hint={isNew ? 'Leave empty to auto-generate' : undefined}><TextInput value={f.sku} disabled={!editable} onChange={set('sku')} placeholder="Auto" /></Field>
        {owner && <Field label="Purchase cost"><NumInput prefix="₹" value={f.cost} onChange={set('cost')} placeholder="0" /></Field>}
        <Field label="Selling price"><NumInput prefix="₹" value={f.price} disabled={!editable} onChange={set('price')} placeholder="0" /></Field>
        {owner && (Number(f.price) > 0) && <div className="margin-chip span2"><Badge tone={margin >= 0 ? 'ok' : 'bad'}>Margin {inr(margin)} · {marginPct}%</Badge></div>}
        <Field label="HSN code"><TextInput value={f.hsn} disabled={!editable} onChange={set('hsn')} inputMode="numeric" /></Field>
        <Field label="Reorder level" hint="Flag low stock at or below"><NumInput decimal={false} value={f.reorder} disabled={!editable} onChange={set('reorder')} /></Field>
        {isNew && <Field label="Opening stock"><NumInput decimal={false} value={f.stock} onChange={set('stock')} /></Field>}
      </div>
      {err && <div className="note warn">{err}</div>}

      {!isNew && p && owner && (
        <div className="subcard">
          <h4>Stock</h4>
          <button className="btn block" onClick={() => { onClose(); ui.go('stock', { sub: 'receive', productId: p.id }); }}><PackagePlus size={17} /> Receive stock</button>
          <div className="field" style={{ marginTop: 14 }}><span className="field-label">Correct the count (stock-take)</span>
            <div className="inline-add"><Stepper min={0} max={9999} value={count} onChange={setCount} /><TextInput value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason" /></div>
            <button className="btn ghost block" disabled={count === p.stock} onClick={() => { api.adjustStock(p.id, count, reason); onClose(); }}>Set stock to {count}</button>
          </div>
        </div>
      )}
    </Sheet>
  );
}
