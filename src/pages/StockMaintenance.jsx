import React, { useEffect, useState } from "react";
import { AlertTriangle, Pencil, Check, X } from "lucide-react";
import TopBar from "../components/TopBar";
import { db } from "../db";
import { PRODUCTS } from "../data/products";
import { piecesToBoxes, piecesRemainder, boxesToPieces } from "../utils/calculations";

export default function StockMaintenance({ onMenu, refreshKey }) {
  const [stock, setStock] = useState({});
  const [editing, setEditing] = useState(null); // productCode being edited
  const [editBoxes, setEditBoxes] = useState(0);
  const [editLoose, setEditLoose] = useState(0);

  const load = async () => {
    const rows = await db.stock.toArray();
    const map = {};
    rows.forEach((r) => (map[r.productCode] = r.pieces));
    setStock(map);
  };

  useEffect(() => {
    load();
  }, [refreshKey]);

  const startEdit = (product) => {
    const pieces = stock[product.code] || 0;
    setEditing(product.code);
    setEditBoxes(piecesToBoxes(pieces, product.packSize));
    setEditLoose(piecesRemainder(pieces, product.packSize));
  };

  const saveEdit = async (product) => {
    const totalPieces = boxesToPieces(Number(editBoxes) || 0, product.packSize) + (Number(editLoose) || 0);
    await db.stock.put({ productCode: product.code, pieces: totalPieces });
    setEditing(null);
    load();
  };

  return (
    <div>
      <TopBar
        title="Stock Maintenance"
        subtitle="Live inventory across all 6 catalog items — updates automatically with every bill."
        onMenu={onMenu}
      />
      <div className="px-5 md:px-8 pb-10">
        <div className="bg-ledger-panel border border-ledger-hairline rounded-sm shadow-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-ledger-maroon text-white text-left text-xs uppercase tracking-wide">
                  <th className="px-4 py-3 font-medium">Code</th>
                  <th className="px-4 py-3 font-medium">Product</th>
                  <th className="px-4 py-3 font-medium">HSN</th>
                  <th className="px-4 py-3 font-medium text-right">Boxes / CTN</th>
                  <th className="px-4 py-3 font-medium text-right">Loose Pcs</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium text-right">Edit</th>
                </tr>
              </thead>
              <tbody>
                {PRODUCTS.map((p, idx) => {
                  const pieces = stock[p.code] || 0;
                  const boxes = piecesToBoxes(pieces, p.packSize);
                  const loose = piecesRemainder(pieces, p.packSize);
                  const isLow = boxes < p.lowStockBoxes;
                  const isEditing = editing === p.code;
                  return (
                    <tr
                      key={p.code}
                      className={`${idx % 2 ? "bg-ledger-paper/40" : "bg-white"} border-t border-ledger-hairline`}
                    >
                      <td className="px-4 py-3 font-tabular text-ledger-sub">{p.code}</td>
                      <td className="px-4 py-3 font-medium text-ledger-ink">
                        {p.name}
                        <div className="text-xs text-ledger-sub">{p.packSize} pcs / {p.unit}</div>
                      </td>
                      <td className="px-4 py-3 font-tabular text-ledger-sub">{p.hsn}</td>
                      <td className="px-4 py-3 text-right font-tabular">
                        {isEditing ? (
                          <input
                            type="number"
                            value={editBoxes}
                            onChange={(e) => setEditBoxes(e.target.value)}
                            className="w-20 border border-ledger-hairline rounded px-2 py-1 text-right"
                          />
                        ) : (
                          boxes
                        )}
                      </td>
                      <td className="px-4 py-3 text-right font-tabular">
                        {isEditing ? (
                          <input
                            type="number"
                            value={editLoose}
                            onChange={(e) => setEditLoose(e.target.value)}
                            className="w-20 border border-ledger-hairline rounded px-2 py-1 text-right"
                          />
                        ) : (
                          loose
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {isLow ? (
                          <span className="inline-flex items-center gap-1 text-ledger-rust text-xs font-semibold bg-ledger-rust/10 px-2 py-1 rounded">
                            <AlertTriangle size={12} /> Low Stock
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-ledger-green text-xs font-semibold bg-ledger-green/10 px-2 py-1 rounded">
                            In Stock
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {isEditing ? (
                          <div className="flex items-center justify-end gap-1">
                            <button
                              onClick={() => saveEdit(p)}
                              className="w-7 h-7 rounded bg-ledger-green/10 text-ledger-green flex items-center justify-center"
                            >
                              <Check size={14} />
                            </button>
                            <button
                              onClick={() => setEditing(null)}
                              className="w-7 h-7 rounded bg-ledger-rust/10 text-ledger-rust flex items-center justify-center"
                            >
                              <X size={14} />
                            </button>
                          </div>
                        ) : (
                          <button
                            onClick={() => startEdit(p)}
                            className="w-7 h-7 rounded border border-ledger-hairline flex items-center justify-center text-ledger-sub hover:text-ledger-ink ml-auto"
                          >
                            <Pencil size={13} />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}