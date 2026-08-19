// All monetary math funnels through here so every page computes bills identically.
// Values are rounded to 2 decimals at the point of computation to avoid drift.

export const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

/**
 * Computes line-item figures for one billed line.
 * qty is in pieces (base unit) so fractional-box math never happens.
 * rate is price PER PIECE.
 */
export function computeLine({ qty, rate, discPercent = 0, gstRate = 5 }) {
  const gross = qty * rate;
  const discountAmt = gross * (discPercent / 100);
  const assessedValue = round2(gross - discountAmt);
  const halfGst = gstRate / 2;
  const cgstAmt = round2(assessedValue * (halfGst / 100));
  const sgstAmt = round2(assessedValue * (halfGst / 100));
  const totalAmount = round2(assessedValue + cgstAmt + sgstAmt);
  return { gross: round2(gross), discountAmt: round2(discountAmt), assessedValue, cgstAmt, sgstAmt, totalAmount };
}

/**
 * Sums an array of computed lines and applies a single round-off at the grand total.
 */
export function computeBillTotals(lines) {
  const subTotal = round2(lines.reduce((s, l) => s + l.assessedValue, 0));
  const cgstTotal = round2(lines.reduce((s, l) => s + l.cgstAmt, 0));
  const sgstTotal = round2(lines.reduce((s, l) => s + l.sgstAmt, 0));
  const preRound = round2(subTotal + cgstTotal + sgstTotal);
  const grandTotal = Math.round(preRound);
  const roundOff = round2(grandTotal - preRound);
  return { subTotal, cgstTotal, sgstTotal, preRound, roundOff, grandTotal };
}

// Convert between pieces and box/CTN display given a product's packSize
export const piecesToBoxes = (pieces, packSize) => Math.floor(pieces / packSize);
export const piecesRemainder = (pieces, packSize) => pieces % packSize;
export const boxesToPieces = (boxes, packSize) => boxes * packSize;

export const formatINR = (n) =>
  new Intl.NumberFormat("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(
    Number.isFinite(n) ? n : 0
  );
