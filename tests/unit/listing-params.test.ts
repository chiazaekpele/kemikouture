import { describe, expect, it } from "vitest";
import { parseListingParams } from "@/lib/catalogue/params";

describe("listing URL params", () => {
  it("parses filters, converting Naira to kobo", () => {
    const q = parseListingParams({ q: "bubu", size: "M,L", colour: "Brown", min: "10000", max: "50000", stock: "1", sort: "price-asc" });
    expect(q).toMatchObject({ q: "bubu", sizes: ["M", "L"], colours: ["Brown"], minPrice: 1_000_000, maxPrice: 5_000_000, inStockOnly: true, sort: "price-asc" });
  });

  it("ignores junk values", () => {
    const q = parseListingParams({ min: "abc", max: "-5", sort: "drop table", size: ",,," });
    expect(q.minPrice).toBeUndefined();
    expect(q.maxPrice).toBeUndefined();
    expect(q.sort).toBe("newest");
    expect(q.sizes).toEqual([]);
  });
});
