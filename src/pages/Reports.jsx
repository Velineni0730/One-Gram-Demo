import React, { useEffect, useState } from 'react';
import { ClipboardCheck, History } from 'lucide-react';
import { Segmented } from '../components/ui.jsx';
import { useUI } from '../ui-context.jsx';
import CloseOut from './CloseOut.jsx';
import Activity from './Activity.jsx';

export default function Reports() {
  const ui = useUI();
  const [sub, setSub] = useState(ui.nav.sub || 'closeout');
  useEffect(() => { if (ui.nav.sub) setSub(ui.nav.sub); }, [ui.nav.nonce]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="page">
      <div className="page-head"><div><small className="eyebrow">Books &amp; audit</small><h1>Reports</h1></div></div>
      <Segmented value={sub} onChange={setSub} options={[{ value: 'closeout', label: 'Day close-out', icon: <ClipboardCheck size={15} /> }, { value: 'activity', label: 'Activity log', icon: <History size={15} /> }]} />
      <div className="gap" />
      {sub === 'closeout' ? <CloseOut /> : <Activity />}
    </div>
  );
}
