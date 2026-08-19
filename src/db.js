import Dexie from "dexie";
import { PRODUCTS } from "./data/products";

export const db = new Dexie("poonieshBillingDB");

// v1 schema
// stock: keyed by productCode, holds current stock in pieces (single source of truth) for exact accuracy
// purchases / sales: full bill documents
// counters: running bill numbers
db.version(1).stores({
  stock: "productCode",
  purchases: "++id, billNo, date, supplierName",
  sales: "++id, billNo, date, customerName",
  counters: "name",
});

export async function ensureSeedData() {
  const count = await db.stock.count();
  if (count === 0) {
    await db.stock.bulkPut(
      PRODUCTS.map((p) => ({ productCode: p.code, pieces: 0 }))
    );
  }
  const salesCounter = await db.counters.get("salesBillNo");
  if (!salesCounter) await db.counters.put({ name: "salesBillNo", value: 1000 });
  const purchaseCounter = await db.counters.get("purchaseBillNo");
  if (!purchaseCounter) await db.counters.put({ name: "purchaseBillNo", value: 1 });
}

export async function nextBillNo(kind) {
  const key = kind === "sales" ? "salesBillNo" : "purchaseBillNo";
  const rec = await db.counters.get(key);
  const value = (rec?.value || 0) + 1;
  await db.counters.put({ name: key, value });
  return kind === "sales" ? `PS-${value}` : `PP-${value}`;
}

export async function adjustStock(productCode, deltaPieces) {
  const existing = await db.stock.get(productCode);
  const current = existing?.pieces || 0;
  const updated = current + deltaPieces;
  await db.stock.put({ productCode, pieces: updated });
  return updated;
}

export async function getAllStock() {
  return db.stock.toArray();
}
