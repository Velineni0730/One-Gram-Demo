import React, { useMemo } from 'react';
import { ShoppingBag, RotateCcw, PackagePlus, ClipboardCheck, AlertTriangle, ChevronRight, Pause } from 'lucide-react';
import { Card, Delta, BarChart, Sparkline, Badge } from '../components/ui.jsx';
import { useStore } from '../store.jsx';
import { useUI } from '../ui-context.jsx';
import { computeDay } from '../lib/calc.js';
import { addDays, todayKey, fromKey, inr, inrShort, greeting, timeOnly, dayLabel } from '../lib/format.js';

export default function Home() {
  const { state } = useStore();
  const ui = useUI();
  const owner = state.settings.role === 'owner';
  const today = todayKey();

  const { d0, d1, week, topWeek, unclosed } = useMemo(() => {
    const week = Array.from({ length: 7 }, (_, i) => computeDay(state, addDays(today, i - 6)));
    const agg = {};
    week.forEach((d) => d.top.length && d.invoices.forEach((inv) => inv.items.forEach((x) => { const a = (agg[x.name] ||= { name: x.name, qty: 0, revenue: 0 }); a.qty += x.qty; a.revenue += x.qty * x.price; })));
    const unclosed = week.slice(0, 6).filter((d) => d.bills > 0 && !state.closeouts[d.key]).map((d) => d.key);
    return { d0: week[6], d1: week[5], week, topWeek: Object.values(agg).sort((a, b) => b.revenue - a.revenue).slice(0, 5), unclosed };
  }, [state.invoices, state.returns, state.closeouts, today]);

  const recent = useMemo(() => [...state.invoices].reverse().filter((i) => i.status !== 'VOID').slice(0, 5), [state.invoices]);
  const todayClosed = !!state.closeouts[today];
  const hourly = d0.hourly.map((h) => h.value);

  return (
    <div className="page">
      <div className="page-head"><div><small className="eyebrow">{greeting()}</small><h1>{state.settings.shop.name}</h1></div></div>

      {unclosed.length > 0 && (
        <button className="nudge" onClick={() => ui.go('reports', { sub: 'closeout', date: unclosed[unclosed.length - 1] })}>
          <AlertTriangle size={20} /><span><b>{unclosed.length === 1 ? `${dayLabel(unclosed[0])} isn’t closed yet` : `${unclosed.length} days aren’t closed yet`}</b><small>Review the numbers and close the books</small></span><ChevronRight size={18} />
        </button>
      )}

      <section className="hero card">
        <div className="hero-top"><small>Today’s net sales</small>{todayClosed ? <Badge tone="ok">Closed</Badge> : <Badge tone="info">Open</Badge>}</div>
        <div className="hero-val">{inr(d0.net)}</div>
        <Delta now={d0.net} prev={d1.net} />
        <Sparkline values={hourly} />
        <div className="hero-stats">
          <div><small>Bills</small><b>{d0.bills}</b></div>
          <div><small>Avg bill</small><b>{inrShort(d0.avgBill)}</b></div>
          <div><small>Units</small><b>{d0.units}</b></div>
          {owner ? <div><small>Profit</small><b>{inrShort(d0.profit)}</b></div> : <div><small>Refunds</small><b>{inrShort(d0.refunds)}</b></div>}
        </div>
      </section>

      <div className="quick">
        <button onClick={() => ui.go('sale')}><span className="q-ico a"><ShoppingBag size={22} /></span>New sale</button>
        <button onClick={() => ui.go('bills', { sub: 'returns' })}><span className="q-ico b"><RotateCcw size={22} /></span>Return</button>
        {owner && <button onClick={() => ui.go('stock', { sub: 'receive' })}><span className="q-ico c"><PackagePlus size={22} /></span>Receive stock</button>}
        <button onClick={() => ui.go('reports', { sub: 'closeout' })}><span className="q-ico d"><ClipboardCheck size={22} /></span>Close-out</button>
      </div>

      {state.held.length > 0 && <button className="nudge soft" onClick={() => ui.go('sale', { held: true })}><Pause size={18} /><span><b>{state.held.length} held bill{state.held.length > 1 ? 's' : ''}</b><small>Tap to resume</small></span><ChevronRight size={18} /></button>}

      <div className="cols">
        <Card title="Last 7 days" subtitle={`${inr(week.reduce((s, d) => s + d.net, 0))} net`}>
          <BarChart data={week.map((d) => ({ label: fromKey(d.key).toLocaleDateString('en-IN', { weekday: 'narrow' }), value: d.net }))} highlight={6} fmt={inr} />
        </Card>
        <Card title="Top sellers this week" pad={false}>
          <div className="list pad">{topWeek.map((t, i) => <div className="row" key={t.name}><span className="rank">{i + 1}</span><div className="row-main"><b>{t.name}</b><small>{t.qty} sold</small></div><div className="row-end"><b>{inr(t.revenue)}</b></div></div>)}</div>
        </Card>
      </div>

      <Card title="Recent sales" action={<button className="text-btn" onClick={() => ui.go('bills')}>View all</button>} pad={false}>
        <div className="list pad">{recent.map((i) => (
          <button key={i.id} className="row tap" onClick={() => ui.openInvoice(i.id)}>
            <div className="row-main"><b>{i.id}</b><small>{i.customer.name || 'Walk-in'} · {timeOnly(i.date)}</small></div>
            <div className="row-end"><b>{inr(i.total)}</b><small>{i.payment}</small></div>
          </button>))}
          {!recent.length && <p className="muted center pad">No sales yet today.</p>}
        </div>
      </Card>
    </div>
  );
}
