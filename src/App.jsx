import React, { useEffect, useMemo, useState } from 'react';
import { LayoutDashboard, ShoppingBag, ReceiptText, Boxes, BarChart3, Search, Sun, Moon, Settings, Crown, UserRound } from 'lucide-react';
import { StoreProvider, useStore } from './store.jsx';
import { UICtx } from './ui-context.jsx';
import { Toaster, useClock } from './components/ui.jsx';
import PublicInvoice from './components/PublicInvoice.jsx';
import EmailSheet from './components/EmailSheet.jsx';
import GlobalSearch from './components/GlobalSearch.jsx';
import SettingsSheet from './components/SettingsSheet.jsx';
import ProductSheet from './components/ProductSheet.jsx';
import { InvoiceSheet, ReturnSheet, CustomerSheet } from './components/InvoiceSheet.jsx';
import Home from './pages/Home.jsx';
import Sale from './pages/Sale.jsx';
import Bills from './pages/Bills.jsx';
import Stock from './pages/Stock.jsx';
import Reports from './pages/Reports.jsx';
import { timeOnly } from './lib/format.js';
import { fromB64, invoiceEmailParams } from './lib/share.js';

const TABS = [
  { id: 'home', label: 'Home', icon: LayoutDashboard, page: Home },
  { id: 'sale', label: 'Sale', icon: ShoppingBag, page: Sale },
  { id: 'bills', label: 'Bills', icon: ReceiptText, page: Bills },
  { id: 'stock', label: 'Inventory', icon: Boxes, page: Stock },
  { id: 'reports', label: 'Reports', icon: BarChart3, page: Reports },
];

function parsePublic() {
  try {
    const enc = new URLSearchParams(window.location.hash.replace(/^#/, '')).get('invoice');
    if (!enc) return null;
    const inv = JSON.parse(fromB64(enc));
    return inv && inv.id && Array.isArray(inv.items) ? inv : null;
  } catch { return null; }
}

export default function App() {
  const [pub] = useState(parsePublic);
  if (pub) return <PublicInvoice invoice={pub} />;
  return <StoreProvider><Shell /></StoreProvider>;
}

function Clock() {
  const now = useClock();
  return (
    <div className="clock" aria-label="Current time">
      <b>{timeOnly(now, true)}</b>
      <small>{now.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })}</small>
    </div>
  );
}

function useTheme(theme) {
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const dark = theme === 'dark' || (theme === 'system' && mq.matches);
      document.documentElement.dataset.theme = dark ? 'dark' : 'light';
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#0b1020' : '#4338ca');
    };
    apply(); mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [theme]);
}

function Shell() {
  const { state, api } = useStore();
  const [nav, setNav] = useState({ tab: 'home', nonce: 0 });
  const [sh, setSh] = useState({ invoice: null, product: null, customer: null, ret: null, email: null, search: false, settings: false });
  const set = (patch) => setSh((s) => ({ ...s, ...patch }));
  useTheme(state.settings.theme);

  const ui = useMemo(() => ({
    nav,
    go: (tab, opts = {}) => { setNav((n) => ({ tab, ...opts, nonce: n.nonce + 1 })); window.scrollTo({ top: 0 }); },
    openInvoice: (id) => set({ invoice: id }),
    openProduct: (id) => set({ product: id }),
    openCustomer: (phone) => set({ customer: phone }),
    openReturn: (id) => set({ ret: id }),
    email: (inv) => set({ email: inv }),
    notify: api.notify,
  }), [nav, api]);

  useEffect(() => {
    const k = (e) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); set({ search: true }); } };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  }, []);

  const Page = TABS.find((t) => t.id === nav.tab).page;
  const cartCount = state.cart.lines.reduce((s, l) => s + l.qty, 0);
  const dark = state.settings.theme === 'dark' || (state.settings.theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  const shop = state.settings.shop;
  const owner = state.settings.role === 'owner';

  const NavBtn = ({ t, cls }) => {
    const Icon = t.icon; const on = nav.tab === t.id;
    return (
      <button className={`${cls} ${on ? 'on' : ''}`} aria-current={on ? 'page' : undefined} onClick={() => ui.go(t.id)}>
        <span className="nav-ico"><Icon size={22} strokeWidth={on ? 2.4 : 2} />{t.id === 'sale' && cartCount > 0 && <i className="nav-badge">{cartCount}</i>}</span>
        <span>{t.label}</span>
      </button>
    );
  };

  return (
    <UICtx.Provider value={ui}>
      <div className="app">
        <aside className="sidebar">
          <div className="brand"><div className="brand-mark">D</div><div><b>{shop.name}</b><small>Billing &amp; inventory</small></div></div>
          <nav>{TABS.map((t) => <NavBtn key={t.id} t={t} cls="side-item" />)}</nav>
          <button className="role-chip" onClick={() => api.setSettings({ role: owner ? 'cashier' : 'owner' })} title="Switch view">{owner ? <Crown size={15} /> : <UserRound size={15} />} {owner ? 'Owner view' : 'Cashier view'}</button>
        </aside>

        <div className="main">
          <header className="topbar">
            <div className="brand sm"><div className="brand-mark">D</div><b>{shop.name}</b></div>
            <Clock />
            <div className="top-actions">
              <button className="icon-btn" aria-label="Search" onClick={() => set({ search: true })}><Search size={20} /></button>
              <button className="icon-btn" aria-label="Toggle dark mode" onClick={() => api.setSettings({ theme: dark ? 'light' : 'dark' })}>{dark ? <Sun size={20} /> : <Moon size={20} />}</button>
              <button className="icon-btn" aria-label="Settings" onClick={() => set({ settings: true })}><Settings size={20} /></button>
            </div>
          </header>
          <main className="content"><Page key={nav.tab} /></main>
        </div>

        <nav className="bottomnav" aria-label="Main">{TABS.map((t) => <NavBtn key={t.id} t={t} cls="nav-btn" />)}</nav>
        <Toaster />

        <InvoiceSheet id={sh.invoice} onClose={() => set({ invoice: null })} />
        <ReturnSheet id={sh.ret} onClose={() => set({ ret: null })} />
        <CustomerSheet phone={sh.customer} onClose={() => set({ customer: null })} />
        <ProductSheet id={sh.product} onClose={() => set({ product: null })} />
        <GlobalSearch open={sh.search} onClose={() => set({ search: false })} />
        <SettingsSheet open={sh.settings} onClose={() => set({ settings: false })} />
        <EmailSheet open={!!sh.email} onClose={() => set({ email: null })} title="Email invoice" subtitle={sh.email?.id} defaultEmail={sh.email?.customer?.email || ''} buildParams={(to) => invoiceEmailParams(sh.email, to, shop)} />
      </div>
    </UICtx.Provider>
  );
}
