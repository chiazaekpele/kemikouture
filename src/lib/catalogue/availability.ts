export type Availability = "in_stock" | "low_stock" | "sold_out";

export type StockLevel = { stockOnHand: number; stockReserved: number; lowStockThreshold: number };

export function availableUnits(v: Pick<StockLevel, "stockOnHand" | "stockReserved">) {
  return Math.max(0, v.stockOnHand - v.stockReserved);
}

/** Availability of a single variant (PRD P-5). */
export function variantAvailability(v: StockLevel): Availability {
  const units = availableUnits(v);
  if (units === 0) return "sold_out";
  return units <= v.lowStockThreshold ? "low_stock" : "in_stock";
}

/** Availability of a product across its active variants (PRD S-1). */
export function productAvailability(variants: StockLevel[]): Availability {
  const units = variants.reduce((sum, v) => sum + availableUnits(v), 0);
  if (units === 0) return "sold_out";
  // "Low" once every in-stock variant is at or below its own threshold.
  const allLow = variants.every((v) => variantAvailability(v) !== "in_stock");
  return allLow ? "low_stock" : "in_stock";
}

export const availabilityLabel: Record<Availability, string> = {
  in_stock: "In stock",
  low_stock: "Only a few left",
  sold_out: "Sold out",
};
