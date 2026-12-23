import type { ProductQuery, SortKey } from "./queries";

// Listing filters live in the URL (PRD S-6). Prices in the URL are whole Naira.
export type SearchParams = Record<string, string | string[] | undefined>;

const SORTS: SortKey[] = ["newest", "price-asc", "price-desc"];

function first(v: string | string[] | undefined) {
  return Array.isArray(v) ? v[0] : v;
}

function list(v: string | string[] | undefined) {
  const raw = Array.isArray(v) ? v.join(",") : (v ?? "");
  return raw.split(",").map((s) => s.trim()).filter(Boolean).slice(0, 20);
}

function naira(v: string | string[] | undefined) {
  const n = Number(first(v));
  return Number.isFinite(n) && n >= 0 ? Math.round(n) * 100 : undefined;
}

export function parseListingParams(sp: SearchParams): ProductQuery {
  const sort = first(sp.sort) as SortKey | undefined;
  return {
    q: first(sp.q)?.slice(0, 100) || undefined,
    sizes: list(sp.size),
    colours: list(sp.colour),
    minPrice: naira(sp.min),
    maxPrice: naira(sp.max),
    inStockOnly: first(sp.stock) === "1",
    sort: sort && SORTS.includes(sort) ? sort : "newest",
  };
}
