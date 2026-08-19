// Fixed preset catalog — 6 products. Rates are per the "outer" unit noted (Box / CTN / Pcs).
// packSize = pieces contained in one Box/CTN, used to convert between piece-level stock and box-level display.
// `rate` = purchase/cost-side base rate (used as the Purchase Bill default).
// `salePrice` = fixed outgoing sale price used as the Sales Bill default assessed value.
export const PRODUCTS = [
  {
    code: "3101017",
    name: "Pran Litchi Fruit Drink 125ml",
    hsn: "22029920",
    gstRate: 5, // total GST %, split 2.5/2.5
    packSize: 72,
    unit: "Box",
    rate: 529.52, // per Box
    salePrice: 529.52, // fixed sale assessed value per Box
    mrp: 10, // per piece MRP (illustrative, editable at bill time)
    lowStockBoxes: 5,
  },
  {
    code: "3101024",
    name: "Pran Fruit Drinks 150ml Pineapple",
    hsn: "22029920",
    gstRate: 5,
    packSize: 72,
    unit: "Box",
    rate: 529.52,
    salePrice: 529.52,
    mrp: 10,
    lowStockBoxes: 5,
  },
  {
    code: "3201030",
    name: "Potata Biscuit 25g With Tray",
    hsn: "19059020",
    gstRate: 5,
    packSize: 96,
    unit: "Box",
    rate: 741.90,
    salePrice: 741.90,
    mrp: 10,
    lowStockBoxes: 5,
  },
  {
    code: "3201019",
    name: "Potata Biscuit 75g",
    hsn: "19059020",
    gstRate: 5,
    packSize: 48,
    unit: "Box",
    rate: 868.57, // per Box (48 pcs)
    ratePerPiece: 19.0,
    salePrice: 868.57,
    mrp: 20,
    lowStockBoxes: 5,
  },
  {
    code: "3308007",
    name: "Pudding 35g (Mango)",
    hsn: "17049020",
    gstRate: 5,
    packSize: 324, // 36 pcs x 9 jars
    unit: "CTN",
    rate: 1200,
    salePrice: 1200,
    mrp: 5,
    lowStockBoxes: 3,
  },
  {
    code: "3308006",
    name: "Pudding 35g (Assorted)",
    hsn: "17049020",
    gstRate: 5,
    packSize: 324,
    unit: "CTN",
    rate: 1200,
    salePrice: 1200,
    mrp: 5,
    lowStockBoxes: 3,
  },
];

export const getProduct = (code) => PRODUCTS.find((p) => p.code === code);