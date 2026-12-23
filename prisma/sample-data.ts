import type { Db } from "../src/lib/db";

// Development and preview fixtures look like real stock on the site (no
// "sample" wording), so they are tracked here instead: prisma/seed.ts records
// every record it creates under this setting, and removeSampleData deletes
// exactly those. Nothing else is touched.
const KEY = "sample-data";

export type SampleIds = { products: string[]; categories: string[]; drops: string[]; zones: string[] };

export async function recordSampleData(db: Db, ids: SampleIds) {
  await db.siteSetting.upsert({ where: { key: KEY }, create: { key: KEY, value: ids }, update: { value: ids } });
}

export async function removeSampleData(db: Db) {
  const row = await db.siteSetting.findUnique({ where: { key: KEY } });
  if (!row) return 0;
  const ids = row.value as SampleIds;
  // Variants, options and images cascade from Product.
  await db.product.deleteMany({ where: { id: { in: ids.products } } });
  await db.drop.deleteMany({ where: { id: { in: ids.drops }, products: { none: {} } } });
  await db.category.deleteMany({ where: { id: { in: ids.categories } } });
  // A zone already used by an order is kept for that order's record, but switched off.
  await db.deliveryZone.deleteMany({ where: { id: { in: ids.zones }, orders: { none: {} } } });
  await db.deliveryZone.updateMany({ where: { id: { in: ids.zones } }, data: { isActive: false } });
  await db.siteSetting.delete({ where: { key: KEY } });
  return ids.products.length;
}
