import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "@/lib/db";
import { releaseExpiredHolds } from "@/lib/orders/service";
import { listProducts } from "./queries";

// Product detail data (PRD §7.4). Everything except stock is cached; stock is
// read per request by getVariantStock so the cached page never shows stale stock.

export type ProductDetail = NonNullable<Awaited<ReturnType<typeof getProductBySlug>>>;

export async function getProductBySlug(slug: string) {
  "use cache";
  cacheLife("hours");
  cacheTag("catalogue", `product:${slug}`);

  const product = await db.product.findFirst({
    where: { slug, status: "ACTIVE" },
    include: {
      categories: {
        include: { category: { select: { name: true, slug: true } } },
      },
      images: { orderBy: { sortOrder: "asc" } },
      drop: { select: { number: true } },
      options: {
        orderBy: { sortOrder: "asc" },
        include: { values: { orderBy: { sortOrder: "asc" } } },
      },
      variants: {
        where: { isActive: true, archivedAt: null },
        include: { optionValues: { select: { optionValueId: true } } },
      },
    },
  });
  if (!product || product.variants.length === 0) return null;

  // Only show option values that at least one active variant uses (PRD P-3, P-4).
  const usedValueIds = new Set(
    product.variants.flatMap((v) => v.optionValues.map((o) => o.optionValueId)),
  );

  return {
    id: product.id,
    slug: product.slug,
    name: product.name,
    description: product.description,
    fabric: product.fabric,
    care: product.care,
    seoTitle: product.seoTitle,
    seoDescription: product.seoDescription,
    isOneOff: product.isOneOff,
    drop: product.drop,
    dropCode: product.dropCode,
    categories: product.categories.map((c) => c.category),
    images: product.images.map((i) => ({
      id: i.id,
      publicId: i.cloudinaryPublicId,
      alt: i.alt,
      optionValueId: i.optionValueId,
    })),
    options: product.options
      .map((o) => ({
        id: o.id,
        name: o.name,
        values: o.values
          .filter((v) => usedValueIds.has(v.id))
          .map((v) => ({ id: v.id, value: v.value, swatchHex: v.swatchHex })),
      }))
      .filter((o) => o.values.length > 0),
    variants: product.variants.map((v) => ({
      id: v.id,
      sku: v.sku,
      price: v.price,
      compareAtPrice: v.compareAtPrice,
      optionValueIds: v.optionValues.map((o) => o.optionValueId),
    })),
  };
}


export type VariantStock = Record<
  string,
  { available: number; lowStockThreshold: number }
>;

/** Fresh stock for a product's variants. Not cached. */
export async function getVariantStock(productId: string): Promise<VariantStock> {
  await releaseExpiredHolds();
  const variants = await db.variant.findMany({
    where: { productId, isActive: true, archivedAt: null },
    select: { id: true, stockOnHand: true, stockReserved: true, lowStockThreshold: true },
  });
  return Object.fromEntries(
    variants.map((v) => [
      v.id,
      {
        available: Math.max(0, v.stockOnHand - v.stockReserved),
        lowStockThreshold: v.lowStockThreshold,
      },
    ]),
  );
}

export async function getRelatedProducts(productId: string, categorySlugs: string[], limit = 4) {
  if (categorySlugs.length === 0) return [];
  const { products } = await listProducts({ category: categorySlugs[0] });
  return products.filter((p) => p.id !== productId && p.availability !== "sold_out").slice(0, limit);
}
