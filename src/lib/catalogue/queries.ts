import "server-only";
import { compareSizes } from "@/lib/admin/option-presets";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "@/lib/db";
import { productAvailability, type Availability } from "./availability";

// Catalogue reads (TRD §6). Cached and tagged; admin mutations revalidate
// "catalogue" or the specific product/category/collection tag.
// Filtering and sorting run in memory over the active catalogue, which is
// small (tens to low hundreds of products). Move to SQL if it grows large.

export type ProductCard = {
  id: string;
  slug: string;
  name: string;
  price: number; // lowest active variant price, kobo
  compareAtPrice: number | null;
  hasPriceRange: boolean;
  images: { publicId: string; alt: string }[];
  availability: Availability;
  categorySlugs: string[];
  optionValues: Record<string, string[]>; // option name (lower-case) → values
  publishedAt: string | null;
  isFeatured: boolean;
  isOneOff: boolean;
  drop: { number: number; code: number } | null; // shown as 04-12
};

export type SortKey = "newest" | "price-asc" | "price-desc";

export type ProductQuery = {
  category?: string;
  q?: string;
  sizes?: string[];
  colours?: string[];
  minPrice?: number; // kobo
  maxPrice?: number; // kobo
  inStockOnly?: boolean;
  sort?: SortKey;
};

const activeVariant = { isActive: true, archivedAt: null } as const;

async function loadActiveProducts(): Promise<ProductCard[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag("catalogue");

  const products = await db.product.findMany({
    where: { status: "ACTIVE", type: "FASHION" },
    orderBy: { publishedAt: "desc" },
    include: {
      categories: { include: { category: { select: { slug: true } } } },
      drop: { select: { number: true } },
      images: { orderBy: { sortOrder: "asc" }, take: 2 },
      variants: {
        where: activeVariant,
        include: { optionValues: { include: { optionValue: { include: { option: true } } } } },
      },
    },
  });

  return products
    .filter((p) => p.variants.length > 0)
    .map((p) => {
      const prices = p.variants.map((v) => v.price);
      const cheapest = p.variants.reduce((a, b) => (b.price < a.price ? b : a));
      const optionValues: Record<string, Set<string>> = {};
      for (const v of p.variants) {
        for (const { optionValue } of v.optionValues) {
          const key = optionValue.option.name.toLowerCase();
          (optionValues[key] ??= new Set()).add(optionValue.value);
        }
      }
      return {
        id: p.id,
        slug: p.slug,
        name: p.name,
        price: cheapest.price,
        compareAtPrice: cheapest.compareAtPrice ?? p.compareAtPrice,
        hasPriceRange: Math.min(...prices) !== Math.max(...prices),
        images: p.images.map((i) => ({ publicId: i.cloudinaryPublicId, alt: i.alt })),
        availability: productAvailability(p.variants),
        categorySlugs: p.categories.map((c) => c.category.slug),
        isFeatured: p.isFeatured,
        isOneOff: p.isOneOff,
        drop: p.drop && p.dropCode ? { number: p.drop.number, code: p.dropCode } : null,
        optionValues: Object.fromEntries(
          Object.entries(optionValues).map(([k, set]) => [k, [...set]]),
        ),
        publishedAt: p.publishedAt?.toISOString() ?? null,
      };
    });
}

async function searchProductIds(q: string): Promise<string[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag("catalogue");

  const rows = await db.$queryRaw<{ id: string }[]>`
    SELECT p.id
    FROM "Product" p
    LEFT JOIN "ProductCategory" pc ON pc."productId" = p.id
    LEFT JOIN "Category" c ON c.id = pc."categoryId"
    WHERE p.status = 'ACTIVE'
    GROUP BY p.id
    HAVING
      to_tsvector('simple', p.name || ' ' || p.description || ' ' || coalesce(string_agg(c.name, ' '), ''))
        @@ websearch_to_tsquery('simple', ${q})
      OR p.name ILIKE ${"%" + q + "%"}
      OR bool_or(c.name ILIKE ${"%" + q + "%"})`;
  return rows.map((r) => r.id);
}

export type ProductListing = {
  products: ProductCard[];
  facets: { sizes: string[]; colours: string[]; priceRange: [number, number] | null };
  total: number;
};

function sortSizes(values: string[]) {
  return values.sort(compareSizes);
}

/** Products for a listing page plus the facets that apply to its base set (PRD S-1–S-6). */
export async function listProducts(query: ProductQuery): Promise<ProductListing> {
  let base = await loadActiveProducts();

  if (query.category) base = base.filter((p) => p.categorySlugs.includes(query.category!));
  if (query.q?.trim()) {
    const ids = new Set(await searchProductIds(query.q.trim()));
    base = base.filter((p) => ids.has(p.id));
  }

  // Facets come from the base set so choosing one filter doesn't hide the others.
  const sizes = sortSizes([...new Set(base.flatMap((p) => p.optionValues.size ?? []))]);
  const colours = [
    ...new Set(base.flatMap((p) => p.optionValues.colour ?? p.optionValues.color ?? [])),
  ].sort();
  const prices = base.map((p) => p.price);
  const priceRange: [number, number] | null = prices.length
    ? [Math.min(...prices), Math.max(...prices)]
    : null;

  let products = base;
  if (query.sizes?.length) {
    products = products.filter((p) => p.optionValues.size?.some((s) => query.sizes!.includes(s)));
  }
  if (query.colours?.length) {
    products = products.filter((p) =>
      (p.optionValues.colour ?? p.optionValues.color)?.some((c) => query.colours!.includes(c)),
    );
  }
  if (query.minPrice != null) products = products.filter((p) => p.price >= query.minPrice!);
  if (query.maxPrice != null) products = products.filter((p) => p.price <= query.maxPrice!);
  if (query.inStockOnly) products = products.filter((p) => p.availability !== "sold_out");

  if (query.sort === "price-asc") products = [...products].sort((a, b) => a.price - b.price);
  else if (query.sort === "price-desc") products = [...products].sort((a, b) => b.price - a.price);
  else {
    products = [...products].sort((a, b) => (b.publishedAt ?? "").localeCompare(a.publishedAt ?? ""));
  }

  return { products, facets: { sizes, colours, priceRange }, total: products.length };
}

/** Cards for specific products (e.g. saved items), in the given order. Inactive products are skipped. */
export async function getProductCardsByIds(ids: string[]) {
  const all = await loadActiveProducts();
  const byId = new Map(all.map((p) => [p.id, p]));
  return ids.flatMap((id) => byId.get(id) ?? []);
}

export async function getFeaturedProducts(limit = 8) {
  const all = await loadActiveProducts();
  // The home page's New in: pieces the owner marked Featured first, then the newest, skipping sold-out ones.
  const inStock = all.filter((p) => p.availability !== "sold_out");
  return [...inStock.filter((p) => p.isFeatured), ...inStock.filter((p) => !p.isFeatured)].slice(0, limit);
}

export type DropSummary = { id: string; number: number; title: string | null; liveAt: Date | null; releasedAt: Date | null };

const dropFields = { id: true, number: true, title: true, liveAt: true, releasedAt: true } as const;

async function loadDrops(): Promise<DropSummary[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag("catalogue", "drops");
  return db.drop.findMany({ orderBy: { number: "desc" }, select: dropFields });
}

/**
 * The home page's issue: the latest released drop with its pieces (star piece
 * first, then by code), and the next announced drop if there is one.
 */
export async function getDropIssue(number?: number) {
  const drops = await loadDrops();
  const released = drops.filter((d) => d.releasedAt);
  const current = number == null ? released[0] : released.find((d) => d.number === number);
  const upcoming = drops.filter((d) => !d.releasedAt && (number == null || d.number > (current?.number ?? 0))).at(-1) ?? null;
  if (!current) return { drop: null, pieces: [], upcoming };
  const all = await loadActiveProducts();
  const pieces = all
    .filter((p) => p.drop?.number === current.number)
    .sort((a, b) => Number(b.isFeatured) - Number(a.isFeatured) || a.drop!.code - b.drop!.code);
  return { drop: current, pieces, upcoming };
}

/** Released drops, newest first, for the drop archive. */
export async function getReleasedDrops() {
  return (await loadDrops()).filter((d) => d.releasedAt);
}

export async function getNavCategories() {
  "use cache";
  cacheLife("hours");
  cacheTag("catalogue", "categories");

  return db.category.findMany({
    where: { isVisible: true, archivedAt: null, type: "FASHION" },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    select: { id: true, name: true, slug: true, description: true, imageUrl: true },
  });
}

export async function getCategory(slug: string) {
  "use cache";
  cacheLife("hours");
  cacheTag("catalogue", `category:${slug}`);

  return db.category.findFirst({
    where: { slug, isVisible: true, archivedAt: null },
    select: {
      id: true,
      name: true,
      slug: true,
      description: true,
    },
  });
}
