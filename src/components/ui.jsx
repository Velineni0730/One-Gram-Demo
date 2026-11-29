import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, Minus, Plus, Trash2, Undo2, TrendingUp, TrendingDown } from 'lucide-react';
import { useStore } from '../store.jsx';

export function useMedia(q) {
  const [m, setM] = useState(() => window.matchMedia(q).matches);
  useEffect(() => { const mq = window.matchMedia(q); const f = () => setM(mq.matches); mq.addEventListener('change', f); f(); return () => mq.removeEventListener('change', f); }, [q]);
  return m;
}
export function useClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 1000); return () => clearInterval(t); }, []);
  return now;
}

let locks = 0;
const lockScroll = () => { if (locks++ === 0) document.body.style.overflow = 'hidden'; };
const unlockScroll = () => { if (--locks <= 0) { locks = 0; document.body.style.overflow = ''; } };

export function Sheet({ open, onClose, title, subtitle, children, footer, size = 'md', flush = false }) {
  const [render, setRender] = useState(open);
  const [shown, setShown] = useState(false);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    if (open) { setRender(true); const r = requestAnimationFrame(() => requestAnimationFrame(() => setShown(true))); return () => cancelAnimationFrame(r); }
    setShown(false); const t = setTimeout(() => setRender(false), 220); return () => clearTimeout(t);
  }, [open]);
  useEffect(() => {
    if (!render) return undefined;
    lockScroll();
    const k = (e) => { if (e.key === 'Escape') closeRef.current?.(); };
    window.addEventListener('keydown', k);
    return () => { unlockScroll(); window.removeEventListener('keydown', k); };
  }, [render]);
  if (!render) return null;
  return createPortal(
    <div className={`sheet-root ${shown ? 'in' : ''}`} role="dialog" aria-modal="true" aria-label={title}>
      <div className="sheet-backdrop" onClick={() => closeRef.current?.()} />
      <div className={`sheet sheet-${size}`}>
        <div className="sheet-grab" />
        <header className="sheet-head">
          <div className="sheet-title"><h2>{title}</h2>{subtitle && <p>{subtitle}</p>}</div>
          <button className="icon-btn" onClick={() => closeRef.current?.()} aria-label="Close"><X size={20} /></button>
        </header>
        <div className={`sheet-body ${flush ? 'flush' : ''}`}>{children}</div>
        {footer && <footer className="sheet-foot">{footer}</footer>}
      </div>
    </div>, document.body);
}

export function Toaster() {
  const { toast, version, undo, dismiss } = useStore();
  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(dismiss, toast.snapshot ? 8000 : 3200);
    return () => clearTimeout(t);
  }, [toast?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!toast) return null;
  const can = !!toast.snapshot && toast.version === version;
  return (
    <div className="toast-wrap" aria-live="polite">
      <div className={`toast ${toast.tone}`} key={toast.id} role="status">
        <span className="toast-msg">{toast.msg}</span>
        {can && <button className="toast-undo" onClick={() => undo(toast)}><Undo2 size={16} /> Undo</button>}
        {can && <i className="toast-bar" />}
      </div>
    </div>
  );
}

export function Stepper({ value, onChange, min = 1, max = 99, onRemove, size = 'md', label = 'Quantity' }) {
  const [draft, setDraft] = useState(null);
  const atMin = value <= min;
  return (
    <div className={`stepper ${size}`}>
      <button type="button" aria-label={atMin && onRemove ? 'Remove' : 'Decrease'} className={atMin && onRemove ? 'danger' : ''} disabled={atMin && !onRemove} onClick={() => (atMin ? onRemove?.() : onChange(value - 1))}>
        {atMin && onRemove ? <Trash2 size={15} /> : <Minus size={16} />}
      </button>
      <input inputMode="numeric" aria-label={label} value={draft ?? value}
        onFocus={(e) => e.target.select()}
        onChange={(e) => { const raw = e.target.value.replace(/\D/g, ''); setDraft(raw); const n = parseInt(raw, 10); if (!Number.isNaN(n)) onChange(Math.min(max, Math.max(min, n))); }}
        onBlur={() => setDraft(null)} />
      <button type="button" aria-label="Increase" disabled={value >= max} onClick={() => onChange(value + 1)}><Plus size={16} /></button>
    </div>
  );
}

export function Segmented({ options, value, onChange, size, full = true }) {
  return (
    <div className={`seg ${full ? 'full' : ''} ${size || ''}`} role="tablist">
      {options.map((o) => {
        const v = o.value ?? o; const l = o.label ?? o;
        return <button type="button" key={v} role="tab" aria-selected={v === value} className={v === value ? 'on' : ''} onClick={() => onChange(v)}>{o.icon}{l}{o.badge ? <span className="seg-badge">{o.badge}</span> : null}</button>;
      })}
    </div>
  );
}

export function Field({ label, hint, error, children, className = '' }) {
  return <div className={`field ${className}`}><span className="field-label">{label}</span>{children}{hint && !error && <small className="hint">{hint}</small>}{error && <small className="err">{error}</small>}</div>;
}
export function NumInput({ value, onChange, prefix, suffix, placeholder, decimal = true, ...rest }) {
  return (
    <div className="numin">
      {prefix && <span className="pre">{prefix}</span>}
      <input inputMode={decimal ? 'decimal' : 'numeric'} value={value} placeholder={placeholder} onFocus={(e) => e.target.select()}
        onChange={(e) => onChange(e.target.value.replace(decimal ? /[^0-9.]/g : /\D/g, ''))} {...rest} />
      {suffix && <span className="suf">{suffix}</span>}
    </div>
  );
}
export const TextInput = (props) => <div className="numin"><input {...props} /></div>;

export const Card = ({ title, subtitle, action, children, className = '', pad = true }) => (
  <section className={`card ${className}`}>
    {(title || action) && <header className="card-head"><div><h3>{title}</h3>{subtitle && <p>{subtitle}</p>}</div>{action}</header>}
    <div className={pad ? 'card-body' : ''}>{children}</div>
  </section>
);
export const Badge = ({ tone = 'muted', children }) => <span className={`badge ${tone}`}>{children}</span>;
export const Empty = ({ icon: Icon, title, text, action }) => (
  <div className="empty">{Icon && <div className="empty-ico"><Icon size={26} /></div>}<b>{title}</b>{text && <p>{text}</p>}{action}</div>
);
export const Stat = ({ label, value, hint, tone }) => <div className={`stat ${tone || ''}`}><small>{label}</small><b>{value}</b>{hint && <span>{hint}</span>}</div>;

export function Delta({ now, prev, suffix = 'vs yesterday' }) {
  if (!prev) return <span className="delta flat">{now ? 'New' : '—'}</span>;
  const pct = ((now - prev) / prev) * 100;
  const up = pct >= 0;
  return <span className={`delta ${up ? 'up' : 'down'}`}>{up ? <TrendingUp size={14} /> : <TrendingDown size={14} />}{Math.abs(pct).toFixed(0)}% <em>{suffix}</em></span>;
}

export function BarChart({ data, height = 130, highlight, fmt = (v) => v, compact = false }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <div className={`bars ${compact ? 'compact' : ''}`} style={{ height: height + 22 }}>
      {data.map((d, i) => (
        <div className={`bar ${highlight === i || highlight === d.label ? 'hi' : ''}`} key={`${d.label}-${i}`} title={`${d.label}: ${fmt(d.value)}`}>
          <div className="bar-track" style={{ height }}><div className="bar-fill" style={{ height: `${Math.max(d.value ? 4 : 0, (d.value / max) * 100)}%` }} /></div>
          <span>{d.label}</span>
        </div>
      ))}
    </div>
  );
}

export function Sparkline({ values, height = 44 }) {
  const w = 200; const max = Math.max(1, ...values); const n = Math.max(1, values.length - 1);
  const pts = values.map((v, i) => `${(i / n) * w},${height - 4 - (v / max) * (height - 8)}`);
  return (
    <svg className="spark" viewBox={`0 0 ${w} ${height}`} preserveAspectRatio="none" aria-hidden="true">
      <polygon points={`0,${height} ${pts.join(' ')} ${w},${height}`} className="spark-area" />
      <polyline points={pts.join(' ')} className="spark-line" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

export const Avatar = ({ name }) => <span className="avatar">{(name || '').split(/\s+/).filter(Boolean).slice(0, 2).map((x) => x[0]).join('').toUpperCase() || '•'}</span>;
