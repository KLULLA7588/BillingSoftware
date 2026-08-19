import React from "react";
import {
  PackageSearch,
  TrendingUp,
  FileInput,
  FileOutput,
  History,
} from "lucide-react";

const NAV = [
  { id: "stock", label: "Stock Maintenance", tag: "Stock", icon: PackageSearch },
  { id: "analytics", label: "Profit Analytics", tag: "Profit", icon: TrendingUp },
  { id: "purchase", label: "Purchase Bill", tag: "Inward", icon: FileInput },
  { id: "sales", label: "Sales Bill", tag: "Outward", icon: FileOutput },
  { id: "history", label: "History & Export", tag: "Records", icon: History },
];

export default function Sidebar({ active, onNavigate, mobileOpen, setMobileOpen }) {
  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 bg-black/40 z-30 md:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}
      <aside
        className={`fixed md:sticky top-0 h-screen w-72 bg-ledger-panel flex flex-col z-40 transition-transform duration-200 border-r border-ledger-hairline
        ${mobileOpen ? "translate-x-0" : "-translate-x-full"} md:translate-x-0`}
      >
        {/* bound spine */}
        <div className="absolute left-0 top-0 bottom-0 w-2 bg-ledger-maroon" />

        <div className="pl-8 pr-5 pt-8 pb-6 border-b border-ledger-hairline">
          <div className="text-[10px] tracking-[0.2em] uppercase text-ledger-sub mb-1">Shakti &amp; Invoicing</div>
          <div className="font-display font-semibold text-2xl text-ledger-maroon leading-tight">
            ShivShakti
          </div>
          <div className="text-xs text-ledger-sub mt-1">Billing &amp; Inventory Register</div>
        </div>

        <nav className="flex-1 pl-8 pr-4 py-3 overflow-y-auto">
          {NAV.map((item) => {
            const Icon = item.icon;
            const isActive = active === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  onNavigate(item.id);
                  setMobileOpen(false);
                }}
                className={`group w-full flex items-center gap-3 py-3.5 text-left border-b border-ledger-hairline/70 relative transition-colors
                ${isActive ? "" : "hover:bg-ledger-maroon/[0.03]"}`}
              >
                {isActive && (
                  <span className="absolute -left-8 top-0 bottom-0 w-[3px] bg-ledger-maroon" />
                )}
                <Icon
                  size={17}
                  className={isActive ? "text-ledger-maroon" : "text-ledger-sub group-hover:text-ledger-maroon"}
                />
                <div className="flex-1 min-w-0">
                  <div
                    className={`text-sm leading-tight ${
                      isActive ? "font-semibold text-ledger-maroon" : "text-ledger-ink"
                    }`}
                  >
                    {item.label}
                  </div>
                </div>
                {isActive && (
                  <span className="text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded-sm border border-ledger-gold text-ledger-goldDark bg-ledger-gold/10">
                    {item.tag}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="pl-8 pr-5 py-4 border-t border-ledger-hairline text-[11px] text-ledger-sub">
          Works fully offline — every entry stays on this device.
        </div>
      </aside>
    </>
  );
}
