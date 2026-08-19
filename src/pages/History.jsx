import React, { useEffect, useMemo, useState } from "react";
import { FileSpreadsheet, FileDown, Eye, Trash2, Briefcase, AlertTriangle, X, CheckCircle } from "lucide-react";
import TopBar from "../components/TopBar";
import { db, adjustStock } from "../db";
import { formatINR } from "../utils/calculations";
import { exportBillsToExcel, exportToCaExcel } from "../utils/excelExport";
import { exportNodeToPdf } from "../utils/pdfExport";

function inRange(dateStr, filter) {
  const d = new Date(dateStr);
  if (filter.mode === "day") {
    if (!filter.day) return true;
    return dateStr === filter.day;
  }
  if (filter.mode === "month") {
    const now = filter.month ? new Date(filter.month + "-01") : new Date();
    return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
  }
  if (filter.mode === "year") {
    const y = filter.year ? Number(filter.year) : new Date().getFullYear();
    return d.getFullYear() === y;
  }
  return true;
}

export default function History({ onMenu, refreshKey }) {
  const [tab, setTab] = useState("sales");
  const [sales, setSales] = useState([]);
  const [purchases, setPurchases] = useState([]);
  const [filter, setFilter] = useState({ mode: "month", day: "", month: "", year: "" });
  const [viewing, setViewing] = useState(null);

  // In-app dialog & notification states
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [toast, setToast] = useState(null);

  const showToast = (message, type = "info") => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3500);
  };

  const loadData = async () => {
    setSales(await db.sales.orderBy("id").reverse().toArray());
    setPurchases(await db.purchases.orderBy("id").reverse().toArray());
  };

  useEffect(() => {
    loadData();
  }, [refreshKey]);

  const rows = tab === "sales" ? sales : purchases;
  const filtered = useMemo(() => rows.filter((r) => inRange(r.date, filter)), [rows, filter]);

  // Handle bill deletion with stock reversal
  const confirmDelete = async () => {
    if (!deleteTarget) return;
    const isSale = tab === "sales";
    const record = deleteTarget;

    try {
      if (isSale) {
        await db.sales.delete(record.id);
      } else {
        await db.purchases.delete(record.id);
      }

      if (record.items && Array.isArray(record.items)) {
        for (const item of record.items) {
          const qty = Number(item.qty ?? item.billedQty ?? 0);
          const packSize = Number(item.packSize || 1);
          const totalPieces = qty * packSize;

          if (totalPieces > 0) {
            await adjustStock(item.productCode, isSale ? totalPieces : -totalPieces);
          }
        }
      }

      await loadData();
      showToast(`Bill ${record.billNo} deleted and inventory stock updated.`, "success");
    } catch (err) {
      console.error("Failed to delete bill:", err);
      showToast("Error deleting bill. Please try again.", "error");
    } finally {
      setDeleteTarget(null);
    }
  };

  // Export to CA in exact formatted Excel structure
  const handleExportCA = () => {
    if (filtered.length === 0) {
      showToast("No records in the selected range to export.", "error");
      return;
    }
    exportToCaExcel(filtered, tab);
    showToast(`CA ${tab === "sales" ? "Sales" : "Purchase"} Register exported successfully!`, "success");
  };

  const exportExcel = () => {
    if (filtered.length === 0) {
      showToast("No records in the selected range to export.", "error");
      return;
    }
    const data = filtered.map((r) => ({
      Date: r.date,
      "Bill No": r.billNo,
      "Party Name": tab === "sales" ? r.customerName : r.supplierName,
      "Taxable Value": r.subTotal,
      CGST: r.cgstTotal,
      SGST: r.sgstTotal,
      "Round Off": r.roundOff || 0,
      "Grand Total": r.grandTotal,
    }));
    exportBillsToExcel(data, `${tab}-history-${new Date().toISOString().slice(0, 10)}`);
    showToast("Standard Excel report exported.", "success");
  };

  const exportBatchPdf = async () => {
    const node = document.getElementById("history-print-area");
    if (node) await exportNodeToPdf(node, `${tab}-report`);
  };

  return (
    <div className="relative min-h-screen">
      <TopBar title="History & Export" subtitle="Browse past bills, filter by period, and export clean reports." onMenu={onMenu} />

      {/* Styled In-App Toast Notification */}
      {toast && (
        <div className="fixed top-5 right-5 z-50 animate-in fade-in slide-in-from-top-4 duration-300">
          <div
            className={`flex items-center gap-3 px-4 py-3 rounded-lg shadow-xl border text-xs font-semibold ${
              toast.type === "error"
                ? "bg-red-50 border-red-200 text-red-800"
                : toast.type === "success"
                ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                : "bg-gray-900 border-gray-700 text-white"
            }`}
          >
            {toast.type === "success" && <CheckCircle size={16} className="text-emerald-600" />}
            {toast.type === "error" && <AlertTriangle size={16} className="text-red-600" />}
            <span>{toast.message}</span>
            <button onClick={() => setToast(null)} className="ml-2 opacity-60 hover:opacity-100">
              <X size={14} />
            </button>
          </div>
        </div>
      )}

      <div className="px-5 md:px-8 pb-10 space-y-5">
        {/* Top Control Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            {["sales", "purchase"].map((t) => (
              <button
                key={t}
                onClick={() => setTab(t)}
                className={`px-4 py-2 rounded-md text-sm font-medium border ${
                  tab === t ? "bg-ledger-maroon text-white border-ledger-maroon" : "bg-white text-ledger-sub border-ledger-hairline"
                }`}
              >
                {t === "sales" ? "Sales History" : "Purchase History"}
              </button>
            ))}
          </div>

          {/* Export Buttons */}
          <div className="flex flex-wrap items-center gap-2 no-print">
            <button
              onClick={handleExportCA}
              className="flex items-center gap-1.5 bg-[#1e40af] hover:bg-[#1e3a8a] text-white px-3.5 py-2 rounded-md text-sm font-medium shadow-sm transition"
              title="Export Bill-wise Register formatted for CA"
            >
              <Briefcase size={15} /> Export to CA
            </button>
            <button
              onClick={exportExcel}
              className="flex items-center gap-1.5 bg-ledger-green hover:opacity-90 text-white px-3.5 py-2 rounded-md text-sm font-medium shadow-sm transition"
            >
              <FileSpreadsheet size={15} /> Export to Excel
            </button>
            <button
              onClick={exportBatchPdf}
              className="flex items-center gap-1.5 bg-white hover:bg-ledger-paper border border-ledger-hairline px-3.5 py-2 rounded-md text-sm font-medium shadow-sm transition"
            >
              <FileDown size={15} /> Export PDF
            </button>
          </div>
        </div>

        {/* Date Filter Bar */}
        <div className="flex flex-wrap items-center gap-2 no-print">
          {["day", "month", "year"].map((m) => (
            <button
              key={m}
              onClick={() => setFilter((f) => ({ ...f, mode: m }))}
              className={`px-3 py-1.5 rounded-md text-sm font-medium border ${
                filter.mode === m ? "bg-ledger-gold text-ledger-maroon border-ledger-gold" : "bg-white text-ledger-sub border-ledger-hairline"
              }`}
            >
              {m === "day" ? "Single Day" : m === "month" ? "Monthly" : "Yearly"}
            </button>
          ))}
          {filter.mode === "day" && (
            <input type="date" value={filter.day} onChange={(e) => setFilter((f) => ({ ...f, day: e.target.value }))} className="border border-ledger-hairline rounded px-2 py-1.5 text-sm bg-white" />
          )}
          {filter.mode === "month" && (
            <input type="month" value={filter.month} onChange={(e) => setFilter((f) => ({ ...f, month: e.target.value }))} className="border border-ledger-hairline rounded px-2 py-1.5 text-sm bg-white" />
          )}
          {filter.mode === "year" && (
            <input type="number" placeholder={String(new Date().getFullYear())} value={filter.year} onChange={(e) => setFilter((f) => ({ ...f, year: e.target.value }))} className="border border-ledger-hairline rounded px-2 py-1.5 text-sm w-28 bg-white" />
          )}
        </div>

        {/* History Table */}
        <div id="history-print-area" className="bg-ledger-panel border border-ledger-hairline rounded-sm shadow-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-ledger-maroon text-white text-left text-xs uppercase tracking-wide">
                  <th className="px-4 py-3">Bill No</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">{tab === "sales" ? "Customer" : "Supplier"}</th>
                  <th className="px-4 py-3 text-right">Taxable Value</th>
                  <th className="px-4 py-3 text-right">CGST</th>
                  <th className="px-4 py-3 text-right">SGST</th>
                  <th className="px-4 py-3 text-right">Grand Total</th>
                  <th className="px-4 py-3 no-print text-center w-24">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={8} className="px-4 py-8 text-center text-ledger-sub text-sm">
                      No bills found for this period.
                    </td>
                  </tr>
                )}
                {filtered.map((r, idx) => (
                  <tr key={r.id} className={`${idx % 2 ? "bg-ledger-paper/40" : "bg-white"} border-t border-ledger-hairline`}>
                    <td className="px-4 py-3 font-tabular font-semibold text-ledger-ink">{r.billNo}</td>
                    <td className="px-4 py-3 font-tabular">{r.date}</td>
                    <td className="px-4 py-3">{tab === "sales" ? r.customerName : r.supplierName}</td>
                    <td className="px-4 py-3 text-right font-tabular">{formatINR(r.subTotal)}</td>
                    <td className="px-4 py-3 text-right font-tabular">{formatINR(r.cgstTotal)}</td>
                    <td className="px-4 py-3 text-right font-tabular">{formatINR(r.sgstTotal)}</td>
                    <td className="px-4 py-3 text-right font-tabular font-semibold">{formatINR(r.grandTotal)}</td>
                    <td className="px-4 py-3 no-print text-center">
                      <div className="flex items-center justify-center gap-3">
                        <button onClick={() => setViewing(r)} className="text-ledger-maroon hover:opacity-75 transition-opacity" title="View Bill">
                          <Eye size={16} />
                        </button>
                        <button onClick={() => setDeleteTarget(r)} className="text-ledger-rust hover:text-red-700 transition-colors" title="Delete Bill">
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
              {filtered.length > 0 && (
                <tfoot>
                  <tr className="border-t-2 border-ledger-ink font-tabular">
                    <td colSpan={3} className="px-4 py-3 text-right font-semibold text-ledger-sub">Period Total</td>
                    <td className="px-4 py-3 text-right font-semibold">{formatINR(filtered.reduce((s, r) => s + r.subTotal, 0))}</td>
                    <td className="px-4 py-3 text-right font-semibold">{formatINR(filtered.reduce((s, r) => s + r.cgstTotal, 0))}</td>
                    <td className="px-4 py-3 text-right font-semibold">{formatINR(filtered.reduce((s, r) => s + r.sgstTotal, 0))}</td>
                    <td className="px-4 py-3 text-right font-bold text-ledger-goldDark">{formatINR(filtered.reduce((s, r) => s + r.grandTotal, 0))}</td>
                    <td className="no-print"></td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        </div>
      </div>

      {/* Styled Delete Confirmation Dialog */}
      {deleteTarget && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full p-6 space-y-4 animate-in fade-in zoom-in-95 duration-200 border border-gray-100">
            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-full bg-red-100 text-red-600 flex items-center justify-center flex-shrink-0">
                <AlertTriangle size={22} />
              </div>
              <div>
                <h3 className="font-bold text-gray-900 text-base">Delete {tab === "sales" ? "Sales" : "Purchase"} Bill?</h3>
                <p className="text-xs text-gray-500 mt-0.5">This action cannot be undone.</p>
              </div>
            </div>

            <p className="text-xs text-gray-600 leading-relaxed bg-gray-50 p-3 rounded-lg border border-gray-100">
              Are you sure you want to permanently delete bill <strong>{deleteTarget.billNo}</strong>? Inventory stock will be automatically reversed.
            </p>

            <div className="flex justify-end gap-2.5 pt-2">
              <button
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 text-xs font-semibold text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg transition"
              >
                Cancel
              </button>
              <button
                onClick={confirmDelete}
                className="px-4 py-2 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg shadow-sm transition"
              >
                Yes, Delete Bill
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bill View Modal */}
      {viewing && <BillModal bill={viewing} kind={tab} onClose={() => setViewing(null)} />}
    </div>
  );
}

function BillModal({ bill, kind, onClose }) {
  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 no-print" onClick={onClose}>
      <div
        className="bg-white rounded-lg shadow-2xl max-w-2xl w-full max-h-[85vh] overflow-y-auto p-6 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b pb-3">
          <div>
            <h3 className="font-bold text-lg text-ledger-ink">{bill.billNo}</h3>
            <p className="text-xs text-ledger-sub mt-0.5">
              {bill.date} · {kind === "sales" ? bill.customerName : bill.supplierName}
            </p>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
            <X size={20} />
          </button>
        </div>

        <table className="w-full text-xs">
          <thead>
            <tr className="text-left uppercase text-ledger-sub border-b border-ledger-hairline pb-2 font-semibold">
              <th className="py-2">Item</th>
              <th className="py-2 text-right">Qty</th>
              <th className="py-2 text-right">Rate</th>
              <th className="py-2 text-right">Total</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {bill.items.map((it, i) => (
              <tr key={i}>
                <td className="py-2.5 text-gray-800 font-medium">{it.productName}</td>
                <td className="py-2.5 text-right font-tabular">{it.qty ?? it.billedQty}</td>
                <td className="py-2.5 text-right font-tabular">{formatINR(it.rate ?? it.baseRate)}</td>
                <td className="py-2.5 text-right font-tabular font-semibold">{formatINR(it.totalAmount)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="text-right font-tabular text-base font-bold text-ledger-maroon pt-2 border-t">
          Grand Total: ₹{formatINR(bill.grandTotal)}
        </div>
        <button onClick={onClose} className="w-full bg-ledger-maroon hover:bg-[#660000] text-white py-2 rounded-lg text-xs font-semibold transition">
          Close
        </button>
      </div>
    </div>
  );
}