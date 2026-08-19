import * as XLSX from "xlsx";

const FIRM = {
  name: "SHIVSHAKTI ENTERPRISES",
  addressLine1: "Shanti Niwas, Plot No. 07, Shambhunath Coop Society, Shambhu Nagar, Near Shende Gate, Chakki",
  addressLine2: "NAGPUR-440020",
};

/**
 * Standard flat export to .xlsx
 */
export function exportBillsToExcel(rows, filename = "export") {
  const worksheet = XLSX.utils.json_to_sheet(rows);
  worksheet["!cols"] = Object.keys(rows[0] || {}).map((key) => ({
    wch: Math.max(12, key.length + 2),
  }));
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "Report");
  XLSX.writeFile(workbook, `${filename}.xlsx`);
}

/**
 * Formatted CA Register export matching standard Bill-wise Excel format
 */
export function exportToCaExcel(records, kind = "sales") {
  const isSale = kind === "sales";
  const registerTitle = isSale
    ? "Sales Register (Bill-wise)"
    : "Purchase Register (Bill-wise)";

  // Build Array-of-Arrays (AOA) to maintain strict row & column order
  const aoa = [
    [FIRM.name], // Row 1 (Index 0)
    [FIRM.addressLine1], // Row 2 (Index 1)
    [FIRM.addressLine2], // Row 3 (Index 2)
    [], // Row 4 (Index 3 - blank)
    [registerTitle], // Row 5 (Index 4)
    [], // Row 6 (Index 5 - blank)
    ["All Accounts"], // Row 7 (Index 6)
    [
      "S.No",
      "Bill No",
      "Date",
      "Name & Address of Dea",
      "GSTIN",
      "GST RATE",
      "QNTY",
      "UNIT",
      "Txbl. Amt",
      "IGST Tax",
      "CGST Tax",
      "SGST Tax",
      "Other Amt",
      "Bill Amount",
    ], // Row 8 (Index 7 - Headers)
  ];

  let totalQty = 0;
  let totalTxbl = 0;
  let totalCGST = 0;
  let totalSGST = 0;
  let totalOther = 0;
  let totalBill = 0;

  // Append data rows
  records.forEach((r, idx) => {
    const partyName = isSale
      ? r.customerName || "—"
      : r.supplierName || "—";
    const partyAddress = isSale
      ? r.customerAddress || ""
      : r.supplierAddress || r.dispatchedFrom || "";
    const fullParty = partyAddress ? `${partyName}, ${partyAddress}` : partyName;
    const gstin = isSale
      ? r.customerGSTIN || "URP"
      : r.supplierGSTIN || "—";

    const qty = (r.items || []).reduce(
      (sum, it) => sum + Number(it.qty ?? it.billedQty ?? 0),
      0
    );
    const unit =
      r.items?.[0]?.unit || (r.items?.[0]?.packSize ? "BOX" : "PCS");
    const gstRate = r.items?.[0]?.gstRate ? `${r.items[0].gstRate}%` : "5%";

    const txbl = Number(r.subTotal || 0);
    const cgst = Number(r.cgstTotal || 0);
    const sgst = Number(r.sgstTotal || 0);
    const other = Number(r.roundOff || 0);
    const grand = Number(r.grandTotal || 0);

    totalQty += qty;
    totalTxbl += txbl;
    totalCGST += cgst;
    totalSGST += sgst;
    totalOther += other;
    totalBill += grand;

    aoa.push([
      `${idx + 1}.`,
      r.billNo,
      r.date,
      fullParty,
      gstin,
      gstRate,
      qty > 0 ? qty : "",
      unit,
      Number(txbl.toFixed(2)),
      0,
      Number(cgst.toFixed(2)),
      Number(sgst.toFixed(2)),
      Number(other.toFixed(2)),
      Number(grand.toFixed(2)),
    ]);
  });

  // Total Summary Row
  aoa.push([
    "",
    "",
    "",
    "Total",
    "",
    "",
    totalQty > 0 ? totalQty : "",
    "",
    Number(totalTxbl.toFixed(2)),
    0,
    Number(totalCGST.toFixed(2)),
    Number(totalSGST.toFixed(2)),
    Number(totalOther.toFixed(2)),
    Number(totalBill.toFixed(2)),
  ]);

  const worksheet = XLSX.utils.aoa_to_sheet(aoa);

  // Merge top banner headers across all 14 columns (Cols A to N, index 0 to 13)
  worksheet["!merges"] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: 13 } }, // Row 1 (Firm Name)
    { s: { r: 1, c: 0 }, e: { r: 1, c: 13 } }, // Row 2 (Address 1)
    { s: { r: 2, c: 0 }, e: { r: 2, c: 13 } }, // Row 3 (Address 2)
    { s: { r: 4, c: 0 }, e: { r: 4, c: 13 } }, // Row 5 (Register Title)
  ];

  // Column width formatting
  worksheet["!cols"] = [
    { wch: 6 },  // S.No
    { wch: 12 }, // Bill No
    { wch: 12 }, // Date
    { wch: 32 }, // Name & Address of Dealer
    { wch: 18 }, // GSTIN
    { wch: 10 }, // GST RATE
    { wch: 8 },  // QNTY
    { wch: 8 },  // UNIT
    { wch: 14 }, // Txbl. Amt
    { wch: 10 }, // IGST Tax
    { wch: 11 }, // CGST Tax
    { wch: 11 }, // SGST Tax
    { wch: 11 }, // Other Amt
    { wch: 15 }, // Bill Amount
  ];

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "Table 1");
  XLSX.writeFile(
    workbook,
    `CA_${kind.toUpperCase()}_REGISTER_${new Date().toISOString().slice(0, 10)}.xlsx`
  );
}