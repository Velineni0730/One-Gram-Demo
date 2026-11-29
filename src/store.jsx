import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { buildSeed, emptyCart, defaultSettings } from './data/seed.js';
import { buildInvoice, billTotals, returnLines, returnedQty, r2 } from './lib/calc.js';
import { inr, uid, dayKey, clamp } from './lib/format.js';

const KEY = 'demo-shop-v2';
const Ctx = createContext(null);
export const useStore = () => useContext(Ctx);

function load() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (s && s.v === 2 && Array.isArray(s.products)) return { ...s, settings: { ...defaultSettings(), ...s.settings, shop: { ...defaultSettings().shop, ...(s.settings?.shop || {}) } } };
  } catch { /* corrupt storage – reseed */ }
  return buildSeed();
}

const withLog = (s, entry) => ({ ...s, logs: [{ id: uid('LOG'), ts: new Date().toISOString(), ...entry }, ...s.logs] });
const patchProduct = (s, id, f) => ({ ...s, products: s.products.map((p) => (p.id === id ? f(p) : p)) });

export function StoreProvider({ children }) {
  const [state, setState] = useState(load);
  const [version, setVersion] = useState(0);
  const [toast, setToast] = useState(null);
  const ref = useRef(state);
  const vRef = useRef(0);
  const saveTimer = useRef(null);

  // persist (debounced) + flush on hide
  useEffect(() => {
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* quota */ } }, 350);
  }, [state]);
  useEffect(() => {
    const flush = () => { try { localStorage.setItem(KEY, JSON.stringify(ref.current)); } catch { /* quota */ } };
    window.addEventListener('pagehide', flush);
    return () => window.removeEventListener('pagehide', flush);
  }, []);

  const api = useMemo(() => {
    const bump = () => { vRef.current += 1; setVersion(vRef.current); };
    const showToast = ({ msg, tone = 'ok', snapshot = null }) => setToast({ id: Math.random(), msg, tone, snapshot, version: vRef.current });
    const commit = (fn, { undo = false, msg, tone } = {}) => {
      const prev = ref.current;
      const next = fn(prev);
      if (next === prev) return prev;
      ref.current = next; setState(next); bump();
      if (msg) showToast({ msg, tone, snapshot: undo ? prev : null });
      return next;
    };
    const A = {
      notify: (msg, tone = 'ok') => showToast({ msg, tone }),
      dismiss: () => setToast(null),
      undo: (t) => {
        if (!t?.snapshot || t.version !== vRef.current) return;
        const next = { ...t.snapshot, settings: ref.current.settings };
        ref.current = next; setState(next); bump();
        setToast({ id: Math.random(), msg: 'Undone', tone: 'ok', snapshot: null, version: vRef.current });
      },

      /* ---------- cart ---------- */
      addToCart(pid, qty = 1) {
        let ok = false;
        commit((s) => {
          const p = s.products.find((x) => x.id === pid);
          if (!p || p.stock <= 0) return s;
          const ex = s.cart.lines.find((l) => l.productId === pid);
          const cur = ex ? ex.qty : 0;
          const nq = Math.min(p.stock, cur + qty);
          if (nq === cur) return s;
          ok = true;
          const lines = ex ? s.cart.lines.map((l) => (l.productId === pid ? { ...l, qty: nq } : l)) : [...s.cart.lines, { productId: pid, qty: nq }];
          return { ...s, cart: { ...s.cart, lines } };
        });
        return ok;
      },
      setQty(pid, qty) {
        commit((s) => {
          const p = s.products.find((x) => x.id === pid);
          if (!p) return s;
          const q = clamp(Math.floor(qty) || 0, 1, p.stock);
          return { ...s, cart: { ...s.cart, lines: s.cart.lines.map((l) => (l.productId === pid ? { ...l, qty: q } : l)) } };
        });
      },
      removeLine(pid) {
        const p = ref.current.products.find((x) => x.id === pid);
        commit((s) => ({ ...s, cart: { ...s.cart, lines: s.cart.lines.filter((l) => l.productId !== pid) } }), { undo: true, msg: `Removed ${p?.name || 'item'}` });
      },
      patchCart: (patch) => commit((s) => ({ ...s, cart: { ...s.cart, ...patch } })),
      patchCustomer: (patch) => commit((s) => ({ ...s, cart: { ...s.cart, customer: { ...s.cart.customer, ...patch } } })),
      patchSplit: (patch) => commit((s) => ({ ...s, cart: { ...s.cart, split: { ...s.cart.split, ...patch } } })),
      clearCart: () => commit((s) => (s.cart.lines.length ? { ...s, cart: emptyCart(s.settings.gstRate) } : s), { undo: true, msg: 'Bill cleared' }),
      hold() {
        commit((s) => (s.cart.lines.length ? { ...s, held: [{ id: uid('HOLD'), ts: new Date().toISOString(), cart: s.cart }, ...s.held], cart: emptyCart(s.settings.gstRate) } : s), { undo: true, msg: 'Bill put on hold' });
      },
      resume(id) {
        commit((s) => {
          const h = s.held.find((x) => x.id === id);
          if (!h) return s;
          const lines = h.cart.lines.map((l) => { const p = s.products.find((x) => x.id === l.productId); return p && p.stock > 0 ? { ...l, qty: Math.min(l.qty, p.stock) } : null; }).filter(Boolean);
          const rest = s.held.filter((x) => x.id !== id);
          const parked = s.cart.lines.length ? [{ id: uid('HOLD'), ts: new Date().toISOString(), cart: s.cart }, ...rest] : rest;
          return { ...s, held: parked, cart: { ...h.cart, lines } };
        }, { undo: true, msg: 'Bill resumed' });
      },
      deleteHeld: (id) => commit((s) => ({ ...s, held: s.held.filter((x) => x.id !== id) }), { undo: true, msg: 'Held bill deleted' }),

      /* ---------- sales ---------- */
      completeSale() {
        const built = buildInvoice(ref.current);
        if (!built.ok) return built;
        const inv = built.invoice;
        commit((s) => {
          let n = { ...s, products: s.products.map((p) => { const it = inv.items.find((i) => i.productId === p.id); return it ? { ...p, stock: p.stock - it.qty } : p; }), invoices: [...s.invoices, inv], cart: emptyCart(s.settings.gstRate) };
          n = withLog(n, { type: 'sale', title: `Sale ${inv.id}`, detail: `${inv.items.reduce((a, x) => a + x.qty, 0)} items · ${inv.payment}${inv.customer.name ? ` · ${inv.customer.name}` : ''}`, amount: inv.total, ref: { invoiceId: inv.id } });
          return n;
        }, { undo: true, msg: `Sale ${inv.id} · ${inr(inv.total)}` });
        return { ok: true, invoice: inv };
      },
      voidInvoice(id, reason = 'Entered by mistake') {
        commit((s) => {
          const inv = s.invoices.find((i) => i.id === id);
          if (!inv || inv.status === 'VOID') return s;
          let n = {
            ...s,
            invoices: s.invoices.map((i) => (i.id === id ? { ...i, status: 'VOID', voidReason: reason, voidedAt: new Date().toISOString() } : i)),
            products: s.products.map((p) => { const it = inv.items.find((x) => x.productId === p.id); return it ? { ...p, stock: p.stock + (it.qty - returnedQty(inv, p.id)) } : p; }),
          };
          return withLog(n, { type: 'void', title: `Invoice voided: ${id}`, detail: `${reason} · stock restored`, amount: -inv.total, ref: { invoiceId: id } });
        }, { undo: true, msg: `Invoice ${id} voided` });
      },
      processReturn({ invoiceId, picks, reason, method }) {
        const inv = ref.current.invoices.find((i) => i.id === invoiceId);
        if (!inv) return null;
        const lines = returnLines(inv, picks);
        if (!lines.length) return null;
        const refund = r2(lines.reduce((s, l) => s + l.refund, 0));
        const ret = { id: `RET-${1001 + ref.current.returns.length}`, invoiceId, date: new Date().toISOString(), items: lines, qty: lines.reduce((s, l) => s + l.qty, 0), refund, profitLost: r2(lines.reduce((s, l) => s + l.profitLost, 0)), method, reason };
        commit((s) => {
          const returnedItems = [...(inv.returnedItems || []), ...lines.map((l) => ({ productId: l.productId, qty: l.qty, refund: l.refund, date: ret.date, method, returnId: ret.id }))];
          const all = inv.items.every((it) => it.qty - returnedItems.filter((r) => r.productId === it.productId).reduce((a, r) => a + r.qty, 0) <= 0);
          let n = {
            ...s, returns: [...s.returns, ret],
            invoices: s.invoices.map((i) => (i.id === invoiceId ? { ...i, returnedItems, status: all ? 'RETURNED' : 'PARTIAL_RETURN' } : i)),
            products: s.products.map((p) => { const l = lines.find((x) => x.productId === p.id); return l ? { ...p, stock: p.stock + l.qty } : p; }),
          };
          return withLog(n, { type: 'return', title: `Return on ${invoiceId}`, detail: `${lines.map((l) => `${l.name} × ${l.qty}`).join(', ')} · ${reason} · refund via ${method}`, amount: -refund, ref: { invoiceId } });
        }, { undo: true, msg: `Refund of ${inr(refund)} recorded` });
        return ret;
      },

      /* ---------- inventory ---------- */
      addProduct(data) {
        const id = `p${Date.now().toString(36)}`;
        commit((s) => {
          const pre = (data.category || 'GN').replace(/[^A-Za-z]/g, '').slice(0, 2).toUpperCase() || 'GN';
          let sku = (data.sku || '').trim().toUpperCase();
          if (!sku) { let n = 100 + s.products.length + 1; do { sku = `${pre}-${n++}`; } while (s.products.some((p) => p.sku === sku)); }
          const p = { id, name: data.name.trim(), category: data.category.trim(), sku, barcode: data.barcode || `8901${String(Date.now()).slice(-8)}`, hsn: data.hsn || '7117', cost: Number(data.cost) || 0, price: Number(data.price) || 0, stock: Math.max(0, Math.floor(Number(data.stock) || 0)), reorder: Math.max(0, Math.floor(Number(data.reorder) || 0)), pinned: !!data.pinned, created: dayKey(new Date()) };
          return withLog({ ...s, products: [p, ...s.products] }, { type: 'product', title: `Product added: ${p.name}`, detail: `${p.sku} · ${inr(p.price)} · ${p.stock} in stock`, ref: { productId: id } });
        }, { undo: true, msg: `${data.name.trim()} added` });
        return id;
      },
      updateProduct(id, patch) {
        const old = ref.current.products.find((p) => p.id === id);
        if (!old) return;
        commit((s) => {
          let n = patchProduct(s, id, (p) => ({ ...p, ...patch }));
          if (patch.price != null && patch.price !== old.price) n = withLog(n, { type: 'price', title: `Price updated: ${old.name}`, detail: `${inr(old.price)} → ${inr(patch.price)}`, ref: { productId: id } });
          if (patch.cost != null && patch.cost !== old.cost) n = withLog(n, { type: 'price', title: `Cost updated: ${old.name}`, detail: `${inr(old.cost)} → ${inr(patch.cost)}`, ref: { productId: id } });
          const other = Object.keys(patch).filter((k) => !['price', 'cost', 'pinned'].includes(k) && patch[k] !== old[k]);
          if (other.length) n = withLog(n, { type: 'product', title: `Product edited: ${patch.name || old.name}`, detail: `Updated ${other.join(', ')}`, ref: { productId: id } });
          return n;
        }, { undo: true, msg: `${old.name} updated` });
      },
      togglePin: (id) => commit((s) => patchProduct(s, id, (p) => ({ ...p, pinned: !p.pinned }))),
      receiveStock({ productId, qty, totalCost }) {
        const p0 = ref.current.products.find((p) => p.id === productId);
        if (!p0 || qty < 1) return;
        commit((s) => {
          const n = patchProduct(s, productId, (p) => {
            const unit = totalCost > 0 ? totalCost / qty : p.cost;
            const avg = p.stock + qty > 0 ? Math.round(((p.stock * p.cost + qty * unit) / (p.stock + qty)) * 100) / 100 : unit;
            return { ...p, stock: p.stock + qty, cost: totalCost > 0 ? avg : p.cost };
          });
          return withLog(n, { type: 'stock', title: `Stock received: ${p0.name}`, detail: `+${qty} units · total cost ${inr(totalCost || 0)}`, meta: { kind: 'receive', productId, qty, cost: Number(totalCost) || 0 }, ref: { productId } });
        }, { undo: true, msg: `+${qty} ${p0.name} received` });
      },
      adjustStock(productId, count, reason) {
        const p0 = ref.current.products.find((p) => p.id === productId);
        if (!p0 || count < 0 || count === p0.stock) return;
        commit((s) => withLog(patchProduct(s, productId, (p) => ({ ...p, stock: count })), { type: 'stock', title: `Stock corrected: ${p0.name}`, detail: `${p0.stock} → ${count} · ${reason || 'Stock count'}`, meta: { kind: 'adjust', productId }, ref: { productId } }), { undo: true, msg: `${p0.name} stock set to ${count}` });
      },
      bulkPrice({ category, pct }) {
        const f = 1 + pct / 100;
        let changed = 0;
        commit((s) => {
          const products = s.products.map((p) => {
            if (category !== 'All' && p.category !== category) return p;
            const np = Math.max(1, Math.round((p.price * f) / 10) * 10);
            if (np === p.price) return p;
            changed += 1; return { ...p, price: np };
          });
          if (!changed) return s;
          return withLog({ ...s, products }, { type: 'price', title: `Bulk price change: ${category}`, detail: `${pct > 0 ? '+' : ''}${pct}% on ${changed} products` });
        }, { undo: true, msg: `Updated ${changed} prices (${pct > 0 ? '+' : ''}${pct}%)` });
        return changed;
      },

      /* ---------- close-out ---------- */
      closeDay(key, data) {
        commit((s) => withLog({ ...s, closeouts: { ...s.closeouts, [key]: { key, closedAt: new Date().toISOString(), closedBy: s.settings.role === 'owner' ? 'Owner' : 'Cashier', ...data } } }, { type: 'close', title: `Day closed: ${key}`, detail: `Net ${inr(data.summary.net)} · ${data.summary.bills} bills${data.variance ? ` · cash variance ${inr(data.variance)}` : ''}`, amount: data.summary.net, ref: { day: key } }), { undo: true, msg: 'Day closed' });
      },
      reopenDay(key) {
        commit((s) => { const c = { ...s.closeouts }; delete c[key]; return withLog({ ...s, closeouts: c }, { type: 'close', title: `Day reopened: ${key}`, detail: 'Close-out removed', ref: { day: key } }); }, { undo: true, msg: 'Day reopened' });
      },

      /* ---------- settings ---------- */
      setSettings: (patch) => commit((s) => ({ ...s, settings: { ...s.settings, ...patch } })),
      setShop: (patch) => commit((s) => ({ ...s, settings: { ...s.settings, shop: { ...s.settings.shop, ...patch } } })),
      resetDemo() {
        commit((s) => buildSeed(new Date(), s.settings));
        showToast({ msg: 'Demo data restored', tone: 'ok' });
      },
    };
    return A;
  }, []);

  const value = useMemo(() => ({ state, api, toast, version, undo: api.undo, dismiss: api.dismiss }), [state, toast, version, api]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/** Cart lines joined with products + totals. */
export function useCart() {
  const { state } = useStore();
  return useMemo(() => {
    const lines = state.cart.lines.map((l) => { const p = state.products.find((x) => x.id === l.productId); return p ? { ...l, p, max: p.stock, lineTotal: l.qty * p.price } : null; }).filter(Boolean);
    const totals = billTotals({ lines: lines.map((l) => ({ qty: l.qty, price: l.p.price, cost: l.p.cost })), discountMode: state.cart.discountMode, discount: state.cart.discount, gstMode: state.cart.gstMode, gst: state.cart.gst });
    return { cart: state.cart, lines, totals, count: lines.reduce((s, l) => s + l.qty, 0) };
  }, [state.cart, state.products]);
}

/** Customers derived from invoices, keyed by phone. */
export function useCustomers() {
  const { state } = useStore();
  return useMemo(() => {
    const m = new Map();
    for (const inv of state.invoices) {
      const ph = inv.customer?.phone;
      if (!ph || inv.status === 'VOID') continue;
      const c = m.get(ph) || { phone: ph, name: '', email: '', visits: 0, spent: 0, last: '', invoices: [] };
      c.visits += 1; c.spent += inv.total; c.invoices.push(inv);
      if (!c.last || inv.date > c.last) { c.last = inv.date; if (inv.customer.name) c.name = inv.customer.name; if (inv.customer.email) c.email = inv.customer.email; }
      m.set(ph, c);
    }
    return m;
  }, [state.invoices]);
}
