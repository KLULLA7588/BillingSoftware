# Poonieshkhata — Billing & Inventory PWA

An offline-first Progressive Web App for billing and inventory management, built for a food distribution business (Pran drinks, Potata biscuits, Pudding jars). Runs entirely client-side — no backend server required — and installs as a native-feeling app on Android and Windows.

## Tech Stack

- **React 19 + Vite** — UI and build tooling
- **Tailwind CSS** — styling
- **Lucide React** — icons
- **Dexie.js** — IndexedDB wrapper for persistent, offline-first storage
- **jsPDF + html2canvas** — PDF export for invoices and reports
- **SheetJS (xlsx)** — Excel export for sales/purchase history

## Getting Started

```bash
npm install
npm run dev        # start local dev server (http://localhost:5173)
npm run build       # production build -> dist/
npm run preview     # preview the production build locally
```

The service worker and "Add to Home Screen" install prompt only activate on a production build served over HTTPS (or localhost). `npm run preview` is a good way to test PWA behavior locally.

## Project Structure

```
src/
  data/products.js        Fixed 6-item product catalog (rates, HSN, GST, pack sizes)
  db.js                    Dexie schema: stock, purchases, sales, bill-number counters
  utils/
    calculations.js        Single source of truth for GST/rounding math
    numberToWords.js        Amount-in-words (Indian numbering system)
    pdfExport.js             html2canvas + jsPDF export helper
    excelExport.js            SheetJS export helper
  components/
    Sidebar.jsx, TopBar.jsx, InstallBanner.jsx, StatCard.jsx
  pages/
    StockMaintenance.jsx    Live stock table, low-stock flags, manual edit
    ProfitAnalytics.jsx      Net profit dashboard with Monthly/Yearly/Custom filters
    PurchaseBill.jsx          Inward supplier invoice form -> credits stock
    SalesBill.jsx               Outward tax invoice form -> deducts stock, WhatsApp share
    History.jsx                  Sales/Purchase history with PDF & Excel export
  App.jsx, main.jsx
public/
  manifest.json    PWA manifest with install shortcuts
  sw.js             Service worker (cache-first for assets, network-first for pages)
  icons/            App icons (192, 512, maskable 512)
```

## Data Model Notes

- Stock is stored in **pieces** (the atomic unit) to guarantee exact math — Box/CTN counts shown in the UI are derived (`pieces ÷ packSize`).
- Every purchase bill save credits stock; every sales bill save debits stock. Both happen inside the same save action so stock is always consistent with bill history.
- All GST math (assessed value, CGST, SGST, round-off) is centralized in `utils/calculations.js` so every page computes bills identically.

## Before Going Live

- Replace the placeholder `COMPANY` details (GSTIN, FSSAI, bank account) at the top of `SalesBill.jsx` with your real registration details.
- Replace the placeholder icons in `public/icons/` with your actual logo (keep the same file names/sizes: 192×192, 512×512, and a 512×512 maskable variant with safe padding).
- Deploy the `dist/` folder to any static host (Netlify, Vercel, GitHub Pages, or your own server) over HTTPS — this is required for service-worker caching and the install prompt to work.
