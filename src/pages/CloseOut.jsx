import React, { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Lock, LockOpen, MessageCircle, Mail, Printer, CalendarDays, AlertTriangle, CheckCircle2, TrendingUp, Banknote, Smartphone, CreditCard, ClipboardCheck } from 'lucide-react';
import { Card, Badge, Delta, BarChart, Sheet, NumInput, Field, Empty } from '../components/ui.jsx';
import EmailSheet from '../components/EmailSheet.jsx';
import { useStore } from '../store.jsx';
import { useUI } from '../ui-context.jsx';
import { computeDay, cashDrawer } from '../lib/calc.js';
import { inr, inrShort, addDays, todayKey, longDay, dayLabel, dateTime, timeOnly, dateShort, fromKey } from '../lib/format.js';
import { reportText, reportHtml, reportEmailParams, whatsappUrl, openUrl, printHtml } from '../lib/share.js';

const PAYICO = { Cash: Banknote, UPI: Smartphone, Card: CreditCard };

export default function CloseOut() {
  const { state, api } = useStore();
  const ui = useUI();
  const owner = state.settings.role === 'owner';
  const today = todayKey();
  const [key, setKey] = useState(ui.nav.date || today);
  useEffect(() => { if (ui.nav.date) setKey(ui.nav.date); }, [ui.nav.nonce]); // eslint-disable-line react-hooks/exhaustive-deps

  const closed = state.closeouts[key];
  const day = useMemo(() => computeDay(state, key), [state.invoices, state.returns, state.logs, key]);
  const prev = useMemo(() => computeDay(state, addDays(key, -1)), [state.invoices, state.returns, state.logs, key]);

  const [opening, setOpening] = useState('');
  const [counted, setCounted] = useState('');
  const [notes, setNotes] = useState('');
  const [confirm, setConfirm] = useState(false);
  const [email, setEmail] = useState(false);
  useEffect(() => {
    setOpening(String(closed ? closed.opening : state.settings.floatCash));
    setCounted(closed ? String(closed.counted ?? '') : '');
    setNotes(closed?.notes || '');
  }, [key, !!closed]); // eslint-disable-line react-hooks/exhaustive-deps

  const drawer = cashDrawer(day, opening, counted);
  const changed = closed && (Math.abs(closed.summary.net - day.net) > 0.5 || closed.summary.bills !== day.bills);
  const isToday = key === today;
  const noActivity = !day.bills && !day.returns.length;
  const shop = state.settings.shop;
  const recentClosed = useMemo(() => Object.values(state.closeouts).sort((a, b) => b.key.localeCompare(a.key)).slice(0, 10), [state.closeouts]);
  const pendingHeld = isToday ? state.held.length : 0;

  const doClose = () => {
    api.closeDay(key, { opening: drawer.opening, counted: drawer.counted, expected: drawer.expected, variance: drawer.variance ?? 0, notes: notes.trim(), summary: { net: day.net, bills: day.bills, billed: day.billed, refunds: day.refunds, profit: day.profit } });
    setConfirm(false);
  };
  const doc = { day, drawer, closed };
  const payTotal = Math.max(1, Object.values(day.collected).reduce((a, b) => a + Math.max(0, b), 0));
  const maxCat = Math.max(1, ...day.cats.map((c) => c.value));

  return (
    <>
      <div className="daynav">
        <button className="icon-btn" onClick={() => setKey(addDays(key, -1))} aria-label="Previous day"><ChevronLeft size={20} /></button>
        <label className="daynav-mid"><CalendarDays size={16} /><span><b>{dayLabel(key)}</b><small>{fromKey(key).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'short', year: 'numeric' })}</small></span>
          <input type="date" max={today} value={key} onChange={(e) => e.target.value && setKey(e.target.value > today ? today : e.target.value)} aria-label="Pick a date" /></label>
        <button className="icon-btn" disabled={key >= today} onClick={() => setKey(addDays(key, 1))} aria-label="Next day"><ChevronRight size={20} /></button>
      </div>

      <div className={`status-bar ${closed ? 'closed' : 'open'}`}>
        {closed ? <><Lock size={16} /><span><b>Closed</b> {dateTime(closed.closedAt)} by {closed.closedBy}</span></> : <><LockOpen size={16} /><span><b>{isToday ? 'Day in progress' : 'Not closed'}</b>{isToday ? ` · last sale ${day.lastSale ? timeOnly(day.lastSale) : '—'}` : ' · review and close this day'}</span></>}
      </div>
      {changed && <div className="note warn"><AlertTriangle size={16} /><span>Figures changed since this day was closed (a bill was voided or returned). Closed at {inr(closed.summary.net)}, now {inr(day.net)}.</span></div>}
      {pendingHeld > 0 && !closed && <div className="note warn"><AlertTriangle size={16} /><span>{pendingHeld} held bill{pendingHeld > 1 ? 's are' : ' is'} still pending. Finish or delete {pendingHeld > 1 ? 'them' : 'it'} before closing.</span></div>}

      {noActivity ? <Empty icon={ClipboardCheck} title="No sales on this day" text="Nothing to close. Pick another date, or make a sale first." /> : (
        <>
          <section className="hero card">
            <div className="hero-top"><small>Net sales</small><Delta now={day.net} prev={prev.net} suffix="vs previous day" /></div>
            <div className="hero-val">{inr(day.net)}</div>
            <div className="hero-stats">
              <div><small>Bills</small><b>{day.bills}</b></div><div><small>Avg bill</small><b>{inrShort(day.avgBill)}</b></div><div><small>Units</small><b>{day.units}</b></div>
              {owner ? <div><small>Gross profit</small><b>{inrShort(day.profit)}</b></div> : <div><small>Refunds</small><b>{inrShort(day.refunds)}</b></div>}
            </div>
          </section>

          <div className="cols">
            <Card title="Sales summary">
              <div className="summary flat">
                <div><span>Gross sales</span><b>{inr(day.gross)}</b></div>
                <div className="neg"><span>Discounts</span><b>-{inr(day.discounts)}</b></div>
                <div><span>GST collected</span><b>{inr(day.gst)}</b></div>
                <div className="sub"><span>Round off</span><span>{day.roundOff.toFixed(2)}</span></div>
                <div className="line-t"><span>Billed total</span><b>{inr(day.billed)}</b></div>
                <div className="neg"><span>Refunds ({day.refundUnits} item{day.refundUnits === 1 ? '' : 's'})</span><b>-{inr(day.refunds)}</b></div>
                <div className="grand"><span>Net sales</span><b>{inr(day.net)}</b></div>
              </div>
            </Card>

            <Card title="Collections" subtitle="Net of refunds paid out">
              <div className="pay-list">{['Cash', 'UPI', 'Card'].map((m) => { const Ico = PAYICO[m]; const v = day.collected[m]; return (
                <div className="pay-item" key={m}><span className="pay-ico"><Ico size={18} /></span><div className="pay-main"><div><b>{m}</b><b>{inr(v)}</b></div><div className="meter"><i style={{ width: `${Math.max(0, (v / payTotal) * 100)}%` }} /></div></div></div>); })}</div>
            </Card>
          </div>

          <Card title="Cash drawer" subtitle="Count the cash in the till and enter it" className="drawer">
            <div className="drawer-grid">
              <Field label="Opening float"><NumInput prefix="₹" value={opening} onChange={setOpening} disabled={!!closed} /></Field>
              <Field label="Cash counted now"><NumInput prefix="₹" value={counted} onChange={setCounted} disabled={!!closed} placeholder="Enter amount" /></Field>
            </div>
            <div className="summary flat">
              <div><span>Opening float</span><b>{inr(drawer.opening)}</b></div>
              <div><span>+ Cash sales</span><b>{inr(day.pay.Cash)}</b></div>
              <div className="neg"><span>− Cash refunds</span><b>-{inr(day.refundBy.Cash)}</b></div>
              <div className="line-t"><span>Expected in drawer</span><b>{inr(drawer.expected)}</b></div>
            </div>
            {drawer.variance != null && (
              <div className={`variance ${drawer.variance === 0 ? 'ok' : Math.abs(drawer.variance) <= 100 ? 'warn' : 'bad'}`}>
                {drawer.variance === 0 ? <><CheckCircle2 size={20} /><span><b>Balanced</b> — the drawer matches the books</span></> : <><AlertTriangle size={20} /><span><b>{drawer.variance < 0 ? 'Short' : 'Over'} by {inr(Math.abs(drawer.variance))}</b> — recount before closing</span></>}
              </div>
            )}
          </Card>

          <Card title="Sales by hour" subtitle={day.peak.h != null ? `Busiest: ${hourLabel(day.peak.h)} · ${inr(day.peak.value)}` : undefined}>
            <BarChart data={day.hourly.map((h) => ({ label: h.h > 12 ? h.h - 12 : h.h, value: h.value }))} highlight={day.peak.h != null ? day.hourly.findIndex((h) => h.h === day.peak.h) : -1} fmt={inr} compact />
            <small className="muted">Hours from 9 am to 9 pm</small>
          </Card>

          <div className="cols">
            <Card title="Top products" pad={false}><div className="list pad">{day.top.map((t, i) => <div className="row" key={t.name}><span className="rank">{i + 1}</span><div className="row-main"><b>{t.name}</b><small>{t.qty} sold</small></div><div className="row-end"><b>{inr(t.revenue)}</b></div></div>)}</div></Card>
            <Card title="By category">
              <div className="cat-list">{day.cats.map((c) => <div key={c.name} className="cat"><div><span>{c.name}</span><b>{inr(c.value)}</b></div><div className="meter"><i style={{ width: `${(c.value / maxCat) * 100}%` }} /></div></div>)}</div>
            </Card>
          </div>

          <Card title="Customers & stock">
            <div className="stats3"><div><small>New</small><b>{day.customers.fresh}</b></div><div><small>Returning</small><b>{day.customers.returning}</b></div><div><small>Walk-in</small><b>{day.customers.walkin}</b></div></div>
            <div className="summary flat" style={{ marginTop: 12 }}>
              <div><span>Units sold</span><b>{day.units}</b></div>
              <div><span>Units returned to stock</span><b>{day.refundUnits}</b></div>
              <div><span>Stock received</span><b>{day.received.units} units{owner && day.received.cost ? ` · ${inr(day.received.cost)}` : ''}</b></div>
            </div>
          </Card>

          {(day.returns.length > 0 || day.voided.count > 0) && (
            <Card title="Returns & voids" pad={false}><div className="list pad">
              {day.returns.map((r) => <button className="row tap" key={r.id} onClick={() => ui.openInvoice(r.invoiceId)}><div className="row-main"><b>Return · {r.invoiceId}</b><small>{timeOnly(r.date)} · {r.items.map((x) => `${x.name} × ${x.qty}`).join(', ')}</small></div><div className="row-end"><b className="neg">-{inr(r.refund)}</b><small>{r.method}</small></div></button>)}
              {day.voided.list.map((i) => <button className="row tap" key={i.id} onClick={() => ui.openInvoice(i.id)}><div className="row-main"><b>Void · {i.id}</b><small>{i.voidReason || 'Voided'}</small></div><div className="row-end"><b className="strike">{inr(i.total)}</b></div></button>)}
            </div></Card>
          )}
        </>
      )}

      <Card title="Notes"><textarea className="textarea" rows={3} placeholder="Anything worth remembering about today — cash short, festival rush, supplier visit…" value={notes} onChange={(e) => setNotes(e.target.value)} disabled={!!closed} /></Card>

      <div className="actions-bar">
        <div className="actions-share">
          <button className="btn" onClick={() => openUrl(whatsappUrl('', reportText(day, shop, drawer, owner)))}><MessageCircle size={17} /> WhatsApp</button>
          <button className="btn" onClick={() => setEmail(true)}><Mail size={17} /> Email</button>
          <button className="btn" onClick={() => printHtml(reportHtml(day, shop, drawer, closed ? { ...closed, notes } : null, owner))}><Printer size={17} /> PDF</button>
        </div>
        {closed
          ? (owner ? <button className="btn block" onClick={() => api.reopenDay(key)}><LockOpen size={17} /> Reopen this day</button> : <small className="muted center">Only the owner can reopen a closed day.</small>)
          : <button className="btn primary block lg" disabled={noActivity} onClick={() => setConfirm(true)}><Lock size={18} /> Close {isToday ? 'today' : dayLabel(key)}</button>}
      </div>

      {recentClosed.length > 0 && (
        <>
          <h4 className="sec-title">Previous close-outs</h4>
          <div className="card list pad">{recentClosed.map((c) => (
            <button key={c.key} className="row tap" onClick={() => { setKey(c.key); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>
              <div className="row-main"><b>{dayLabel(c.key)} · {dateShort(fromKey(c.key))}</b><small>{c.summary.bills} bills · closed {timeOnly(c.closedAt)}</small></div>
              <div className="row-end"><b>{inr(c.summary.net)}</b><small className={c.variance ? 'warnc' : 'okc'}>{c.variance ? `${c.variance > 0 ? '+' : ''}${inr(c.variance)} cash` : 'Balanced'}</small></div>
            </button>))}</div>
        </>
      )}

      <Sheet open={confirm} onClose={() => setConfirm(false)} title={`Close ${dayLabel(key)}?`} subtitle={longDay(key)} size="sm"
        footer={<button className="btn primary block lg" onClick={doClose}><Lock size={18} /> Confirm &amp; close day</button>}>
        <div className="summary flat">
          <div><span>Net sales</span><b>{inr(day.net)}</b></div><div><span>Bills</span><b>{day.bills}</b></div>
          <div><span>Expected cash</span><b>{inr(drawer.expected)}</b></div>
          <div><span>Counted cash</span><b>{drawer.counted == null ? 'Not entered' : inr(drawer.counted)}</b></div>
        </div>
        {drawer.counted == null && <div className="note warn"><AlertTriangle size={16} /><span>You haven’t entered the cash count. You can still close the day.</span></div>}
        {drawer.variance != null && drawer.variance !== 0 && <div className="note warn"><AlertTriangle size={16} /><span>Cash is {drawer.variance < 0 ? 'short' : 'over'} by {inr(Math.abs(drawer.variance))}.</span></div>}
        {pendingHeld > 0 && <div className="note warn"><AlertTriangle size={16} /><span>{pendingHeld} held bill{pendingHeld > 1 ? 's' : ''} not finished.</span></div>}
        <p className="muted small">You can undo this right after, or reopen the day later.</p>
      </Sheet>

      <EmailSheet open={email} onClose={() => setEmail(false)} kind="report" title="Email close-out report" subtitle={longDay(key)} defaultEmail={shop.email || ''} label="Send report to" buildParams={(to) => reportEmailParams(day, to, shop, { showProfit: owner })} />
    </>
  );
}

function hourLabel(h) { return `${h % 12 || 12}${h >= 12 ? ' pm' : ' am'}`; }
