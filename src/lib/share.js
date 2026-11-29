import { inr, dateTime, escapeHtml, digits, dayLabel, longDay } from './format.js';

const ENV = import.meta.env || {};
export const envShop = {
  name: ENV.VITE_SHOP_NAME || 'Demo Shop',
  address: ENV.VITE_SHOP_ADDRESS || '12, Market Road, Visakhapatnam, Andhra Pradesh',
  phone: ENV.VITE_SHOP_PHONE || '9876543210',
  gstin: '', email: '',
};

const toB64 = (s) => btoa(String.fromCharCode(...new TextEncoder().encode(s)));
export const fromB64 = (b) => new TextDecoder().decode(Uint8Array.from(atob(b), (c) => c.charCodeAt(0)));

export function invoiceLink(invoice, shop) {
  const base = (ENV.VITE_PUBLIC_APP_URL || window.location.origin).replace(/\/$/, '');
  const snap = {
    id: invoice.id, date: invoice.date, customer: { name: invoice.customer?.name || '' },
    items: invoice.items.map((x) => ({ productId: x.productId, name: x.name, qty: x.qty, price: x.price })),
    subtotal: invoice.subtotal, discountAmount: invoice.discountAmount, gstAmount: invoice.gstAmount, roundOff: invoice.roundOff || 0,
    total: invoice.total, payment: invoice.payment, status: invoice.status, returnedItems: (invoice.returnedItems || []).map((r) => ({ productId: r.productId, qty: r.qty })),
    shop: { name: shop.name, address: shop.address, phone: shop.phone, gstin: shop.gstin || '' },
  };
  return `${base}/#invoice=${encodeURIComponent(toB64(JSON.stringify(snap)))}`;
}

export function invoiceText(invoice, shop) {
  const lines = invoice.items.map((x) => `• ${x.name} × ${x.qty} — ${inr(x.qty * x.price)}`).join('\n');
  return `*${shop.name}*\nInvoice ${invoice.id}\n${dateTime(invoice.date)}\n\n${lines}\n\nSubtotal: ${inr(invoice.subtotal)}${invoice.discountAmount ? `\nDiscount: -${inr(invoice.discountAmount)}` : ''}\nGST: ${inr(invoice.gstAmount)}\n*Total: ${inr(invoice.total)}* (${invoice.payment})\n\nThank you for shopping with us!\n${invoiceLink(invoice, shop)}`;
}

export function whatsappUrl(phone, text) {
  let p = digits(phone);
  if (p.length === 10) p = `91${p}`;
  return `https://wa.me/${p}?text=${encodeURIComponent(text)}`;
}
export const openUrl = (url) => window.open(url, '_blank', 'noopener,noreferrer');

/* ---------- EmailJS (same env variable names as before) ---------- */
export function emailConfig(kind = 'invoice') {
  const serviceId = ENV.VITE_EMAILJS_SERVICE_ID;
  const publicKey = ENV.VITE_EMAILJS_PUBLIC_KEY;
  const templateId = (kind === 'report' && ENV.VITE_EMAILJS_REPORT_TEMPLATE_ID) || ENV.VITE_EMAILJS_TEMPLATE_ID;
  return serviceId && publicKey && templateId ? { serviceId, templateId, publicKey } : null;
}

export async function sendEmailJs(params, kind = 'invoice') {
  const cfg = emailConfig(kind);
  if (!cfg) throw new Error('Email is not configured for this deployment.');
  const res = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ service_id: cfg.serviceId, template_id: cfg.templateId, user_id: cfg.publicKey, template_params: params }),
  });
  const text = await res.text();
  if (!res.ok) {
    let detail = text;
    try { const j = JSON.parse(text); detail = j.text || j.message || j.error || text; } catch { /* plain text */ }
    throw new Error(detail || `Email service rejected the request (${res.status}).`);
  }
  return text;
}

export function invoiceEmailParams(invoice, to, shop) {
  return {
    to_email: to, customer_name: invoice.customer?.name || 'Customer', invoice_number: invoice.id, invoice_date: dateTime(invoice.date),
    invoice_items: invoice.items.map((i) => `${i.name} × ${i.qty} | ${inr(i.price)} each | ${inr(i.qty * i.price)}`).join('\n'),
    subtotal: inr(invoice.subtotal), discount: inr(invoice.discountAmount), gst: inr(invoice.gstAmount), invoice_total: inr(invoice.total),
    amount_received: inr(invoice.amountReceived ?? invoice.total), payment_method: invoice.payment || 'Not specified',
    invoice_url: invoiceLink(invoice, shop), shop_name: shop.name, shop_address: shop.address, shop_phone: shop.phone,
  };
}

export function reportEmailParams(day, to, shop, { showProfit = true } = {}) {
  const lines = [
    ...day.top.map((t) => `${t.name} × ${t.qty} | ${inr(t.revenue)}`),
    `Cash ${inr(day.collected.Cash)} | UPI ${inr(day.collected.UPI)} | Card ${inr(day.collected.Card)}`,
    showProfit ? `Gross profit ${inr(day.profit)}` : '',
  ].filter(Boolean).join('\n');
  return {
    to_email: to, customer_name: 'Owner', invoice_number: `Daily close-out · ${dayLabel(day.key)}`, invoice_date: longDay(day.key),
    invoice_items: lines, subtotal: inr(day.gross), discount: inr(day.discounts), gst: inr(day.gst), invoice_total: inr(day.net),
    amount_received: inr(day.billed), payment_method: `${day.bills} bills · ${day.units} units · refunds ${inr(day.refunds)}`,
    invoice_url: (ENV.VITE_PUBLIC_APP_URL || window.location.origin), shop_name: shop.name, shop_address: shop.address, shop_phone: shop.phone,
  };
}

/* ---------- Print (hidden iframe: no pop-up windows) ---------- */
export function printHtml(html) {
  const f = document.createElement('iframe');
  f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0';
  document.body.appendChild(f);
  const d = f.contentWindow.document;
  d.open(); d.write(html); d.close();
  setTimeout(() => { try { f.contentWindow.focus(); f.contentWindow.print(); } finally { setTimeout(() => f.remove(), 3000); } }, 350);
}

const printCss = `body{font:13px/1.45 -apple-system,Segoe UI,Arial,sans-serif;color:#0f172a;padding:28px;max-width:780px;margin:auto}h1{margin:0;color:#3730a3;font-size:22px}h2{margin:22px 0 8px;font-size:14px;text-transform:uppercase;letter-spacing:.06em;color:#475569}small,.m{color:#64748b}.top{display:flex;justify-content:space-between;gap:16px;border-bottom:2px solid #3730a3;padding-bottom:14px}table{width:100%;border-collapse:collapse;margin:10px 0}th,td{text-align:left;padding:8px;border-bottom:1px solid #e2e8f0}th{background:#eef0ff;font-size:11px;text-transform:uppercase;letter-spacing:.05em}td.r,th.r{text-align:right}.tot{margin-left:auto;width:290px}.tot div{display:flex;justify-content:space-between;padding:4px 0}.grand{font-size:17px;font-weight:700;border-top:2px solid #3730a3;margin-top:6px;padding-top:8px!important}.kpis{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin:14px 0}.kpi{border:1px solid #e2e8f0;border-radius:10px;padding:10px}.kpi b{display:block;font-size:17px}.foot{text-align:center;margin-top:30px;color:#64748b}@media print{body{padding:0}}`;

export function invoiceHtml(inv, shop) {
  const rows = inv.items.map((x) => `<tr><td>${escapeHtml(x.name)}<br><small>${escapeHtml(x.sku || '')}${x.hsn ? ` · HSN ${escapeHtml(x.hsn)}` : ''}</small></td><td class="r">${x.qty}</td><td class="r">${inr(x.price)}</td><td class="r">${inr(x.qty * x.price)}</td></tr>`).join('');
  const half = inv.gstAmount / 2;
  return `<!doctype html><html><head><meta charset="utf-8"><title>${inv.id}</title><style>${printCss}</style></head><body>
  <div class="top"><div><h1>${escapeHtml(shop.name)}</h1><div class="m">${escapeHtml(shop.address)}<br>${escapeHtml(shop.phone)}${shop.gstin ? `<br>GSTIN ${escapeHtml(shop.gstin)}` : ''}</div></div><div style="text-align:right"><b style="font-size:16px">TAX INVOICE</b><br><b>${inv.id}</b><br><span class="m">${dateTime(inv.date)}</span></div></div>
  <p><b>Bill to:</b> ${escapeHtml(inv.customer?.name || 'Walk-in customer')}${inv.customer?.phone ? ` · ${escapeHtml(inv.customer.phone)}` : ''}</p>
  <table><thead><tr><th>Item</th><th class="r">Qty</th><th class="r">Rate</th><th class="r">Amount</th></tr></thead><tbody>${rows}</tbody></table>
  <div class="tot"><div><span>Subtotal</span><b>${inr(inv.subtotal)}</b></div>${inv.discountAmount ? `<div><span>Discount</span><b>-${inr(inv.discountAmount)}</b></div>` : ''}<div><span>CGST</span><b>${inr(half)}</b></div><div><span>SGST</span><b>${inr(inv.gstAmount - half)}</b></div>${inv.roundOff ? `<div><span>Round off</span><b>${inr(inv.roundOff)}</b></div>` : ''}<div class="grand"><span>Total</span><span>${inr(inv.total)}</span></div><div><span>Paid via</span><b>${escapeHtml(inv.payments?.map((p) => `${p.method} ${inr(p.amount)}`).join(' + ') || inv.payment)}</b></div></div>
  <p class="foot">Thank you for shopping with us.</p></body></html>`;
}

export function reportHtml(day, shop, drawer, closeout, showProfit) {
  const t = (rows) => `<table>${rows.map((r) => `<tr><td>${r[0]}</td><td class="r"><b>${r[1]}</b></td></tr>`).join('')}</table>`;
  return `<!doctype html><html><head><meta charset="utf-8"><title>Close-out ${day.key}</title><style>${printCss}</style></head><body>
  <div class="top"><div><h1>${escapeHtml(shop.name)}</h1><div class="m">Daily close-out report</div></div><div style="text-align:right"><b>${longDay(day.key)}</b><br><span class="m">${closeout ? `Closed ${dateTime(closeout.closedAt)}` : 'Not closed yet'}</span></div></div>
  <div class="kpis"><div class="kpi"><small>Net sales</small><b>${inr(day.net)}</b></div><div class="kpi"><small>Bills</small><b>${day.bills}</b></div><div class="kpi"><small>Avg bill</small><b>${inr(day.avgBill)}</b></div><div class="kpi"><small>${showProfit ? 'Gross profit' : 'Units sold'}</small><b>${showProfit ? inr(day.profit) : day.units}</b></div></div>
  <h2>Sales</h2>${t([['Gross sales', inr(day.gross)], ['Discounts', `-${inr(day.discounts)}`], ['GST collected', inr(day.gst)], ['Round off', inr(day.roundOff)], ['Billed total', inr(day.billed)], ['Refunds', `-${inr(day.refunds)}`], ['Net sales', inr(day.net)]])}
  <h2>Collections</h2>${t([['Cash', inr(day.collected.Cash)], ['UPI', inr(day.collected.UPI)], ['Card', inr(day.collected.Card)]])}
  <h2>Cash drawer</h2>${t([['Opening float', inr(drawer.opening)], ['Expected cash', inr(drawer.expected)], ['Counted cash', drawer.counted == null ? '—' : inr(drawer.counted)], ['Variance', drawer.variance == null ? '—' : inr(drawer.variance)]])}
  <h2>Top products</h2><table>${day.top.map((x) => `<tr><td>${escapeHtml(x.name)}</td><td class="r">${x.qty} pcs</td><td class="r"><b>${inr(x.revenue)}</b></td></tr>`).join('') || '<tr><td>No sales</td></tr>'}</table>
  ${closeout?.notes ? `<h2>Notes</h2><p>${escapeHtml(closeout.notes)}</p>` : ''}<p class="foot">Generated ${dateTime(new Date())}</p></body></html>`;
}

export function reportText(day, shop, drawer, showProfit) {
  const l = [
    `*${shop.name} — Close-out*`, longDay(day.key), '',
    `Net sales: *${inr(day.net)}*`, `Bills: ${day.bills} · Units: ${day.units} · Avg: ${inr(day.avgBill)}`,
    `Discounts: ${inr(day.discounts)} · GST: ${inr(day.gst)} · Refunds: ${inr(day.refunds)}`,
    showProfit ? `Gross profit: ${inr(day.profit)}` : null, '',
    `Cash ${inr(day.collected.Cash)} · UPI ${inr(day.collected.UPI)} · Card ${inr(day.collected.Card)}`,
    `Drawer: expected ${inr(drawer.expected)}${drawer.counted != null ? `, counted ${inr(drawer.counted)} (${drawer.variance === 0 ? 'balanced' : `${drawer.variance > 0 ? '+' : ''}${inr(drawer.variance)}`})` : ''}`, '',
    'Top sellers:', ...day.top.slice(0, 3).map((t, i) => `${i + 1}. ${t.name} × ${t.qty} — ${inr(t.revenue)}`),
  ];
  return l.filter((x) => x !== null).join('\n');
}
