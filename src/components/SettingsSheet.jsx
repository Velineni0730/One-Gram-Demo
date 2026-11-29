import React, { useState } from 'react';
import { Sun, Moon, Monitor, Crown, UserRound, RotateCcw } from 'lucide-react';
import { Sheet, Segmented, Field, TextInput, NumInput } from './ui.jsx';
import { useStore } from '../store.jsx';

export default function SettingsSheet({ open, onClose }) {
  const { state, api } = useStore();
  const s = state.settings;
  const [confirm, setConfirm] = useState(false);
  return (
    <Sheet open={open} onClose={() => { setConfirm(false); onClose(); }} title="Settings" size="md">
      <div className="field"><span className="field-label">Appearance</span>
        <Segmented value={s.theme} onChange={(v) => api.setSettings({ theme: v })} options={[{ value: 'system', label: 'Auto', icon: <Monitor size={15} /> }, { value: 'light', label: 'Light', icon: <Sun size={15} /> }, { value: 'dark', label: 'Dark', icon: <Moon size={15} /> }]} /></div>
      <div className="field"><span className="field-label">Viewing as</span>
        <Segmented value={s.role} onChange={(v) => api.setSettings({ role: v })} options={[{ value: 'owner', label: 'Owner', icon: <Crown size={15} /> }, { value: 'cashier', label: 'Cashier', icon: <UserRound size={15} /> }]} />
        <small className="hint">Cashiers don’t see purchase cost, profit or pricing tools, and can’t void invoices.</small></div>
      <h4 className="sec-title">Shop details <small>(printed on invoices)</small></h4>
      <div className="form-grid">
        <Field label="Shop name" className="span2"><TextInput value={s.shop.name} onChange={(e) => api.setShop({ name: e.target.value })} /></Field>
        <Field label="Address" className="span2"><TextInput value={s.shop.address} onChange={(e) => api.setShop({ address: e.target.value })} /></Field>
        <Field label="Phone"><TextInput inputMode="tel" value={s.shop.phone} onChange={(e) => api.setShop({ phone: e.target.value })} /></Field>
        <Field label="GSTIN"><TextInput value={s.shop.gstin || ''} placeholder="optional" onChange={(e) => api.setShop({ gstin: e.target.value.toUpperCase() })} /></Field>
        <Field label="Owner email" hint="Default recipient for close-out reports" className="span2"><TextInput type="email" inputMode="email" value={s.shop.email || ''} placeholder="optional" onChange={(e) => api.setShop({ email: e.target.value })} /></Field>
        <Field label="Default GST rate" hint="Pre-filled on every new bill"><NumInput suffix="%" value={String(s.gstRate)} onChange={(v) => api.setSettings({ gstRate: Math.min(100, Number(v) || 0) })} /></Field>
        <Field label="Opening cash float" hint="Used in the daily close-out"><NumInput prefix="₹" value={String(s.floatCash)} onChange={(v) => api.setSettings({ floatCash: Number(v) || 0 })} /></Field>
      </div>
      <h4 className="sec-title">Demo data</h4>
      {confirm ? (
        <div className="subcard bad"><p>Restore the sample products, invoices and logs? Your changes in this browser will be replaced.</p>
          <div className="two"><button className="btn" onClick={() => setConfirm(false)}>Cancel</button><button className="btn danger" onClick={() => { api.resetDemo(); setConfirm(false); onClose(); }}>Reset demo</button></div></div>
      ) : <button className="btn block" onClick={() => setConfirm(true)}><RotateCcw size={16} /> Reset demo data</button>}
      <p className="muted small">Data is stored in this browser only. Install the app from your browser menu (“Add to Home Screen”) for an app-like experience.</p>
    </Sheet>
  );
}
