import { describe, expect, it } from "vitest";
import { availableUnits, productAvailability, variantAvailability } from "@/lib/catalogue/availability";

const v = (stockOnHand: number, stockReserved = 0, lowStockThreshold = 2) => ({ stockOnHand, stockReserved, lowStockThreshold });

describe("availability", () => {
  it("subtracts reserved stock and never goes negative", () => {
    expect(availableUnits(v(5, 2))).toBe(3);
    expect(availableUnits(v(1, 3))).toBe(0);
  });

  it("classifies a variant against its own threshold", () => {
    expect(variantAvailability(v(0))).toBe("sold_out");
    expect(variantAvailability(v(3, 3))).toBe("sold_out");
    expect(variantAvailability(v(2))).toBe("low_stock");
    expect(variantAvailability(v(3))).toBe("in_stock");
  });

  it("marks a product low only when every in-stock variant is low", () => {
    expect(productAvailability([v(0), v(0)])).toBe("sold_out");
    expect(productAvailability([v(1), v(0)])).toBe("low_stock");
    expect(productAvailability([v(1), v(9)])).toBe("in_stock");
  });
});
