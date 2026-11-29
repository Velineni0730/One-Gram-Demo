# Demo Shop

Billing, inventory and daily close-out for a small retail shop. React + Vite, data stored in the browser (localStorage), installable as a PWA.

## Run

```bash
npm install
cp .env.example .env.local   # EmailJS keys + shop defaults
npm run dev
```

## What's inside

- **Sale** – tap-to-add product grid, in-card quantity steppers, favourites (★), barcode/SKU scan, hold & resume bills, split payments, editable discount and GST (CGST/SGST), live stock caps (you can't sell more than you have).
- **Bills** – invoices, returns (item-level, with auto restock), customers remembered by phone number.
- **Inventory** – products, receive stock, reorder list, pricing (inline + bulk %). Cost and pricing are hidden in Cashier view.
- **Reports** – daily close-out (sales, collections, cash drawer, hourly chart, top products, notes, WhatsApp / email / PDF) and a timestamped activity log.
- **Undo** – every action shows an Undo toast (sale, void, return, stock, price, close-out, cart changes…).
- Dark mode, live clock, global search (Ctrl/⌘ + K), offline-ready PWA.

## Email

Uses EmailJS with the same `VITE_EMAILJS_*` variables as before. Optionally set `VITE_EMAILJS_REPORT_TEMPLATE_ID` to use a separate template for close-out reports; otherwise the invoice template is reused.

## Scripts

`npm run dev` · `npm run build` · `npm run preview`
