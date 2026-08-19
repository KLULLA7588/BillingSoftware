import React from "react";

export default function StatCard({ label, value, sub, tone = "ink", icon: Icon }) {
  const toneClass =
    tone === "green" ? "text-ledger-green" : tone === "rust" ? "text-ledger-rust" : "text-ledger-ink";
  return (
    <div className="bg-ledger-panel border border-ledger-hairline rounded-sm p-5 shadow-card relative overflow-hidden">
      <div className="absolute top-0 left-0 w-full h-[3px] bg-ledger-maroon/80" />
      <div className="flex items-center justify-between mb-2.5">
        <span className="text-[11px] uppercase tracking-[0.14em] text-ledger-sub font-medium">{label}</span>
        {Icon && <Icon size={16} className="text-ledger-sub" />}
      </div>
      <div className={`font-tabular text-[26px] leading-none font-semibold ${toneClass}`}>{value}</div>
      {sub && <div className="text-xs text-ledger-sub mt-2">{sub}</div>}
    </div>
  );
}
