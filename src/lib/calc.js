import { dayKey } from './format.js';

export const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
export const PAY_METHODS = ['Cash', 'UPI', 'Card'];

/** Totals for a bill. lines: [{qty, price, cost}] */
export function billTotals({ lines, discountMode = 'amount', discount = '', gstMode = 'percent', gst = 0 }) {
  const subtotal = r2(lines.reduce((s, l) => s + l.qty * l.price, 0));
  const dIn = Math.max(0, Number(discount) || 0);
  const discountAmount = r2(discountMode === 'percent' ? (subtotal * Math.min(dIn, 100)) / 100 : Math.min(dIn, subtotal));
  const taxable = r2(subtotal - discountAmount);
  const gIn = Math.max(0, Number(gst) || 0);
  const gstAmount = r2(gstMode === 'percent' ? (taxable * Math.min(gIn, 100)) / 100 : gIn);
  const raw = taxable + gstAmount;
  const total = Math.round(raw);
  const roundOff = r2(total - raw);
  const cgst = r2(gstAmount / 2);
  const sgst = r2(gstAmount - cgst);
  const grossProfit = r2(lines.reduce((s, l) => s + (l.price - l.cost) * l.qty, 0) - discountAmount);
  return { subtotal, discountAmount, taxable, gstAmount, cgst, sgst, roundOff, total, grossProfit };
}

export function nextInvoiceId(invoices) {
  const max = invoices.reduce((m, i) => Math.max(m, parseInt(String(i.id).replace(/\D/g, ''), 10) || 0), 1000);
  return `INV-${max + 1}`;
}

/** Validate + build an invoice from the current state. Pure. */
export function buildInvoice(state, now = new Date()) {
  const c = state.cart;
  const items = c.lines
    .map((l) => ({ l, p: state.products.find((p) => p.id === l.productId) }))
    .filter((x) => x.p)
    .map(({ l, p }) => ({ productId: p.id, name: p.name, sku: p.sku, category: p.category, hsn: p.hsn, qty: l.qty, price: p.price, cost: p.cost }));
  if (!items.length) return { ok: false, error: 'Add at least one item.' };
  for (const it of items) {
    const p = state.products.find((x) => x.id === it.productId);
    if (it.qty > p.stock) return { ok: false, error: `Only ${p.stock} of ${p.name} in stock.` };
  }
  const t = billTotals({ lines: items, discountMode: c.discountMode, discount: c.discount, gstMode: c.gstMode, gst: c.gst });
  let payments = [];
  let amountReceived = t.total;
  let change = 0;
  if (c.payMode === 'Split') {
    payments = PAY_METHODS.map((m) => ({ method: m, amount: r2(Number(c.split[m]) || 0) })).filter((x) => x.amount > 0);
    const sum = r2(payments.reduce((s, x) => s + x.amount, 0));
    if (Math.abs(sum - t.total) > 0.5) return { ok: false, error: sum < t.total ? `Split is short by ₹${r2(t.total - sum)}.` : `Split exceeds the bill by ₹${r2(sum - t.total)}.` };
    payments = payments.map((x) => ({ ...x }));
  } else if (c.payMode === 'Cash') {
    const rec = c.received === '' ? t.total : Number(c.received) || 0;
    if (rec + 0.001 < t.total) return { ok: false, error: `Cash received is ₹${r2(t.total - rec)} short.` };
    amountReceived = rec;
    change = r2(rec - t.total);
    payments = [{ method: 'Cash', amount: t.total }];
  } else {
    payments = [{ method: c.payMode, amount: t.total }];
  }
  const customer = { name: (c.customer.name || '').trim(), phone: (c.customer.phone || '').replace(/\D/g, ''), email: (c.customer.email || '').trim().toLowerCase() };
  const invoice = {
    id: nextInvoiceId(state.invoices), date: now.toISOString(), customer, items,
    ...t, discountMode: c.discountMode, discountInput: Number(c.discount) || 0,
    gstMode: c.gstMode, gstInput: Number(c.gst) || 0,
    payments, payment: payments.length > 1 ? 'Split' : payments[0].method,
    amountReceived, change, returnedItems: [], status: 'PAID',
  };
  return { ok: true, invoice };
}

/** Refund maths for returning picks [{productId, qty}] from an invoice. */
export function returnLines(invoice, picks) {
  const taxable = invoice.taxable ?? invoice.subtotal - invoice.discountAmount;
  return picks.filter((p) => p.qty > 0).map((p) => {
    const it = invoice.items.find((i) => i.productId === p.productId);
    const lineSub = it.price * it.qty;
    const disc = invoice.subtotal > 0 ? (invoice.discountAmount * lineSub) / invoice.subtotal : 0;
    const gst = taxable > 0 ? (invoice.gstAmount * (lineSub - disc)) / taxable : 0;
    const unitDisc = disc / it.qty;
    const unitGst = gst / it.qty;
    return {
      productId: it.productId, name: it.name, qty: p.qty,
      refund: r2(p.qty * (it.price - unitDisc + unitGst)),
      profitLost: r2(p.qty * (it.price - it.cost - unitDisc)),
    };
  });
}
export const returnedQty = (invoice, productId) => (invoice.returnedItems || []).filter((x) => x.productId === productId).reduce((s, x) => s + x.qty, 0);
export const remainingQty = (invoice, it) => it.qty - returnedQty(invoice, it.productId);
export const canReturn = (invoice) => invoice.status !== 'VOID' && invoice.items.some((it) => remainingQty(invoice, it) > 0);
export const statusLabel = { PAID: 'Paid', PARTIAL_RETURN: 'Part returned', RETURNED: 'Returned', VOID: 'Void' };

export const HOURS = Array.from({ length: 13 }, (_, i) => i + 9); // 9am – 9pm

/** Everything the close-out report needs for one day. */
export function computeDay(state, key) {
  const inDay = (d) => dayKey(d) === key;
  const dayInvoices = state.invoices.filter((i) => inDay(i.date));
  const live = dayInvoices.filter((i) => i.status !== 'VOID');
  const voided = dayInvoices.filter((i) => i.status === 'VOID');
  const rets = state.returns.filter((r) => inDay(r.date));

  const sum = (arr, f) => r2(arr.reduce((s, x) => s + f(x), 0));
  const gross = sum(live, (i) => i.subtotal);
  const discounts = sum(live, (i) => i.discountAmount);
  const gst = sum(live, (i) => i.gstAmount);
  const roundOff = sum(live, (i) => i.roundOff || 0);
  const billed = sum(live, (i) => i.total);
  const refunds = sum(rets, (r) => r.refund);
  const net = r2(billed - refunds);
  const profit = r2(sum(live, (i) => i.grossProfit) - sum(rets, (r) => r.profitLost || 0));
  const units = live.reduce((s, i) => s + i.items.reduce((a, x) => a + x.qty, 0), 0);
  const refundUnits = rets.reduce((s, r) => s + r.qty, 0);

  const pay = { Cash: 0, UPI: 0, Card: 0 };
  live.forEach((i) => i.payments.forEach((p) => { pay[p.method] = r2((pay[p.method] || 0) + p.amount); }));
  const refundBy = { Cash: 0, UPI: 0, Card: 0 };
  rets.forEach((r) => { refundBy[r.method] = r2((refundBy[r.method] || 0) + r.refund); });
  const collected = {}; Object.keys(pay).forEach((m) => { collected[m] = r2(pay[m] - (refundBy[m] || 0)); });

  const hourly = HOURS.map((h) => ({ h, value: 0, count: 0 }));
  live.forEach((i) => {
    const h = Math.min(21, Math.max(9, new Date(i.date).getHours()));
    const b = hourly[h - 9]; b.value = r2(b.value + i.total); b.count += 1;
  });
  const peak = hourly.reduce((m, b) => (b.value > m.value ? b : m), { h: null, value: 0 });

  const prod = {};
  const cats = {};
  live.forEach((i) => i.items.forEach((x) => {
    const p = (prod[x.name] ||= { name: x.name, qty: 0, revenue: 0 });
    p.qty += x.qty; p.revenue += x.qty * x.price;
    cats[x.category || 'Other'] = (cats[x.category || 'Other'] || 0) + x.qty * x.price;
  }));
  const top = Object.values(prod).sort((a, b) => b.revenue - a.revenue).slice(0, 5);
  const catList = Object.entries(cats).map(([name, value]) => ({ name, value: r2(value) })).sort((a, b) => b.value - a.value);

  let fresh = 0, returning = 0, walkin = 0;
  const seen = new Set();
  live.forEach((i) => {
    const ph = i.customer?.phone;
    if (!ph) { walkin += 1; return; }
    if (seen.has(ph)) return;
    seen.add(ph);
    const before = state.invoices.some((j) => j.status !== 'VOID' && j.customer?.phone === ph && j.date < i.date && dayKey(j.date) !== key);
    before ? (returning += 1) : (fresh += 1);
  });

  const receipts = state.logs.filter((l) => l.type === 'stock' && l.meta?.kind === 'receive' && inDay(l.ts));
  const received = { units: receipts.reduce((s, l) => s + (l.meta.qty || 0), 0), cost: r2(receipts.reduce((s, l) => s + (l.meta.cost || 0), 0)), entries: receipts.length };

  const times = live.map((i) => i.date).sort();
  return {
    key, bills: live.length, units, gross, discounts, gst, roundOff, billed, refunds, refundUnits, net, profit,
    avgBill: live.length ? r2(billed / live.length) : 0,
    pay, refundBy, collected, cashNet: collected.Cash || 0,
    hourly, peak, top, cats: catList, customers: { fresh, returning, walkin },
    received, voided: { count: voided.length, amount: sum(voided, (i) => i.total), list: voided },
    invoices: live, returns: rets, firstSale: times[0] || null, lastSale: times[times.length - 1] || null,
  };
}

export function cashDrawer(day, opening, counted) {
  const open = Number(opening) || 0;
  const expected = r2(open + day.cashNet);
  const has = counted !== '' && counted != null && !Number.isNaN(Number(counted));
  const variance = has ? r2(Number(counted) - expected) : null;
  return { opening: open, expected, counted: has ? Number(counted) : null, variance };
}
