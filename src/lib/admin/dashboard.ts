import "server-only";
import { db } from "@/lib/db";

export async function getDashboardData() {
  const since = new Date(Date.now() - 30 * 86_400_000);
  const [attention, toFulfil, sales, lowStock, failedLoads] = await Promise.all([
    db.order.findMany({
      where: { needsAttention: true, status: { not: "CANCELLED" } },
      orderBy: { createdAt: "desc" },
      take: 10,
      select: { id: true, orderNumber: true, attentionReason: true, status: true },
    }),
    db.order.groupBy({ by: ["status"], where: { status: { in: ["PAID", "PROCESSING", "DISPATCHED"] } }, _count: true }),
    db.order.aggregate({ where: { paidAt: { gte: since } }, _sum: { total: true }, _count: true }),
    db.$queryRaw<{ id: string; sku: string; productId: string; name: string; available: number; threshold: number }[]>`
      SELECT v.id, v.sku, p.id AS "productId", p.name, (v."stockOnHand" - v."stockReserved")::int AS available, v."lowStockThreshold" AS threshold
      FROM "Variant" v JOIN "Product" p ON p.id = v."productId"
      WHERE v."isActive" AND v."archivedAt" IS NULL AND p.status = 'ACTIVE'
        AND v."stockOnHand" - v."stockReserved" <= v."lowStockThreshold"
      ORDER BY available ASC, p.name LIMIT 15`,
    db.clientReport.count({ where: { kind: "boot", createdAt: { gte: new Date(Date.now() - 7 * 86_400_000) } } }),
  ]);
  return { attention, toFulfil, sales, lowStock, failedLoads };
}
