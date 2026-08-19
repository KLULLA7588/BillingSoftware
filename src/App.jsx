import React, { useEffect, useState } from "react";
import Sidebar from "./components/Sidebar";
import InstallBanner from "./components/InstallBanner";
import StockMaintenance from "./pages/StockMaintenance";
import ProfitAnalytics from "./pages/ProfitAnalytics";
import PurchaseBill from "./pages/PurchaseBill";
import SalesBill from "./pages/SalesBill";
import History from "./pages/History";
import { ensureSeedData } from "./db";

export default function App() {
  const [page, setPage] = useState("stock");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    ensureSeedData().then(() => setReady(true));
  }, []);

  const bump = () => setRefreshKey((k) => k + 1);

  if (!ready) {
    return (
      <div className="h-screen flex items-center justify-center bg-ledger-paper">
        <div className="text-ledger-sub text-sm">Loading ledger…</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex bg-ledger-paper">
      <Sidebar active={page} onNavigate={setPage} mobileOpen={mobileOpen} setMobileOpen={setMobileOpen} />
      <main className="flex-1 min-w-0 paper-ruled">
        {page === "stock" && <StockMaintenance onMenu={() => setMobileOpen(true)} refreshKey={refreshKey} />}
        {page === "analytics" && <ProfitAnalytics onMenu={() => setMobileOpen(true)} refreshKey={refreshKey} />}
        {page === "purchase" && <PurchaseBill onMenu={() => setMobileOpen(true)} onSaved={bump} />}
        {page === "sales" && <SalesBill onMenu={() => setMobileOpen(true)} onSaved={bump} />}
        {page === "history" && <History onMenu={() => setMobileOpen(true)} refreshKey={refreshKey} />}
      </main>
      <InstallBanner />
    </div>
  );
}
