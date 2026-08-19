import React, { useState } from "react";
import { Plus, Trash2, Save, FileDown, AlertTriangle, X } from "lucide-react";
import TopBar from "../components/TopBar";
import { PRODUCTS, getProduct } from "../data/products";
import { round2, formatINR } from "../utils/calculations";
import { db, adjustStock, nextBillNo } from "../db";
import { exportNodeToPdf } from "../utils/pdfExport";

const GST_STATES = {
  "01": "Jammu & Kashmir", "02": "Himachal Pradesh", "03": "Punjab",
  "04": "Chandigarh", "05": "Uttarakhand", "06": "Haryana", "07": "Delhi",
  "08": "Rajasthan", "09": "Uttar Pradesh", "10": "Bihar", "11": "Sikkim",
  "12": "Arunachal Pradesh", "13": "Nagaland", "14": "Manipur", "15": "Mizoram",
  "16": "Tripura", "17": "Meghalaya", "18": "Assam", "19": "West Bengal",
  "20": "Jharkhand", "21": "Odisha", "22": "Chhattisgarh", "23": "Madhya Pradesh",
  "24": "Gujarat", "27": "Maharashtra", "29": "Karnataka", "30": "Goa",
  "32": "Kerala", "33": "Tamil Nadu", "36": "Telangana", "37": "Andhra Pradesh",
};

const RECEIVER = {
  name: "SHIVSHAKTI ENTERPRISES",
  address: "Shanti Niwas, Plot No. 07, Shambhunath Coop Society, Shambhu Nagar, Near Shende Gate, Chakki, Nagpur, Maharashtra – 440020",
  gstin: "27BVEPM9063K1Z1",
  pan: "BVEPM9063K",
  state: "Maharashtra",
  stateCode: "27",
};

const emptyLine = () => ({
  id: crypto.randomUUID(),
  productCode: PRODUCTS[0]?.code || "",
  shippedQty: 0,
  discountQty: 0,
  baseRate: PRODUCTS[0]?.rate || 0,
});

const emptyHeader = () => ({
  irn: "",
  ackNo: "",
  supplierName: "",
  supplierAddress: "",
  supplierGSTIN: "",
  invoiceNo: "",
  ewayBillNo: "",
  dispatchedFrom: "",
  termsOfDelivery: "",
  date: new Date().toISOString().slice(0, 10),
});

export default function PurchaseBill({ onMenu, onSaved }) {
  const [header, setHeader] = useState(emptyHeader());
  const [lines, setLines] = useState([emptyLine()]);
  const [savedBillNo, setSavedBillNo] = useState(null);
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState(null);

  const updateLine = (id, patch) => {
    setLines((ls) => ls.map((l) => (l.id === id ? { ...l, ...patch } : l)));
  };

  const addLine = () => setLines((ls) => [...ls, emptyLine()]);
  const removeLine = (id) => setLines((ls) => (ls.length > 1 ? ls.filter((l) => l.id !== id) : ls));

  const computed = lines.map((l) => {
    const product = getProduct(l.productCode);
    const billedQty = Math.max(0, Number(l.shippedQty || 0) - Number(l.discountQty || 0));
    const assessedValue = round2(billedQty * Number(l.baseRate || 0));
    const half = (product?.gstRate || 5) / 2;
    const cgst = round2(assessedValue * (half / 100));
    const sgst = round2(assessedValue * (half / 100));
    const total = round2(assessedValue + cgst + sgst);
    const rateInclTax = round2(Number(l.baseRate || 0) * (1 + (product?.gstRate || 5) / 100));
    const packSize = product?.packSize || 1;
    return {
      ...l,
      product,
      billedQty,
      assessedValue,
      cgst,
      sgst,
      total,
      rateInclTax,
      packSize,
      totalPieces: billedQty * packSize,
    };
  });

  const subTotal = round2(computed.reduce((s, l) => s + l.assessedValue, 0));
  const cgstTotal = round2(computed.reduce((s, l) => s + l.cgst, 0));
  const sgstTotal = round2(computed.reduce((s, l) => s + l.sgst, 0));
  const grandTotal = round2(subTotal + cgstTotal + sgstTotal);
  const totalBilledQty = computed.reduce((s, l) => s + l.billedQty, 0);

  const supplierStateCode = header.supplierGSTIN?.trim().slice(0, 2) || "";
  const supplierStateName = GST_STATES[supplierStateCode] || "";
  const supplierPAN = header.supplierGSTIN?.trim().length >= 12 ? header.supplierGSTIN.trim().slice(2, 12) : "";

  const resetForm = () => {
    setHeader(emptyHeader());
    setLines([emptyLine()]);
  };

  const save = async () => {
    if (!header.supplierName.trim()) {
      setErrorMessage("Please enter the supplier name before saving.");
      return;
    }
    setSaving(true);
    try {
      const billNo = await nextBillNo("purchase");
      const record = {
        billNo,
        date: header.date,
        supplierName: header.supplierName,
        supplierAddress: header.supplierAddress,
        supplierGSTIN: header.supplierGSTIN,
        invoiceNo: header.invoiceNo,
        irn: header.irn,
        ackNo: header.ackNo,
        ewayBillNo: header.ewayBillNo,
        dispatchedFrom: header.dispatchedFrom,
        termsOfDelivery: header.termsOfDelivery,
        items: computed.map((l) => ({
          productCode: l.productCode,
          productName: l.product?.name,
          shippedQty: Number(l.shippedQty || 0),
          discountQty: Number(l.discountQty || 0),
          billedQty: l.billedQty,
          baseRate: Number(l.baseRate || 0),
          gstRate: l.product?.gstRate,
          assessedValue: l.assessedValue,
          cgstAmt: l.cgst,
          sgstAmt: l.sgst,
          totalAmount: l.total,
        })),
        subTotal,
        cgstTotal,
        sgstTotal,
        grandTotal,
      };
      await db.purchases.add(record);
      for (const l of computed) {
        if (l.billedQty > 0) {
          await adjustStock(l.productCode, l.billedQty * (l.product?.packSize || 1));
        }
      }
      setSavedBillNo(billNo);
      onSaved?.();
      resetForm();
    } finally {
      setSaving(false);
    }
  };

  const exportPdf = async () => {
    const node = document.getElementById("purchase-print-area");
    if (node) await exportNodeToPdf(node, `Purchase-${header.invoiceNo || "bill"}`);
  };

  return (
    <div className="relative">
      <TopBar
        title="Purchase Bill"
        subtitle="Record an inward supplier invoice — stock is credited automatically."
        onMenu={onMenu}
      />

      {/* In-app error notification replacing browser alert */}
      {errorMessage && (
        <div className="fixed top-5 right-5 z-50 animate-in fade-in slide-in-from-top-4 duration-300">
          <div className="flex items-center gap-3 bg-red-50 border border-red-200 text-red-800 px-4 py-3 rounded-lg shadow-xl text-xs font-semibold">
            <AlertTriangle size={17} className="text-red-600" />
            <span>{errorMessage}</span>
            <button onClick={() => setErrorMessage(null)} className="ml-2 text-red-400 hover:text-red-700">
              <X size={14} />
            </button>
          </div>
        </div>
      )}

      <div className="px-5 md:px-8 pb-10 space-y-5">
        {savedBillNo && (
          <div className="bg-ledger-green/10 border border-ledger-green/30 text-ledger-green text-sm rounded-md px-4 py-2.5">
            Purchase bill <strong>{savedBillNo}</strong> saved and stock updated.
          </div>
        )}

        <div className="bg-ledger-panel border border-ledger-hairline rounded-sm shadow-card p-5 space-y-5">
          <div className="flex items-center justify-between border-b border-ledger-hairline pb-3">
            <div>
              <h2 className="font-display font-bold text-lg text-ledger-maroon">Purchase / Tax Invoice</h2>
              <p className="text-xs text-ledger-sub mt-0.5">Inward supplier invoice — recorded against stock</p>
            </div>
            <div className="text-xs font-tabular text-ledger-sub text-right leading-tight">
              (Original for Recipient)
              <br />
              Rule 46, CGST Rules 2017
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Field label="IRN" value={header.irn} onChange={(v) => setHeader((h) => ({ ...h, irn: v }))} />
            <Field label="Ack No" value={header.ackNo} onChange={(v) => setHeader((h) => ({ ...h, ackNo: v }))} />
            <Field label="Supplier Name" required value={header.supplierName} onChange={(v) => setHeader((h) => ({ ...h, supplierName: v }))} />
            <Field label="Supplier GSTIN" value={header.supplierGSTIN} onChange={(v) => setHeader((h) => ({ ...h, supplierGSTIN: v }))} />
            <div className="sm:col-span-2">
              <Field label="Supplier Address" value={header.supplierAddress} onChange={(v) => setHeader((h) => ({ ...h, supplierAddress: v }))} />
            </div>
            <Field label="Invoice No" value={header.invoiceNo} onChange={(v) => setHeader((h) => ({ ...h, invoiceNo: v }))} />
            <Field label="Invoice Date" type="date" value={header.date} onChange={(v) => setHeader((h) => ({ ...h, date: v }))} />
            <Field label="e-Way Bill No" value={header.ewayBillNo} onChange={(v) => setHeader((h) => ({ ...h, ewayBillNo: v }))} />
            <Field label="Dispatched From" value={header.dispatchedFrom} onChange={(v) => setHeader((h) => ({ ...h, dispatchedFrom: v }))} />
            <Field label="Terms of Delivery" value={header.termsOfDelivery} onChange={(v) => setHeader((h) => ({ ...h, termsOfDelivery: v }))} />
          </div>

          <div className="border border-ledger-hairline rounded-md p-4 bg-ledger-paper/40">
            <div className="text-[11px] font-semibold text-ledger-sub uppercase tracking-wide mb-1.5">
              Receiver (Bill To / Ship To)
            </div>
            <div className="font-display font-semibold text-ledger-ink">{RECEIVER.name}</div>
            <p className="text-xs text-ledger-sub mt-1 max-w-xl">{RECEIVER.address}</p>
            <div className="flex flex-wrap gap-x-5 gap-y-1 mt-2 text-xs font-tabular text-ledger-sub">
              <span>GSTIN/UIN: {RECEIVER.gstin}</span>
              <span>PAN: {RECEIVER.pan}</span>
              <span>State: {RECEIVER.state} (Code: {RECEIVER.stateCode})</span>
            </div>
          </div>

          <div className="overflow-x-auto border border-ledger-hairline rounded-md">
            <table className="w-full text-sm min-w-[900px]">
              <thead>
                <tr className="bg-ledger-maroon text-white text-left text-xs uppercase tracking-wide">
                  <th className="px-3 py-2.5">Item</th>
                  <th className="px-3 py-2.5 text-right">Shipped Qty</th>
                  <th className="px-3 py-2.5 text-right">Discount Qty</th>
                  <th className="px-3 py-2.5 text-right">Billed Qty</th>
                  <th className="px-3 py-2.5 text-right">Base Rate</th>
                  <th className="px-3 py-2.5 text-right">GST %</th>
                  <th className="px-3 py-2.5 text-right">Assessed Value</th>
                  <th className="px-3 py-2.5 text-right">CGST</th>
                  <th className="px-3 py-2.5 text-right">SGST</th>
                  <th className="px-3 py-2.5 text-right">Total</th>
                  <th className="px-3 py-2.5"></th>
                </tr>
              </thead>
              <tbody>
                {computed.map((l) => (
                  <tr key={l.id} className="border-t border-ledger-hairline">
                    <td className="px-3 py-2">
                      <select
                        value={l.productCode}
                        onChange={(e) => {
                          const p = getProduct(e.target.value);
                          updateLine(l.id, { productCode: e.target.value, baseRate: p?.rate || 0 });
                        }}
                        className="border border-ledger-hairline rounded px-2 py-1.5 w-56 bg-white"
                      >
                        {PRODUCTS.map((p) => (
                          <option key={p.code} value={p.code}>
                            {p.code} — {p.name}
                          </option>
                        ))}
                      </select>
                      <div className="text-[11px] text-ledger-sub mt-0.5">
                        Unit: {l.product?.unit} ({l.product?.packSize} pcs)
                      </div>
                    </td>
                    <td className="px-3 py-2 text-right">
                      <NumInput value={l.shippedQty} onChange={(v) => updateLine(l.id, { shippedQty: v })} />
                    </td>
                    <td className="px-3 py-2 text-right">
                      <NumInput value={l.discountQty} onChange={(v) => updateLine(l.id, { discountQty: v })} />
                    </td>
                    <td className="px-3 py-2 text-right font-tabular">{l.billedQty}</td>
                    <td className="px-3 py-2 text-right">
                      <NumInput value={l.baseRate} onChange={(v) => updateLine(l.id, { baseRate: v })} decimals />
                    </td>
                    <td className="px-3 py-2 text-right font-tabular">{l.product?.gstRate}%</td>
                    <td className="px-3 py-2 text-right font-tabular">{formatINR(l.assessedValue)}</td>
                    <td className="px-3 py-2 text-right font-tabular">{formatINR(l.cgst)}</td>
                    <td className="px-3 py-2 text-right font-tabular">{formatINR(l.sgst)}</td>
                    <td className="px-3 py-2 text-right font-tabular font-semibold">{formatINR(l.total)}</td>
                    <td className="px-3 py-2">
                      <button onClick={() => removeLine(l.id)} className="text-ledger-rust">
                        <Trash2 size={15} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-ledger-ink font-tabular">
                  <td colSpan={6} className="px-3 py-2.5 text-right font-semibold text-ledger-sub">Totals</td>
                  <td className="px-3 py-2.5 text-right font-semibold">{formatINR(subTotal)}</td>
                  <td className="px-3 py-2.5 text-right font-semibold">{formatINR(cgstTotal)}</td>
                  <td className="px-3 py-2.5 text-right font-semibold">{formatINR(sgstTotal)}</td>
                  <td className="px-3 py-2.5 text-right font-bold text-ledger-goldDark">{formatINR(grandTotal)}</td>
                  <td></td>
                </tr>
              </tfoot>
            </table>
          </div>

          <button onClick={addLine} className="flex items-center gap-1.5 text-sm text-ledger-maroon font-medium">
            <Plus size={15} /> Add item line
          </button>
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            onClick={save}
            disabled={saving}
            className="flex items-center gap-2 bg-ledger-maroon text-white px-4 py-2.5 rounded-md text-sm font-medium disabled:opacity-60"
          >
            <Save size={16} /> {saving ? "Saving…" : "Save Purchase Bill"}
          </button>
          <button
            onClick={exportPdf}
            className="flex items-center gap-2 bg-white border border-ledger-hairline px-4 py-2.5 rounded-md text-sm font-medium text-ledger-ink hover:bg-ledger-paper"
          >
            <FileDown size={16} /> Export PDF
          </button>
        </div>

        {/* PDF Print Area */}
        <div style={{ position: "absolute", left: "-9999px", top: "-9999px" }}>
          <div
            id="purchase-print-area"
            style={{
              position: "relative",
              width: "800px",
              backgroundColor: "#ffffff",
              color: "#000000",
              fontFamily: "Arial, Helvetica, sans-serif",
              fontSize: "11px",
              lineHeight: "1.35",
              boxSizing: "border-box",
              border: "1.5px solid #000000",
              margin: "0",
              padding: "0",
            }}
          >
            {/* Vector Watermark Background */}
            <div
              style={{
                position: "absolute",
                top: "55%",
                left: "50%",
                transform: "translate(-50%, -50%)",
                width: "420px",
                height: "420px",
                pointerEvents: "none",
                zIndex: "0",
                opacity: 0.08,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <svg viewBox="0 0 500 500" width="100%" height="100%" fill="#4A154B">
                <path d="M75,280 L75,340 M65,300 Q75,270 85,300 M60,290 Q50,305 60,320 M90,290 Q100,305 90,320" stroke="#4A154B" strokeWidth="6" fill="none" />
                <path d="M250,60 C230,90 270,90 250,60 Z M190,90 C180,120 220,120 200,90 Z M310,90 C320,120 280,120 300,90 Z M140,140 C140,170 180,160 160,135 Z M360,140 C360,170 320,160 340,135 Z M105,210 C110,240 150,225 130,200 Z M395,210 C390,240 350,225 370,200 Z M90,285 C100,315 140,295 120,270 Z M410,285 C400,315 360,295 380,270 Z" />
                <circle cx="250" cy="245" r="115" stroke="#4A154B" strokeWidth="12" fill="none" />
                <path d="M235,195 C230,180 250,170 240,200 Z M225,215 C215,225 215,255 240,265 C255,255 255,225 245,215 Z" />
                <path d="M190,340 C190,280 225,270 245,270 C265,270 275,285 275,340 Z" />
                <path d="M280,230 C275,215 285,205 280,225 Z M270,235 C265,245 265,270 285,275 C295,270 295,245 285,235 Z" />
                <path d="M265,340 C265,290 285,280 305,285 C320,295 320,320 320,340 Z" />
                <path d="M160,325 C210,345 250,395 250,395 C250,395 290,345 340,325 C380,310 405,340 405,340 C370,375 320,380 250,420 C180,380 130,375 95,340 C95,340 120,310 160,325 Z" />
              </svg>
            </div>

            {/* Foreground Content */}
            <div style={{ position: "relative", zIndex: "1" }}>
              <div style={{ borderBottom: "1px solid #000000", textAlign: "center", padding: "8px 10px", position: "relative" }}>
                <div style={{ fontSize: "14px", fontWeight: "bold", textTransform: "uppercase", letterSpacing: "0.5px" }}>Tax Invoice</div>
                <div style={{ fontSize: "10px", fontWeight: "bold", textTransform: "uppercase", marginTop: "2px" }}>
                  (ORIGINAL FOR RECIPIENT)
                </div>
                <div style={{ fontSize: "9px", marginTop: "2px" }}>
                  (Issued under Rule 48 of CGST Rules 2017 read with Section 31 of CGST Act 2017)
                </div>
                <div style={{ position: "absolute", right: "12px", top: "8px", fontSize: "10px", fontStyle: "italic", fontWeight: "bold" }}>
                  e-Invoice
                </div>
              </div>

              <div style={{ borderBottom: "1px solid #000000", padding: "8px 10px", fontSize: "10.5px", lineHeight: "1.5" }}>
                <div style={{ marginBottom: "3px" }}>
                  <strong>IRN : </strong>
                  <span style={{ fontFamily: "monospace", fontSize: "9.5px", wordBreak: "break-all" }}>
                    {header.irn || "—"}
                  </span>
                </div>
                <div style={{ display: "flex", gap: "40px" }}>
                  <div>
                    <strong>Ack No : </strong>
                    <span>{header.ackNo || "—"}</span>
                  </div>
                  <div>
                    <strong>Ack Date : </strong>
                    <span>{header.date || "—"}</span>
                  </div>
                </div>
              </div>

              <div style={{ display: "flex", borderBottom: "1px solid #000000", fontSize: "10.5px" }}>
                <div style={{ width: "50%", borderRight: "1px solid #000000", display: "flex", flexDirection: "column" }}>
                  <div style={{ padding: "10px 12px", borderBottom: "1px solid #000000", flex: "1" }}>
                    <div style={{ fontSize: "9px", fontStyle: "italic", marginBottom: "2px", color: "#333" }}>Supplied From (Supplier)</div>
                    <div style={{ fontWeight: "bold", fontSize: "11.5px", textTransform: "uppercase" }}>
                      {header.supplierName || "—"}
                    </div>
                    {header.supplierAddress ? (
                      <div style={{ fontSize: "10px", marginTop: "3px", lineHeight: "1.35" }}>
                        {header.supplierAddress}
                      </div>
                    ) : header.dispatchedFrom ? (
                      <div style={{ fontSize: "10px", marginTop: "3px", lineHeight: "1.35" }}>
                        {header.dispatchedFrom}
                      </div>
                    ) : null}
                    <div style={{ marginTop: "4px" }}>
                      <strong>GSTIN/UIN : </strong>
                      <span>{header.supplierGSTIN || "—"}</span>
                    </div>
                    {supplierPAN && (
                      <div>
                        <strong>PAN/IT No : </strong>
                        <span>{supplierPAN}</span>
                      </div>
                    )}
                    {(supplierStateName || supplierStateCode) && (
                      <div>
                        <strong>State Name : </strong>
                        <span>{supplierStateName || "—"}</span>
                        {supplierStateCode && (
                          <>
                            , <strong>Code : </strong>
                            <span>{supplierStateCode}</span>
                          </>
                        )}
                      </div>
                    )}
                  </div>

                  <div style={{ padding: "10px 12px", flex: "1" }}>
                    <div style={{ fontSize: "9px", fontStyle: "italic", marginBottom: "2px", color: "#333" }}>Received By (Recipient)</div>
                    <div style={{ fontWeight: "bold", fontSize: "11.5px", textTransform: "uppercase" }}>{RECEIVER.name}</div>
                    <div style={{ fontSize: "10px", marginTop: "3px", lineHeight: "1.35" }}>{RECEIVER.address}</div>
                    <div style={{ marginTop: "4px" }}>
                      <strong>GSTIN/UIN : </strong>
                      <span>{RECEIVER.gstin}</span>
                    </div>
                    <div>
                      <strong>PAN/IT No : </strong>
                      <span>{RECEIVER.pan}</span>
                    </div>
                    <div>
                      <strong>State Name : </strong>
                      <span>{RECEIVER.state}</span>, <strong>Code : </strong>
                      <span>{RECEIVER.stateCode}</span>
                    </div>
                    <div>
                      <strong>Place of Supply : </strong>Maharashtra (27)
                    </div>
                  </div>
                </div>

                <div style={{ width: "50%", display: "flex", flexDirection: "column" }}>
                  <div style={{ display: "flex", borderBottom: "1px solid #000000" }}>
                    <div style={{ width: "50%", padding: "6px 8px", borderRight: "1px solid #000000" }}>
                      <span style={{ fontSize: "9px", color: "#444", display: "block" }}>Invoice No.</span>
                      <strong>{header.invoiceNo || "—"}</strong>
                    </div>
                    <div style={{ width: "50%", padding: "6px 8px" }}>
                      <span style={{ fontSize: "9px", color: "#444", display: "block" }}>Dated</span>
                      <strong>{header.date || "—"}</strong>
                    </div>
                  </div>

                  <div style={{ display: "flex", borderBottom: "1px solid #000000" }}>
                    <div style={{ width: "50%", padding: "6px 8px", borderRight: "1px solid #000000" }}>
                      <span style={{ fontSize: "9px", color: "#444", display: "block" }}>e-Way Bill No.</span>
                      <span>{header.ewayBillNo || "—"}</span>
                    </div>
                    <div style={{ width: "50%", padding: "6px 8px" }}>
                      <span style={{ fontSize: "9px", color: "#444", display: "block" }}>Mode/Terms of Payment</span>
                      <strong>—</strong>
                    </div>
                  </div>

                  <div style={{ display: "flex", borderBottom: "1px solid #000000" }}>
                    <div style={{ width: "50%", padding: "6px 8px", borderRight: "1px solid #000000" }}>
                      <span style={{ fontSize: "9px", color: "#444", display: "block" }}>Reference No. & Date</span>
                      <span>{header.date ? `dt. ${header.date}` : "—"}</span>
                    </div>
                    <div style={{ width: "50%", padding: "6px 8px" }}>
                      <span style={{ fontSize: "9px", color: "#444", display: "block" }}>Other References</span>
                      <span>—</span>
                    </div>
                  </div>

                  <div style={{ display: "flex", borderBottom: "1px solid #000000" }}>
                    <div style={{ width: "50%", padding: "6px 8px", borderRight: "1px solid #000000" }}>
                      <span style={{ fontSize: "9px", color: "#444", display: "block" }}>Dispatched From</span>
                      <span>{header.dispatchedFrom || header.supplierAddress || "—"}</span>
                    </div>
                    <div style={{ width: "50%", padding: "6px 8px" }}>
                      <span style={{ fontSize: "9px", color: "#444", display: "block" }}>Destination</span>
                      <span>NAGPUR</span>
                    </div>
                  </div>

                  <div style={{ padding: "6px 8px", borderBottom: "1px solid #000000" }}>
                    <span style={{ fontSize: "9px", color: "#444", display: "block" }}>Terms of Delivery</span>
                    <strong>{header.termsOfDelivery || "—"}</strong>
                  </div>

                  <div style={{ padding: "6px 8px", backgroundColor: "transparent" }}>
                    <strong>GST Payable under Reverse Charge : </strong>
                    <span>No</span>
                  </div>
                </div>
              </div>

              {/* Items Table */}
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "10.5px" }}>
                <thead>
                  <tr style={{ borderBottom: "1px solid #000000", textAlign: "center", backgroundColor: "transparent", fontWeight: "bold" }}>
                    <th style={{ borderRight: "1px solid #000000", padding: "6px 2px", width: "26px" }}>SI<br />No</th>
                    <th style={{ borderRight: "1px solid #000000", padding: "6px 6px", textAlign: "left", width: "190px" }}>Description of Goods</th>
                    <th style={{ borderRight: "1px solid #000000", padding: "6px 2px", width: "65px" }}>HSN/SAC</th>
                    <th style={{ borderRight: "1px solid #000000", padding: "0", width: "145px" }}>
                      <div style={{ borderBottom: "1px solid #000000", padding: "3px" }}>Quantity</div>
                      <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "9px" }}>
                        <tbody>
                          <tr>
                            <td style={{ width: "33.33%", textAlign: "center", padding: "2px 0" }}>Shipped</td>
                            <td style={{ width: "33.33%", textAlign: "center", padding: "2px 0" }}>Discount</td>
                            <td style={{ width: "33.34%", textAlign: "center", padding: "2px 0" }}>Billed</td>
                          </tr>
                        </tbody>
                      </table>
                    </th>
                    <th style={{ borderRight: "1px solid #000000", padding: "6px 2px", width: "38px" }}>GST<br />%</th>
                    <th style={{ borderRight: "1px solid #000000", padding: "6px 4px", width: "52px" }}>Rate</th>
                    <th style={{ borderRight: "1px solid #000000", padding: "6px 2px", width: "30px" }}>Per</th>
                    <th style={{ borderRight: "1px solid #000000", padding: "6px 2px", width: "35px" }}>Disc<br />(%)</th>
                    <th style={{ borderRight: "1px solid #000000", padding: "6px 4px", width: "68px" }}>Rate<br />(Incl. Tax)</th>
                    <th style={{ padding: "6px 6px", width: "80px", textAlign: "right" }}>Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {computed.map((l, index) => (
                    <tr key={l.id} style={{ verticalAlign: "top", borderBottom: "1px solid #e0e0e0" }}>
                      <td style={{ borderRight: "1px solid #000000", padding: "6px 2px", textAlign: "center", fontWeight: "bold" }}>
                        {index + 1}
                      </td>
                      <td style={{ borderRight: "1px solid #000000", padding: "6px 6px" }}>
                        <div style={{ fontWeight: "bold", textTransform: "uppercase" }}>
                          {l.productCode} {l.product?.name}
                        </div>
                      </td>
                      <td style={{ borderRight: "1px solid #000000", padding: "6px 2px", textAlign: "center", fontFamily: "monospace" }}>
                        {l.product?.hsn || "22029920"}
                      </td>
                      <td style={{ borderRight: "1px solid #000000", padding: "0" }}>
                        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "10px" }}>
                          <tbody>
                            <tr>
                              <td style={{ width: "33.33%", textAlign: "right", padding: "6px 3px 2px 2px" }}>
                                {Number(l.shippedQty || 0).toFixed(2)}
                              </td>
                              <td style={{ width: "33.33%", textAlign: "right", padding: "6px 3px 2px 2px" }}>
                                {Number(l.discountQty || 0).toFixed(2)}
                              </td>
                              <td style={{ width: "33.34%", textAlign: "right", padding: "6px 4px 2px 2px", fontWeight: "bold" }}>
                                {l.billedQty.toFixed(2)}
                              </td>
                            </tr>
                            <tr>
                              <td colSpan={3} style={{ textAlign: "center", fontSize: "9px", color: "#555", paddingBottom: "4px" }}>
                                ({l.totalPieces.toLocaleString()} Pcs)
                              </td>
                            </tr>
                          </tbody>
                        </table>
                      </td>
                      <td style={{ borderRight: "1px solid #000000", padding: "6px 2px", textAlign: "center" }}>
                        {l.product?.gstRate || 5}%
                      </td>
                      <td style={{ borderRight: "1px solid #000000", padding: "6px 4px", textAlign: "right", fontFamily: "monospace" }}>
                        {Number(l.baseRate || 0).toFixed(2)}
                      </td>
                      <td style={{ borderRight: "1px solid #000000", padding: "6px 2px", textAlign: "center", textTransform: "uppercase", fontWeight: "bold" }}>
                        {l.product?.unit || "BOX"}
                      </td>
                      <td style={{ borderRight: "1px solid #000000", padding: "6px 2px", textAlign: "center" }}>—</td>
                      <td style={{ borderRight: "1px solid #000000", padding: "6px 4px", textAlign: "right", fontFamily: "monospace" }}>
                        {l.rateInclTax.toFixed(2)}
                      </td>
                      <td style={{ padding: "6px 6px", textAlign: "right", fontWeight: "bold", fontFamily: "monospace" }}>
                        {formatINR(l.assessedValue)}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr style={{ borderTop: "1.5px solid #000000", fontWeight: "bold", backgroundColor: "transparent" }}>
                    <td style={{ borderRight: "1px solid #000000", padding: "5px" }}></td>
                    <td style={{ borderRight: "1px solid #000000", padding: "5px 6px", textAlign: "right" }}>Total</td>
                    <td style={{ borderRight: "1px solid #000000", padding: "5px" }}></td>
                    <td style={{ borderRight: "1px solid #000000", padding: "5px 6px", textAlign: "right", fontFamily: "monospace" }}>
                      {totalBilledQty.toFixed(2)}
                    </td>
                    <td colSpan={5} style={{ borderRight: "1px solid #000000", padding: "5px 6px", textAlign: "right" }}>
                      Taxable Value :
                    </td>
                    <td style={{ padding: "5px 6px", textAlign: "right", fontFamily: "monospace" }}>₹{formatINR(subTotal)}</td>
                  </tr>
                  <tr style={{ borderTop: "1px solid #000000", fontWeight: "bold" }}>
                    <td colSpan={9} style={{ borderRight: "1px solid #000000", padding: "5px 6px", textAlign: "right" }}>
                      CGST ({((computed[0]?.product?.gstRate || 5) / 2)}%) + SGST ({((computed[0]?.product?.gstRate || 5) / 2)}%) :
                    </td>
                    <td style={{ padding: "5px 6px", textAlign: "right", fontFamily: "monospace" }}>₹{formatINR(cgstTotal + sgstTotal)}</td>
                  </tr>
                  <tr style={{ borderTop: "1.5px solid #000000", fontWeight: "bold", backgroundColor: "transparent", fontSize: "11.5px" }}>
                    <td colSpan={9} style={{ borderRight: "1px solid #000000", padding: "6px 8px", textAlign: "right", textTransform: "uppercase" }}>
                      Grand Total (Incl. Taxes) :
                    </td>
                    <td style={{ padding: "6px 8px", textAlign: "right", fontFamily: "monospace" }}>₹{formatINR(grandTotal)}</td>
                  </tr>
                </tfoot>
              </table>

              <div
                style={{
                  borderTop: "1px solid #000000",
                  padding: "6px 10px",
                  display: "flex",
                  justifyContent: "space-between",
                  fontSize: "9px",
                  fontStyle: "italic",
                  color: "#444",
                }}
              >
                <span>This is a computer-generated Tax Invoice and requires no physical signature.</span>
                <span style={{ fontWeight: "bold" }}>Continued ...</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function Field({ label, value, onChange, type = "text", required }) {
  return (
    <label className="block">
      <span className="text-xs font-medium text-ledger-sub">
        {label} {required && <span className="text-ledger-rust">*</span>}
      </span>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="mt-1 w-full border border-ledger-hairline rounded-md px-3 py-2 text-sm bg-white"
      />
    </label>
  );
}

function NumInput({ value, onChange, decimals }) {
  return (
    <input
      type="number"
      step={decimals ? "0.01" : "1"}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="w-24 border border-ledger-hairline rounded px-2 py-1.5 text-right font-tabular"
    />
  );
}