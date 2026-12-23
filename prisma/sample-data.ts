import type { Db } from "../src/lib/db";

// Marker carried by every development fixture so it can be found and removed.
export const SAMPLE_MARK = "[Sample]";

export async function removeSampleData(db: Db) {
  const products = await db.product.findMany({
    where: { slug: { startsWith: "sample-" } },
    select: { id: true },
  });
  const ids = products.map((p) => p.id);
  // Variants, options and images cascade from Product.
  await db.product.deleteMany({ where: { id: { in: ids } } });
  await db.drop.deleteMany({ where: { title: "Sample drop" } });
  await db.category.deleteMany({ where: { description: { startsWith: SAMPLE_MARK } } });
  await db.deliveryZone.deleteMany({ where: { name: { startsWith: SAMPLE_MARK }, orders: { none: {} } } });
  await db.deliveryZone.updateMany({ where: { name: { startsWith: SAMPLE_MARK } }, data: { isActive: false } });
  return ids.length;
}
