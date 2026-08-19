import React, { useEffect, useMemo, useState } from "react";
import { TrendingUp, TrendingDown, Wallet, Package, Trophy, BarChart3 } from "lucide-react";
import TopBar from "../components/TopBar";
import StatCard from "../components/StatCard";
import { db } from "../db";
import { formatINR } from "../utils/calculations";
import { PRODUCTS, getProduct } from "../data/products";

function inRange(dateStr, range) {
  const d = new Date(dateStr);
  const now = new Date();
  if (range.mode === "monthly") {
    return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
  }
  if (range.mode === "yearly") {
    return d.getFullYear() === now.getFullYear();
  }
  if (range.mode === "custom") {
    if (!range.from || !range.to) return true;
    const from = new Date(range.from);
    const to = new Date(range.to);
    to.setHours(23, 59, 59, 999);
    return d >= from && d <= to;
  }
  return true;
}

export default function ProfitAnalytics({ onMenu, refreshKey }) {
  const [sales, setSales] = useState([]);
  const [purchases, setPurchases] = useState([]);
  const [range, setRange] = useState({ mode: "monthly", from: "", to: "" });

  useEffect(() => {
    (async () => {
      setSales(await db.sales.toArray());
      setPurchases(await db.purchases.toArray());
    })();
  }, [refreshKey]);

  const filteredSales = useMemo(() => sales.filter((s) => inRange(s.date, range)), [sales, range]);
  const filteredPurchases = useMemo(() => purchases.filter((p) => inRange(p.date, range)), [purchases, range]);

  const totalSalesRevenue = filteredSales.reduce((s, b) => s + (b.grandTotal || 0), 0);
  const totalPurchaseCost = filteredPurchases.reduce((s, b) => s + (b.grandTotal || 0), 0);
  const netProfit = totalSalesRevenue - totalPurchaseCost;

  const itemsSold = filteredSales.reduce(
    (sum, b) => sum + (b.items || []).reduce((s, i) => s + Number(i.qty || 0), 0),
    0
  );
  const itemsPurchased = filteredPurchases.reduce(
    (sum, b) => sum + (b.items || []).reduce((s, i) => s + Number(i.billedQty || 0), 0),
    0
  );

  // --- Per-product profit: sale price vs. purchase price, on a per-piece basis ---
  // Cost basis uses ALL purchase history (not just the selected period) so the average
  // purchase rate reflects what stock actually cost, regardless of when it was bought.
  // Example: bought at ₹100/pc, sold at ₹120/pc -> ₹20 profit per piece sold.
  const purchaseCostByProduct = useMemo(() => {
    const map = {};
    purchases.forEach((bill) => {
      (bill.items || []).forEach((it) => {
        const packSize = getProduct(it.productCode)?.packSize || 1;
        const pieces = Number(it.billedQty || 0) * packSize;
        const cost = Number(it.assessedValue || 0);
        if (!map[it.productCode]) map[it.productCode] = { pieces: 0, cost: 0 };
        map[it.productCode].pieces += pieces;
        map[it.productCode].cost += cost;
      });
    });
    return map;
  }, [purchases]);

  const salesStatsByProduct = useMemo(() => {
    const map = {};
    filteredSales.forEach((bill) => {
      (bill.items || []).forEach((it) => {
        const product = getProduct(it.productCode);
        const packSize = product?.packSize || 1;
        const pieces = it.unit === "PCS" ? Number(it.qty || 0) : Number(it.qty || 0) * packSize;
        const revenue = Number(it.assessedValue || 0);
        if (!map[it.productCode]) map[it.productCode] = { pieces: 0, revenue: 0 };
        map[it.productCode].pieces += pieces;
        map[it.productCode].revenue += revenue;
      });
    });
    return map;
  }, [filteredSales]);

  const productProfitData = useMemo(() => {
    return PRODUCTS.map((p) => {
      const sold = salesStatsByProduct[p.code] || { pieces: 0, revenue: 0 };
      const purchased = purchaseCostByProduct[p.code] || { pieces: 0, cost: 0 };
      const avgCostPerPiece = purchased.pieces > 0 ? purchased.cost / purchased.pieces : null;
      const profit = avgCostPerPiece !== null && sold.pieces > 0 ? sold.revenue - avgCostPerPiece * sold.pieces : null;
      return {
        code: p.code,
        name: p.name,
        piecesSold: sold.pieces,
        revenue: sold.revenue,
        avgCostPerPiece,
        profit,
      };
    });
  }, [salesStatsByProduct, purchaseCostByProduct]);

  const topSellingProducts = useMemo(
    () => productProfitData.filter((p) => p.piecesSold > 0).sort((a, b) => b.piecesSold - a.piecesSold).slice(0, 5),
    [productProfitData]
  );

  const profitByProduct = useMemo(
    () =>
      productProfitData
        .filter((p) => p.piecesSold > 0)
        .sort((a, b) => (b.profit ?? -Infinity) - (a.profit ?? -Infinity)),
    [productProfitData]
  );

  const totalUnitCostProfit = profitByProduct.reduce((s, p) => s + (p.profit || 0), 0);
  const maxSoldQty = Math.max(...topSellingProducts.map((p) => p.piecesSold), 1);
  const maxAbsProfit = Math.max(...profitByProduct.map((p) => Math.abs(p.profit || 0)), 1);


  return (
    <div>
      <TopBar title="Profit Analytics" subtitle="Net profit and volume across your selected period." onMenu={onMenu} />
      <div className="px-5 md:px-8 pb-10 space-y-6">
        <div className="flex flex-wrap items-center gap-2">
          {["monthly", "yearly", "custom"].map((m) => (
            <button
              key={m}
              onClick={() => setRange((r) => ({ ...r, mode: m }))}
              className={`px-3 py-1.5 rounded-md text-sm font-medium border ${
                range.mode === m
                  ? "bg-ledger-maroon text-white border-ledger-maroon"
                  : "bg-white text-ledger-sub border-ledger-hairline"
              }`}
            >
              {m === "monthly" ? "This Month" : m === "yearly" ? "This Year" : "Custom Range"}
            </button>
          ))}
          {range.mode === "custom" && (
            <div className="flex items-center gap-2">
              <input
                type="date"
                value={range.from}
                onChange={(e) => setRange((r) => ({ ...r, from: e.target.value }))}
                className="border border-ledger-hairline rounded px-2 py-1.5 text-sm"
              />
              <span className="text-ledger-sub text-sm">to</span>
              <input
                type="date"
                value={range.to}
                onChange={(e) => setRange((r) => ({ ...r, to: e.target.value }))}
                className="border border-ledger-hairline rounded px-2 py-1.5 text-sm"
              />
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard label="Total Sales Revenue" value={`₹${formatINR(totalSalesRevenue)}`} icon={TrendingUp} tone="green" />
          <StatCard label="Total Purchase Cost" value={`₹${formatINR(totalPurchaseCost)}`} icon={TrendingDown} tone="rust" />
          <StatCard
            label="Net Profit"
            value={`₹${formatINR(netProfit)}`}
            icon={Wallet}
            tone={netProfit >= 0 ? "green" : "rust"}
            sub={netProfit >= 0 ? "Profitable period" : "Loss for this period"}
          />
          <StatCard label="Bills Count" value={`${filteredSales.length} sales / ${filteredPurchases.length} purchase`} icon={Package} />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-ledger-panel border border-ledger-hairline rounded-sm shadow-card p-5">
            <h3 className="font-display font-semibold text-ledger-ink mb-3">Items Sold vs. Acquired</h3>
            <div className="space-y-3">
              <div>
                <div className="flex justify-between text-sm mb-1">
                  <span className="text-ledger-sub">Items sold (pcs)</span>
                  <span className="font-tabular font-semibold">{itemsSold}</span>
                </div>
                <div className="h-2 bg-ledger-hairline rounded-full overflow-hidden">
                  <div
                    className="h-full bg-ledger-green"
                    style={{
                      width: `${itemsSold + itemsPurchased === 0 ? 0 : (itemsSold / (itemsSold + itemsPurchased)) * 100}%`,
                    }}
                  />
                </div>
              </div>
              <div>
                <div className="flex justify-between text-sm mb-1">
                  <span className="text-ledger-sub">Items acquired (pcs)</span>
                  <span className="font-tabular font-semibold">{itemsPurchased}</span>
                </div>
                <div className="h-2 bg-ledger-hairline rounded-full overflow-hidden">
                  <div
                    className="h-full bg-ledger-gold"
                    style={{
                      width: `${itemsSold + itemsPurchased === 0 ? 0 : (itemsPurchased / (itemsSold + itemsPurchased)) * 100}%`,
                    }}
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="bg-ledger-panel border border-ledger-hairline rounded-sm shadow-card p-5">
            <h3 className="font-display font-semibold text-ledger-ink mb-3">Revenue vs. Cost</h3>
            <div className="flex items-end gap-6 h-32">
              {(() => {
                const max = Math.max(totalSalesRevenue, totalPurchaseCost, 1);
                return (
                  <>
                    <div className="flex-1 flex flex-col items-center justify-end h-full">
                      <div
                        className="w-full bg-ledger-green rounded-t"
                        style={{ height: `${(totalSalesRevenue / max) * 100}%` }}
                      />
                      <span className="text-xs text-ledger-sub mt-1">Sales</span>
                    </div>
                    <div className="flex-1 flex flex-col items-center justify-end h-full">
                      <div
                        className="w-full bg-ledger-rust rounded-t"
                        style={{ height: `${(totalPurchaseCost / max) * 100}%` }}
                      />
                      <span className="text-xs text-ledger-sub mt-1">Purchase</span>
                    </div>
                  </>
                );
              })()}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-ledger-panel border border-ledger-hairline rounded-sm shadow-card p-5">
            <div className="flex items-center gap-2 mb-4">
              <Trophy size={16} className="text-ledger-gold" />
              <h3 className="font-display font-semibold text-ledger-ink">Top Selling Products</h3>
            </div>
            {topSellingProducts.length === 0 ? (
              <p className="text-sm text-ledger-sub">No sales recorded for this period yet.</p>
            ) : (
              <div className="space-y-3">
                {topSellingProducts.map((p, idx) => (
                  <div key={p.code}>
                    <div className="flex justify-between text-sm mb-1 gap-3">
                      <span className={`text-ledger-ink ${idx === 0 ? "font-semibold" : ""}`}>
                        {idx === 0 && "🏆 "}
                        {p.name}
                      </span>
                      <span className="font-tabular font-semibold shrink-0">{p.piecesSold} pcs</span>
                    </div>
                    <div className="h-2 bg-ledger-hairline rounded-full overflow-hidden">
                      <div
                        className={idx === 0 ? "h-full bg-ledger-gold" : "h-full bg-ledger-maroon/60"}
                        style={{ width: `${(p.piecesSold / maxSoldQty) * 100}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-ledger-panel border border-ledger-hairline rounded-sm shadow-card p-5">
            <div className="flex items-center gap-2 mb-1">
              <BarChart3 size={16} className="text-ledger-maroon" />
              <h3 className="font-display font-semibold text-ledger-ink">Profit by Product</h3>
            </div>
            <p className="text-xs text-ledger-sub mb-4">
              Sale price vs. average purchase price, per piece sold this period.
            </p>
            {profitByProduct.length === 0 ? (
              <p className="text-sm text-ledger-sub">No sales recorded for this period yet.</p>
            ) : (
              <div className="space-y-3">
                {profitByProduct.map((p) => {
                  const hasCost = p.profit !== null;
                  const widthPct = hasCost ? (Math.abs(p.profit) / maxAbsProfit) * 100 : 0;
                  const positive = hasCost && p.profit >= 0;
                  return (
                    <div key={p.code}>
                      <div className="flex justify-between text-sm mb-1 gap-3">
                        <span className="text-ledger-ink truncate">{p.name}</span>
                        <span
                          className={`font-tabular font-semibold shrink-0 ${
                            !hasCost ? "text-ledger-sub" : positive ? "text-ledger-green" : "text-ledger-rust"
                          }`}
                        >
                          {hasCost ? `₹${formatINR(p.profit)}` : "No purchase data"}
                        </span>
                      </div>
                      <div className="h-2 bg-ledger-hairline rounded-full overflow-hidden">
                        {hasCost && (
                          <div
                            className={`h-full ${positive ? "bg-ledger-green" : "bg-ledger-rust"}`}
                            style={{ width: `${widthPct}%` }}
                          />
                        )}
                      </div>
                    </div>
                  );
                })}
                <div className="pt-2 mt-1 border-t border-ledger-hairline flex justify-between text-sm">
                  <span className="font-semibold text-ledger-sub">Total unit-cost profit</span>
                  <span
                    className={`font-tabular font-bold ${
                      totalUnitCostProfit >= 0 ? "text-ledger-green" : "text-ledger-rust"
                    }`}
                  >
                    ₹{formatINR(totalUnitCostProfit)}
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}