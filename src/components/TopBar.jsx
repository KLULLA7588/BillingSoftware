import React from "react";
import { Menu } from "lucide-react";

const today = new Date().toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });

export default function TopBar({ title, subtitle, onMenu }) {
  return (
    <div className="px-5 md:px-10 pt-7 pb-5 no-print">
      <div className="flex items-start gap-3">
        <button
          onClick={onMenu}
          className="md:hidden w-9 h-9 mt-0.5 rounded-sm border border-ledger-hairline flex items-center justify-center bg-ledger-panel shrink-0"
        >
          <Menu size={18} />
        </button>
        <div className="flex-1 flex items-end justify-between gap-4 flex-wrap">
          <div>
            <div className="text-[10px] uppercase tracking-[0.2em] text-ledger-sub mb-1">Ledger Entry</div>
            <h1 className="font-display font-semibold text-[26px] md:text-[30px] text-ledger-ink leading-tight">
              {title}
            </h1>
            {subtitle && <p className="text-sm text-ledger-sub mt-1 max-w-xl">{subtitle}</p>}
          </div>
          <div className="text-right hidden sm:block">
            <div className="text-[10px] uppercase tracking-[0.2em] text-ledger-sub">Today</div>
            <div className="font-tabular text-sm text-ledger-maroon font-medium">{today}</div>
          </div>
        </div>
      </div>
      <div className="mt-5 h-px bg-ledger-hairline" />
    </div>
  );
}
