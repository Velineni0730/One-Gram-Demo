import { computeDay, billTotals, returnLines, r2 } from '../lib/calc.js';
import { dayKey, addDays, uid } from '../lib/format.js';
import { envShop } from '../lib/share.js';

export const FLOAT_CASH = 5000;
export const GST_RATE = 3;

// name, category, cost, price, stock, reorder level
const P = [
  ['Gold Chain', 'Chains', 4200, 5200, 8, 4], ['Daily Wear Chain', 'Chains', 1250, 1690, 14, 6], ['Layered Chain', 'Chains', 2450, 3190, 5, 4],
  ['Rope Chain', 'Chains', 1650, 2190, 11, 5], ['Box Chain', 'Chains', 1950, 2590, 9, 5], ['Singapore Chain', 'Chains', 1450, 1990, 2, 5],
  ['Classic Mangalsutra', 'Chains', 3900, 4990, 3, 4], ['Black Bead Mangalsutra', 'Chains', 2200, 2990, 7, 4],
  ['Gold Bangles', 'Bangles', 1850, 2450, 16, 6], ['Temple Kada', 'Bangles', 2850, 3690, 7, 4], ['Kids Kada', 'Bangles', 890, 1190, 12, 6],
  ['Bridal Bangle Set', 'Bangles', 5400, 6990, 4, 3], ['Twisted Bangles', 'Bangles', 1350, 1790, 13, 6], ['Stone Studded Bangles', 'Bangles', 2100, 2790, 0, 4],
  ['Gold Ring', 'Rings', 950, 1450, 12, 6], ['Floral Finger Ring', 'Rings', 720, 990, 15, 6], ['Oval Stone Ring', 'Rings', 1350, 1890, 8, 5],
  ['Adjustable Ring', 'Rings', 540, 790, 20, 8], ['Couple Rings', 'Rings', 1650, 2290, 6, 4], ['Solitaire Look Ring', 'Rings', 1180, 1590, 10, 5],
  ['Small Earrings', 'Earrings', 650, 990, 20, 8], ['Traditional Jhumkas', 'Earrings', 2100, 2790, 9, 5], ['CZ Stud Earrings', 'Earrings', 420, 690, 22, 10],
  ['Pearl Drop Earrings', 'Earrings', 1180, 1590, 6, 5], ['Daily Wear Tops', 'Earrings', 350, 590, 25, 10], ['Chandbali Earrings', 'Earrings', 2650, 3490, 5, 4],
  ['Hoop Earrings', 'Earrings', 780, 1090, 14, 6], ['Kids Studs', 'Earrings', 280, 450, 30, 10], ['Ear Cuff', 'Earrings', 520, 790, 1, 5],
  ['Lakshmi Pendant', 'Pendants', 3200, 3990, 5, 4], ['Heart Pendant', 'Pendants', 990, 1390, 11, 5], ['Coin Pendant', 'Pendants', 1750, 2290, 10, 5],
  ['Peacock Pendant', 'Pendants', 1980, 2590, 6, 4], ['Om Pendant', 'Pendants', 1150, 1590, 12, 5], ['Evil Eye Pendant', 'Pendants', 640, 890, 18, 8],
  ['Initial Letter Pendant', 'Pendants', 720, 990, 16, 6], ['Ganesh Pendant', 'Pendants', 2400, 3190, 4, 4],
  ['Kids Bracelet', 'Bracelets', 780, 1090, 18, 8], ['Men Bracelet', 'Bracelets', 1550, 2190, 13, 6], ['Kada Bracelet', 'Bracelets', 1150, 1590, 9, 6],
  ['Charm Bracelet', 'Bracelets', 1280, 1790, 8, 5], ['Link Bracelet', 'Bracelets', 1650, 2290, 7, 5], ['Rudraksha Bracelet', 'Bracelets', 950, 1390, 3, 5],
  ['Antique Necklace', 'Necklaces', 5100, 6490, 4, 3], ['Ruby Look Necklace', 'Necklaces', 4300, 5590, 4, 3], ['Choker Necklace', 'Necklaces', 3450, 4490, 5, 3],
  ['Temple Necklace', 'Necklaces', 6200, 7990, 3, 3], ['Short Pearl Necklace', 'Necklaces', 2750, 3590, 6, 4], ['Layered Haram', 'Necklaces', 7400, 9490, 2, 3],
  ['Payal Pair', 'Anklets', 1450, 1990, 12, 6], ['Beaded Anklet', 'Anklets', 620, 890, 17, 8], ['Kids Payal', 'Anklets', 780, 1090, 11, 6], ['Bridal Payal', 'Anklets', 2950, 3790, 4, 3],
  ['Bridal Necklace Set', 'Sets', 9800, 12990, 2, 2], ['Daily Wear Set', 'Sets', 2350, 3190, 9, 4], ['Temple Jewellery Set', 'Sets', 6900, 8990, 3, 3], ['Light Weight Set', 'Sets', 3150, 3990, 6, 4],
  ['Diamond Look Nose Pin', 'Nose Pins', 380, 590, 24, 10], ['Stud Nose Pin', 'Nose Pins', 260, 450, 28, 10], ['Nath', 'Nose Pins', 1850, 2490, 5, 4],
];
const PINNED = new Set(['Daily Wear Chain', 'CZ Stud Earrings', 'Daily Wear Tops', 'Kids Bracelet', 'Gold Ring', 'Heart Pendant', 'Small Earrings', 'Evil Eye Pendant']);
const PREFIX = { Chains: 'CH', Bangles: 'BG', Rings: 'RG', Earrings: 'ER', Pendants: 'PD', Bracelets: 'BR', Necklaces: 'NK', Anklets: 'AK', Sets: 'ST', 'Nose Pins': 'NP' };

const NAMES = ['Priya Sharma', 'Lakshmi Devi', 'Anjali Reddy', 'Sneha Rao', 'Kavitha Naidu', 'Ramya Krishna', 'Divya Menon', 'Pooja Verma', 'Swathi Kumar', 'Meena Iyer', 'Sunitha Raju', 'Harika Varma', 'Bhavana Shetty', 'Deepa Nair', 'Geetha Prasad', 'Madhavi Latha', 'Nandini Joshi', 'Padma Rani', 'Rekha Singh', 'Sowmya Das', 'Tejaswi Patel', 'Uma Maheswari', 'Vani Sree', 'Yamini Gupta', 'Aruna Kumari', 'Chitra Bose', 'Jyothi Rao', 'Keerthi Suresh', 'Manasa Reddy', 'Nirmala Devi', 'Revathi Pillai', 'Sandhya Rani'];

function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export function emptyCart(gstRate = GST_RATE) {
  return { lines: [], customer: { name: '', phone: '', email: '' }, discountMode: 'amount', discount: '', gstMode: 'percent', gst: String(gstRate), payMode: 'Cash', received: '', split: { Cash: '', UPI: '', Card: '' } };
}

export function defaultSettings() {
  return { theme: 'system', role: 'owner', gstRate: GST_RATE, floatCash: FLOAT_CASH, shop: { ...envShop } };
}

export function buildSeed(now = new Date(), settings = defaultSettings()) {
  const rand = rng(20261129);
  const pick = (arr) => arr[Math.floor(rand() * arr.length)];
  const counters = {};
  const products = P.map(([name, category, cost, price, stock, reorder], i) => {
    counters[category] = (counters[category] || 0) + 1;
    const n = i + 1;
    return { id: `p${n}`, name, category, sku: `${PREFIX[category]}-${String(100 + n)}`, barcode: `890100${String(10000 + n)}`, hsn: '7117', cost, price, stock, reorder, pinned: PINNED.has(name), created: addDays(dayKey(now), -120) };
  });
  const customers = NAMES.map((name, i) => ({ name, phone: `98${String(48210000 + i * 7919).slice(0, 8)}`, email: i % 4 === 0 ? `${name.split(' ')[0].toLowerCase()}@example.com` : '' }));
  const weights = products.map((p) => 1 / (p.price / 1000 + 0.7));
  const wsum = weights.reduce((a, b) => a + b, 0);
  const pickProduct = () => { let r = rand() * wsum; for (let i = 0; i < products.length; i++) { r -= weights[i]; if (r <= 0) return products[i]; } return products[0]; };

  const today = dayKey(now);
  const raw = [];
  for (let off = 89; off >= 0; off--) {
    const key = addDays(today, -off);
    const [y, m, d] = key.split('-').map(Number);
    const dow = new Date(y, m - 1, d).getDay();
    const count = Math.round(3 + rand() * 5 + (dow === 0 || dow === 6 ? 3 : 0) + (off < 30 ? 1 : 0));
    const mins = Array.from({ length: count }, () => 10 * 60 + Math.floor(rand() * 630)).sort((a, b) => a - b);
    for (const mm of mins) {
      const date = new Date(y, m - 1, d, Math.floor(mm / 60), mm % 60, Math.floor(rand() * 60));
      if (date > new Date(now.getTime() - 120000)) continue;
      const n = rand() < 0.55 ? 1 : rand() < 0.7 ? 2 : 3;
      const chosen = [];
      while (chosen.length < n) { const p = pickProduct(); if (!chosen.includes(p)) chosen.push(p); }
      const items = chosen.map((p) => ({ productId: p.id, name: p.name, sku: p.sku, category: p.category, hsn: p.hsn, qty: rand() < 0.86 ? 1 : 2, price: p.price, cost: p.cost }));
      const subtotal = items.reduce((s, x) => s + x.qty * x.price, 0);
      const disc = rand() < 0.25 ? pick([50, 100, 150, 200]) : 0;
      const t = billTotals({ lines: items, discountMode: 'amount', discount: disc, gstMode: 'percent', gst: GST_RATE });
      const r = rand();
      const method = r < 0.45 ? 'UPI' : r < 0.75 ? 'Cash' : r < 0.9 ? 'Card' : 'Split';
      let payments; let received = t.total; let change = 0;
      if (method === 'Split') { const cash = Math.round((t.total * (0.35 + rand() * 0.3)) / 10) * 10; payments = [{ method: 'Cash', amount: cash }, { method: 'UPI', amount: t.total - cash }]; }
      else if (method === 'Cash') { received = Math.ceil(t.total / 100) * 100; change = received - t.total; payments = [{ method: 'Cash', amount: t.total }]; }
      else payments = [{ method, amount: t.total }];
      const cust = rand() < 0.55 ? pick(customers) : { name: '', phone: '', email: '' };
      raw.push({ date: date.toISOString(), customer: { ...cust }, items, ...t, discountMode: 'amount', discountInput: disc, gstMode: 'percent', gstInput: GST_RATE, payments, payment: payments.length > 1 ? 'Split' : method, amountReceived: received, change, returnedItems: [], status: 'PAID', _sub: subtotal });
    }
  }
  raw.sort((a, b) => a.date.localeCompare(b.date));
  const invoices = raw.map((x, i) => { const { _sub, ...inv } = x; return { id: `INV-${1001 + i}`, ...inv }; });

  const logs = [];
  const returns = [];
  const L = (ts, type, title, detail, extra = {}) => logs.push({ id: uid('LOG'), ts: typeof ts === 'string' ? ts : ts.toISOString(), type, title, detail, ...extra });

  invoices.forEach((inv, i) => {
    L(inv.date, 'sale', `Sale ${inv.id}`, `${inv.items.reduce((s, x) => s + x.qty, 0)} items · ${inv.payment}${inv.customer.name ? ` · ${inv.customer.name}` : ''}`, { amount: inv.total, ref: { invoiceId: inv.id } });
    const age = (now - new Date(inv.date)) / 86400000;
    if (age > 1.2 && i % 23 === 7) { // return
      const it = inv.items[0];
      const rl = returnLines(inv, [{ productId: it.productId, qty: 1 }])[0];
      const when = new Date(new Date(inv.date).getTime() + (2 + Math.floor(rand() * 40)) * 3600000);
      if (when < now) {
        const method = inv.payments[0].method;
        const reason = pick(['Defect', 'Size / fit', 'Changed mind', 'Wrong item']);
        const ret = { id: `RET-${1001 + returns.length}`, invoiceId: inv.id, date: when.toISOString(), items: [rl], qty: 1, refund: rl.refund, profitLost: rl.profitLost, method, reason };
        returns.push(ret);
        inv.returnedItems = [{ productId: it.productId, qty: 1, refund: rl.refund, date: ret.date, method, returnId: ret.id }];
        inv.status = inv.items.every((x) => x.qty - (x.productId === it.productId ? 1 : 0) <= 0) ? 'RETURNED' : 'PARTIAL_RETURN';
        L(ret.date, 'return', `Return on ${inv.id}`, `${it.name} × 1 · ${reason} · refund via ${method}`, { amount: -rl.refund, ref: { invoiceId: inv.id } });
      }
    } else if (age > 2 && i % 97 === 11) { // void
      inv.status = 'VOID';
      L(new Date(new Date(inv.date).getTime() + 600000), 'void', `Invoice voided: ${inv.id}`, 'Entered by mistake', { amount: -inv.total, ref: { invoiceId: inv.id } });
    }
  });

  // stock receipts, price changes, product adds
  for (let off = 88; off >= 0; off -= 4 + Math.floor(rand() * 3)) {
    const key = addDays(today, -off);
    const [y, m, d] = key.split('-').map(Number);
    const when = new Date(y, m - 1, d, 9, 30 + Math.floor(rand() * 60), Math.floor(rand() * 60));
    if (when > now) continue;
    for (let k = 0; k < 2 + Math.floor(rand() * 2); k++) {
      const p = pick(products); const qty = 5 + Math.floor(rand() * 15); const cost = Math.round(qty * p.cost * (0.97 + rand() * 0.06));
      L(new Date(when.getTime() + k * 61000), 'stock', `Stock received: ${p.name}`, `+${qty} units · total cost ${cost.toLocaleString('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 })}`, { meta: { kind: 'receive', productId: p.id, qty, cost } });
    }
  }
  [[60, 'Gold Chain', 4900, 5200], [34, 'Daily Wear Chain', 1590, 1690], [12, 'Temple Necklace', 7490, 7990]].forEach(([off, name, from, to]) => {
    const [y, m, d] = addDays(today, -off).split('-').map(Number);
    L(new Date(y, m - 1, d, 11, 5, 12), 'price', `Price updated: ${name}`, `₹${from.toLocaleString('en-IN')} → ₹${to.toLocaleString('en-IN')}`);
  });
  [[70, 'Layered Haram'], [45, 'Nath'], [20, 'Light Weight Set']].forEach(([off, name]) => {
    const [y, m, d] = addDays(today, -off).split('-').map(Number);
    L(new Date(y, m - 1, d, 10, 20, 40), 'product', `Product added: ${name}`, 'Added to catalogue');
  });

  const state = {
    v: 2, products, invoices, returns, logs: [], closeouts: {}, held: [], cart: emptyCart(settings.gstRate), settings,
  };
  state.logs = logs;

  // close-outs for every day except the last two (so the "unclosed days" nudge is real)
  for (let off = 59; off >= 2; off--) {
    const key = addDays(today, -off);
    const day = computeDay(state, key);
    if (!day.bills && !day.returns.length) continue;
    const opening = settings.floatCash;
    const expected = r2(opening + day.cashNet);
    const variance = pick([0, 0, 0, 0, -20, -50, 10, 0, 100]);
    const [y, m, d] = key.split('-').map(Number);
    const closedAt = new Date(y, m - 1, d, 21, 5 + Math.floor(rand() * 40), 10).toISOString();
    state.closeouts[key] = { key, closedAt, closedBy: 'Owner', opening, counted: r2(expected + variance), expected, variance, notes: '', summary: { net: day.net, bills: day.bills, billed: day.billed, refunds: day.refunds, profit: day.profit } };
    L(closedAt, 'close', `Day closed: ${key}`, `Net ${day.net.toLocaleString('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 })} · ${day.bills} bills`, { amount: day.net, ref: { day: key } });
  }
  state.logs.sort((a, b) => b.ts.localeCompare(a.ts));
  return state;
}
