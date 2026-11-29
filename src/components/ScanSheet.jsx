import React, { useEffect, useRef, useState } from 'react';
import { ScanLine, Sparkles, Keyboard, CameraOff, Check } from 'lucide-react';
import { Sheet, TextInput } from './ui.jsx';
import { useStore } from '../store.jsx';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Camera barcode scanner. Uses the browser BarcodeDetector API when present;
 *  always offers manual SKU entry and a demo scan so it works on any device. */
export default function ScanSheet({ open, onClose, onScan }) {
  const { state } = useStore();
  const stateRef = useRef(state); stateRef.current = state;
  const scanRef = useRef(onScan); scanRef.current = onScan;
  const videoRef = useRef(null);
  const [status, setStatus] = useState('idle');
  const [manual, setManual] = useState('');
  const [last, setLast] = useState(null);
  const [count, setCount] = useState(0);

  const find = (code) => { const c = String(code).trim().toLowerCase(); return stateRef.current.products.find((p) => p.barcode === c || p.sku.toLowerCase() === c); };
  const handle = (code) => {
    const p = find(code);
    if (!p) { setLast({ ok: false, text: `No product for “${code}”` }); return false; }
    const res = scanRef.current(p);
    setLast({ ok: res, text: res ? `${p.name} added` : p.stock <= 0 ? `${p.name} is out of stock` : `All ${p.stock} of ${p.name} already in bill` });
    if (res) { setCount((c) => c + 1); navigator.vibrate?.(30); }
    return res;
  };

  useEffect(() => {
    if (!open) return undefined;
    setLast(null); setCount(0); setManual('');
    let stream; let timer; let alive = true;
    if (!('BarcodeDetector' in window) || !navigator.mediaDevices?.getUserMedia) { setStatus('unsupported'); return undefined; }
    setStatus('starting');
    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
        if (!alive) { stream.getTracks().forEach((t) => t.stop()); return; }
        for (let i = 0; i < 20 && !videoRef.current; i++) await sleep(50);
        const v = videoRef.current; if (!v) return;
        v.srcObject = stream; await v.play(); setStatus('live');
        const det = new window.BarcodeDetector({ formats: ['ean_13', 'ean_8', 'upc_a', 'code_128', 'code_39', 'qr_code'] });
        let cool = 0;
        timer = setInterval(async () => {
          if (Date.now() < cool) return;
          try { const codes = await det.detect(v); if (codes[0]) { cool = Date.now() + 1500; handle(codes[0].rawValue); } } catch { /* frame not ready */ }
        }, 280);
      } catch (e) { if (alive) setStatus(e?.name === 'NotAllowedError' ? 'denied' : 'unsupported'); }
    })();
    return () => { alive = false; clearInterval(timer); stream?.getTracks().forEach((t) => t.stop()); };
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const demo = () => { const pool = stateRef.current.products.filter((p) => p.stock > 0); handle(pool[Math.floor(Math.random() * pool.length)].barcode); };
  const submit = () => { if (manual.trim()) { handle(manual); setManual(''); } };

  return (
    <Sheet open={open} onClose={onClose} title="Scan to add" subtitle="Point the camera at a product barcode" size="md"
      footer={<button className="btn primary block" onClick={onClose}>{count ? `Done · ${count} added` : 'Done'}</button>}>
      <div className={`scan-view ${status}`}>
        <video ref={videoRef} playsInline muted />
        {status === 'live' && <div className="scan-frame"><i /></div>}
        {status !== 'live' && (
          <div className="scan-msg">
            {status === 'starting' ? <><ScanLine size={30} /><b>Starting camera…</b></> : <><CameraOff size={30} /><b>{status === 'denied' ? 'Camera permission denied' : 'Camera scanning unavailable here'}</b><p>{status === 'denied' ? 'Allow camera access in your browser settings, or use the options below.' : 'This browser can’t read barcodes from the camera. Use the options below.'}</p></>}
          </div>
        )}
      </div>
      {last && <div className={`note ${last.ok ? 'ok' : 'warn'}`}>{last.ok ? <Check size={18} /> : <ScanLine size={18} />}<span>{last.text}</span></div>}
      <div className="scan-alt">
        <div className="field"><span className="field-label">Enter SKU or barcode</span>
          <div className="inline-add"><TextInput placeholder="e.g. CH-101" value={manual} onChange={(e) => setManual(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && submit()} /><button className="btn" onClick={submit}><Keyboard size={16} /> Add</button></div>
        </div>
        <button className="btn ghost block" onClick={demo}><Sparkles size={16} /> Simulate a scan (demo)</button>
      </div>
    </Sheet>
  );
}
